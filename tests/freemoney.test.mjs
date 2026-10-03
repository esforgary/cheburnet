import test from 'node:test';
import assert from 'node:assert/strict';
import clickerModule from '../freemoney-state.js';

const { ClickerState } = clickerModule;

function harness() {
  let time = 0;
  return {
    state: new ClickerState(() => time),
    at(milliseconds) { time = milliseconds; },
  };
}

test('default amount, balance, and an ordinary zero use a step of one', () => {
  const { state } = harness();
  assert.equal(state.amount, 1n);
  assert.equal(state.balance, 0n);
  assert.equal(state.step, 1n);
  assert.equal(state.setAmount('0'), true);
  assert.equal(state.amount, 0n);
  assert.equal(state.step, 1n);
  assert.equal(state.adjust(1), 1n);
});

test('integer input accepts whitespace, signs, leading zeroes, and BigInt but leaves state intact on invalid text', () => {
  const { state } = harness();
  for (const [raw, expected] of [
    ['  +0012  ', 12n], [' -009 ', -9n], ['-0', 0n], [77n, 77n],
  ]) {
    assert.equal(state.setAmount(raw), true);
    assert.equal(state.amount, expected);
  }
  for (const raw of ['', '   ', '+', '-', '1.2', '-0.5', '1e3', '0x10', '--1', '+-1', '12x', '1 2']) {
    assert.equal(state.setAmount(raw), false, `Invalid input: ${JSON.stringify(raw)}`);
    assert.equal(state.amount, 77n);
    assert.equal(state.step, 10n);
    assert.equal(state.balance, 0n);
  }
});

test('step follows the magnitude decade across positive and negative boundaries', () => {
  const { state } = harness();
  for (const [amount, expectedStep] of [
    ['1', 1n], ['9', 1n], ['10', 10n], ['99', 10n], ['100', 100n], ['999', 100n],
    ['-1', 1n], ['-9', 1n], ['-10', 10n], ['-99', 10n], ['-100', 100n], ['-999', 100n],
  ]) {
    state.setAmount(amount);
    assert.equal(state.step, expectedStep, `Amount ${amount}`);
  }

  state.setAmount('9');
  assert.equal(state.adjust(1), 10n);
  assert.equal(state.step, 10n);
  assert.equal(state.adjust(-1), 0n);
  assert.equal(state.step, 10n);
  assert.equal(state.adjust(-1), -10n);
  assert.equal(state.step, 10n);

  state.setAmount('-9');
  assert.equal(state.adjust(-1), -10n);
  assert.equal(state.adjust(-1), -20n);
  state.setAmount('-100');
  assert.equal(state.adjust(1), 0n);
  assert.equal(state.step, 100n);
  assert.equal(state.adjust(1), 100n);
});

test('zero retains the previous step for 2999 ms and expires exactly at 3000 ms', () => {
  for (const [time, expectedStep] of [[2999, 100n], [3000, 1n], [3001, 1n]]) {
    const app = harness();
    app.state.setAmount('100');
    assert.equal(app.state.adjust(-1), 0n);
    assert.equal(app.state.step, 100n);
    app.at(time);
    assert.equal(app.state.step, expectedStep, `At ${time} ms`);
    assert.equal(app.state.adjust(-1), -expectedStep);
    assert.equal(app.state.step, expectedStep);
  }
});

test('typing zero creates the same buffer, while saving zero again or invalid input cannot extend it', () => {
  const app = harness();
  app.state.setAmount('-1000');
  app.at(100);
  assert.equal(app.state.setAmount('0'), true);
  assert.equal(app.state.step, 1000n);
  app.at(2100);
  assert.equal(app.state.setAmount(0n), true);
  assert.equal(app.state.setAmount('invalid'), false);
  assert.equal(app.state.amount, 0n);
  app.at(3099);
  assert.equal(app.state.step, 1000n);
  app.at(3100);
  assert.equal(app.state.step, 1n);
  assert.equal(app.state.adjust(1), 1n);
});

test('editing a nonzero amount clears the zero buffer and subsequent adjustments use the new magnitude', () => {
  const app = harness();
  app.state.setAmount('1000');
  app.state.adjust(-1);
  assert.equal(app.state.step, 1000n);
  app.at(500);
  app.state.setAmount('-23');
  assert.equal(app.state.step, 10n);
  assert.equal(app.state.adjust(1), -13n);
  assert.equal(app.state.adjust(1), -3n);
  assert.equal(app.state.step, 1n);
  app.state.setAmount('0');
  assert.equal(app.state.step, 1n);
  assert.equal(app.state.adjust(-1), -1n);
});

test('taps return the current signed amount and add positive, zero, or negative values to balance', () => {
  const { state } = harness();
  assert.equal(state.tap(), 1n);
  assert.equal(state.balance, 1n);
  state.setAmount('12');
  assert.equal(state.tap(), 12n);
  assert.equal(state.balance, 13n);
  state.setAmount('0');
  assert.equal(state.tap(), 0n);
  assert.equal(state.balance, 13n);
  state.setAmount('-20');
  assert.equal(state.tap(), -20n);
  assert.equal(state.balance, -7n);
  assert.equal(state.amount, -20n);
});

test('large amounts, adjustments, and balance remain exact beyond Number precision', () => {
  const { state } = harness();
  const amount = 123456789012345678901234567890n;
  const step = 100000000000000000000000000000n;
  assert.equal(state.setAmount(amount.toString()), true);
  assert.equal(state.step, step);
  assert.equal(state.adjust(1), amount + step);
  assert.equal(state.tap(), amount + step);
  assert.equal(state.balance, amount + step);
  state.setAmount(-amount);
  assert.equal(state.step, step);
  assert.equal(state.tap(), -amount);
  assert.equal(state.balance, step);
});
