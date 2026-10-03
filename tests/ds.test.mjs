import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('../ds.js', import.meta.url), 'utf8');
const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

class Element {
  constructor({ hidden = false, textContent = '' } = {}) {
    this.hidden = hidden;
    this.textContent = textContent;
    this.listeners = new Map();
    this.focusCount = 0;
  }
  addEventListener(type, callback) {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(callback);
    this.listeners.set(type, listeners);
  }
  dispatch(type, properties = {}) {
    const event = {
      defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      ...properties,
    };
    for (const callback of this.listeners.get(type) ?? []) callback(event);
    return event;
  }
  click(properties) { return this.dispatch('click', properties); }
  focus() { this.focusCount += 1; }
}

class AudioElement extends Element {
  constructor() {
    super();
    this.paused = true;
    this.currentTime = 0;
    this.volume = 1;
    this.playCalls = [];
    this.blocked = false;
    this.pendingPlay = null;
  }
  play() {
    this.playCalls.push({ volume: this.volume, currentTime: this.currentTime });
    if (this.pendingPlay) return this.pendingPlay;
    if (this.blocked) return Promise.reject(new Error('Playback requires a user gesture'));
    this.paused = false;
    return Promise.resolve();
  }
  pause() { this.paused = true; }
}

function harness({ hash = '', random = () => 0.5 } = {}) {
  const elements = Object.fromEntries([
    'home-page', 'ds-page', 'ds-shortcut', 'incoming-call', 'active-call',
    'call-timer', 'hang-up', 'enable-call-sound', 'ds-channel-russia', 'ds-post',
  ].map((id) => [id, new Element({
    hidden: ['ds-page', 'incoming-call', 'active-call', 'enable-call-sound', 'ds-post'].includes(id),
    textContent: id === 'call-timer' ? '00:00' : '',
  })]));
  elements.ringtone = new AudioElement();
  elements['disconnect-sound'] = new AudioElement();
  const acceptButtons = [new Element(), new Element()];
  const document = {
    title: 'Новая вкладка',
    getElementById(id) {
      assert.ok(elements[id], `Unknown element: ${id}`);
      return elements[id];
    },
    querySelectorAll(selector) {
      assert.equal(selector, '.ds-accept-first, .ds-accept-second');
      return acceptButtons;
    },
  };
  const window = new Element();
  const location = { hash };
  const history = {
    entries: [],
    pushState(_state, _title, url) { this.entries.push(url); location.hash = url; },
  };
  const scheduled = new Map();
  let now = 0;
  let nextId = 1;
  const schedule = (callback, delay, interval) => {
    const id = nextId++;
    scheduled.set(id, { callback, at: now + delay, delay, interval });
    return id;
  };
  const math = Object.create(Math);
  math.random = random;
  vm.runInNewContext(script, {
    document, window, location, history, Math: math,
    setTimeout: (callback, delay) => schedule(callback, delay, false),
    setInterval: (callback, delay) => schedule(callback, delay, true),
    clearTimeout: (id) => scheduled.delete(id),
    clearInterval: (id) => scheduled.delete(id),
  }, { filename: 'ds.js' });
  return {
    ...elements, acceptButtons, document, window, location, history, scheduled,
    setRandom(callback) { math.random = callback; },
    advance(milliseconds) {
      const target = now + milliseconds;
      for (;;) {
        const next = [...scheduled.entries()]
          .filter(([, timer]) => timer.at <= target)
          .sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!next) break;
        const [id, timer] = next;
        now = timer.at;
        if (timer.interval) timer.at += timer.delay;
        else scheduled.delete(id);
        timer.callback();
      }
      now = target;
    },
    route(hashValue, event = 'hashchange') {
      location.hash = hashValue;
      window.dispatch(event);
    },
    open() { return elements['ds-shortcut'].click(); },
  };
}

// The production promise chain includes both then() and catch().
async function flushPlayback() {
  await Promise.resolve();
  await Promise.resolve();
}

test('ringtone loops and the DS background is a sibling beneath both call layers', () => {
  assert.match(markup, /<audio\b(?=[^>]*\bid="ringtone")(?=[^>]*\bsrc="assets\/DS\/song\.mp3")(?=[^>]*\bloop\b)[^>]*>/);
  assert.match(markup, /<div class="ds-scene">\s*<img class="ds-background"[^>]+>[\s\S]*?<div id="incoming-call"/);
  assert.match(markup, /<audio\b(?=[^>]*\bid="disconnect-sound")(?=[^>]*\bsrc="assets\/DS\/disconnect\.mp3")[^>]*>/);
});

