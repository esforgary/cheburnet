(() => {
  'use strict';

  class ClickerState {
    constructor(now = Date.now) {
      this.now = now;
      this.amount = 1n;
      this.balance = 0n;
      this.zeroStep = 1n;
      this.zeroUntil = 0;
    }

    get step() {
      if (this.amount === 0n) return this.now() < this.zeroUntil ? this.zeroStep : 1n;
      const absolute = this.amount < 0n ? -this.amount : this.amount;
      return 10n ** BigInt(absolute.toString().length - 1);
    }

    setAmount(raw) {
      const text = String(raw).trim();
      if (!/^[+-]?\d+$/.test(text)) return false;
      const next = BigInt(text);
      if (next === 0n && this.amount !== 0n) {
        this.zeroStep = this.step;
        this.zeroUntil = this.now() + 3000;
      } else if (next !== 0n) {
        this.zeroUntil = 0;
      }
      this.amount = next;
      return true;
    }

    adjust(direction) {
      if (direction !== 1 && direction !== -1) throw new RangeError('Direction must be 1 or -1');
      this.setAmount(this.amount + BigInt(direction) * this.step);
      return this.amount;
    }

    tap() {
      this.balance += this.amount;
      return this.amount;
    }
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { ClickerState };
  } else {
    globalThis.ClickerState = ClickerState;
  }
})();
