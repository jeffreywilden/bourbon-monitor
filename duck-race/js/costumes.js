// Seasonal duck costumes. Each costume is drawn once onto a sprite canvas
// (duck + costume), so even thousands of ducks cost one drawImage each.
//
// Base duck coordinates (256 x 256 box): beak tip ~ (250, 95), waterline ~ y 190,
// head circle center (176, 88) r 52. Sprites add padding for hats and tails.
window.DR = window.DR || {};

(function () {
  const PAD_X = 32, PAD_Y = 100;
  DR.SPRITE = { w: 320, h: 360, ax: 250 + PAD_X, ay: 190 + PAD_Y, bodyX: 130 + PAD_X };

  // ---------- helpers ----------
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function fillStroke(g, fill, stroke, lw) {
    g.fillStyle = fill; g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 5; g.stroke(); }
  }
  function circle(g, x, y, r, fill, stroke, lw) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); fillStroke(g, fill, stroke, lw);
  }
  function heartPath(g, x, y, s) {
    g.beginPath();
    g.moveTo(x, y + s * 0.9);
    g.bezierCurveTo(x - s * 1.4, y, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
    g.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y, x, y + s * 0.9);
    g.closePath();
  }
  function starPath(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    g.closePath();
  }
  // Draw in "hat space": origin on top of the head, tilted back a little.
  function onHead(g, fn, dx, dy, rot) {
    g.save();
    g.translate(168 + (dx || 0), 44 + (dy || 0));
    g.rotate(rot == null ? -0.22 : rot);
    fn(g);
    g.restore();
  }

  // ---------- base duck ----------
  function drawDuck(g) {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.fillStyle = '#FFD21F';
    g.strokeStyle = '#C99700';
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(32, 150); g.quadraticCurveTo(8, 92, 46, 104); g.quadraticCurveTo(62, 120, 74, 142); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(122, 165, 98, 60, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(176, 88, 52, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(152, 128, 42, 30, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#F2B807'; g.beginPath(); g.ellipse(108, 158, 50, 28, -0.25, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(160, 58, 18, 9, -0.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(214, 80); g.quadraticCurveTo(252, 82, 250, 98); g.quadraticCurveTo(242, 114, 211, 108); g.closePath();
    fillStroke(g, '#FF7A1A', '#C4520A', 5);
    circle(g, 191, 74, 10, '#1b1b1b');
    circle(g, 194, 70, 3.5, '#fff');
    circle(g, 180, 106, 11, 'rgba(255,130,70,.35)');
  }

  // ---------- hats (hat space: brim at y = 0, centered on x = 0) ----------
  function coneHat(o) {
    return (g) => {
      const path = () => {
        g.beginPath();
        g.moveTo(-50, 0);
        g.quadraticCurveTo(-30 + o.tipX * 0.2, -o.h * 0.6, o.tipX, -o.h);
        g.quadraticCurveTo(12 + o.tipX * 0.1, -o.h * 0.5, 50, 0);
        g.closePath();
      };
      path(); g.fillStyle = o.color; g.fill();
      if (o.stripes) {
        g.save(); path(); g.clip();
        g.strokeStyle = o.stripes; g.lineWidth = 12;
        for (let k = -220; k < 220; k += 34) { g.beginPath(); g.moveTo(k, 10); g.lineTo(k + 120, -170); g.stroke(); }
        g.restore();
      }
      path(); g.strokeStyle = o.dark; g.lineWidth = 5; g.stroke();
      if (o.band) {
        rr(g, -58, -14, 116, 26, 13);
        g.fillStyle = o.band; g.fill();
        if (o.band2) {
          g.save(); rr(g, -58, -14, 116, 26, 13); g.clip();
          g.fillStyle = o.band2;
          for (let x = -58; x < 60; x += 24) g.fillRect(x, -14, 12, 26);
          g.restore();
        }
        rr(g, -58, -14, 116, 26, 13); g.strokeStyle = o.bandStroke || 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.stroke();
      }
      if (o.tip === 'pom') {
        circle(g, o.tipX, -o.h, 17, o.pom || '#fff', 'rgba(0,0,0,.2)', 3);
      } else if (o.tip === 'bell') {
        circle(g, o.tipX, -o.h, 13, '#f2c230', '#a07a10', 3);
        circle(g, o.tipX, -o.h + 5, 3, '#6b4f00');
      }
    };
  }

  function topHat(o) {
    return (g) => {
      const h = o.h || 92;
      const tb = o.taper ? 32 : 42; // top half-width
      g.beginPath(); g.ellipse(0, 0, o.brim || 62, 13, 0, 0, Math.PI * 2); fillStroke(g, o.color, o.dark, 5);
      const crown = () => { g.beginPath(); g.moveTo(-38, -2); g.lineTo(-tb, -h); g.lineTo(tb, -h); g.lineTo(38, -2); g.closePath(); };
      crown(); g.fillStyle = o.color; g.fill();
      if (o.stripes) {
        g.save(); crown(); g.clip(); g.fillStyle = o.stripes;
        for (let x = -50; x < 50; x += 24) g.fillRect(x, -h, 12, h);
        g.restore();
      }
      crown(); g.strokeStyle = o.dark; g.lineWidth = 5; g.stroke();
      g.beginPath(); g.ellipse(0, -h, tb, 8, 0, 0, Math.PI * 2); fillStroke(g, o.top || o.color, o.dark, 4);
      g.fillStyle = o.band; g.fillRect(-38, -28, 76, 20);
      if (o.stars) for (const x of [-22, 0, 22]) { starPath(g, x, -18, 8); g.fillStyle = '#fff'; g.fill(); }
      if (o.buckle) { g.strokeStyle = '#f2c230'; g.lineWidth = 5; g.strokeRect(-11, -29, 22, 22); }
    };
  }

  function beanie(o) {
    return (g) => {
      const dome = () => { g.beginPath(); g.moveTo(-54, 0); g.bezierCurveTo(-54, -74, 54, -74, 54, 0); g.closePath(); };
      dome(); g.fillStyle = o.color; g.fill();
      g.save(); dome(); g.clip(); g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 4;
      for (let x = -50; x < 54; x += 14) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x * 0.6, -60); g.stroke(); }
      g.restore();
      dome(); g.strokeStyle = o.dark; g.lineWidth = 5; g.stroke();
      rr(g, -58, -14, 116, 28, 12); fillStroke(g, o.cuff, o.dark, 4);
      circle(g, 0, -60, 17, o.pom, 'rgba(0,0,0,.2)', 3);
    };
  }

  function witchHat(g) {
    g.beginPath(); g.ellipse(0, -2, 84, 15, 0, 0, Math.PI * 2); fillStroke(g, '#2a1d3a', '#120a1c', 5);
    g.beginPath(); g.moveTo(-40, -6); g.lineTo(-8, -96); g.quadraticCurveTo(12, -132, 52, -126);
    g.quadraticCurveTo(22, -112, 14, -90); g.lineTo(40, -6); g.closePath();
    fillStroke(g, '#2a1d3a', '#120a1c', 5);
    g.fillStyle = '#8e44ad'; g.fillRect(-36, -30, 72, 18);
    g.strokeStyle = '#f2c230'; g.lineWidth = 4; g.strokeRect(-9, -31, 18, 20);
  }

  function pumpkinHat(g) {
    g.beginPath(); g.ellipse(0, 0, 60, 54, 0, Math.PI, Math.PI * 2); g.closePath(); fillStroke(g, '#f28c1b', '#b35a00', 5);
    g.strokeStyle = '#c96a0c'; g.lineWidth = 4;
    for (const rx of [22, 42]) { g.beginPath(); g.ellipse(0, 0, rx, 54, 0, Math.PI, Math.PI * 2); g.stroke(); }
    rr(g, -6, -70, 12, 20, 4); fillStroke(g, '#4a7c2a', '#2e5418', 3);
    g.beginPath(); g.ellipse(16, -62, 14, 6, -0.4, 0, Math.PI * 2); fillStroke(g, '#5c9a35', '#2e5418', 3);
    // jack-o-lantern face
    g.fillStyle = '#5a2a00';
    g.beginPath(); g.moveTo(-26, -26); g.lineTo(-14, -40); g.lineTo(-6, -26); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(8, -26); g.lineTo(20, -40); g.lineTo(28, -26); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-22, -14); g.lineTo(28, -14); g.lineTo(20, -6); g.lineTo(-14, -6); g.closePath(); g.fill();
  }

  function devilHorns(g) {
    for (const x0 of [-24, 22]) {
      g.beginPath(); g.moveTo(x0 - 14, 2); g.quadraticCurveTo(x0 - 12, -30, x0 + 10, -50);
      g.quadraticCurveTo(x0 + 2, -24, x0 + 14, 2); g.closePath();
      fillStroke(g, '#d62828', '#7a0d0d', 4);
    }
  }

  function antlers(g) {
    const branches = [
      [[-22, 4], [-40, -48], [-60, -82]], [[-35, -36], [-60, -42]], [[-50, -64], [-44, -94]],
      [[22, 4], [36, -46], [56, -80]], [[31, -34], [56, -38]], [[46, -62], [70, -68]],
    ];
    for (const [w, c] of [[14, '#5a3818'], [8, '#a8743f']]) {
      g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const b of branches) { g.beginPath(); g.moveTo(b[0][0], b[0][1]); for (const p of b.slice(1)) g.lineTo(p[0], p[1]); g.stroke(); }
    }
  }

  function headband(g, color) {
    g.beginPath(); g.arc(0, 12, 56, Math.PI * 1.1, Math.PI * 1.9); g.strokeStyle = color; g.lineWidth = 9; g.lineCap = 'round'; g.stroke();
  }

  function bunnyEars(g) {
    for (const [x, rot] of [[-22, -0.28], [22, 0.12]]) {
      g.save(); g.translate(x, -6); g.rotate(rot);
      g.beginPath(); g.ellipse(0, -46, 17, 48, 0, 0, Math.PI * 2); fillStroke(g, '#ffffff', '#c9c9c9', 4);
      g.beginPath(); g.ellipse(0, -46, 8, 35, 0, 0, Math.PI * 2); g.fillStyle = '#ffb3cf'; g.fill();
      g.restore();
    }
    headband(g, '#ff9ec7');
  }

  function boppers(shape, color) {
    return (g) => {
      headband(g, color);
      for (const [x0, x1] of [[-24, -36], [24, 34]]) {
        g.strokeStyle = '#333'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(x0, -4); g.quadraticCurveTo(x0 + 8, -34, x1, -58); g.stroke();
        if (shape === 'heart') { heartPath(g, x1, -70, 18); fillStroke(g, '#e0245e', '#8f1037', 3); }
        else {
          for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) circle(g, x1 + Math.cos(a) * 11, -70 + Math.sin(a) * 11, 11, '#2fa84f', '#17672c', 3);
        }
      }
    };
  }

  function flowerCrown(g) {
    g.beginPath(); g.arc(0, 30, 58, Math.PI * 1.15, Math.PI * 1.85); g.strokeStyle = '#4f8f3a'; g.lineWidth = 6; g.stroke();
    const cols = ['#ff6fa8', '#ffffff', '#b28dff', '#ff9f43', '#ff6fa8', '#ffffff', '#b28dff'];
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * 1.15 + (k / 6) * Math.PI * 0.7;
      const x = Math.cos(a) * 58, y = 30 + Math.sin(a) * 58;
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        circle(g, x + Math.cos(pa) * 8, y + Math.sin(pa) * 8, 7, cols[k], 'rgba(0,0,0,.15)', 1.5);
      }
      circle(g, x, y, 5, '#ffd23f');
    }
  }

  function strawHat(g) {
    g.beginPath(); g.ellipse(0, 0, 88, 18, 0, 0, Math.PI * 2); fillStroke(g, '#e9c46a', '#b8913a', 4);
    g.beginPath(); g.moveTo(-46, -4); g.bezierCurveTo(-46, -60, 46, -60, 46, -4); g.closePath(); fillStroke(g, '#e9c46a', '#b8913a', 4);
    g.fillStyle = '#d62828'; g.fillRect(-46, -18, 92, 12);
  }

  function cap(color, dark) {
    return (g) => {
      g.beginPath(); g.ellipse(62, -2, 44, 11, 0.12, 0, Math.PI * 2); fillStroke(g, dark, 'rgba(0,0,0,.35)', 3);
      g.beginPath(); g.moveTo(-52, 0); g.bezierCurveTo(-52, -66, 52, -66, 52, 0); g.closePath(); fillStroke(g, color, dark, 5);
      circle(g, 0, -49, 6, dark);
    };
  }

  // ---------- face / neck / body pieces (base coords) ----------
  function redNose(g) {
    circle(g, 247, 92, 13, '#e01e1e', '#8f1010', 4);
    circle(g, 243, 87, 4, 'rgba(255,255,255,.8)');
  }

  function glasses(shape, color) {
    return (g) => {
      g.strokeStyle = '#222'; g.lineWidth = 5; g.beginPath(); g.moveTo(194, 66); g.lineTo(128, 60); g.stroke();
      if (shape === 'round') { circle(g, 194, 76, 18, color, '#000', 4); }
      else if (shape === 'heart') { heartPath(g, 194, 78, 19); fillStroke(g, color, '#7a0d2e', 4); }
      else { starPath(g, 194, 76, 24); fillStroke(g, color, 'rgba(0,0,0,.45)', 3); }
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(186, 68); g.lineTo(194, 64); g.stroke();
    };
  }

  function scarf(c1, c2) {
    return (g) => {
      const wrap = () => { g.beginPath(); g.ellipse(152, 136, 54, 17, 0.1, 0, Math.PI * 2); };
      // hanging tail
      g.save(); g.translate(124, 140); g.rotate(0.22);
      rr(g, -15, 0, 30, 64, 8); g.fillStyle = c1; g.fill();
      g.save(); rr(g, -15, 0, 30, 64, 8); g.clip(); g.fillStyle = c2; for (let y = 8; y < 64; y += 18) g.fillRect(-15, y, 30, 8); g.restore();
      rr(g, -15, 0, 30, 64, 8); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.stroke();
      g.restore();
      wrap(); g.fillStyle = c1; g.fill();
      g.save(); wrap(); g.clip(); g.fillStyle = c2; for (let x = 96; x < 210; x += 22) g.fillRect(x, 110, 10, 50); g.restore();
      wrap(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.stroke();
    };
  }

  function wreath(g) {
    g.beginPath(); g.ellipse(152, 136, 56, 18, 0.1, 0, Math.PI * 2);
    g.strokeStyle = '#1f6b2a'; g.lineWidth = 18; g.stroke();
    g.strokeStyle = '#2e9e47'; g.lineWidth = 10; g.setLineDash([10, 8]); g.stroke(); g.setLineDash([]);
    for (let a = 0.3; a < 3; a += 0.45) circle(g, 152 + Math.cos(a) * 56, 136 + Math.sin(a) * 18, 5, '#e01e1e');
    // bow
    g.fillStyle = '#d62828';
    g.beginPath(); g.moveTo(200, 146); g.lineTo(184, 134); g.lineTo(184, 158); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(200, 146); g.lineTo(216, 134); g.lineTo(216, 158); g.closePath(); g.fill();
    circle(g, 200, 146, 5, '#a01818');
  }

  function bowtie(color) {
    return (g) => {
      const cx = 198, cy = 140;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - 20, cy - 13); g.lineTo(cx - 20, cy + 13); g.closePath(); fillStroke(g, color, 'rgba(0,0,0,.35)', 3);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 20, cy - 13); g.lineTo(cx + 20, cy + 13); g.closePath(); fillStroke(g, color, 'rgba(0,0,0,.35)', 3);
      circle(g, cx, cy, 6, color, 'rgba(0,0,0,.35)', 3);
    };
  }

  function earmuffs(g) {
    g.beginPath(); g.arc(172, 90, 60, Math.PI * 1.12, Math.PI * 1.88); g.strokeStyle = '#6c6f93'; g.lineWidth = 9; g.stroke();
    circle(g, 156, 94, 23, '#ff6fa8', '#c23a75', 4);
    for (let a = 0; a < 6.28; a += 0.9) circle(g, 156 + Math.cos(a) * 12, 94 + Math.sin(a) * 12, 5, 'rgba(255,255,255,.35)');
  }

  function vampireBack(g) {
    g.beginPath(); g.ellipse(112, 150, 116, 74, 0, 0, Math.PI * 2); fillStroke(g, '#1b1b2a', '#000', 4);
    g.beginPath(); g.moveTo(132, 96); g.lineTo(98, 6); g.lineTo(150, 54); g.lineTo(156, 0); g.lineTo(178, 46); g.closePath();
    fillStroke(g, '#1b1b2a', '#000', 4);
    g.beginPath(); g.moveTo(134, 88); g.lineTo(110, 26); g.lineTo(148, 62); g.closePath(); g.fillStyle = '#8b0000'; g.fill();
  }
  function fangs(g) {
    g.fillStyle = '#fff'; g.strokeStyle = '#999'; g.lineWidth = 2;
    for (const x of [220, 234]) { g.beginPath(); g.moveTo(x - 4, 107); g.lineTo(x, 121); g.lineTo(x + 4, 107); g.closePath(); g.fill(); g.stroke(); }
  }

  function turkeyBack(g) {
    const cols = ['#8b4513', '#d2691e', '#e8a33d', '#b5341e', '#8b4513', '#d2691e', '#e8a33d'];
    for (let k = 0; k < 7; k++) {
      const a = -2.75 + k * 0.3;
      g.save(); g.translate(64 + Math.cos(a) * 62, 132 + Math.sin(a) * 62); g.rotate(a + Math.PI / 2);
      g.beginPath(); g.ellipse(0, 0, 20, 60, 0, 0, Math.PI * 2); fillStroke(g, cols[k], 'rgba(0,0,0,.3)', 3);
      g.restore();
    }
  }

  // ---------- costume catalog ----------
  const H = (fn, dx, dy, rot) => (g) => onHead(g, fn, dx, dy, rot);
  const COSTUMES = {
    plain: {},
    santa: { front: [H(coneHat({ color: '#d62828', dark: '#8f1515', h: 104, tipX: -64, band: '#fff', tip: 'pom' }))] },
    elf: { front: [H(coneHat({ color: '#2e9e47', dark: '#1d6b2f', h: 122, tipX: 34, band: '#d62828', band2: '#fff', tip: 'bell' }))] },
    reindeer: { front: [H(antlers, 0, 6, -0.1), redNose] },
    winterRed: { front: [scarf('#2e9e47', '#d62828'), H(beanie({ color: '#d62828', dark: '#8f1515', cuff: '#fff', pom: '#fff' }))] },
    wreath: { front: [wreath, H(coneHat({ color: '#d62828', dark: '#8f1515', h: 90, tipX: -50, band: '#fff', tip: 'pom' }))] },
    partyPurple: { front: [H(coneHat({ color: '#7b4dff', dark: '#4527a0', h: 104, tipX: 0, stripes: '#ffd23f', tip: 'pom', pom: '#ff4fa3' }), 0, 0, -0.12)] },
    partyPink: { front: [H(coneHat({ color: '#ff4fa3', dark: '#b0246a', h: 104, tipX: 0, stripes: '#ffffff', tip: 'pom', pom: '#3ad0ff' }), 0, 0, -0.12)] },
    topHatGold: { front: [bowtie('#1b1b1b'), H(topHat({ color: '#1b1b1b', dark: '#000', band: '#ffd23f' }))] },
    starGlassesPink: { front: [glasses('star', '#ff4fa3')] },
    starGlassesBlue: { front: [glasses('star', '#3a6df0')] },
    beanieBlue: { front: [scarf('#3a6df0', '#ffffff'), H(beanie({ color: '#3a6df0', dark: '#1f3c88', cuff: '#ffffff', pom: '#ffffff' }))] },
    beanieTeal: { front: [scarf('#16a6a0', '#ffd23f'), H(beanie({ color: '#16a6a0', dark: '#0b6b67', cuff: '#ffd23f', pom: '#ffd23f' }))] },
    earmuffs: { front: [scarf('#ff6fa8', '#ffffff'), earmuffs] },
    heartBoppers: { front: [H(boppers('heart', '#e0245e'))] },
    heartGlasses: { front: [glasses('heart', '#ff4f8b')] },
    redBowtie: { front: [bowtie('#e0245e')] },
    leprechaun: { front: [H(topHat({ color: '#1f8a3b', dark: '#0f5222', band: '#111', buckle: true, h: 84 }))] },
    shamrockBoppers: { front: [H(boppers('shamrock', '#2fa84f'))] },
    greenBowtie: { front: [bowtie('#2fa84f')] },
    bunny: { front: [H(bunnyEars, 0, 0, -0.15)] },
    flowers: { front: [H(flowerCrown, 0, 0, -0.15)] },
    strawHat: { front: [H(strawHat)] },
    shades: { front: [glasses('round', '#1b1b1b')] },
    strawShades: { front: [glasses('round', '#1b1b1b'), H(strawHat)] },
    capRed: { front: [H(cap('#d62828', '#8f1515'), 0, 0, -0.1)] },
    capBlue: { front: [glasses('round', '#1b1b1b'), H(cap('#3a6df0', '#1f3c88'), 0, 0, -0.1)] },
    uncleSam: { front: [H(topHat({ color: '#ffffff', dark: '#8a8a8a', stripes: '#d62828', band: '#1f3c88', stars: true, top: '#1f3c88', h: 100 }))] },
    beanieFall: { front: [scarf('#7a3e12', '#e8a33d'), H(beanie({ color: '#e8742a', dark: '#9a4410', cuff: '#7a3e12', pom: '#e8a33d' }))] },
    witch: { front: [H(witchHat)] },
    pumpkin: { front: [H(pumpkinHat, 0, 4)] },
    vampire: { back: [vampireBack], front: [fangs] },
    devil: { front: [H(devilHorns, 0, 4, -0.15)] },
    pilgrim: { front: [H(topHat({ color: '#222', dark: '#000', band: '#555', buckle: true, h: 80, taper: true, brim: 70 }))] },
    turkey: { back: [turkeyBack] },
  };

  DR.THEMES = {
    christmas: { label: 'Christmas', items: [['santa', 4], ['elf', 2], ['reindeer', 3], ['winterRed', 2], ['wreath', 1], ['plain', 1]] },
    newyear: { label: "New Year's", items: [['partyPurple', 3], ['partyPink', 2], ['topHatGold', 2], ['starGlassesPink', 2], ['plain', 1]] },
    winter: { label: 'Winter', items: [['beanieBlue', 3], ['beanieTeal', 2], ['earmuffs', 2], ['plain', 1]] },
    valentine: { label: "Valentine's Day", items: [['heartBoppers', 3], ['heartGlasses', 3], ['redBowtie', 1], ['plain', 1]] },
    stpatricks: { label: "St. Patrick's Day", items: [['leprechaun', 4], ['shamrockBoppers', 3], ['greenBowtie', 1], ['plain', 1]] },
    spring: { label: 'Spring', items: [['bunny', 3], ['flowers', 3], ['strawHat', 1], ['plain', 1]] },
    summer: { label: 'Summer', items: [['shades', 3], ['strawShades', 2], ['capRed', 1], ['capBlue', 1], ['plain', 1]] },
    july4: { label: 'Fourth of July', items: [['uncleSam', 4], ['starGlassesBlue', 2], ['plain', 1]] },
    fall: { label: 'Fall', items: [['beanieFall', 3], ['strawHat', 1], ['capRed', 1], ['plain', 1]] },
    halloween: { label: 'Halloween', items: [['witch', 3], ['pumpkin', 3], ['vampire', 2], ['devil', 2], ['plain', 1]] },
    thanksgiving: { label: 'Thanksgiving', items: [['pilgrim', 3], ['turkey', 3], ['beanieFall', 1], ['plain', 1]] },
    none: { label: 'No costumes', items: [['plain', 1]] },
  };

  DR.themeForDate = function (d) {
    const m = d.getMonth() + 1, day = d.getDate();
    if (m === 12) return day <= 26 ? 'christmas' : 'newyear';
    if (m === 1) return day <= 5 ? 'newyear' : 'winter';
    if (m === 2) return day <= 15 ? 'valentine' : 'winter';
    if (m === 3) return day <= 17 ? 'stpatricks' : 'spring';
    if (m === 4 || m === 5) return 'spring';
    if (m === 6) return day >= 25 ? 'july4' : 'summer';
    if (m === 7) return day <= 5 ? 'july4' : 'summer';
    if (m === 8) return 'summer';
    if (m === 9) return 'fall';
    if (m === 10) return 'halloween';
    return 'thanksgiving'; // November
  };

  const cache = {};
  function makeSprite(costume) {
    const c = document.createElement('canvas');
    c.width = DR.SPRITE.w;
    c.height = DR.SPRITE.h;
    const g = c.getContext('2d');
    g.translate(PAD_X, PAD_Y);
    for (const f of costume.back || []) { g.save(); f(g); g.restore(); }
    drawDuck(g);
    for (const f of costume.front || []) { g.save(); f(g); g.restore(); }
    return c;
  }

  // Returns [{ name, weight, img }] for a theme (built once, then cached).
  DR.costumeSprites = function (theme) {
    if (!cache[theme]) {
      const t = DR.THEMES[theme] || DR.THEMES.none;
      cache[theme] = t.items.map(([name, weight]) => ({ name, weight, img: makeSprite(COSTUMES[name]) }));
    }
    return cache[theme];
  };

  DR.pickCostume = function (sprites) {
    let total = 0;
    for (const s of sprites) total += s.weight;
    let r = Math.random() * total;
    for (const s of sprites) { r -= s.weight; if (r < 0) return s.img; }
    return sprites[sprites.length - 1].img;
  };
})();
