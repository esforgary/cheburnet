(() => {
  'use strict';
  const stats = [
    { label: 'Процент жира', icon: '🍔', value: 87 },
    { label: 'Умственные способности', icon: '🧠', value: 15, min: 15, max: 18, advice: true },
    { label: 'Скорость движения', icon: '🏃', value: 32 },
    { label: 'Избыточный вес', icon: '⚖️', value: 67 },
    { label: 'Спортивность', icon: '🏆', value: 29 },
    { label: 'Сексуальность', icon: '💋', value: 2 },
    { label: 'Пульс', icon: '💓', value: 84 },
    { label: 'Яйца', icon: '🥚', value: 23 },
  ];
  const container = document.getElementById('pms-stats');
  const advice = document.getElementById('pms-advice');
  let timer = null;

  stats.forEach((stat, index) => {
    const row = document.createElement('div');
    stat.min ??= Math.max(0, stat.value - 5);
    stat.max ??= Math.min(100, stat.value + 5);
    row.className = stat.advice ? 'pms-row pms-row-advice' : 'pms-row';
    const label = stat.advice
      ? `<button id="pms-label-${index}" class="pms-label pms-open-advice" type="button" aria-haspopup="dialog" aria-controls="pms-advice">${stat.label}</button>`
      : `<span id="pms-label-${index}" class="pms-label">${stat.label}</span>`;
    row.innerHTML = `<span class="pms-icon" aria-hidden="true">${stat.icon}</span>
      <div class="pms-stat">
        <div class="pms-heading">${label}<output>${stat.value}%</output></div>
        <div class="pms-meter" role="progressbar" aria-labelledby="pms-label-${index}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${stat.value}"><div class="pms-fill" style="width: ${stat.value}%"></div></div>
      </div>`;
    container.append(row);
    stat.output = row.querySelector('output');
    stat.meter = row.querySelector('.pms-meter');
    stat.fill = row.querySelector('.pms-fill');
    if (stat.advice) row.addEventListener('click', () => { if (!advice.open) advice.showModal(); });
  });
  advice.addEventListener('close', () => container.querySelector('.pms-open-advice').focus({ preventScroll: true }));

  function startUpdates() {
    if (timer !== null) return;
    timer = window.setInterval(() => {
      stats.forEach((stat) => {
        // Выбираем шаг 2–5% внутри постоянного диапазона, без накопления отклонений.
        const candidates = [];
        for (let value = stat.min; value <= stat.max; value++) {
          const delta = Math.abs(value - stat.value);
          if (delta >= 2 && delta <= 5) candidates.push(value);
        }
        stat.value = candidates[Math.floor(Math.random() * candidates.length)];
        stat.output.textContent = `${stat.value}%`;
        stat.meter.setAttribute('aria-valuenow', stat.value);
        stat.fill.style.width = `${stat.value}%`;
      });
    }, 1000);
  }

  startUpdates();
  window.addEventListener('pageshow', startUpdates);
  window.addEventListener('pagehide', () => {
    window.clearInterval(timer);
    timer = null;
  });
})();
