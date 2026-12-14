// Coalesce polling, focus and realtime events. A burst during a request causes
// at most one follow-up, so its last change is not lost. Hidden tabs stay idle.
export function backgroundRefresh(task, isVisible = () => document.visibilityState !== 'hidden', onError = console.error) {
  let running = false;
  let pending = false;
  let stopped = false;
  const refresh = async () => {
    if (stopped || !isVisible()) return;
    if (running) { pending = true; return; }
    running = true;
    try {
      do {
        pending = false;
        try { await task(); } catch (error) { onError(error); }
      } while (pending && !stopped && isVisible());
    } finally { running = false; }
  };
  return { refresh, stop: () => { stopped = true; pending = false; } };
}

// Returning to a tab can dispatch both visibilitychange and focus.
// Keep realtime and explicit refreshes independent of this short window.
export function refreshOnReturn(refresh) {
  let last = -Infinity;
  const resume = () => {
    if (document.visibilityState === "hidden") {
      last = -Infinity;
      return;
    }
    const now = performance.now();
    if (now - last < 250) return;
    last = now;
    void refresh();
  };
  window.addEventListener("focus", resume);
  document.addEventListener("visibilitychange", resume);
  return () => {
    window.removeEventListener("focus", resume);
    document.removeEventListener("visibilitychange", resume);
  };
}
