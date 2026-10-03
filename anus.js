(() => {
  'use strict';

  const danger = document.getElementById('danger-link');
  const layer = document.getElementById('modal-layer');
  const downloadSite = document.getElementById('download-site');
  const downloads = document.getElementById('virus-downloads');
  const archiveLink = document.getElementById('archive-download');
  const app = document.querySelector('.app-shell');
  // Встроенный архив позволяет скачивать ZIP и при открытии страницы через file://.
  if (location.protocol === 'file:' && window.ANUS_ARCHIVE_DATA) archiveLink.href = window.ANUS_ARCHIVE_DATA;
  let downloadRun = 0;
  const viruses = [
    'Дiя.png',
    'СБЕРДЕНЬГИ.png',
    'ТАНКИ ОФЛАЙН.png',
    'Bravo Srats.png',
    'Dota 2.png',
    'Forthite.png',
    'Genshin Impact.png',
    'googla alisa+.png',
    'Kakasperskij.png',
    'Like.png',
    'LOL.png',
    'Minecraft.png',
    'OK-RU.png',
    'PUBG.png',
    'Robloks.png',
    'standoff 2.png',
    'temaforest2.png',
    'TIKTOK.png',
    'TORONTO.png',
    'uoyTupe.png',
    'VLARONAT.png',
    'Watch Dogs 2.png',
  ];
  const dialogs = [
    {
      text: 'вы точно хотете посетить злокачествинный сайт? это может быть опасно для вашего ПК компьютера.',
      cancel: 'отмена',
      next: 'посетить',
      x: 0,
      y: 0,
    },
    {
      text: 'Мы и наша команда делает все возможное для защиты вас и вашей семьи от вредоносных сайтов и веб-рессурсов. ВЫ ТОЧНО УВЕРЕНЫ???',
      cancel: 'ОТМЕНИТЬ',
      next: 'продолжить..',
      x: -18,
      y: -16,
    },
    {
      text: 'решение принимается лично вами или вас заставляет ктото это делать?',
      cancel: 'отменить',
      next: 'нет, меня никто не заставляет это делать',
      x: 17,
      y: -31,
    },
    {
      text: 'Данный сайт может содержать контент исключительно для взрослых 16+. посещая этот сайт вы должны спросить разрешение у родителей',
      cancel: 'отменить',
      next: 'да я спросил разрешение у родителей',
      x: -2,
      y: 18,
    },
    {
      text: 'мы подозреваем что вы находитесь в состоянии навркотического или алкогольного опьянения, плохо себя чувствуете, либо имеете умственные отклонения с нотками аутизма.',
      cancel: 'отменить действие',
      next: 'нет я не умственно отсталый  ',
      x: 19,
      y: 33,
    },
  ];

  function clearDialogs() {
    layer.replaceChildren();
    app.inert = false;
  }

  function closeToHome() {
    clearDialogs();
    danger.focus();
  }

  function makeDialog({ title = 'Предупреждение безопасности', text, cancel, next, x, y, grain = false }, onNext) {
    const previous = layer.lastElementChild;
    if (previous) {
      previous.inert = true;
      previous.classList.add('inactive-dialog');
      previous.removeAttribute('aria-modal');
    }
    app.inert = true;
    const dialog = document.createElement('section');
    dialog.className = `security-dialog${grain ? ' grain-offer' : ''}`;
    dialog.style.left = `calc(50% + ${x}px)`;
    dialog.style.top = `calc(50% + ${y}px)`;
    dialog.style.zIndex = layer.childElementCount + 1;
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');

    const header = document.createElement('header');
    const heading = document.createElement('span');
    heading.id = `security-dialog-title-${layer.childElementCount}`;
    dialog.setAttribute('aria-labelledby', heading.id);
    heading.textContent = title;
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'X';
    close.addEventListener('click', closeToHome);
    header.append(heading, close);

    const body = document.createElement('div');
    body.className = 'dialog-body';
    if (grain) {
      const grainImage = document.createElement('img');
      grainImage.src = 'assets/ANUS/grain.png';
      grainImage.alt = '';
      const copy = document.createElement('div');
      const first = document.createElement('p');
      first.textContent = 'только сегодня! приятная и выгодная цена цена';
      const second = document.createElement('p');
      second.innerHTML = '<strong>12 руб за кило.</strong>';
      copy.append(first, second);
      body.append(grainImage, copy);
    } else {
      const icon = document.createElement('div');
      icon.className = 'dialog-icon';
      icon.textContent = '!';
      const copy = document.createElement('p');
      copy.textContent = text;
      body.append(icon, copy);
    }

    const actions = document.createElement('div');
    actions.className = 'dialog-actions';
    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.textContent = cancel;
    cancelButton.addEventListener('click', closeToHome);
    const nextButton = document.createElement('button');
    nextButton.type = 'button';
    nextButton.textContent = next;
    nextButton.addEventListener('click', onNext, { once: true });
    actions.append(cancelButton, nextButton);
    dialog.append(header, body, actions);
    layer.append(dialog);
    nextButton.focus();
  }

  function showStep(index) {
    if (index >= dialogs.length) {
      showGrainOffer();
      return;
    }
    makeDialog(dialogs[index], () => showStep(index + 1));
  }

  function showGrainOffer() {
    makeDialog({
      title: 'Выгодное предложение',
      cancel: 'заказать сейчас',
      next: 'нет мне не интересно дешевое зерно',
      x: -22,
      y: 10,
      grain: true,
    }, startDownloads);
  }

  function virusUrl(file) {
    return `assets/ANUS/viruses/${encodeURIComponent(file)}`;
  }

  function addVirusCard(file) {
    const card = document.createElement('article');
    card.className = 'virus-card';
    const image = document.createElement('img');
    image.src = virusUrl(file);
    image.alt = '';
    const name = document.createElement('strong');
    name.textContent = file.replace(/\.[^.]+$/, '');
    const status = document.createElement('span');
    status.textContent = 'В архиве';
    card.append(image, name, status);
    downloads.append(card);
  }

  function startDownloads() {
    const currentRun = ++downloadRun;
    clearDialogs();
    downloadSite.hidden = false;
    archiveLink.hidden = true;
    downloads.replaceChildren();
    viruses.forEach(addVirusCard);
    window.SiteLoading.show().then(() => {
      if (currentRun !== downloadRun || downloadSite.hidden) return;
      archiveLink.hidden = false;
      archiveLink.click();
    });
  }

  [danger, ...document.querySelectorAll('[data-security-warning]')].forEach((button) => {
    button.addEventListener('click', () => {
      clearDialogs();
      showStep(0);
    });
  });
  document.querySelector('.browser-bar button').addEventListener('click', () => {
    downloadRun++;
    downloadSite.hidden = true;
    danger.focus();
  });
  window.addEventListener('pagehide', () => { downloadRun++; });
  layer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeToHome();
    if (event.key === 'Tab') {
      const buttons = [...layer.lastElementChild.querySelectorAll('button')];
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
})();
