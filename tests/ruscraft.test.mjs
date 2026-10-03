import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('../ruscraft.js', import.meta.url), 'utf8');

class Element {
  constructor(animations) {
    this.animations = animations;
    this.listeners = new Map();
    this.children = [];
    this.dataset = {};
    this.className = '';
    this.classList = {
      values: new Set(),
      add(...names) { names.forEach((name) => this.values.add(name)); },
      remove(...names) { names.forEach((name) => this.values.delete(name)); },
      contains(name) { return this.values.has(name); },
    };
    this.textContent = '';
    this.open = false;
    this.disabled = false;
    this.focusCount = 0;
    this.showCount = 0;
  }
  addEventListener(type, callback) {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(callback);
    this.listeners.set(type, listeners);
  }
  dispatch(type, properties = {}) {
    const event = {
      target: this,
      preventDefault() { this.defaultPrevented = true; },
      ...properties,
    };
    let result;
    for (const callback of this.listeners.get(type) ?? []) result = callback(event);
    return result;
  }
  // Dispatch even when disabled so tests also exercise the script's reentry guard.
  click() { return this.dispatch('click'); }
  focus() { this.focusCount += 1; }
  showModal() { this.open = true; this.showCount += 1; }
  close() { this.open = false; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  querySelector(selector) {
    assert.equal(selector, '.reel-strip');
    return this.children.find((child) => child.className === 'reel-strip');
  }
  animate() {
    let resolve;
    let reject;
    let pending = true;
    const animation = {
      target: this,
      cancelCalls: 0,
      finished: new Promise((onFinish, onCancel) => { resolve = onFinish; reject = onCancel; }),
      finish() {
        if (!pending) return;
        pending = false;
        resolve();
      },
      cancel() {
        this.cancelCalls += 1;
        if (!pending) return;
        pending = false;
        reject(new Error('Animation cancelled'));
      },
    };
    this.animations.push(animation);
    return animation;
  }
}

function harness() {
  const animations = [];
  const elements = Object.fromEntries([
    'launch-slot', 'slot-dialog', 'close-slot', 'spin-button', 'spin-status',
    'spin-count', 'balance-value', 'reward-dialog', 'close-reward', 'splash-before', 'splash-after',
  ].map((id) => [id, new Element(animations)]));
  const reels = Array.from({ length: 5 }, () => {
    const reel = new Element(animations);
    const strip = new Element(animations);
    strip.className = 'reel-strip';
    reel.append(strip);
    return reel;
  });
  const document = {
    getElementById(id) {
      assert.ok(elements[id], `Unknown element: ${id}`);
      return elements[id];
    },
    querySelectorAll(selector) {
      assert.equal(selector, '.reel');
      return reels;
    },
    createElement() { return new Element(animations); },
  };
  const window = new Element(animations);
  window.matchMedia = () => ({ matches: false });
  const math = Object.create(Math);
  math.random = () => 0;
  const scheduled = new Map();
  let now = 0;
  let nextId = 1;
  vm.runInNewContext(script, {
    document, window, Math: math, Image: class {},
    setTimeout(callback, delay) {
      const id = nextId++;
      scheduled.set(id, { callback, at: now + delay });
      return id;
    },
    clearTimeout(id) { scheduled.delete(id); },
  }, { filename: 'ruscraft.js' });

  return {
    elements, animations, scheduled,
    get count() { return Number(elements['spin-count'].textContent); },
    get rewardOpen() { return elements['reward-dialog'].open; },
    get settled() {
      return reels.map((reel) => reel.querySelector('.reel-strip').children.map((cell) => cell.dataset.symbol));
    },
    open() { elements['launch-slot'].click(); },
    close() { elements['close-slot'].click(); },
    setRandom(values, fallback = 0) {
      const queue = [...values];
      math.random = () => queue.length ? queue.shift() : fallback;
    },
    spin() {
      const firstAnimation = animations.length;
      const completion = elements['spin-button'].click();
      return { completion, animations: animations.slice(firstAnimation) };
    },
    async finish(spin) {
      spin.animations.forEach((animation) => animation.finish());
      await spin.completion;
    },
    advance(milliseconds) {
      const target = now + milliseconds;
      for (;;) {
        const next = [...scheduled.entries()]
          .filter(([, timer]) => timer.at <= target)
          .sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!next) break;
        const [id, timer] = next;
        now = timer.at;
        scheduled.delete(id);
        timer.callback();
      }
      now = target;
    },
  };
}

