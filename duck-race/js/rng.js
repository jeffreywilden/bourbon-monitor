// Fair winner selection using the browser's cryptographically secure RNG.
// Rejection sampling removes modulo bias, so every entry has exactly 1/n odds.
window.DR = window.DR || {};

(function () {
  const buf = new Uint32Array(1);
  const RANGE = 0x100000000; // 2^32

  DR.randomInt = function (n) {
    if (!Number.isInteger(n) || n <= 0) throw new Error('randomInt: n must be a positive integer');
    const limit = RANGE - (RANGE % n);
    let x;
    do {
      crypto.getRandomValues(buf);
      x = buf[0];
    } while (x >= limit);
    return x % n;
  };
})();
