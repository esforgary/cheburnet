(() => {
  'use strict';
  const launch = document.getElementById('launch-tt');
  const player = document.getElementById('tt-player');
  const video = document.getElementById('tt-video');
  const error = document.getElementById('tt-error');
  const home = document.getElementById('home-page');
  const limit = document.getElementById('tt-limit');
  const limitClose = document.getElementById('tt-limit-close');

  function closePlayer() {
    if (player.hidden) return;
    video.pause();
    limit.hidden = true;
    player.classList.remove('tt-finished');
    player.hidden = true;
    home.inert = false;
    document.title = 'Новая вкладка';
    launch.focus({ preventScroll: true });
  }

  function showPlaybackError() {
    if (player.hidden) return;
    closePlayer();
    error.textContent = 'Не удалось запустить видео TT. Попробуйте открыть его ещё раз.';
    error.hidden = false;
  }

  launch.addEventListener('click', () => {
    if (!player.hidden) return;
    error.hidden = true;
    limit.hidden = true;
    player.classList.remove('tt-finished');
    player.hidden = false;
    home.inert = true;
    document.title = 'СМЕХТОК';
    player.focus({ preventScroll: true });
    video.currentTime = 0;
    video.play().then(() => { if (player.hidden) video.pause(); }).catch(showPlaybackError);
  });

  document.addEventListener('keydown', (event) => {
    if (player.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); closePlayer(); }
    if (event.key === 'Tab') event.preventDefault();
  });
  player.addEventListener('contextmenu', (event) => event.preventDefault());
  video.addEventListener('ended', () => {
    if (player.hidden) return;
    video.pause();
    player.classList.add('tt-finished');
    limit.hidden = false;
    limitClose.focus({ preventScroll: true });
  });
  limitClose.addEventListener('click', closePlayer);
  video.addEventListener('error', showPlaybackError);
  window.addEventListener('pagehide', closePlayer);
})();
