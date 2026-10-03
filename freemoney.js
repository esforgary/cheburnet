(() => {
  'use strict';

  const state = new ClickerState();
  const balance = document.getElementById('balance');
  const amount = document.getElementById('amount');
  const coin = document.getElementById('coin-button');
  const particles = document.getElementById('particles');
  const requirements = document.getElementById('requirements-dialog');
  const info = document.getElementById('info-button');
  const closeRequirements = document.getElementById('close-requirements');
  const cashout = document.getElementById('cashout');
  const particleTimers = new Map();

  function renderBalance() {
    const label = `${state.balance.toLocaleString('ru-RU')} $`;
    balance.textContent = label;
    balance.style.setProperty('--balance-font-size', `${Math.min(4.3, 54 / label.length)}cqw`);
  }

  function renderAmount() {
    amount.value = state.amount.toString();
    amount.setCustomValidity('');
    amount.removeAttribute('aria-invalid');
  }

  function readAmount() {
    const valid = state.setAmount(amount.value);
    amount.setCustomValidity(valid ? '' : 'Введите целое число, например 100 или -100.');
    if (valid) amount.removeAttribute('aria-invalid');
    else amount.setAttribute('aria-invalid', 'true');
    return valid;
  }

  function changeAmount(direction) {
    if (!readAmount()) {
      amount.reportValidity();
      return;
    }
    state.adjust(direction);
    renderAmount();
  }

  function removeParticle(particle) {
    clearTimeout(particleTimers.get(particle));
    particleTimers.delete(particle);
    particle.remove();
  }

  function showGain(value) {
    if (particleTimers.size >= 40) removeParticle(particleTimers.keys().next().value);
    const coinRect = coin.getBoundingClientRect();
    const area = particles.getBoundingClientRect();
    const angle = Math.random() * Math.PI * 2;
    const radius = coinRect.width * (0.45 + Math.random() * 0.17);
    const x = coinRect.left + coinRect.width / 2 + Math.cos(angle) * radius - area.left;
    const y = coinRect.top + coinRect.height / 2 + Math.sin(angle) * radius - area.top;
    const particle = document.createElement('span');
    particle.className = 'tap-particle';
    const absolute = value < 0n ? -value : value;
    particle.textContent = `${value < 0n ? '−' : '+'} ${absolute.toLocaleString('ru-RU')} $`;
    particle.style.left = `${x / area.width * 100}%`;
    particle.style.top = `${y / area.height * 100}%`;
    particle.style.setProperty('--drift-x', `${(Math.random() - 0.5) * 60}px`);
    particles.append(particle);
    particleTimers.set(particle, setTimeout(() => removeParticle(particle), 1100));
  }

  coin.addEventListener('click', () => {
    if (!readAmount()) {
      amount.reportValidity();
      return;
    }
    const gain = state.tap();
    renderBalance();
    showGain(gain);
  });

  amount.addEventListener('input', readAmount);
  amount.addEventListener('blur', () => {
    readAmount();
    renderAmount();
  });
  amount.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      changeAmount(event.key === 'ArrowUp' ? 1 : -1);
    } else if (event.key === 'Enter' && readAmount()) {
      renderAmount();
    }
  });
  document.getElementById('amount-increase').addEventListener('click', () => changeAmount(1));
  document.getElementById('amount-decrease').addEventListener('click', () => changeAmount(-1));
  cashout.addEventListener('click', () => {
    sessionStorage.setItem('error488Refreshes', '0');
  });

  info.addEventListener('click', () => {
    if (!requirements.open) requirements.showModal();
    closeRequirements.focus();
  });
  closeRequirements.addEventListener('click', () => requirements.close());
  requirements.addEventListener('click', (event) => {
    const bounds = requirements.getBoundingClientRect();
    const outside = event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom;
    if (event.target === requirements && outside) requirements.close();
  });
  requirements.addEventListener('close', () => info.focus());
  window.addEventListener('pagehide', () => {
    for (const particle of particleTimers.keys()) removeParticle(particle);
  });

  renderAmount();
  renderBalance();
})();
