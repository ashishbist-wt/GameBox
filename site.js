// Runs first on every page: build.mjs puts it in the <head> of the hub and of each game.
(() => {
  // One address, so that saved scores and search ranking are not split between two.
  if (location.hostname === 'www.timepassbox.com') {
    location.replace(`https://timepassbox.com${location.pathname}${location.search}${location.hash}`);
    return;
  }

  // Silence a game while its tab is hidden or the phone is locked. Listening on window runs this
  // after the game's own listeners on document, which may play a sound as they pause.
  const contexts = [];
  const silenced = new Set();
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Original = window[name];
    if (!Original) continue;
    window[name] = class extends Original {
      constructor(...args) {
        super(...args);
        contexts.push(this);
      }
    };
  }
  window.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      for (const ctx of contexts) {
        if (ctx.state !== 'running') continue;
        silenced.add(ctx);
        ctx.suspend().catch(() => {});
      }
    } else {
      for (const ctx of silenced) ctx.resume().catch(() => {});
      silenced.clear();
    }
  });

  // Report crashes to the Worker, which writes them to its log. A few per page is enough.
  let left = 3;
  const report = (message, where) => {
    // Browsers hide the details of errors in other sites' scripts, such as extensions.
    if (!message || /^Script error\.?$/.test(message) || /-extension:/.test(where) || left-- <= 0) return;
    const body = { page: location.pathname, message: String(message).slice(0, 300), where: String(where).slice(0, 600) };
    navigator.sendBeacon?.('/api/error/', JSON.stringify(body));
  };
  window.addEventListener('error', (e) => {
    report(e.message, e.error?.stack || `${e.filename}:${e.lineno}:${e.colno}`);
  });
  window.addEventListener('unhandledrejection', (e) => {
    report(e.reason?.message || String(e.reason), e.reason?.stack || '');
  });
})();