async function completeThree(app) {
  app.open();
  for (let i = 0; i < 3; i += 1) await app.finish(app.spin());
  assert.equal(app.count, 3);
}

function assertBalance(app, expected) {
  assert.equal(app.elements['balance-value'].textContent, `${expected} ₽`);
  assert.equal(app.elements['balance-value'].dataset.negative, String(expected < 0));
}

const randomForSymbol = {
  grass: 0.01, stone: 0.23, seno: 0.45, wood: 0.67,
  herobrine: 0.89, jinny: 0.93, lololowka: 0.97,
};

test('initial grid shows three symbols in each of five reels and a balance of 1488 rubles', () => {
  const app = harness();
  assert.deepEqual(app.settled.map((column) => column.length), [3, 3, 3, 3, 3]);
  assert.equal(app.count, 0);
  assertBalance(app, 1488);
});

test('ordinary symbols receive 22 percent and each character receives 4 percent', async () => {
  const cases = [
    [0, 'grass'], [0.219999, 'grass'],
    [0.22, 'stone'], [0.439999, 'stone'],
    [0.44, 'seno'], [0.659999, 'seno'],
    [0.66, 'wood'], [0.879999, 'wood'],
    [0.88, 'herobrine'], [0.919999, 'herobrine'],
    [0.92, 'jinny'], [0.959999, 'jinny'],
    [0.96, 'lololowka'], [0.999999, 'lololowka'],
  ];
  for (const [value, symbol] of cases) {
    const app = harness();
    app.setRandom([], value);
    app.open();
    await app.finish(app.spin());
    assert.deepEqual(app.settled, Array.from({ length: 5 }, () => [symbol, symbol, symbol]), `Math.random() = ${value}`);
  }
});

test('first three grids are random, charge 500 each, and early Herobrine matches do not show the reward', async () => {
  const app = harness();
  app.open();
  const results = [
    [['grass', 'stone', 'seno'], ['wood', 'herobrine', 'jinny'], ['lololowka', 'grass', 'stone'], ['seno', 'wood', 'jinny'], ['stone', 'grass', 'lololowka']],
    Array.from({ length: 5 }, () => ['herobrine', 'herobrine', 'herobrine']),
    [['wood', 'jinny', 'lololowka'], ['grass', 'seno', 'stone'], ['herobrine', 'wood', 'jinny'], ['lololowka', 'stone', 'grass'], ['jinny', 'herobrine', 'seno']],
  ];
  for (const [index, result] of results.entries()) {
    app.setRandom(result.flat().map((symbol) => randomForSymbol[symbol]));
    const spin = app.spin();
    assertBalance(app, [988, 488, -12][index]);
    assert.equal(app.count, index);
    await app.finish(spin);
    assert.equal(app.count, index + 1);
    assert.deepEqual(app.settled, result);
    assertBalance(app, [988, 488, -12][index]);
    app.advance(10_000);
    assert.equal(app.rewardOpen, false);
    assert.equal(app.scheduled.size, 0);
  }
});

