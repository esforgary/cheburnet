(() => {
  'use strict';
  const products = window.MARKET_PRODUCTS;
  const grid = document.getElementById('product-grid');
  const search = document.getElementById('search-input');
  const form = document.getElementById('search-form');
  const dialog = document.getElementById('product-dialog');
  const order = document.getElementById('order-button');
  const orderStatus = document.getElementById('order-status');
  const mapDialog = document.getElementById('map-dialog');
  const mapStage = document.getElementById('map-stage');
  const mapCross = document.getElementById('map-cross');
  const mapPlace = document.getElementById('map-place');
  const mapActions = document.getElementById('map-actions');
  let opener;
  let featuredIndex = -1;
  let promotionTimer;
  let selectedMapPoint;
  const currencies = ['руб.', 'грн', '$'];

  const imageUrl = (product) => `assets/MARKET/${encodeURIComponent(product.file)}`;
  const priceText = (product) => {
    if (!product.currency) product.currency = currencies[Math.floor(Math.random() * currencies.length)];
    return `${product.price.toLocaleString('ru-RU')} ${product.currency}`;
  };
  const normalize = (text) => text.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').trim();

  function openProduct(product, trigger) {
    opener = trigger;
    document.getElementById('product-title').textContent = product.name;
    document.getElementById('product-description').textContent = product.description;
    document.getElementById('product-price').textContent = priceText(product);
    const image = document.getElementById('product-image');
    image.src = imageUrl(product);
    image.alt = product.name;
    order.disabled = false;
    order.textContent = 'Заказать';
    orderStatus.textContent = '';
    dialog.showModal();
    document.getElementById('close-product').focus();
  }

  function renderProducts() {
    const query = normalize(search.value);
    const matches = products.filter((product) => normalize(product.name).includes(query));
    const cards = matches.map((product) => {
      const card = document.createElement('article');
      card.className = 'product-card';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'product-open';
      button.setAttribute('aria-label', `Открыть товар: ${product.name}`);
      const image = document.createElement('img');
      image.src = imageUrl(product);
      image.alt = '';
      image.loading = 'lazy';
      image.width = 300;
      image.height = 300;
      const title = document.createElement('span');
      title.className = 'product-name';
      title.textContent = product.name;
      title.title = product.name;
      const price = document.createElement('span');
      price.className = 'product-price price';
      price.textContent = priceText(product);
      const hint = document.createElement('span');
      hint.className = 'product-hint';
      hint.textContent = 'Подробнее о товаре →';
      button.append(image, title, price, hint);
      button.addEventListener('click', () => openProduct(product, button));
      card.append(button);
      return card;
    });
    grid.replaceChildren(...cards);
    document.getElementById('product-count').textContent = `Товаров: ${matches.length}`;
    document.getElementById('no-results').hidden = matches.length > 0;
  }

  function changePromotion() {
    if (!products.length) return;
    if (featuredIndex < 0) featuredIndex = Math.floor(Math.random() * products.length);
    else if (products.length > 1) {
      featuredIndex = (featuredIndex + 1 + Math.floor(Math.random() * (products.length - 1))) % products.length;
    }
    const featured = products[featuredIndex];
    document.getElementById('promotion-title').textContent = featured.name;
    document.getElementById('promotion-description').textContent = featured.description;
    document.getElementById('promotion-price').textContent = priceText(featured);
    const image = document.getElementById('promotion-image');
    image.src = imageUrl(featured);
    image.alt = featured.name;
  }

  for (const id of ['promotion-open', 'promotion-picture']) {
    const button = document.getElementById(id);
    button.addEventListener('click', () => {
      if (featuredIndex >= 0) openProduct(products[featuredIndex], button);
    });
  }
  function startPromotion() {
    clearInterval(promotionTimer);
    if (products.length < 2) return;
    promotionTimer = setInterval(() => {
      if (!document.hidden && !dialog.open) changePromotion();
    }, 5000);
  }
  window.addEventListener('pagehide', () => clearInterval(promotionTimer));
  window.addEventListener('pageshow', startPromotion);

  search.addEventListener('input', renderProducts);
  form.addEventListener('submit', (event) => { event.preventDefault(); renderProducts(); });
  form.addEventListener('reset', () => { search.value = ''; renderProducts(); });
  document.getElementById('close-product').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    const box = dialog.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    if (event.target === dialog && outside) dialog.close();
  });
  dialog.addEventListener('close', () => opener?.focus());
  function resetMap() {
    mapCross.hidden = true;
    mapPlace.hidden = true;
    mapActions.hidden = true;
    mapStage.classList.remove('is-confirmed');
    selectedMapPoint = undefined;
  }

  function closeMap() {
    mapDialog.close();
    resetMap();
  }

  order.addEventListener('click', () => {
    dialog.close();
    resetMap();
    mapDialog.showModal();
  });
  mapStage.addEventListener('click', (event) => {
    if (mapStage.classList.contains('is-confirmed')) return;
    const box = mapStage.getBoundingClientRect();
    const x = Math.max(0, Math.min(box.width, event.clientX - box.left));
    const y = Math.max(0, Math.min(box.height, event.clientY - box.top));
    selectedMapPoint = { x, y };
    mapStage.style.setProperty('--point-x', `${x}px`);
    mapStage.style.setProperty('--point-y', `${y}px`);
    mapCross.hidden = false;
    mapPlace.hidden = true;
    mapActions.hidden = false;
  });
  document.getElementById('confirm-place').addEventListener('click', () => {
    mapPlace.hidden = false;
    const x = Math.max(0, Math.min(selectedMapPoint.x, mapStage.clientWidth - mapPlace.offsetWidth));
    const y = Math.max(0, Math.min(selectedMapPoint.y, mapStage.clientHeight - mapPlace.offsetHeight));
    mapStage.style.setProperty('--point-x', `${x}px`);
    mapStage.style.setProperty('--point-y', `${y}px`);
    mapActions.hidden = true;
    mapStage.classList.add('is-confirmed');
  });
  document.getElementById('cancel-place').addEventListener('click', closeMap);
  document.getElementById('close-map').addEventListener('click', closeMap);
  mapDialog.addEventListener('close', resetMap);
  renderProducts();
  changePromotion();
  startPromotion();
})();
