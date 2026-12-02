// Race choreography. The winner is already decided (see rng.js); this module
// scripts a suspenseful race that ends with that duck crossing first at exactly
// the chosen race length.
//
// The race is split into checkpoints (about one every 3 seconds). At each
// checkpoint the script decides how far behind the front every duck is:
//   - The lead keeps changing hands among the front-runners.
//   - The real winner hangs back in the pack and isn't allowed to lead, then
//     surges through the field in the final stretch and takes the lead only in
//     the last few seconds.
//   - A couple of other ducks make fake late charges, so a late surge alone
//     never gives the result away.
// Positions between checkpoints use monotone cubic interpolation, so motion is
// smooth and ducks never swim backwards.
window.DR = window.DR || {};
// Up to this many ducks, every duck shows its name and the pack is kept on screen.
DR.ALL_NAMES_MAX = 150;

(function () {
  // Gentle acceleration off the start line, then a constant rate.
  function ease(u) {
    const a = 0.08;
    return u < a ? (u * u) / (2 * a) / (1 - a / 2) : (u - a / 2) / (1 - a / 2);
  }
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  // opts: { T: seconds, raceLen: world units from start to finish }
  DR.planRace = function (n, winner, opts) {
    const R = Math.random;
    const T = opts.T, raceLen = opts.raceLen;
    const small = n <= 12;
    const K = clamp(Math.round(T / 3), 3, 40);   // checkpoints
    const S = Math.max(1, Math.round(K * 0.2));  // final-stretch checkpoints
    const kSurge = K - S;

    const base = new Float64Array(K + 1);
    for (let k = 0; k <= K; k++) base[k] = ease(k / K);
    // How far the field strings out, as a fraction of the race. It's capped in
    // world units so most of the pack stays on screen.
    const spread = (k) => {
      const u = k / K;
      const w = small ? 200 + 900 * u : n <= DR.ALL_NAMES_MAX ? 250 + 900 * u : 350 + 2400 * u;
      return Math.min(0.45, w / raceLen);
    };

    // Where each duck likes to sit (0 = at the front, 1 = far back).
    const home = new Float64Array(n);
    const nonWinners = [];
    for (let i = 0; i < n; i++) if (i !== winner) nonWinners.push(i);
    if (small) {
      for (const i of nonWinners) home[i] = 0.03 + R() * 0.6;
    } else {
      for (const i of nonWinners) home[i] = 0.3 + R() * 0.7;
      // a group of front-runners who trade the lead
      const F = Math.min(nonWinners.length, 10);
      for (let f = 0; f < F; f++) {
        const j = f + Math.floor(R() * (nonWinners.length - f));
        [nonWinners[f], nonWinners[j]] = [nonWinners[j], nonWinners[f]];
        home[nonWinners[f]] = 0.03 + R() * 0.2;
      }
    }
    home[winner] = small ? 0.15 + R() * 0.55 : 0.3 + R() * 0.4;

    // Fake late chargers: back-markers who surge in the final stretch too.
    const chargers = new Set();
    const wantChargers = Math.min(2, nonWinners.length - 1);
    let guard = 0;
    while (chargers.size < wantChargers && guard++ < 200) {
      const i = nonWinners[Math.floor(R() * nonWinners.length)];
      if (home[i] > 0.25 || small) chargers.add(i);
    }

    const g = Float64Array.from(home);
    const P = new Float64Array(n * (K + 1)); // checkpoint positions (k = 0 is all zeros)
    let leader = -1;
    let winnerGapAtSurge = 0;

    for (let k = 1; k <= K; k++) {
      const final = k === K;
      const inStretch = k > kSurge;

      // Drift every non-winner toward their usual spot, with randomness.
      const jitter = small ? 0.3 : 0.2;
      if (leader === winner && k <= kSurge) g[winner] = 0.05 + R() * 0.15; // hand the lead back
      for (const i of nonWinners) {
        let target = home[i];
        if (inStretch && chargers.has(i)) target = 0.02;
        g[i] = clamp(g[i] + (target - g[i]) * 0.35 + (R() - 0.5) * jitter, 0.03, 1);
      }

      // The winner hangs back, then closes the gap in the final stretch.
      if (k <= kSurge) {
        g[winner] = clamp(g[winner] + (home[winner] - g[winner]) * 0.35 + (R() - 0.5) * 0.25, 0.25, 0.95);
        winnerGapAtSurge = g[winner];
      } else {
        g[winner] = winnerGapAtSurge * Math.pow((K - k) / S, 1.4);
      }

      if (!final) {
        // Pick the leader for this checkpoint, usually a new one.
        if (leader < 0 || R() < 0.85) {
          const pool = nonWinners.filter((i) => i !== leader).sort((a, b) => g[a] - g[b]).slice(0, 4);
          // Tiny fields: let the winner lead for a while mid-race too, or there's no back-and-forth.
          if (n <= 3 && k < kSurge && leader !== winner && R() < 0.5) pool.length = 0, pool.push(winner);
          const next = pool.length ? pool[Math.floor(R() * pool.length)] : leader;
          if (leader >= 0 && next !== leader) g[leader] = Math.max(g[leader], 0.05 + R() * 0.15);
          leader = next;
        }
        g[leader] = 0;
        // Outside a tiny-field mid-race lead, the winner never leads before the last segment.
        if (leader !== winner && g[winner] < 0.02) g[winner] = 0.02;
      } else {
        g[winner] = 0;
        // Photo finish: the last leader is right behind.
        // Keep at least ~25px between winner and runner-up so the result reads on camera.
        const minGap = Math.max(0.01, 25 / (spread(K) * raceLen));
        if (leader >= 0) g[leader] = minGap + R() * 0.03;
        for (const i of nonWinners) if (g[i] < minGap) g[i] = minGap;
      }

      const sp = spread(k);
      const minStep = 0.2 * (base[k] - base[k - 1]);
      for (let i = 0; i < n; i++) {
        const o = i * (K + 1);
        P[o + k] = Math.max(base[k] - g[i] * sp, P[o + k - 1] + minStep);
      }
    }
    P[winner * (K + 1) + K] = 1;

    // Monotone (Fritsch-Carlson style) slopes for each duck.
    const h = 1 / K;
    const M = new Float64Array(n * (K + 1));
    for (let i = 0; i < n; i++) {
      const o = i * (K + 1);
      M[o] = 0; // start from rest
      for (let k = 1; k < K; k++) {
        const d0 = (P[o + k] - P[o + k - 1]) / h;
        const d1 = (P[o + k + 1] - P[o + k]) / h;
        M[o + k] = d0 > 0 && d1 > 0 ? 2 / (1 / d0 + 1 / d1) : 0;
      }
      M[o + K] = (P[o + K] - P[o + K - 1]) / h;
    }

    return { n, K, kSurge, winner, P, M };
  };

  // Progress (0..1, where 1 = finish line) of duck i at normalized time u in [0, 1].
  DR.posAt = function (plan, i, u) {
    const K = plan.K, o = i * (K + 1);
    if (u <= 0) return 0;
    if (u >= 1) return plan.P[o + K];
    const s = u * K;
    const j = Math.min(K - 1, s | 0);
    const t = s - j, t2 = t * t, t3 = t2 * t, h = 1 / K;
    return (2 * t3 - 3 * t2 + 1) * plan.P[o + j] + (t3 - 2 * t2 + t) * h * plan.M[o + j]
      + (-2 * t3 + 3 * t2) * plan.P[o + j + 1] + (t3 - t2) * h * plan.M[o + j + 1];
  };
})();
