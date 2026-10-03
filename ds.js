(() => {
  'use strict';

  const homePage = document.getElementById('home-page');
  const dsPage = document.getElementById('ds-page');
  const shortcut = document.getElementById('ds-shortcut');
  const russiaChannel = document.getElementById('ds-channel-russia');
  const post = document.getElementById('ds-post');
  const incomingCall = document.getElementById('incoming-call');
  const activeCall = document.getElementById('active-call');
  const callTimer = document.getElementById('call-timer');
  const hangUp = document.getElementById('hang-up');
  const acceptButtons = [...document.querySelectorAll('.ds-accept-first, .ds-accept-second')];
  const ringtone = document.getElementById('ringtone');
  const disconnectSound = document.getElementById('disconnect-sound');
  const enableSound = document.getElementById('enable-call-sound');

  let phase = 'home';
  let incomingTimeout = null;
  let timerInterval = null;
  let elapsedSeconds = 0;
  let visit = 0;

  function stopAudio(audio) {
    audio.pause();
    audio.currentTime = 0;
  }

  function clearCall() {
    clearTimeout(incomingTimeout);
    clearInterval(timerInterval);
    incomingTimeout = null;
    timerInterval = null;
    stopAudio(ringtone);
    stopAudio(disconnectSound);
    incomingCall.hidden = true;
    activeCall.hidden = true;
    enableSound.hidden = true;
    elapsedSeconds = 0;
    callTimer.textContent = '00:00';
  }

  function playRingtone() {
    const currentVisit = visit;
    ringtone.play().then(() => {
      if (currentVisit === visit && phase === 'incoming') enableSound.hidden = true;
    }).catch(() => {
      // При прямом открытии #ds браузер может потребовать первый клик для звука.
      if (currentVisit === visit && phase === 'incoming') enableSound.hidden = false;
    });
  }

  function showIncomingCall() {
    if (phase !== 'waiting') return;
    phase = 'incoming';
    incomingTimeout = null;
    incomingCall.hidden = false;
    ringtone.currentTime = 0;
    ringtone.volume = 1;
    playRingtone();
    acceptButtons[0].focus({ preventScroll: true });
  }

  function enterDS() {
    if (phase !== 'home') return;
    visit += 1;
    clearCall();
    phase = 'waiting';
    post.hidden = true;
    homePage.hidden = true;
    dsPage.hidden = false;
    document.title = 'ЗВОНИЛКА+';

    // Запускаем звук без громкости в обработчике клика: через 10 секунд
    // он сможет зазвучать без нового жеста пользователя и без нового окна.
    ringtone.volume = 0;
    playRingtone();
    incomingTimeout = setTimeout(showIncomingCall, 10_000);
  }

  function acceptCall() {
    if (phase !== 'incoming') return;
    phase = 'talking';
    stopAudio(ringtone);
    enableSound.hidden = true;
    incomingCall.hidden = true;
    activeCall.hidden = false;
    elapsedSeconds = 0;
    callTimer.textContent = '00:00';
    hangUp.focus({ preventScroll: true });
    timerInterval = setInterval(() => {
      elapsedSeconds += Math.random() < 0.2 ? 2 : 1;
      const minutes = Math.floor(elapsedSeconds / 60).toString().padStart(2, '0');
      const seconds = (elapsedSeconds % 60).toString().padStart(2, '0');
      callTimer.textContent = `${minutes}:${seconds}`;
    }, 1_000);
  }

  function endCall() {
    if (phase !== 'talking') return;
    phase = 'ended';
    clearInterval(timerInterval);
    timerInterval = null;
    activeCall.hidden = true;
    disconnectSound.currentTime = 0;
    disconnectSound.play().catch(() => {});
  }

  function leaveDS() {
    visit += 1;
    clearCall();
    phase = 'home';
    post.hidden = true;
    dsPage.hidden = true;
    homePage.hidden = false;
    document.title = 'Новая вкладка';
  }

  function syncRoute() {
    if (location.hash === '#ds') enterDS();
    else if (phase !== 'home') leaveDS();
  }

  shortcut.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (phase !== 'home') return;
    history.pushState(null, '', '#ds');
    enterDS();
  });
  acceptButtons.forEach((button) => button.addEventListener('click', acceptCall));
  russiaChannel.addEventListener('click', () => {
    if (phase !== 'home') post.hidden = false;
  });
  hangUp.addEventListener('click', endCall);
  enableSound.addEventListener('click', () => {
    if (phase === 'incoming') playRingtone();
  });
  window.addEventListener('popstate', syncRoute);
  window.addEventListener('hashchange', syncRoute);
  window.addEventListener('pagehide', leaveDS);
  window.addEventListener('pageshow', syncRoute);
  syncRoute();
})();
