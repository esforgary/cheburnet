(() => {
  'use strict';
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  const send = document.getElementById('send-button');
  const messages = document.getElementById('messages');
  const retryArea = document.getElementById('retry-area');
  const retry = document.getElementById('retry-button');

  function addMessage(kind, text, className = '') {
    const message = document.createElement('div');
    message.className = `message ${kind} ${className}`.trim();
    const label = document.createElement('b');
    label.textContent = kind === 'user' ? 'Вы: ' : 'Нейроробот: ';
    message.append(label, document.createTextNode(text));
    messages.append(message);
    messages.scrollTop = messages.scrollHeight;
    return message;
  }

  let firstRequest = true;

  function answer() {
    retryArea.hidden = true;
    addMessage('bot', 'Ъ');
    input.focus();
  }

  retry.addEventListener('click', answer);
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    form.requestSubmit();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || send.disabled) return;
    addMessage('user', question);
    input.value = '';
    if (!firstRequest) return answer();
    firstRequest = false;
    input.disabled = true;
    send.disabled = true;
    const thinking = addMessage('bot', 'Думаю…', 'thinking');
    const loading = document.createElement('progress');
    loading.setAttribute('aria-label', 'Загрузка ответа');
    thinking.append(loading);
    messages.scrollTop = messages.scrollHeight;
    setTimeout(() => {
      thinking.remove();
      addMessage('bot', 'Не удалось обработать запрос. Попробуйте ещё раз.');
      input.disabled = false;
      send.disabled = false;
      retryArea.hidden = false;
      retry.focus();
    }, 4000);
  });
})();
