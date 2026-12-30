// The demo: the Journey Atlas Node engine with the journeys and their handlers, and the web renderer with
// the Rad 98 design system in front of it, in one process.
//   PORT (default 4100)          the web front end
//   HOST (default localhost)     where the web front end listens; 0.0.0.0 opens it to the network
//   ENGINE_PORT (default 4110)   the engine's JSON API, which the renderer calls
//   DATABASE_URL                 Postgres; default the one scripts/postgres.sh starts
//   INSPECTOR (default true)     false turns off the journey inspector at /inspector/
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { existsSync, mkdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { compile, createEngine, ndjsonSink, readCopyFiles, readJourneyDirs, readJsonDir } from '@journey-atlas/engine';
import type { Definitions } from '@journey-atlas/engine';
import { createRenderer } from '@journey-atlas/web-renderer';
import type { DesignSystem } from '@journey-atlas/web-renderer';
import { ACTION_EVENT, RAD_MAPPING } from '../design-system/src/mapping.ts';
import { guards, services } from './handlers.ts';

const here = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

export const DEFINITIONS: Definitions = {
  journeys: readJourneyDirs([here('../journeys')]),
  components: readJsonDir(here('../design-system/schemas')),
  copy: readCopyFiles([here('../copy/catalog.json')]),
  guards,
  services,
};

export const DESIGN_SYSTEM: DesignSystem = {
  mapping: RAD_MAPPING,
  actionEvent: ACTION_EVENT,
  assets: {
    'rad.css': here('../design-system/public/rad.css'),
    'rad.js': here('../design-system/dist/rad.js'),
    'rad.js.map': here('../design-system/dist/rad.js.map'),
  },
  stylesheets: ['rad.css'],
  scripts: ['rad.js'],
};

export interface Demo {
  web: Server;
  api: Server;
  stop(): Promise<void>;
}

/** Starts the engine and the renderer. Port 0 picks a free port, for tests. */
export async function start(opts: { port: number; host?: string; enginePort: number; databaseUrl: string; analytics?: string; inspector?: boolean; quiet?: boolean }): Promise<Demo> {
  const atlas = await createEngine({
    ...DEFINITIONS,
    databaseUrl: opts.databaseUrl,
    inspector: opts.inspector ?? false,
    ...(opts.analytics ? { analytics: ndjsonSink(opts.analytics) } : {}),
  });
  const api = createServer((req, res) => void atlas.handler(req, res));
  await new Promise<void>((resolve) => api.listen(opts.enginePort, 'localhost', resolve));
  const engineUrl = `http://localhost:${(api.address() as { port: number }).port}`;

  const web = createServer(
    createRenderer({ engine: engineUrl, designSystem: DESIGN_SYSTEM, inspector: opts.inspector ?? false, ...(opts.quiet ? { log: () => {} } : {}) }),
  );
  await new Promise<void>((resolve) => web.listen(opts.port, opts.host ?? 'localhost', resolve));

  return {
    web,
    api,
    async stop() {
      // Change streams stay open until the browser closes them, so close every connection.
      await atlas.stop();
      const closed = (s: Server) => new Promise<void>((resolve) => s.close(() => resolve()));
      const done = Promise.all([closed(web), closed(api)]);
      web.closeAllConnections();
      api.closeAllConnections();
      await done;
      await atlas.close();
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { journeys, errors } = compile(DEFINITIONS);
  if (errors.length) {
    console.error(`Journey validation failed:\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }
  if (process.argv.includes('--validate')) {
    console.log(`${journeys.size} ${journeys.size === 1 ? 'journey' : 'journeys'} valid: ${[...journeys.keys()].join(', ')}`);
    process.exit(0);
  }
  if (!existsSync(DESIGN_SYSTEM.assets!['rad.js']!)) {
    console.error('The design system is not built. Run npm run build.');
    process.exit(1);
  }
  const demo = await start({
    port: Number(process.env.PORT ?? 4100),
    host: process.env.HOST ?? 'localhost',
    enginePort: Number(process.env.ENGINE_PORT ?? 4110),
    databaseUrl: process.env.DATABASE_URL ?? 'postgres://atlas@localhost:5433/journey_demo',
    inspector: process.env.INSPECTOR !== 'false',
    analytics: (mkdirSync(here('../data'), { recursive: true }), here('../data/analytics.ndjson')),
  });
  const port = (demo.web.address() as { port: number }).port;
  console.log(`Account signup and login on http://localhost:${port}  (engine API on :${(demo.api.address() as { port: number }).port}, this machine only)`);
  if (process.env.INSPECTOR !== 'false') console.log(`Journey inspector on http://localhost:${port}/inspector/`);
  if (process.env.HOST === '0.0.0.0' || process.env.HOST === '::') {
    const lan = Object.values(networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal);
    for (const a of lan) console.log(`On the network: http://${a!.address}:${port}`);
  }
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => void demo.stop().then(() => process.exit(0)));
  }
}
