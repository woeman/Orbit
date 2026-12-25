// What the phone app adds to the web game. It runs before the game does, and
// does nothing in a normal browser.
(() => {
  const C = window.Capacitor, native = !!(C && C.isNativePlatform && C.isNativePlatform());
  const P = native ? C.Plugins : {};
  const quiet = p => { if (p && p.catch) p.catch(() => {}); };
  window.orbitShell = { native, privacy: () => privacy() };

  // Saves. Phones may clear a web view's storage when space is short, so a copy
  // lives with the app and is put back if the game's own has gone.
  const PRE = 'orbit-', KEY = 'orbit-saves';
  const mine = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PRE)) o[k] = localStorage.getItem(k); } return o; };
  if (P.Preferences) {
    let last = '';
    const keep = () => { const v = JSON.stringify(mine()); if (v !== last && v !== '{}') { last = v; quiet(P.Preferences.set({ key: KEY, value: v })); } };
    const start = () => { setInterval(keep, 15000); document.addEventListener('visibilitychange', keep); };
    if (Object.keys(mine()).length) start();
    else P.Preferences.get({ key: KEY }).then(({ value }) => {
      if (!value) return start();
      for (const [k, v] of Object.entries(JSON.parse(value))) localStorage.setItem(k, v);
      location.reload(); // the game reads its settings once, as it starts
    }).catch(start);
  }

  // Taps in the hand. iPhones have no navigator.vibrate, so the game's calls go to the phone's own.
  if (P.Haptics) {
    const buzz = ms => { const list = [].concat(ms); if (!list.length || !list[0]) return true;
      const style = Math.max(...list) >= 100 ? 'HEAVY' : Math.max(...list) >= 45 ? 'MEDIUM' : 'LIGHT';
      let at = 0; list.forEach((n, i) => { if (i % 2 === 0) setTimeout(() => quiet(P.Haptics.impact({ style })), at); at += n; }); return true; };
    try { Object.defineProperty(navigator, 'vibrate', { value: buzz, configurable: true }); } catch { /* keep the browser's */ }
  }
  // An address inside the app opens nothing on a friend's phone, so only the fleet code itself is offered.
  if (native) document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#rvLink{display:none!important}'; document.head.append(s); });
  if (P.StatusBar) quiet(P.StatusBar.hide());

  // Android's back button closes what is open, then asks for the menu. On the title it leaves.
  if (P.App) P.App.addListener('backButton', () => {
    const $ = id => document.getElementById(id), open = id => $(id) && $(id).classList.contains('open');
    if ($('orbit-privacy')) return $('orbit-privacy').remove();
    if (open('sheet') && $('shClose')) return $('shClose').click();
    const modal = $('modal');
    if (open('modal')) {
      if (modal.classList.contains('title-mode')) return quiet(P.App.minimizeApp());
      const back = $('sBack') || $('mResume') || $('hBack') || $('rvBack') || $('rvRes'); if (back) back.click();
      return; // a choice that has to be made stays up
    }
    if (open('war')) return $('wBack') && $('wBack').click(); // the campaign's maps
    const menu = [$('fightMenuBtn'), $('menuBtn')].find(b => b && b.getClientRects().length); if (menu) menu.click();
  });

  // The stores want the privacy policy inside the app. It sits at the foot of Settings.
  const POLICY = /*PRIVACY*/;
  function privacy() {
    const d = document.createElement('div'); d.id = 'orbit-privacy';
    d.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#111514;color:#d4d0bf;overflow:auto;padding:calc(env(safe-area-inset-top,0px) + 20px) 22px calc(env(safe-area-inset-bottom,0px) + 28px);font:15px/1.55 OrbitSans,sans-serif';
    d.innerHTML = '<button style="position:sticky;top:0;float:right;min-width:44px;min-height:44px" aria-label="Close">✕</button>' + POLICY;
    d.querySelector('button').onclick = () => d.remove(); document.body.append(d);
  }
  document.addEventListener('DOMContentLoaded', () => {
    const box = document.getElementById('modalBox'); if (!box) return;
    new MutationObserver(() => {
      const done = document.getElementById('sBack'); if (!done || document.getElementById('sPrivacy')) return;
      const b = document.createElement('button'); b.id = 'sPrivacy'; b.innerHTML = '<b>Privacy</b>'; b.onclick = privacy; done.before(b);
    }).observe(box, { childList: true, subtree: true });
  });
})();
