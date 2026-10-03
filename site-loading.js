(() => {
  'use strict';

  const root = document.documentElement;
  const viewSelector = '[data-loading-page]';
  root.classList.add('site-loading-initial', 'site-is-loading');
  let overlay;
  let timer;
  let active = true;
  let away = false;
  let resolveReady;
  let ready = new Promise((resolve) => { resolveReady = resolve; });

  function finish() {
    clearTimeout(timer);
    active = false;
    overlay?.close();
    root.classList.remove('site-loading-initial', 'site-is-loading');
    root.removeAttribute('aria-busy');
    resolveReady();
  }

  function show() {
    if (away) return Promise.resolve();
    if (!overlay) return ready;
    if (overlay.open) return ready;
    if (!active) {
      active = true;
      ready = new Promise((resolve) => { resolveReady = resolve; });
    }
    const duration = 500 + Math.floor(Math.random() * 501);
    root.classList.add('site-is-loading');
    root.setAttribute('aria-busy', 'true');
    overlay.dataset.duration = String(duration);
    overlay.showModal();
    root.classList.remove('site-loading-initial');
    timer = setTimeout(finish, duration);
    return ready;
  }

  window.SiteLoading = Object.freeze({ show, ready: () => ready });

  function init() {
    overlay = document.createElement('dialog');
    overlay.id = 'site-loading';
    overlay.setAttribute('aria-label', 'Загрузка');
    overlay.tabIndex = -1;
    const spinner = document.createElement('span');
    spinner.className = 'site-loading-spinner';
    spinner.setAttribute('aria-hidden', 'true');
    overlay.append(spinner);
    overlay.addEventListener('cancel', (event) => event.preventDefault());
    overlay.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') event.preventDefault();
      event.stopPropagation();
    });
    document.body.append(overlay);
    show();

    const observer = new MutationObserver((records) => {
      if (away) return;
      const changed = records.some((record) => {
        if (overlay.contains(record.target)) return false;
        if (record.type === 'attributes') {
          return record.target.matches(viewSelector)
            && record.oldValue !== record.target.getAttribute(record.attributeName);
        }
        return [...record.addedNodes, ...record.removedNodes].some((node) =>
          node instanceof Element && node !== overlay
          && (node.matches(viewSelector) || node.querySelector(viewSelector)));
      });
      if (changed) show();
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['hidden'],
    });
  }

  document.addEventListener('DOMContentLoaded', init, { once: true });
  window.addEventListener('pagehide', () => { away = true; finish(); });
  window.addEventListener('pageshow', (event) => {
    away = false;
    if (event.persisted) show();
  });
})();