for (const buttonIndex of [0, 1]) {
  test(`incoming call waits 10 seconds and green hotspot ${buttonIndex + 1} accepts it`, () => {
    const app = harness();
    assert.equal(app.open().defaultPrevented, true);
    assert.equal(app.location.hash, '#ds');
    assert.equal(app['home-page'].hidden, true);
    assert.equal(app['ds-page'].hidden, false);
    assert.equal(app.ringtone.volume, 0);
    assert.equal(app.ringtone.paused, false);
    app.advance(9_999);
    assert.equal(app['incoming-call'].hidden, true);
    app.advance(1);
    assert.equal(app['incoming-call'].hidden, false);
    assert.equal(app['active-call'].hidden, true);
    assert.equal(app.ringtone.volume, 1);
    assert.deepEqual(app.ringtone.playCalls.at(-1), { volume: 1, currentTime: 0 });
    app.acceptButtons[buttonIndex].click();
    assert.equal(app.ringtone.paused, true);
    assert.equal(app.ringtone.currentTime, 0);
    assert.equal(app['incoming-call'].hidden, true);
    assert.equal(app['active-call'].hidden, false);
    assert.equal(app['call-timer'].textContent, '00:00');
    assert.equal(app['ds-page'].hidden, false);
    app.advance(1_000);
    assert.equal(app['call-timer'].textContent, '00:01');
  });
}

test('timer uses a 20 percent +2 threshold and formats minute rollover', () => {
  const app = harness({ random: () => 0.19 });
  app.open();
  app.advance(10_000);
  app.acceptButtons[0].click();
  app.advance(1_000);
  assert.equal(app['call-timer'].textContent, '00:02');
  app.setRandom(() => 0.20);
  app.advance(57_000);
  assert.equal(app['call-timer'].textContent, '00:59');
  app.setRandom(() => 0.19);
  app.advance(1_000);
  assert.equal(app['call-timer'].textContent, '01:01');
});

test('repeated clicks cannot duplicate the countdown, call timer, or disconnect sound', () => {
  const app = harness();
  app['hang-up'].click();
  app.acceptButtons[0].click();
  assert.equal(app.scheduled.size, 0);
  app.open();
  app.open();
  assert.deepEqual(app.history.entries, ['#ds']);
  app.acceptButtons[1].click();
  assert.equal(app.scheduled.size, 1);
  app.advance(10_000);
  app.acceptButtons[0].click();
  app.acceptButtons[1].click();
  assert.equal(app.scheduled.size, 1);
  app.advance(1_000);
  assert.equal(app['call-timer'].textContent, '00:01');
  app['hang-up'].click();
  app['hang-up'].click();
  app.acceptButtons[0].click();
  assert.equal(app['active-call'].hidden, true);
  assert.equal(app['incoming-call'].hidden, true);
  assert.equal(app['ds-page'].hidden, false);
  assert.equal(app['home-page'].hidden, true);
  assert.equal(app['disconnect-sound'].playCalls.length, 1);
  assert.equal(app['disconnect-sound'].paused, false);
  assert.equal(app.scheduled.size, 0);
  app.advance(30_000);
  assert.equal(app['call-timer'].textContent, '00:01');
  assert.equal(app['incoming-call'].hidden, true);
});

test('leaving before the incoming call cancels it and reentry starts a fresh 10 seconds', () => {
  const app = harness();
  app.open();
  app.advance(6_000);
  app.route('', 'popstate');
  assert.equal(app['ds-page'].hidden, true);
  assert.equal(app['home-page'].hidden, false);
  assert.equal(app.ringtone.paused, true);
  assert.equal(app.scheduled.size, 0);
  app.advance(30_000);
  assert.equal(app['incoming-call'].hidden, true);
  app.open();
  app.advance(9_999);
  assert.equal(app['incoming-call'].hidden, true);
  app.advance(1);
  assert.equal(app['incoming-call'].hidden, false);
  app.acceptButtons[1].click();
  app.advance(2_000);
  app.route('');
  assert.equal(app.scheduled.size, 0);
  assert.equal(app['call-timer'].textContent, '00:00');
  assert.equal(app['active-call'].hidden, true);
  assert.equal(app['disconnect-sound'].playCalls.length, 0);
  app.open();
  app.advance(10_000);
  app.acceptButtons[0].click();
  assert.equal(app['call-timer'].textContent, '00:00');
});

test('pagehide cleans up audio and pageshow restores the DS route', () => {
  const app = harness({ hash: '#ds' });
  app.advance(10_000);
  app.acceptButtons[0].click();
  app['hang-up'].click();
  assert.equal(app['disconnect-sound'].paused, false);
  app.window.dispatch('pagehide');
  assert.equal(app['disconnect-sound'].paused, true);
  assert.equal(app.ringtone.paused, true);
  assert.equal(app.scheduled.size, 0);
  app.window.dispatch('pageshow');
  assert.equal(app['ds-page'].hidden, false);
  app.advance(10_000);
  assert.equal(app['incoming-call'].hidden, false);
});

