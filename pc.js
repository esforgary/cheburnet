(() => {
  'use strict';
  const map = document.getElementById('pc-map');
  const player = document.getElementById('pc-player');
  const video = document.getElementById('pc-video');
  const error = document.getElementById('pc-error');
  const noSignal = document.getElementById('pc-no-signal');
  const returnToMap = document.getElementById('pc-return');
  let activeCamera;
  let playbackRun = 0;

  function closePlayer() {
    if (player.hidden) return;
    playbackRun++;
    video.pause();
    noSignal.hidden = true;
    player.classList.remove('pc-disconnected');
    player.hidden = true;
    map.inert = false;
    activeCamera.focus({ preventScroll: true });
  }

  function showPlaybackError() {
    if (player.hidden) return;
    closePlayer();
    error.hidden = false;
  }

  function showNoSignal() {
    if (player.hidden || !noSignal.hidden) return;
    video.pause();
    noSignal.hidden = false;
    player.classList.add('pc-disconnected');
    returnToMap.focus({ preventScroll: true });
  }

  document.querySelectorAll('.pc-camera').forEach((camera) => {
    camera.addEventListener('click', () => {
      if (!player.hidden) return;
      const currentRun = ++playbackRun;
      activeCamera = camera;
      error.hidden = true;
      noSignal.hidden = true;
      player.classList.remove('pc-disconnected');
      player.hidden = false;
      map.inert = true;
      player.focus({ preventScroll: true });
      video.src = `assets/PARENTS_CONTROL/${camera.dataset.parent}.mp4`;
      video.play().then(() => { if (player.hidden) video.pause(); }).catch(() => {
        if (currentRun === playbackRun) showPlaybackError();
      });
    });
  });

  document.addEventListener('keydown', (event) => {
    if (player.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); closePlayer(); }
    if (event.key === 'Tab') {
      event.preventDefault();
      if (!noSignal.hidden) returnToMap.focus({ preventScroll: true });
    }
  });
  player.addEventListener('contextmenu', (event) => event.preventDefault());
  video.addEventListener('timeupdate', () => {
    if (Number.isFinite(video.duration) && video.duration - video.currentTime <= 1) showNoSignal();
  });
  video.addEventListener('ended', showNoSignal);
  returnToMap.addEventListener('click', closePlayer);
  video.addEventListener('error', showPlaybackError);
  window.addEventListener('pagehide', closePlayer);
})();
