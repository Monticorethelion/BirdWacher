// Opening the game without a connection: sw.js keeps every file the page asks for, once it is in charge of the page.

/** Start the worker. `loaded` settles when the page has all its files. */
export function keepOffline(loaded) {
  const worker = navigator.serviceWorker;
  // A first visit loads before the worker is there to see it: ask for the same files once more, so that they are kept.
  if (!worker.controller) worker.addEventListener('controllerchange', async () => {
    await loaded;
    const files = performance.getEntriesByType('resource').map(r => r.name).filter(url => url.startsWith(location.origin));
    for (const url of new Set([location.href, new URL('index.html', location.href).href, ...files])) fetch(url).catch(() => {});
  }, { once: true });
  worker.register('sw.js').catch(() => {});
}
