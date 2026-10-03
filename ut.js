(() => {
  'use strict';

  const form = document.getElementById('search-form');
  const search = document.getElementById('search-input');
  const list = document.getElementById('video-list');
  const noResults = document.getElementById('no-results');
  const loadMore = document.getElementById('load-more');
  const loading = document.getElementById('loading');
  const filenames = Array.isArray(window.UT_VIDEOS) ? window.UT_VIDEOS : [];
  const videos = filenames
    .filter((filename) => typeof filename === 'string' && filename.toLowerCase() !== 'loading.gif')
    .map((filename) => ({ filename, title: filename.replace(/\.[^.]*$/, '') }));

  function render(query = search.value) {
    const normalizedQuery = query.trim().toLocaleLowerCase('ru');
    const matches = videos.filter(({ title }) => title.toLocaleLowerCase('ru').includes(normalizedQuery));
    const fragment = document.createDocumentFragment();

    for (const { filename, title } of matches) {
      const index = videos.findIndex((video) => video.filename === filename);
      const video = document.createElement('article');
      const thumb = document.createElement('span');
      thumb.className = 'thumb-wrap';
      const image = document.createElement('img');
      image.className = 'video-thumbnail';
      image.src = `assets/UT-videos/${encodeURIComponent(filename)}`;
      image.alt = title;
      image.width = 1920;
      image.height = 1080;
      image.loading = 'lazy';

      const duration = document.createElement('span');
      duration.className = 'duration';
      duration.textContent = `${2 + index % 8}:${String(10 + index * 7 % 50).padStart(2, '0')}`;

      const caption = document.createElement('p');
      caption.className = 'video-title';
      caption.textContent = title;

      const meta = document.createElement('p');
      meta.className = 'video-meta';
      const views = (1488 + index * 337).toLocaleString('ru-RU');
      meta.innerHTML = `<b>${views}</b> просмотров · добавлено ${1 + index % 9} дн. назад`;

      thumb.append(image, duration);
      video.append(thumb, caption, meta);
      fragment.append(video);
    }

    list.replaceChildren(fragment);
    noResults.hidden = matches.length > 0;
    loadMore.hidden = matches.length === 0;
    loading.hidden = true;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    render();
  });
  search.addEventListener('input', () => render());
  form.addEventListener('reset', () => setTimeout(() => render(''), 0));
  function showLoading() {
    loadMore.hidden = true;
    loading.hidden = false;
    loading.scrollIntoView({ block: 'nearest' });
  }

  window.showUtLoading = showLoading;
  loadMore.addEventListener('click', showLoading);
  loadMore.addEventListener('pointerup', showLoading);

  render();
})();
