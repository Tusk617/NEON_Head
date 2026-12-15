/* Save/load adapter. This is the only file that knows where progress is kept.
   It uses localStorage in the browser. For the mobile app, swap the bodies of these three
   functions for Capacitor Preferences (or the native equivalent): the methods are already
   async, so nothing else in the game needs to change. */
const Storage = (() => {
  const KEY = "neonhead.save.v1";
  return {
    async load() {
      try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; }
    },
    async save(state) {
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode / quota: play on unsaved */ }
    },
    async clear() {
      try { localStorage.removeItem(KEY); } catch {}
    }
  };
})();
