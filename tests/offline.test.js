// Opening the game without a connection. Runs the real worker (sw.js) and the real page side (js/offline.js) against a
// stubbed network, cache and page.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { keepOffline } from '../js/offline.js';

const HOME = 'https://porch.example/birds/', FILES = ['js/main.js', 'js/screens/porch.js', 'styles/base.css'].map(f => HOME + f);
const settle = () => new Promise(r => setTimeout(r, 5));

/** A browser with nothing kept yet. `net.answer(url)` is what the server says; it throws when there is no connection. */
function browser() {
  const kept = new Map(), on = {}, net = { answer: url => new Response('now ' + url) };
  const key = r => new URL(r.url || r, HOME).href;
  const cache = { put: async (r, res) => { kept.set(key(r), res); }, match: async r => kept.get(key(r))?.clone() };
  const online = async r => net.answer(key(r));
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), {
    self: { addEventListener(type, fn) { on[type] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, match: cache.match }, location: new URL(HOME), fetch: online, URL,
  });
  /** What the page gets for a file once the worker is in charge. */
  const get = async url => { let res; on.fetch({ request: { method: 'GET', url }, respondWith(p) { res = p; }, waitUntil() {} }); res = await res; await settle(); return res; };
  return { net, get };
}
const offline = () => { throw new TypeError('no connection'); };

test('after one visit the game opens without a connection', async () => {
  const { net, get } = browser();
  let took;   // the worker takes charge after the page has loaded its files
  const worker = { controller: null, addEventListener(type, fn) { if (type === 'controllerchange') took = fn; }, register: async () => {} };
  const page = { navigator: { serviceWorker: worker }, location: new URL(HOME), fetch: get, performance: { now: () => 0, getEntriesByType: () => [...FILES, 'https://elsewhere.example/x.js'].map(name => ({ name })) } };
  const before = Object.keys(page).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  for (const k of Object.keys(page)) Object.defineProperty(globalThis, k, { value: page[k], configurable: true, writable: true });
  try { keepOffline(Promise.resolve()); worker.controller = {}; await took?.(); await settle(); await settle(); }
  finally { for (const [k, d] of before) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
  net.answer = offline;
  for (const url of [HOME, HOME + 'index.html', ...FILES]) assert.equal(await (await get(url))?.text(), 'now ' + url);
});

test('an error answer from the server does not replace a kept file', async () => {
  const { net, get } = browser(), [file] = FILES;
  await get(file);
  for (const status of [404, 500]) {
    net.answer = () => new Response('sorry', { status });
    assert.equal((await get(file)).status, status, 'online, the page sees what the server says');
    net.answer = offline;
    assert.equal(await (await get(file)).text(), 'now ' + file, `after a ${status}`);
  }
});
