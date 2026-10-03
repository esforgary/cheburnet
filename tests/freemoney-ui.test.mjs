import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const pageUrl = new URL('../freemoney.html', import.meta.url);

class Element {
  constructor(id = '') {
    this.id = id;
    this.value = '';
    this.textContent = '';
    this.open = false;
    this.children = [];
    this.listeners = new Map();
    this.attributes = new Map();
    this.style = { setProperty(name, value) { this[name] = value; } };
    this.validityMessage = '';
    this.focusCount = 0;
  }
  addEventListener(type, callback) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(callback);
  }
  dispatch(type, properties = {}) {
    const event = { target: this, preventDefault() {}, ...properties };
    for (const callback of this.listeners.get(type) ?? []) callback(event);
  }
  click() { this.dispatch('click'); }
  append(child) { child.parent = this; this.children.push(child); }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  setCustomValidity(message) { this.validityMessage = message; }
  reportValidity() { return this.validityMessage === ''; }
  focus() { this.focusCount += 1; }
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatch('close'); }
  getBoundingClientRect() {
    const [left, top, width, height] = this.id === 'coin-button'
      ? [787, 291, 346, 346] : [0, 0, 1920, 1080];
    return { left, top, width, height, right: left + width, bottom: top + height };
  }
}

function loadPage() {
  const html = readFileSync(pageUrl, 'utf8');
  const scripts = [...html.matchAll(/<script\b([^>]*)>\s*<\/script>/gi)]
    .map(([, attributes]) => ({ attributes, src: /\bsrc\s*=\s*["']([^"']+)["']/i.exec(attributes)?.[1] }))
    // Общий загрузчик страниц проверяется в браузере, здесь исполняются скрипты кликера.
    .filter(({ src }) => src && !src.startsWith('site-loading.js'));
  assert.deepEqual(scripts.map(({ src }) => src), ['freemoney-state.js', 'freemoney.js']);
  for (const { attributes, src } of scripts) {
    assert.doesNotMatch(attributes, /\btype\s*=\s*["']module["']/i, `${src} must work from file://`);
    assert.match(attributes, /\bdefer\b/i, `${src} must wait for the DOM`);
    assert.doesNotMatch(src, /^(?:[a-z]+:|\/\/)/i, `${src} must be a local script`);
  }

  const elements = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)]
    .map(([, id]) => [id, new Element(id)]));
  const document = {
    getElementById(id) { assert.ok(elements[id], `Missing real HTML element: ${id}`); return elements[id]; },
    createElement() { return new Element(); },
  };
  const windowEvents = new Element('window');
  const timers = new Map();
  let timerId = 0;
  const context = vm.createContext({
    document,
    Date: class extends Date { static now() { return 0; } },
    matchMedia: () => ({ matches: false }),
    addEventListener: windowEvents.addEventListener.bind(windowEvents),
    setTimeout(callback) { const id = ++timerId; timers.set(id, callback); return id; },
    clearTimeout: (id) => timers.delete(id),
  });
  context.window = context;
  for (const { src } of scripts) {
    vm.runInContext(readFileSync(new URL(src, pageUrl), 'utf8'), context, { filename: src });
  }
  return { elements, context, windowEvents, timers };
}

test('real classic scripts initialize the clicker and wire coin plus signed amount controls', () => {
  const { elements: app, context } = loadPage();
  assert.equal(typeof context.ClickerState, 'function');
  assert.equal(app.balance.textContent, '0 $');
  assert.equal(app.amount.value, '1');
  for (const id of ['coin-button', 'amount-increase', 'amount-decrease', 'info-button', 'close-requirements']) {
    assert.equal(app[id].listeners.get('click')?.length, 1, `${id} click handler`);
  }

  app['coin-button'].click();
  assert.equal(app.balance.textContent, '1 $');
  app['amount-increase'].click();
  assert.equal(app.amount.value, '2');
  app['coin-button'].click();
  assert.equal(app.balance.textContent, '3 $');

  app.amount.value = '100';
  app.amount.dispatch('input');
  app['coin-button'].click();
  assert.equal(app.balance.textContent, '103 $');
  app['amount-decrease'].click();
  assert.equal(app.amount.value, '0');
  app['coin-button'].click();
  assert.equal(app.balance.textContent, '103 $');
  app['amount-decrease'].click();
  assert.equal(app.amount.value, '-100');
  app['coin-button'].click();
  assert.equal(app.balance.textContent, '3 $');
  app['coin-button'].click();
  assert.equal(app.balance.textContent, '-97 $');
  assert.match(app.balance.style['--balance-font-size'], /cqw$/);

  const particle = app.particles.children.at(-1);
  assert.equal(particle.className, 'tap-particle');
  assert.equal(particle.textContent, '− 100 $');
  assert.match(particle.style.left, /^-?[\d.]+%$/);
  assert.match(particle.style.top, /^-?[\d.]+%$/);
  assert.match(particle.style['--drift-x'], /^-?[\d.]+px$/);
});

test('real page handlers open and close requirements and clean up click particles on exit', () => {
  const { elements: app, windowEvents, timers } = loadPage();
  assert.equal(app['requirements-dialog'].open, false);
  app['info-button'].click();
  assert.equal(app['requirements-dialog'].open, true);
  assert.equal(app['close-requirements'].focusCount, 1);
  app['close-requirements'].click();
  assert.equal(app['requirements-dialog'].open, false);
  assert.equal(app['info-button'].focusCount, 1);

  app['coin-button'].click();
  assert.equal(app.particles.children.length, 1);
  assert.equal(timers.size, 1);
  windowEvents.dispatch('pagehide');
  assert.equal(app.particles.children.length, 0);
  assert.equal(timers.size, 0);
});
