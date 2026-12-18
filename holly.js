(() => {
  'use strict';

  const redeem = document.querySelector('.faith-actions > .redeem');
  const passButton = document.getElementById('pass-button');
  const modal = document.getElementById('activity-modal');
  const scenes = document.getElementById('journey-scenes');
  const donation = document.getElementById('donation-scene');
  const lamps = document.getElementById('lamps-scene');
  const cards = document.getElementById('cards-scene');
  const money = document.getElementById('money-piece');
  const trash = document.getElementById('trash-target');
  const blessing = document.getElementById('blessing');
  const success = document.getElementById('success-dialog');
  const successTitle = document.getElementById('success-title');
  const completionMessage = document.getElementById('completion-message');
  const next = document.getElementById('continue-activity');
  const progress = document.querySelector('.faith-progress');
  const fill = document.querySelector('.faith-fill');
  const value = document.querySelector('.faith-value');
  const effects = document.getElementById('faith-effects');
  const rewardAnimations = new Set();
  const timers = new Set();
  const activeLamps = new Map();
  const lampButtons = [];
  const cardButtons = [];
  let stage = 0;
  let lampPoints = 0;
  let donationDone = false;
  let cardsReady = false;
  let cardChosen = false;
  let drag = null;
  let moneyX = 74.2;
  let moneyY = 75.6;
  let run = 0;

  function later(callback, delay) {
    const id = setTimeout(() => { timers.delete(id); callback(); }, delay);
    timers.add(id);
    return id;
  }

  function cancel(id) { clearTimeout(id); timers.delete(id); }

  function stopTimers() {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    activeLamps.clear();
    for (const button of lampButtons) { button.classList.remove('lit'); button.disabled = true; }
  }

  function setProgress(percent) {
    passButton.hidden = percent !== 99;
    progress.setAttribute('aria-valuenow', String(percent));
    fill.style.width = `${percent}%`;
    value.textContent = `${percent}%`;
  }

  function trackEffect(animation, cleanup) {
    rewardAnimations.add(animation);
    animation.finished.then(() => {
      rewardAnimations.delete(animation);
      cleanup?.(true);
    }, () => {
      rewardAnimations.delete(animation);
      cleanup?.(false);
    });
  }

  function clearEffects() {
    for (const animation of rewardAnimations) animation.cancel();
    rewardAnimations.clear();
    effects.replaceChildren();
  }

  function rewardProgress(percent, source) {
    const previous = Number(progress.getAttribute('aria-valuenow'));
    setProgress(percent);
    const origin = source.getBoundingClientRect();
    const target = progress.getBoundingClientRect();
    const count = percent - previous >= 33 ? 14 : 6;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (let index = 0; index < count; index++) {
      const star = document.createElement('span');
      star.className = 'faith-star';
      star.textContent = '★';
      const x = origin.left + origin.width / 2 + (Math.random() - .5) * 18;
      const y = origin.top + origin.height / 2 + (Math.random() - .5) * 18;
      const dx = target.left + 10 + (target.width - 20) * percent / 100 - x;
      const dy = target.top + target.height / 2 - y;
      star.style.left = `${x}px`;
      star.style.top = `${y}px`;
      star.style.fontSize = `${12 + Math.random() * 11}px`;
      effects.append(star);
      const transform = (tx, ty, scale, angle) => `translate(-50%, -50%) translate3d(${tx}px, ${ty}px, 0) rotate(${angle}deg) scale(${scale})`;
      const curve = reducedMotion ? 0 : (Math.random() - .5) * 100;
      const animation = star.animate([
        { transform: transform(0, 0, .4, 0), opacity: 0, offset: 0 },
        { transform: transform(dx * .12 + curve, dy * .12 - 30, 1.15, 35), opacity: 1, offset: .18 },
        { transform: transform(dx * .65 + curve, dy * .65 - 55, 1, 160), opacity: 1, offset: .65 },
        { transform: transform(dx, dy, .2, 300), opacity: 0, offset: 1 },
      ], { duration: reducedMotion ? 180 : 850 + Math.random() * 180, delay: reducedMotion ? 0 : index * 28, easing: 'ease-in-out', fill: 'both' });
      trackEffect(animation, (arrived) => {
        star.remove();
        if (!arrived || index !== count - 1 || modal.hidden) return;
        trackEffect(progress.animate([
          { boxShadow: 'inset 0 2px 5px #38637b30, 0 0 0 #ffe76a' },
          { boxShadow: 'inset 0 0 16px #fff6b3, 0 0 22px #ffe76a', offset: .35 },
          { boxShadow: 'inset 0 2px 5px #38637b30, 0 0 0 #ffe76a' },
        ], { duration: 500, easing: 'ease-out' }));
      });
    }
  }

  function setMoneyPosition(x, y) {
    moneyX = Math.max(0, Math.min(100, x));
    moneyY = Math.max(0, Math.min(100, y));
    money.style.left = `${moneyX}%`;
    money.style.top = `${moneyY}%`;
  }

  function isOverTrash(x, y) {
    const box = trash.getBoundingClientRect();
    return x >= box.left - 5 && x <= box.right + 5 && y >= box.top - 5 && y <= box.bottom + 5;
  }

  function showSuccess() {
    scenes.inert = true;
    success.hidden = false;
    next.focus();
  }

  function showCompletion() {
    success.classList.add('completion');
    successTitle.hidden = true;
    completionMessage.hidden = false;
    success.setAttribute('aria-labelledby', 'completion-message');
    next.textContent = 'закрыть';
    showSuccess();
  }

  function completeDonation() {
    if (stage !== 1 || donationDone) return;
    donationDone = true;
    rewardProgress(33, money);
    money.hidden = true;
    trash.classList.remove('drop-hover');
    blessing.style.left = `${moneyX}%`;
    blessing.style.top = `${moneyY}%`;
    blessing.hidden = false;
    later(showSuccess, 800);
  }

  money.addEventListener('pointerdown', (event) => {
    if (stage !== 1 || donationDone || event.button !== 0) return;
    event.preventDefault();
    const box = money.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX - (box.left + box.width / 2), y: event.clientY - (box.top + box.height / 2) };
    money.setPointerCapture(event.pointerId);
    money.classList.add('dragging');
  });

  money.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const box = donation.getBoundingClientRect();
    setMoneyPosition((event.clientX - drag.x - box.left) / box.width * 100, (event.clientY - drag.y - box.top) / box.height * 100);
    trash.classList.toggle('drop-hover', isOverTrash(event.clientX, event.clientY));
  });

  function releaseMoney(event, cancelled = false) {
    if (!drag || drag.id !== event.pointerId) return;
    drag = null;
    if (money.hasPointerCapture(event.pointerId)) money.releasePointerCapture(event.pointerId);
    money.classList.remove('dragging');
    trash.classList.remove('drop-hover');
    if (!cancelled && isOverTrash(event.clientX, event.clientY)) completeDonation();
    else setMoneyPosition(74.2, 75.6);
  }

  money.addEventListener('pointerup', (event) => releaseMoney(event));
  money.addEventListener('pointercancel', (event) => releaseMoney(event, true));
  money.addEventListener('lostpointercapture', () => {
    if (!drag) return;
    drag = null;
    money.classList.remove('dragging');
    trash.classList.remove('drop-hover');
    setMoneyPosition(74.2, 75.6);
  });
  money.addEventListener('keydown', (event) => {
    if (stage !== 1 || donationDone) return;
    const steps = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };
    if (steps[event.key]) {
      event.preventDefault();
      setMoneyPosition(moneyX + steps[event.key][0], moneyY + steps[event.key][1]);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const box = money.getBoundingClientRect();
      if (isOverTrash(box.left + box.width / 2, box.top + box.height / 2)) completeDonation();
    }
  });

  const colors = [
    { name: 'синяя', color: '#178fff' },
    { name: 'зелёная', color: '#21dd60' },
    { name: 'красная', color: '#ff3434' },
  ];

  function desiredLampCount() { return lampPoints < 12 ? 1 : lampPoints < 24 ? 2 : 3; }

  function extinguish(button) {
    cancel(activeLamps.get(button));
    activeLamps.delete(button);
    button.classList.remove('lit');
    button.disabled = true;
    button.setAttribute('aria-label', `Кнопка ${button.dataset.number}`);
  }

  function lightLamp() {
    if (stage !== 2 || lampPoints >= 33 || activeLamps.size >= desiredLampCount()) return;
    const available = lampButtons.filter((button) => !activeLamps.has(button));
    const button = available[Math.floor(Math.random() * available.length)];
    const color = colors[Math.floor(Math.random() * colors.length)];
    button.style.setProperty('--lamp-color', color.color);
    button.dataset.color = color.name;
    button.setAttribute('aria-label', `Кнопка ${button.dataset.number} — ${color.name}, горит`);
    button.classList.add('lit');
    button.disabled = false;
    const id = later(() => {
      extinguish(button);
      later(replenishLamps, Math.random() * 500);
    }, 2000 + Math.random() * 2000);
    activeLamps.set(button, id);
  }

  function replenishLamps() {
    if (stage !== 2 || lampPoints >= 33) return;
    while (activeLamps.size < desiredLampCount()) lightLamp();
  }

  function addLamp(x, y, width, height) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lamp';
    button.dataset.number = String(lampButtons.length + 1);
    button.setAttribute('aria-label', `Кнопка ${button.dataset.number}`);
    button.disabled = true;
    Object.assign(button.style, { left: `${x / 1920 * 100}%`, top: `${y / 1080 * 100}%`, width: `${width / 1920 * 100}%`, height: `${height / 1080 * 100}%` });
    button.addEventListener('click', () => {
      if (stage !== 2 || !activeLamps.has(button) || lampPoints >= 33) return;
      extinguish(button);
      lampPoints = Math.min(33, lampPoints + 3);
      rewardProgress(33 + lampPoints, button);
      if (lampPoints === 33) {
        stopTimers();
        later(showSuccess, 300);
      } else later(replenishLamps, Math.random() * 500);
    });
    lampButtons.push(button);
    document.getElementById('lamp-buttons').append(button);
  }

  const leftRows = [[1028, 480], [1026, 518], [1024, 552], [1022, 588], [1020, 623], [1017, 661], [1015, 698], [1012, 736], [1009, 777]];
  const rightRows = [[1410, 474], [1412, 512], [1414, 548], [1416, 584], [1418, 621], [1420, 657], [1422, 694], [1425, 733], [1427, 772]];
  leftRows.forEach(([x, y], row) => addLamp(x, y, 59 + row / 2, row === 8 ? 32 : 27));
  rightRows.forEach(([x, y], row) => addLamp(x, y, 59 + row / 2, 28));
  [[1052, 403, 23, 22], [1027, 437, 24, 23], [1072, 438, 24, 23], [1423, 398, 24, 23], [1401, 431, 24, 23], [1445, 430, 24, 23]].forEach((rect) => addLamp(...rect));

  for (let index = 0; index < 6; index++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'prayer-card';
    button.disabled = true;
    button.setAttribute('aria-label', `Выбрать карточку ${index + 1}`);
    const turn = document.createElement('span');
    turn.className = 'card-turn';
    for (const [className, file] of [['card-front', `3-${index + 1}.png`], ['card-back', 'rubaha.png']]) {
      const image = document.createElement('img');
      image.className = `card-face ${className}`;
      image.src = `assets/HOLLY/3/${file}`;
      image.alt = '';
      image.draggable = false;
      turn.append(image);
    }
    button.append(turn);
    button.addEventListener('click', () => {
      if (stage !== 3 || !cardsReady || cardChosen) return;
      cardChosen = true;
      for (const card of cardButtons) card.disabled = true;
      button.classList.add('selected');
      later(() => {
        rewardProgress(99, button);
        later(showCompletion, 1400);
      }, 650);
    });
    cardButtons.push(button);
    document.getElementById('card-grid').append(button);
  }

  async function startStage(number) {
    stopTimers();
    stage = number;
    scenes.inert = false;
    donation.hidden = number !== 1;
    lamps.hidden = number !== 2;
    cards.hidden = number !== 3;
    const currentRun = run;
    if (number === 1) {
      donationDone = false;
      money.hidden = false;
      blessing.hidden = true;
      setMoneyPosition(74.2, 75.6);
      money.focus();
    } else if (number === 2) {
      lampPoints = 0;
      await lamps.querySelector('.scene-image').decode().catch(() => {});
      if (currentRun === run && stage === 2) replenishLamps();
    } else {
      cardsReady = false;
      cardChosen = false;
      cards.classList.remove('cards-flipped', 'cards-spread', 'cards-shuffling');
      for (const card of cardButtons) { card.disabled = true; card.classList.remove('selected'); }
      const shuffledCards = [...cardButtons];
      for (let index = shuffledCards.length - 1; index > 0; index--) {
        const other = Math.floor(Math.random() * (index + 1));
        [shuffledCards[index], shuffledCards[other]] = [shuffledCards[other], shuffledCards[index]];
      }
      shuffledCards.forEach((card, index) => {
        card.style.setProperty('--card-x', `${30 + index % 3 * 20}%`);
        card.style.setProperty('--card-y', `${index < 3 ? 30 : 70}%`);
        card.style.setProperty('--shuffle-x', `${index % 2 ? -105 : 105}%`);
        card.style.setProperty('--shuffle-y', `${(index % 3 - 1) * 15}%`);
        card.style.setProperty('--shuffle-angle', `${(index % 2 ? -1 : 1) * (8 + index * 2)}deg`);
        card.style.setProperty('--shuffle-delay', `${index * 60}ms`);
        card.style.setProperty('--shuffle-front', 6 - index);
        card.style.setProperty('--shuffle-back', index + 1);
        document.getElementById('card-grid').append(card);
      });
      await Promise.all([...cards.querySelectorAll('img')].map((image) => image.decode().catch(() => {})));
      if (currentRun !== run || stage !== 3) return;
      later(() => cards.classList.add('cards-flipped'), 1000);
      later(() => cards.classList.add('cards-shuffling'), 1700);
      later(() => {
        cards.classList.remove('cards-shuffling');
        cards.classList.add('cards-spread');
      }, 3400);
      later(() => {
        cardsReady = true;
        for (const card of cardButtons) card.disabled = false;
        shuffledCards[0].focus();
      }, 4150);
    }
  }

  redeem.addEventListener('click', () => {
    run++;
    clearEffects();
    setProgress(0);
    document.body.classList.add('is-playing');
    modal.hidden = false;
    success.hidden = true;
    success.classList.remove('completion');
    successTitle.hidden = false;
    completionMessage.hidden = true;
    success.setAttribute('aria-labelledby', 'success-title');
    next.textContent = 'продолжить';
    startStage(1);
  });

  next.addEventListener('click', () => {
    if (success.hidden) return;
    if (stage === 3) { closeJourney(); return; }
    success.hidden = true;
    startStage(stage + 1);
  });

  function closeJourney() {
    run++;
    stopTimers();
    clearEffects();
    stage = 0;
    if (drag && money.hasPointerCapture(drag.id)) money.releasePointerCapture(drag.id);
    drag = null;
    money.classList.remove('dragging');
    trash.classList.remove('drop-hover');
    scenes.inert = false;
    modal.hidden = true;
    success.hidden = true;
    document.body.classList.remove('is-playing');
    redeem.focus();
  }

  document.getElementById('close-activity').addEventListener('click', closeJourney);
  document.addEventListener('keydown', (event) => {
    if (modal.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); closeJourney(); }
    if (event.key !== 'Tab') return;
    const scope = success.hidden ? modal : success;
    const buttons = [...scope.querySelectorAll('button:not(:disabled)')].filter((button) => button.getClientRects().length && !button.closest('[inert]'));
    if (!buttons.length) return;
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  const pass = document.getElementById('pass');
  const days = pass.querySelector('.pass-days');
  const rewards = ['Венок', 'Яндекс Плюс', 'Святой источник', 'Золотые купола', 'Свечи', 'АК-47 | Азимов', 'Крестик'];
  const claimKey = 'holly.pass.day1';
  rewards.forEach((name, index) => {
    const day = index + 1;
    const item = document.createElement('li');
    item.innerHTML = `День ${day}
      <img src="assets/HOLLY/pass/${day}.png" alt="${name}" loading="lazy">
      <button class="redeem" disabled>Закрыто</button>`;
    days.append(item);
  });
  const claim = days.querySelector('button');
  function markClaimed() {
    claim.disabled = true;
    claim.textContent = '✓ Получено';
  }
  claim.disabled = false;
  claim.textContent = 'Забрать';
  try {
    if (localStorage.getItem(claimKey)) markClaimed();
  } catch { /* Storage may be unavailable in private browsing. */ }
  claim.onclick = () => {
    markClaimed();
    try { localStorage.setItem(claimKey, '1'); } catch { /* Keep session state. */ }
  };

  const cinema = pass.querySelector('.cinema');
  const video = cinema.querySelector('video');
  const skip = cinema.querySelector('.skip');
  const legend = cinema.querySelector('.legend');
  const pray = document.getElementById('pray');
  let frame;
  let playback = 0;

  function fadeVideo() {
    const remaining = Number.isFinite(video.duration) ? video.duration - video.currentTime : Infinity;
    const level = Math.max(0, Math.min(1, video.currentTime / .65, remaining / .8));
    video.style.opacity = level;
    video.volume = level;
    frame = requestAnimationFrame(fadeVideo);
  }

  function stopVideo() {
    playback++;
    cancelAnimationFrame(frame);
    video.pause();
  }

  function reveal() {
    stopVideo();
    video.hidden = skip.hidden = true;
    legend.hidden = false;
    legend.querySelector('button').focus();
  }

  function returnToPass() {
    stopVideo();
    cinema.hidden = true;
    pass.querySelector('.pass-content').hidden = false;
    if (pass.open) pray.focus();
  }

  passButton.onclick = () => pass.showModal();
  pass.querySelector('.pass-close').onclick = () => pass.close();
  pass.onclose = returnToPass;
  legend.querySelector('button').onclick = returnToPass;
  skip.onclick = video.onended = reveal;
  pray.onclick = () => {
    const attempt = ++playback;
    pass.querySelector('.pass-content').hidden = true;
    cinema.hidden = video.hidden = skip.hidden = false;
    legend.hidden = true;
    skip.textContent = 'Пропустить';
    skip.focus();
    video.currentTime = 0;
    fadeVideo();
    video.play().catch(() => {
      if (attempt !== playback) return;
      stopVideo();
      skip.textContent = 'Ролик недоступен · Показать награду';
    });
  };

  const cursor = document.getElementById('holy-cursor');
  cursor.decode().then(() => {
    if (!matchMedia('(pointer: fine)').matches) return;
    document.documentElement.classList.add('custom-cursor-ready');
    document.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      cursor.style.left = `${event.clientX}px`;
      cursor.style.top = `${event.clientY}px`;
      cursor.hidden = false;
    });
    document.addEventListener('pointerout', (event) => { if (!event.relatedTarget) cursor.hidden = true; });
    window.addEventListener('blur', () => { cursor.hidden = true; });
  }).catch(() => {});
})();
