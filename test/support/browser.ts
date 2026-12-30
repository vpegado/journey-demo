// A journey instance as the browser's htmx drives it, for the end-to-end tests.
import assert from 'node:assert/strict';

/** One instance as a browser sees it: its URL, the step on screen and its ETag. */
export async function begin(base: string, journey: string, lang = 'en') {
  const res = await fetch(`${base}/journeys/${journey}/instances`, { method: 'POST', redirect: 'manual', headers: { 'Accept-Language': lang } });
  assert.equal(res.status, 303);
  const url = new URL(res.headers.get('location')!, base).href;
  const page = await (await fetch(url, { headers: { 'Accept-Language': lang } })).text();
  const step = { url, html: page, etag: etagOf(page), lang };
  return {
    step,
    state: () => /data-state="([^"]*)"/.exec(step.html)?.[1],
    async send(event: string, values: Record<string, string> = {}) {
      const href = actionsOf(step.html)[event];
      assert.ok(href, `the step offers ${event}`);
      const res = await fetch(new URL(href, base), {
        method: 'POST',
        headers: { 'HX-Request': 'true', 'Content-Type': 'application/json', 'If-Match': step.etag, 'Accept-Language': lang },
        body: JSON.stringify(values),
      });
      assert.equal(res.status, 200);
      step.html = await res.text();
      step.etag = etagOf(step.html);
      return step.html;
    },
  };
}

const etagOf = (html: string) => /data-etag="([^"]*)"/.exec(html)![1]!.replaceAll('&quot;', '"');

/** The URL of each action the step offers, where the renderer's journey.js posts it. */
const actionsOf = (html: string): Record<string, string> => JSON.parse(/data-actions="([^"]*)"/.exec(html)![1]!.replaceAll('&quot;', '"'));
