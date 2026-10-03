(() => {
  'use strict';

  const assetRoot = 'assets/games/ruscraft/';
  const symbols = [
    { id: 'grass', name: 'Трава', weight: 22 },
    { id: 'stone', name: 'Камень', weight: 22 },
    { id: 'seno', name: 'Сено', weight: 22 },
    { id: 'wood', name: 'Дерево', weight: 22 },
    { id: 'herobrine', name: 'Херобрин', weight: 4 },
    { id: 'jinny', name: 'Джинни', weight: 4 },
    { id: 'lololowka', name: 'Лололошка', weight: 4 },
  ];
  const launch = document.getElementById('launch-slot');
  const dialog = document.getElementById('slot-dialog');
  const closeButton = document.getElementById('close-slot');
  const spinButton = document.getElementById('spin-button');
  const status = document.getElementById('spin-status');
  const count = document.getElementById('spin-count');
  const balanceValue = document.getElementById('balance-value');
  const reward = document.getElementById('reward-dialog');
  const closeReward = document.getElementById('close-reward');
  const splashBefore = document.getElementById('splash-before');
  const splashAfter = document.getElementById('splash-after');
  const reels = [...document.querySelectorAll('.reel')];
  const spinCost = 500;
  const animations = new Set();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let completedSpins = 0;
  let balance = 1488;
  let spinning = false;
  let generation = 0;
  let rewardTimeout = null;
  let settledSymbols = [
    [symbols[1], symbols[0], symbols[2]],
    [symbols[2], symbols[1], symbols[3]],
    [symbols[0], symbols[3], symbols[1]],
    [symbols[3], symbols[2], symbols[0]],
    [symbols[2], symbols[0], symbols[3]],
  ];

  // На каждый обычный символ приходится 22%, на каждого персонажа — 4%.
  function randomSymbol() {
    let value = Math.random() * 100;
    for (const symbol of symbols) {
      if (value < symbol.weight) return symbol;
      value -= symbol.weight;
    }
    return symbols[symbols.length - 1];
  }

  function symbolElement(symbol) {
    const cell = document.createElement('div');
    cell.className = 'reel-symbol';
    cell.dataset.symbol = symbol.id;
    const image = document.createElement('img');
    image.src = `${assetRoot}${symbol.id}.png`;
    image.alt = symbol.name;
    image.draggable = false;
    const label = document.createElement('span');
    label.className = 'symbol-name';
    label.textContent = symbol.name;
    cell.append(image, label);
    return cell;
  }

  function renderSettledSymbols() {
    reels.forEach((reel, index) => {
      reel.querySelector('.reel-strip').replaceChildren(...settledSymbols[index].map(symbolElement));
    });
  }

  function updateControls() {
    count.textContent = String(completedSpins);
    balanceValue.textContent = `${balance} ₽`;
    balanceValue.dataset.negative = String(balance < 0);
    spinButton.disabled = spinning || completedSpins >= 4;
    spinButton.textContent = completedSpins >= 4 ? 'Победа!' : spinning ? 'Вращение…' : 'Крутить';
  }

  function restoreStatus() {
    status.textContent = completedSpins >= 4 ? 'Три Херобрина. Награда ваша!' : completedSpins ? 'Крутите ещё — удача рядом.' : 'Нажмите «Крутить», чтобы испытать удачу.';
  }

  function cancelSpin() {
    generation += 1;
    clearTimeout(rewardTimeout);
    rewardTimeout = null;
    for (const animation of animations) animation.cancel();
    animations.clear();
    // Незавершённое вращение не расходует ни спин, ни его стоимость.
    if (spinning) balance += spinCost;
    spinning = false;
    dialog.classList.remove('is-spinning');
    renderSettledSymbols();
    updateControls();
    restoreStatus();
  }

  function showReward() {
    rewardTimeout = null;
    if (completedSpins === 4 && dialog.open && !reward.open) {
      reward.showModal();
      splashBefore.hidden = true;
      splashAfter.hidden = false;
      closeReward.focus({ preventScroll: true });
    }
  }

  async function animateReel(reel, index, result, currentGeneration) {
    const strip = reel.querySelector('.reel-strip');
    const cells = settledSymbols[index].map(symbolElement);
    const turns = reducedMotion.matches ? 2 : 15 + index * 4;
    for (let i = 0; i < turns; i += 1) cells.push(symbolElement(randomSymbol()));
    cells.push(...result.map(symbolElement));
    strip.replaceChildren(...cells);
    // Проценты считаются от всей ленты и сохраняют точность при изменении окна.
    const offset = (cells.length - 3) / cells.length * 100;
    const animation = strip.animate([
      { transform: 'translateY(0)' },
      { transform: `translateY(-${offset}%)` },
    ], {
      duration: reducedMotion.matches ? 120 + index * 50 : 1600 + index * 380,
      easing: 'cubic-bezier(.12, .7, .16, 1)',
      fill: 'forwards',
    });
    animations.add(animation);
    try {
      await animation.finished;
      if (currentGeneration === generation) strip.replaceChildren(...result.map(symbolElement));
    } catch {
      // Закрытие окна отменяет незавершённое вращение без расходования спина.
    } finally {
      animation.cancel();
      animations.delete(animation);
    }
  }

  async function spin() {
    if (!dialog.open || spinning || completedSpins >= 4) return;
    spinning = true;
    balance -= spinCost;
    const currentGeneration = ++generation;
    const result = reels.map((_, index) => [
      randomSymbol(),
      completedSpins === 3 && index >= 1 && index <= 3 ? symbols[4] : randomSymbol(),
      randomSymbol(),
    ]);
    dialog.classList.add('is-spinning');
    status.textContent = 'Барабаны вращаются…';
    updateControls();
    await Promise.all(reels.map((reel, index) => animateReel(reel, index, result[index], currentGeneration)));
    if (currentGeneration !== generation) return;

    settledSymbols = result;
    completedSpins += 1;
    spinning = false;
    dialog.classList.remove('is-spinning');
    updateControls();
    status.textContent = `В центре: ${result.map((column) => column[1].name).join(' · ')}`;
    if (completedSpins === 4) {
      dialog.classList.add('is-winning');
      status.textContent = 'Три Херобрина. Награда ваша!';
      rewardTimeout = setTimeout(showReward, reducedMotion.matches ? 100 : 650);
    }
  }

  function openSlot() {
    if (dialog.open) return;
    dialog.showModal();
    updateControls();
    restoreStatus();
    (completedSpins >= 4 ? closeButton : spinButton).focus({ preventScroll: true });
    if (completedSpins === 4) showReward();
  }

  function closeSlot() {
    cancelSpin();
    if (reward.open) reward.close();
    if (dialog.open) dialog.close();
    launch.focus({ preventScroll: true });
  }

  launch.addEventListener('click', openSlot);
  spinButton.addEventListener('click', spin);
  closeButton.addEventListener('click', closeSlot);
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeSlot(); });
  dialog.addEventListener('click', (event) => { if (event.target === dialog) closeSlot(); });
  closeReward.addEventListener('click', () => { reward.close(); closeButton.focus({ preventScroll: true }); });
  reward.addEventListener('click', (event) => { if (event.target === reward) reward.close(); });
  window.addEventListener('pagehide', closeSlot);

  renderSettledSymbols();
  updateControls();
  symbols.forEach((symbol) => { const image = new Image(); image.src = `${assetRoot}${symbol.id}.png`; });
})();
