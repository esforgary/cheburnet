(() => {
  'use strict';

  const key = 'error488Refreshes';
  const navigation = performance.getEntriesByType('navigation')[0];
  const isReload = navigation && navigation.type === 'reload';
  let refreshes = Number(sessionStorage.getItem(key) || '0');

  if (isReload) {
    refreshes += 1;
    sessionStorage.setItem(key, refreshes.toString());
  } else if (!sessionStorage.getItem(key)) {
    sessionStorage.setItem(key, '0');
  }

  function finishLoading() {
    if (refreshes >= 5) {
      location.replace('https://dalink.to/esf0rgary');
    }
  }

  if (refreshes >= 5) window.SiteLoading.ready().then(finishLoading);
})();