test('fourth spin proceeds below zero, guarantees only the middle three Herobrines, and waits for all five reels plus 650 ms', async () => {
  const app = harness();
  await completeThree(app);
  assertBalance(app, -12);
  assert.equal(app.elements['spin-button'].disabled, false);
  app.setRandom([0.01, 0.23, 0.45, 0.67, 0.93, 0.97, 0.01, 0.23, 0.45, 0.67, 0.93, 0.97]);
  const fourth = app.spin();
  assertBalance(app, -512);
  assert.equal(fourth.animations.length, 5);
  app.advance(20_000);
  assert.equal(app.count, 3);
  assert.equal(app.rewardOpen, false);
  fourth.animations.slice(0, 4).forEach((animation) => animation.finish());
  await Promise.all(fourth.animations.slice(0, 4).map((animation) => animation.finished));
  app.advance(10_000);
  assert.equal(app.count, 3);
  assert.equal(app.scheduled.size, 0);
  assert.equal(app.rewardOpen, false);
  fourth.animations[4].finish();
  await fourth.completion;
  assert.equal(app.count, 4);
  assertBalance(app, -512);
  assert.deepEqual(app.settled, [
    ['grass', 'stone', 'seno'],
    ['wood', 'herobrine', 'jinny'],
    ['lololowka', 'herobrine', 'grass'],
    ['stone', 'herobrine', 'seno'],
    ['wood', 'jinny', 'lololowka'],
  ]);
  assert.equal(app.rewardOpen, false);
  app.advance(649);
  assert.equal(app.rewardOpen, false);
  app.advance(1);
  assert.equal(app.rewardOpen, true);
  assert.equal(app.elements['close-reward'].focusCount, 1);
});

test('closed or duplicate spin clicks cannot start extra reels or charge the balance twice', async () => {
  const app = harness();
  await app.spin().completion;
  assertBalance(app, 1488);
  assert.equal(app.animations.length, 0);
  app.open();
  const first = app.spin();
  assertBalance(app, 988);
  assert.equal(app.elements['spin-button'].disabled, true);
  const duplicate = app.spin();
  await duplicate.completion;
  assert.equal(duplicate.animations.length, 0);
  assert.equal(app.animations.length, 5);
  assert.equal(app.count, 0);
  assertBalance(app, 988);
  await app.finish(first);
  assert.equal(app.count, 1);
  assertBalance(app, 988);
  assert.equal(app.elements['spin-button'].disabled, false);
});

test('cancelling a partly settled spin refunds once, restores the grid, and preserves progress across an immediate retry', async () => {
  const app = harness();
  await completeThree(app);
  const previous = app.settled;
  assertBalance(app, -12);
  const cancelled = app.spin();
  assertBalance(app, -512);
  cancelled.animations[0].finish();
  await cancelled.animations[0].finished;
  app.close();
  assert.equal(app.elements['slot-dialog'].open, false);
  assert.equal(app.count, 3);
  assertBalance(app, -12);
  assert.deepEqual(app.settled, previous);
  assert.ok(cancelled.animations.every((animation) => animation.cancelCalls >= 1));
  app.close();
  assertBalance(app, -12);
  app.advance(10_000);
  assert.equal(app.rewardOpen, false);
  assert.equal(app.scheduled.size, 0);

  app.open();
  assert.equal(app.count, 3);
  assertBalance(app, -12);
  assert.equal(app.elements['spin-button'].disabled, false);
  const replacement = app.spin();
  assertBalance(app, -512);
  await cancelled.completion;
  assert.equal(app.count, 3);
  assertBalance(app, -512);
  assert.equal(app.elements['spin-button'].disabled, true);
  assert.equal(app.scheduled.size, 0);
  await app.finish(replacement);
  assert.equal(app.count, 4);
  assertBalance(app, -512);
  app.advance(650);
  assert.equal(app.rewardOpen, true);
});

test('closing after the fourth result cancels a pending reward; reopening restores it and cannot spin a fifth time', async () => {
  const app = harness();
  await completeThree(app);
  await app.finish(app.spin());
  app.advance(300);
  app.close();
  assert.equal(app.scheduled.size, 0);
  assertBalance(app, -512);
  app.advance(10_000);
  assert.equal(app.rewardOpen, false);
  assert.equal(app.count, 4);
  const animationCount = app.animations.length;
  await app.spin().completion;
  assert.equal(app.animations.length, animationCount);
  assertBalance(app, -512);

  app.open();
  assert.equal(app.count, 4);
  assert.equal(app.rewardOpen, true);
  app.elements['close-reward'].click();
  assert.equal(app.rewardOpen, false);
  assert.equal(app.elements['slot-dialog'].open, true);
  assert.equal(app.elements['spin-button'].disabled, true);
  const fifth = app.spin();
  await fifth.completion;
  assert.equal(fifth.animations.length, 0);
  assert.equal(app.count, 4);
  assertBalance(app, -512);
  assert.equal(app.scheduled.size, 0);
});
