(() => {
  const toggle = document.getElementById('menuToggle');
  const menu = document.getElementById('actionMenu');
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("gst-theme", theme); } catch(e) {}
    menu.querySelectorAll("[data-theme-choice]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.themeChoice === theme)));
  }
  applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  menu.querySelectorAll("[data-theme-choice]").forEach(b => b.addEventListener("click", () => applyTheme(b.dataset.themeChoice)));
  function setMenu(open, focus = false) {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close actions menu' : 'Open actions menu');
    toggle.textContent = open ? '×' : '☰';
    if (focus) (open ? menu.querySelector('button') : toggle).focus();
  }
  toggle.addEventListener('click', () => setMenu(menu.hidden, true));
  menu.addEventListener('click', e => { if (e.target.closest('button')) setMenu(false, true); });
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target) && !toggle.contains(e.target)) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setMenu(false, true); });
  window.showSavedInvoices = function () {
    const panel = document.getElementById('savedPanel');
    panel.open = true;
    panel.scrollIntoView({block:'start', behavior:'auto'});
    return loadList();
  };
})();
