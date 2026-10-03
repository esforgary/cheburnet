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

  function waitForAnswer(answer, done) {
    const thinking = addMessage('bot', 'думает...', 'thinking');
    setTimeout(() => {
      thinking.remove();
      addMessage('bot', answer);
      done();
    }, 4000);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || send.disabled) return;
    addMessage('user', question);
    input.value = '';
    input.disabled = true;
    send.disabled = true;
    waitForAnswer('извините не удалось вам помочь попробуйте еще ра', () => {
      retryArea.hidden = false;
      retry.focus();
    });
  });

  retry.addEventListener('click', () => {
    retryArea.hidden = true;
    retry.disabled = true;
    waitForAnswer('ъ', () => {
      retry.disabled = false;
    });
  });
})();
