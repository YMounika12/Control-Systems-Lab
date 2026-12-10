/* Control Systems Lab - tab router (each tab is initialised the first time it is opened) */
(function () {
  'use strict';
  const CL = window.CL, nav = document.getElementById('tabs'), app = document.getElementById('app');
  const tabs = CL.tabs;
  tabs.forEach(t => {
    const btn = document.createElement('button');
    btn.textContent = t.label; btn.setAttribute('role', 'tab'); btn.dataset.id = t.id; btn.id = 'tab-' + t.id;
    btn.addEventListener('click', () => show(t.id));
    nav.appendChild(btn);
    const pane = document.createElement('section');
    pane.className = 'pane'; pane.id = 'pane-' + t.id; pane.setAttribute('role', 'tabpanel'); pane.setAttribute('aria-labelledby', 'tab-' + t.id);
    app.appendChild(pane);
  });
  function show(id) {
    const t = tabs.find(x => x.id === id) || tabs[0];
    tabs.forEach(x => {
      document.getElementById('pane-' + x.id).classList.toggle('active', x === t);
      document.getElementById('tab-' + x.id).setAttribute('aria-selected', x === t ? 'true' : 'false');
    });
    const pane = document.getElementById('pane-' + t.id);
    if (!t._ready) {
      t._ready = true;
      try { t.init(pane); } catch (e) { console.error(e); pane.innerHTML = '<div class="card"><h3>Something went wrong</h3><pre class="block">' + String(e && e.stack || e).replace(/</g, '&lt;') + '</pre></div>'; }
    }
    if (location.hash !== '#' + t.id) history.replaceState(null, '', '#' + t.id);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));
  show(location.hash.slice(1) || tabs[0].id);
})();