test('rejected ringtone playback exposes a retry that disappears after success', async () => {
  const app = harness();
  app.ringtone.blocked = true;
  app.open();
  await flushPlayback();
  assert.equal(app['enable-call-sound'].hidden, true);
  app.advance(10_000);
  await flushPlayback();
  assert.equal(app['incoming-call'].hidden, false);
  assert.equal(app['enable-call-sound'].hidden, false);
  app.ringtone.blocked = false;
  app['enable-call-sound'].click();
  await flushPlayback();
  assert.equal(app.ringtone.paused, false);
  assert.equal(app['enable-call-sound'].hidden, true);
  app.acceptButtons[1].click();
  assert.equal(app.ringtone.paused, true);
});

test('a late playback rejection cannot expose retry after leaving DS', async () => {
  const app = harness();
  let rejectPlayback;
  app.ringtone.pendingPlay = new Promise((_resolve, reject) => { rejectPlayback = reject; });
  app.open();
  app.advance(10_000);
  app.route('');
  rejectPlayback(new Error('Interrupted playback'));
  await flushPlayback();
  assert.equal(app['enable-call-sound'].hidden, true);
  assert.equal(app['ds-page'].hidden, true);
  assert.equal(app.scheduled.size, 0);
});

test('channel post stays open through the call without restarting its 10-second delay', () => {
  const app = harness();
  app['ds-channel-russia'].click();
  assert.equal(app['ds-post'].hidden, true);
  assert.equal(app.scheduled.size, 0);
  app.open();
  app.advance(4_000);
  const playbackCount = app.ringtone.playCalls.length;
  app['ds-channel-russia'].click();
  app['ds-channel-russia'].click();
  assert.equal(app['ds-post'].hidden, false);
  assert.equal(app.ringtone.playCalls.length, playbackCount);
  assert.equal(app.scheduled.size, 1);
  app.advance(5_999);
  assert.equal(app['incoming-call'].hidden, true);
  app.advance(1);
  assert.equal(app['incoming-call'].hidden, false);
  assert.equal(app['ds-post'].hidden, false);
  app.acceptButtons[0].click();
  assert.equal(app['active-call'].hidden, false);
  assert.equal(app['ds-post'].hidden, false);
  app.advance(1_000);
  assert.equal(app['call-timer'].textContent, '00:01');
  app['hang-up'].click();
  assert.equal(app['active-call'].hidden, true);
  assert.equal(app['ds-post'].hidden, false);
  assert.equal(app['ds-page'].hidden, false);
  assert.equal(app['disconnect-sound'].playCalls.length, 1);
});

for (const phase of ['incoming', 'talking']) {
  test(`channel post can be opened during ${phase} without interrupting the call`, () => {
    const app = harness();
    app.open();
    app.advance(10_000);
    if (phase === 'talking') {
      app.acceptButtons[1].click();
      app.advance(500);
    }
    const playbackCount = app.ringtone.playCalls.length;
    const ringtonePaused = app.ringtone.paused;
    const scheduledCount = app.scheduled.size;
    app['ds-channel-russia'].click();
    app['ds-channel-russia'].click();
    assert.equal(app['ds-post'].hidden, false);
    assert.equal(app.ringtone.playCalls.length, playbackCount);
    assert.equal(app.ringtone.paused, ringtonePaused);
    assert.equal(app.scheduled.size, scheduledCount);
    assert.equal(app['incoming-call'].hidden, phase !== 'incoming');
    assert.equal(app['active-call'].hidden, phase !== 'talking');
    if (phase === 'talking') {
      app.advance(500);
      assert.equal(app['call-timer'].textContent, '00:01');
    }
  });
}

test('leaving DS hides the channel post and each visit starts with it closed', () => {
  const app = harness();
  app.open();
  app['ds-channel-russia'].click();
  assert.equal(app['ds-post'].hidden, false);
  app.route('');
  assert.equal(app['ds-post'].hidden, true);
  app['ds-channel-russia'].click();
  assert.equal(app['ds-post'].hidden, true);
  app.open();
  assert.equal(app['ds-post'].hidden, true);
  app.advance(10_000);
  app.acceptButtons[0].click();
  app['hang-up'].click();
  app['ds-channel-russia'].click();
  assert.equal(app['ds-post'].hidden, false);
  assert.equal(app['active-call'].hidden, true);
  assert.equal(app.scheduled.size, 0);
});
