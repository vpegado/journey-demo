// Records a click-through of J-100 into docs/signup.gif: npm run record.
// Starts the demo on free ports against DATABASE_URL (default: scripts/postgres.sh's), drives
// Chromium at 800x600 in English, captures frames through the DevTools screencast, and turns them
// into a GIF with ffmpeg. Needs ffmpeg on the PATH, and Chromium: CHROMIUM names its executable,
// else the first of chromium, chromium-browser, google-chrome on the PATH, else the one
// `npx playwright install chromium` downloads.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import type { Locator } from 'playwright-core';
import { start } from '../src/main.ts';

const WIDTH = 800;
const HEIGHT = 600;
/** Height of the Rad 98 taskbar, plus a margin: targets below it are scrolled up first. */
const TASKBAR = 56;
const out = fileURLToPath(new URL('../docs/signup.gif', import.meta.url));

function which(...names: string[]): string | undefined {
  for (const name of names) {
    try {
      return execFileSync('which', [name], { encoding: 'utf8' }).trim();
    } catch {}
  }
  return undefined;
}

const executablePath = process.env.CHROMIUM ?? which('chromium', 'chromium-browser', 'google-chrome');
if (!which('ffmpeg')) throw new Error('ffmpeg is not on the PATH');

const demo = await start({
  port: 0,
  enginePort: 0,
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://atlas@localhost:5433/journey_demo',
  quiet: true,
});
const base = `http://localhost:${(demo.web.address() as { port: number }).port}`;
const frames = mkdtempSync(join(tmpdir(), 'signup-frames-'));

// English throughout: the browser's own validation messages follow its interface language.
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  args: ['--lang=en-US'],
  env: { ...process.env, LANGUAGE: 'en_US', LANG: 'en_US.UTF-8' },
});
try {
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, locale: 'en-US' });
  // Headless Chromium draws no mouse pointer, so the page draws one that follows the mouse.
  await context.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const pointer = document.createElement('div');
      pointer.innerHTML =
        '<svg width="17" height="25" viewBox="0 0 12 19" shape-rendering="crispEdges"><path d="M0 0v16l4-4 3 7 2-1-3-7h5z" fill="#fff" stroke="#000"/></svg>';
      Object.assign(pointer.style, { position: 'fixed', left: '400px', top: '300px', zIndex: '99999', pointerEvents: 'none' });
      document.documentElement.append(pointer);
      addEventListener('mousemove', (e) => Object.assign(pointer.style, { left: `${e.clientX}px`, top: `${e.clientY}px` }), true);
    });
  });
  const page = await context.newPage();

  // Each frame lasts until the next one, so the GIF keeps the real timing.
  const shots: { file: string; t: number }[] = [];
  const cdp = await context.newCDPSession(page);
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = join(frames, `f${String(shots.length).padStart(5, '0')}.png`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    shots.push({ file, t: metadata.timestamp ?? Date.now() / 1000 });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'png', maxWidth: WIDTH, maxHeight: HEIGHT });

  const pause = (ms: number) => page.waitForTimeout(ms);
  const waitState = (state: string) =>
    page.waitForFunction((s) => (document.querySelector('#journey') as HTMLElement | null)?.dataset.state === s, state);
  const button = (action: string) => page.locator(`rad-button[action="${action}"] button`);

  async function moveTo(target: Locator) {
    let box = await target.boundingBox();
    if (box && (box.y < 0 || box.y + box.height > HEIGHT - TASKBAR)) {
      await target.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      await pause(700);
      box = await target.boundingBox();
    }
    if (!box) throw new Error(`${target} is not visible`);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
  }
  async function click(target: Locator) {
    await moveTo(target);
    await pause(150);
    await page.mouse.down();
    await pause(90);
    await page.mouse.up();
  }
  async function type(name: string, text: string) {
    const input = page.locator(`rad-text-field[name="${name}"] input`);
    await click(input);
    await input.pressSequentially(text, { delay: 45 });
    await pause(150);
  }

  await page.goto(`${base}/`);
  await page.mouse.move(WIDTH / 2, HEIGHT / 2);
  await pause(1200);
  await click(page.locator('.journeys button').first());
  await waitState('account-details');
  await pause(1400);
  // Next on the empty form: each field says what is missing.
  await click(button('next'));
  await pause(1400);
  await type('account.name', 'Dana Scully');
  await type('account.email', 'dana@example.com');
  await click(button('next'));
  await waitState('contact-details');
  await pause(1200);
  await type('contact.phone', '+1 202 555 0199');
  await type('contact.street', '2630 Hegal Place');
  await type('contact.postcode', '22314');
  await type('contact.city', 'Alexandria');
  await type('contact.country', 'United States');
  await click(button('next'));
  await waitState('review');
  await pause(2200);
  await click(button('create'));
  await waitState('welcome');
  await pause(3000);
  await cdp.send('Page.stopScreencast');

  const end = Date.now() / 1000;
  const list = shots.flatMap((s, i) => [`file '${s.file}'`, `duration ${((shots[i + 1]?.t ?? end) - s.t).toFixed(3)}`]);
  list.push(`file '${shots.at(-1)!.file}'`);
  writeFileSync(join(frames, 'frames.txt'), `${list.join('\n')}\n`);

  // A palette from every frame, so colours that appear late, such as the trophy's, are kept.
  // No dithering: the flat retro colours need none.
  execFileSync('ffmpeg', [
    '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(frames, 'frames.txt'),
    '-vf', 'fps=12,split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
    '-loop', '0', out,
  ]);
  console.log(`${out}: ${shots.length} frames, ${(end - shots[0]!.t).toFixed(1)} s`);
} finally {
  await browser.close();
  await demo.stop();
  rmSync(frames, { recursive: true, force: true });
}
