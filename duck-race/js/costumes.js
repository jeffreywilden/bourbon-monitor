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

  // ---------- more pieces ----------
  function crown(color, dark) {
    return (g) => {
      g.beginPath();
      g.moveTo(-40, 0); g.lineTo(-46, -48); g.lineTo(-22, -24); g.lineTo(0, -58); g.lineTo(22, -24); g.lineTo(46, -48); g.lineTo(40, 0);
      g.closePath(); fillStroke(g, color, dark, 4);
      circle(g, -22, -10, 6, '#e01e1e'); circle(g, 0, -10, 6, '#3a6df0'); circle(g, 22, -10, 6, '#2fa84f');
      for (const [x, y] of [[-46, -48], [0, -58], [46, -48]]) circle(g, x, y, 5, '#fff', dark, 2);
    };
  }
  function headBow(color, dark) {
    return (g) => {
      g.save(); g.translate(18, -8); g.rotate(0.2);
      g.beginPath(); g.ellipse(-22, -10, 24, 15, -0.4, 0, Math.PI * 2); fillStroke(g, color, dark, 4);
      g.beginPath(); g.ellipse(22, -10, 24, 15, 0.4, 0, Math.PI * 2); fillStroke(g, color, dark, 4);
      circle(g, 0, -8, 9, color, dark, 4);
      g.restore();
    };
  }
  function beret(color, dark) {
    return (g) => {
      g.beginPath(); g.ellipse(-6, -14, 64, 24, -0.12, 0, Math.PI * 2); fillStroke(g, color, dark, 5);
      g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.moveTo(-6, -38); g.lineTo(-2, -50); g.stroke();
    };
  }
  function cowboyHat(color, dark) {
    return (g) => {
      g.beginPath(); g.moveTo(-92, -14); g.quadraticCurveTo(-70, 16, 0, 12); g.quadraticCurveTo(70, 16, 92, -14);
      g.quadraticCurveTo(60, 0, 0, 2); g.quadraticCurveTo(-60, 0, -92, -14); g.closePath(); fillStroke(g, color, dark, 4);
      g.beginPath(); g.moveTo(-42, 2); g.bezierCurveTo(-50, -62, -12, -54, 0, -44); g.bezierCurveTo(12, -54, 50, -62, 42, 2); g.closePath();
      fillStroke(g, color, dark, 5);
      g.fillStyle = dark; g.fillRect(-42, -14, 84, 10);
    };
  }
  function sunVisor(color, dark) {
    return (g) => {
      g.beginPath(); g.ellipse(64, -4, 48, 12, 0.12, 0, Math.PI * 2); fillStroke(g, color, dark, 4);
      rr(g, -56, -16, 112, 18, 9); fillStroke(g, color, dark, 4);
    };
  }
  function chefHat(g) {
    for (const [x, y, r] of [[-28, -54, 26], [28, -54, 26], [0, -70, 30]]) circle(g, x, y, r, '#fff', '#b9b9b9', 4);
    rr(g, -44, -40, 88, 42, 8); fillStroke(g, '#fff', '#b9b9b9', 4);
  }
  function tricorn(g) {
    g.beginPath(); g.moveTo(-78, 2); g.quadraticCurveTo(-40, -92, 0, -70); g.quadraticCurveTo(40, -92, 78, 2);
    g.quadraticCurveTo(0, -24, -78, 2); g.closePath(); fillStroke(g, '#1b1b1b', '#000', 5);
    g.strokeStyle = '#f2c230'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-70, -4); g.quadraticCurveTo(0, -28, 70, -4); g.stroke();
    circle(g, 0, -44, 11, '#fff');
    g.fillStyle = '#1b1b1b'; g.fillRect(-6, -46, 4, 4); g.fillRect(2, -46, 4, 4);
  }
  function catEars(color, inner) {
    return (g) => {
      for (const [x, rot] of [[-26, -0.25], [24, 0.15]]) {
        g.save(); g.translate(x, -6); g.rotate(rot);
        g.beginPath(); g.moveTo(-20, 4); g.lineTo(0, -46); g.lineTo(20, 4); g.closePath(); fillStroke(g, color, '#000', 4);
        g.beginPath(); g.moveTo(-10, 0); g.lineTo(0, -28); g.lineTo(10, 0); g.closePath(); g.fillStyle = inner; g.fill();
        g.restore();
      }
      headband(g, color);
    };
  }
  function earmuffsC(color, dark) {
    return (g) => {
      g.beginPath(); g.arc(172, 90, 60, Math.PI * 1.12, Math.PI * 1.88); g.strokeStyle = '#6c6f93'; g.lineWidth = 9; g.stroke();
      circle(g, 156, 94, 23, color, dark, 4);
      for (let a = 0; a < 6.28; a += 0.9) circle(g, 156 + Math.cos(a) * 12, 94 + Math.sin(a) * 12, 5, 'rgba(255,255,255,.35)');
    };
  }
  function bandana(color, dot) {
    return (g) => {
      g.beginPath(); g.ellipse(152, 132, 52, 12, 0.1, 0, Math.PI * 2); g.fillStyle = color; g.fill();
      g.beginPath(); g.moveTo(150, 126); g.lineTo(216, 132); g.lineTo(190, 176); g.closePath(); fillStroke(g, color, 'rgba(0,0,0,.3)', 3);
      for (const [x, y] of [[176, 138], [196, 140], [188, 156], [166, 132]]) circle(g, x, y, 3.5, dot);
    };
  }
  function lei(colors) {
    return (g) => {
      for (let k = 0; k < 11; k++) {
        const a = 0.15 + k * 0.28;
        const x = 152 + Math.cos(a) * 56, y = 136 + Math.sin(a) * 19;
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2;
          circle(g, x + Math.cos(pa) * 6, y + Math.sin(pa) * 6, 6, colors[k % colors.length], 'rgba(0,0,0,.15)', 1.5);
        }
        circle(g, x, y, 3.5, '#fff6a8');
      }
    };
  }
  function jingleCollar(g) {
    g.beginPath(); g.ellipse(152, 136, 54, 16, 0.1, 0, Math.PI * 2); g.strokeStyle = '#b3121b'; g.lineWidth = 12; g.stroke();
    for (const a of [0.5, 1.2, 1.9]) {
      const x = 152 + Math.cos(a) * 54, y = 136 + Math.sin(a) * 16 + 10;
      circle(g, x, y, 9, '#f2c230', '#a07a10', 3);
      g.fillStyle = '#6b4f00'; g.fillRect(x - 5, y + 2, 10, 2);
    }
  }
  function napkinBib(g) {
    g.beginPath(); g.moveTo(150, 124); g.lineTo(220, 130); g.lineTo(194, 184); g.closePath(); fillStroke(g, '#ffffff', '#c9c9c9', 3);
    g.strokeStyle = '#d62828'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(162, 138); g.lineTo(208, 142); g.stroke();
    g.beginPath(); g.moveTo(172, 154); g.lineTo(202, 156); g.stroke();
  }
  function capeBack(lining) {
    return (g) => {
      g.beginPath(); g.ellipse(112, 150, 116, 74, 0, 0, Math.PI * 2); fillStroke(g, '#1b1b2a', '#000', 4);
      g.beginPath(); g.moveTo(132, 96); g.lineTo(98, 6); g.lineTo(150, 54); g.lineTo(156, 0); g.lineTo(178, 46); g.closePath();
      fillStroke(g, '#1b1b2a', '#000', 4);
      g.beginPath(); g.moveTo(134, 88); g.lineTo(110, 26); g.lineTo(148, 62); g.closePath(); g.fillStyle = lining; g.fill();
    };
  }
  function eyePatch(g) {
    g.strokeStyle = '#111'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(140, 50); g.lineTo(222, 92); g.stroke();
    g.beginPath(); g.ellipse(191, 75, 15, 13, 0.2, 0, Math.PI * 2); fillStroke(g, '#111', '#000', 2);
  }
  function beard(color, dark) {
    return (g) => {
      g.beginPath(); g.moveTo(150, 96); g.quadraticCurveTo(150, 176, 204, 170); g.quadraticCurveTo(236, 150, 224, 108);
      g.quadraticCurveTo(200, 122, 176, 112); g.closePath(); fillStroke(g, color, dark, 4);
      g.strokeStyle = dark; g.lineWidth = 3;
      for (const [x, y] of [[176, 140], [196, 150], [210, 132]]) { g.beginPath(); g.arc(x, y, 7, 0.3, 2.6); g.stroke(); }
    };
  }
  function mustache(color) {
    return (g) => {
      g.fillStyle = color;
      g.beginPath(); g.moveTo(212, 108); g.quadraticCurveTo(200, 124, 184, 112); g.quadraticCurveTo(196, 116, 212, 104); g.fill();
      g.beginPath(); g.moveTo(214, 108); g.quadraticCurveTo(232, 126, 248, 112); g.quadraticCurveTo(234, 118, 216, 104); g.fill();
    };
  }

  // ---------- seasonal parts ----------
  // A costume is one hat + one neck piece + one face piece (+ a back piece for
  // Thanksgiving), any of which may be empty. Every combination is a unique costume.
  const H = (fn, dx, dy, rot) => (g) => onHead(g, fn, dx, dy, rot);
  const F = (draw) => ({ front: draw });
  const cone = (color, dark, o) => coneHat(Object.assign({ color, dark, h: 104, tipX: 0, tip: 'pom' }, o));
  const party = (color, dark, stripes, pom) => F(H(cone(color, dark, { stripes, pom }), 0, 0, -0.12));
  const bean = (color, dark, cuff, pom) => F(H(beanie({ color, dark, cuff, pom })));
  const tie = (c) => F(bowtie(c));
  const sc = (a, b) => F(scarf(a, b));

  const P = {
    // Christmas
    santaRed: F(H(cone('#d62828', '#8f1515', { tipX: -64, band: '#fff' }))),
    santaGreen: F(H(cone('#1f8a3b', '#0f5222', { tipX: -64, band: '#fff' }))),
    elfGreen: F(H(cone('#2e9e47', '#1d6b2f', { h: 122, tipX: 34, band: '#d62828', band2: '#fff', tip: 'bell' }))),
    elfRed: F(H(cone('#d62828', '#8f1515', { h: 122, tipX: 34, band: '#2e9e47', band2: '#fff', tip: 'bell' }))),
    beanieRed: bean('#d62828', '#8f1515', '#fff', '#fff'),
    beanieGreen: bean('#2e9e47', '#1d6b2f', '#fff', '#d62828'),
    beanieWhite: bean('#f4f4f4', '#b9b9b9', '#d62828', '#d62828'),
    antlers: F(H(antlers, 0, 6, -0.1)),
    scarfGR: sc('#2e9e47', '#d62828'), scarfRW: sc('#d62828', '#ffffff'), scarfWG: sc('#ffffff', '#2e9e47'),
    wreath: F(wreath), jingle: F(jingleCollar), tieRed: tie('#d62828'),
    redNose: F(redNose),
    // New Year's
    partyPurple: party('#7b4dff', '#4527a0', '#ffd23f', '#ff4fa3'),
    partyPink: party('#ff4fa3', '#b0246a', '#ffffff', '#3ad0ff'),
    partyTeal: party('#16a6a0', '#0b6b67', '#ffffff', '#ffd23f'),
    partyBlack: party('#1b1b1b', '#000000', '#c0c0c0', '#ffd23f'),
    topHatBlack: F(H(topHat({ color: '#1b1b1b', dark: '#000', band: '#ffd23f' }))),
    topHatSilver: F(H(topHat({ color: '#c0c0c8', dark: '#7a7a85', band: '#1b1b1b' }))),
    crownGold: F(H(crown('#f2c230', '#a07a10'))),
    tieBlack: tie('#1b1b1b'), tieGold: tie('#f2c230'), tieSilver: tie('#c0c0c8'), scarfSilver: sc('#c0c0c8', '#1b1b1b'),
    starPink: F(glasses('star', '#ff4fa3')), starBlue: F(glasses('star', '#3a6df0')), mustacheBlack: F(mustache('#1b1b1b')),
    // Winter
    beanieBlue: bean('#3a6df0', '#1f3c88', '#ffffff', '#ffffff'),
    beanieTeal: bean('#16a6a0', '#0b6b67', '#ffd23f', '#ffd23f'),
    beaniePurple: bean('#8e44ad', '#5b2470', '#ff9ec7', '#ff9ec7'),
    beanieGray: bean('#7d8597', '#4a5160', '#d62828', '#d62828'),
    muffsPink: F(earmuffsC('#ff6fa8', '#c23a75')), muffsBlue: F(earmuffsC('#3ad0ff', '#1b8db0')),
    scarfBW: sc('#3a6df0', '#ffffff'), scarfTY: sc('#16a6a0', '#ffd23f'), scarfPP: sc('#8e44ad', '#ff9ec7'),
    roundBlack: F(glasses('round', '#1b1b1b')),
    // Valentine's
    heartsRed: F(H(boppers('heart', '#e0245e'))), heartsPink: F(H(boppers('heart', '#ff9ec7'))),
    bowRed: F(H(headBow('#e0245e', '#8f1037'))), bowPink: F(H(headBow('#ff9ec7', '#c23a75'))),
    tiePink: tie('#ff6fa8'), scarfPW: sc('#ff9ec7', '#ffffff'), scarfRP: sc('#e0245e', '#ff9ec7'),
    heartRed: F(glasses('heart', '#e0245e')), heartPink: F(glasses('heart', '#ff6fa8')),
    // St. Patrick's
    leprechaun: F(H(topHat({ color: '#1f8a3b', dark: '#0f5222', band: '#111', buckle: true, h: 84 }))),
    leprechaunDark: F(H(topHat({ color: '#0f5222', dark: '#062e13', band: '#f2c230', h: 84, taper: true }))),
    shamrocks: F(H(boppers('shamrock', '#2fa84f'))),
    beanieShamrock: bean('#2fa84f', '#17672c', '#ffffff', '#ffffff'),
    capGreen: F(H(cap('#2fa84f', '#17672c'), 0, 0, -0.1)),
    tieGreen: tie('#2fa84f'), tieOrange: tie('#ff8c1a'), scarfGW: sc('#2fa84f', '#ffffff'), scarfGO: sc('#2fa84f', '#ff8c1a'),
    beardOrange: F(beard('#e8742a', '#9a4410')), starGreen: F(glasses('star', '#2fa84f')),
    // Spring
    bunny: F(H(bunnyEars, 0, 0, -0.15)),
    bunnyCat: F(H(catEars('#ffffff', '#ffb3cf'), 0, 0, -0.15)),
    flowers: F(H(flowerCrown, 0, 0, -0.15)),
    strawPink: F(H((g) => { strawHat(g); g.fillStyle = '#ff6fa8'; g.fillRect(-46, -18, 92, 12); })),
    beretLavender: F(H(beret('#b28dff', '#7a5bd1'))),
    bowMint: F(H(headBow('#7ee0b5', '#3a9c74'))),
    tieLavender: tie('#b28dff'), tieMint: tie('#7ee0b5'), scarfSpring: sc('#ff9ec7', '#ffffff'),
    leiPastel: F(lei(['#ff9ec7', '#b28dff', '#ffffff'])),
    roundPink: F(glasses('round', '#ff6fa8')),
    // Summer
    strawRed: F(H(strawHat)),
    strawBlue: F(H((g) => { strawHat(g); g.fillStyle = '#3a6df0'; g.fillRect(-46, -18, 92, 12); })),
    capRed: F(H(cap('#d62828', '#8f1515'), 0, 0, -0.1)),
    capBlue: F(H(cap('#3a6df0', '#1f3c88'), 0, 0, -0.1)),
    visorTeal: F(H(sunVisor('#16a6a0', '#0b6b67'), 0, 0, -0.1)),
    visorPink: F(H(sunVisor('#ff6fa8', '#c23a75'), 0, 0, -0.1)),
    leiPink: F(lei(['#ff6fa8', '#ffffff'])), leiTropical: F(lei(['#ff6fa8', '#ff9f43', '#b28dff'])),
    bandanaRed: F(bandana('#d62828', '#fff')), bandanaBlue: F(bandana('#1f3c88', '#fff')),
    shadesPink: F(glasses('round', '#ff4fa3')),
    // Fourth of July
    uncleSam: F(H(topHat({ color: '#ffffff', dark: '#8a8a8a', stripes: '#d62828', band: '#1f3c88', stars: true, top: '#1f3c88', h: 100 }))),
    cowboyWhite: F(H(cowboyHat('#f4f1ea', '#9a8f7a'))),
    partyFlag: party('#d62828', '#8f1515', '#ffffff', '#1f3c88'),
    tieBlue: tie('#1f3c88'), starRed: F(glasses('star', '#d62828')),
    // Fall
    beanieOrange: bean('#e8742a', '#9a4410', '#7a3e12', '#e8a33d'),
    beanieMaroon: bean('#7a1f2b', '#4a0f18', '#e8a33d', '#e8a33d'),
    cowboyBrown: F(H(cowboyHat('#8b5a2b', '#5a3818'))),
    beretBrown: F(H(beret('#7a3e12', '#4a230a'))),
    capOrange: F(H(cap('#e8742a', '#9a4410'), 0, 0, -0.1)),
    scarfBG: sc('#7a3e12', '#e8a33d'), scarfRO: sc('#b5341e', '#e8a33d'), scarfGOld: sc('#4f7a2a', '#e8742a'),
    bandanaOrange: F(bandana('#e8742a', '#fff')),
    roundBrown: F(glasses('round', '#5a3818')),
    // Halloween
    witchPurple: F(H(witchHat)),
    witchGreen: F(H((g) => { witchHat(g); g.fillStyle = '#2fa84f'; g.fillRect(-36, -30, 72, 18); g.strokeStyle = '#f2c230'; g.lineWidth = 4; g.strokeRect(-9, -31, 18, 20); })),
    pumpkin: F(H(pumpkinHat, 0, 4)),
    devil: F(H(devilHorns, 0, 4, -0.15)),
    pirate: F(H(tricorn, 0, 2, -0.15)),
    catBlack: F(H(catEars('#1b1b1b', '#ff6fa8'), 0, 0, -0.15)),
    capeRed: { back: capeBack('#8b0000') }, capePurple: { back: capeBack('#5b2470') },
    tiePurple: tie('#8e44ad'),
    fangs: F(fangs), eyePatch: F(eyePatch),
    // Thanksgiving
    pilgrim: F(H(topHat({ color: '#222', dark: '#000', band: '#555', buckle: true, h: 80, taper: true, brim: 70 }))),
    pilgrimBrown: F(H(topHat({ color: '#5a3818', dark: '#2e1c0b', band: '#222', buckle: true, h: 80, taper: true, brim: 70 }))),
    chef: F(H(chefHat)),
    tieBrown: tie('#7a3e12'), bib: F(napkinBib),
    mustacheBrown: F(mustache('#5a3818')),
    turkey: { back: turkeyBack },
  };

  DR.THEMES = {
    christmas: { label: 'Christmas', hat: ['santaRed', 'santaGreen', 'elfGreen', 'elfRed', 'beanieRed', 'beanieGreen', 'beanieWhite', 'antlers'], neck: ['scarfGR', 'scarfRW', 'scarfWG', 'wreath', 'jingle', 'tieRed'], face: ['redNose'] },
    newyear: { label: "New Year's", hat: ['partyPurple', 'partyPink', 'partyTeal', 'partyBlack', 'topHatBlack', 'topHatSilver', 'crownGold'], neck: ['tieBlack', 'tieGold', 'tieSilver', 'scarfSilver'], face: ['starPink', 'starBlue', 'mustacheBlack'] },
    winter: { label: 'Winter', hat: ['beanieBlue', 'beanieTeal', 'beaniePurple', 'beanieGray', 'muffsPink', 'muffsBlue'], neck: ['scarfBW', 'scarfTY', 'scarfRW', 'scarfPP'], face: ['redNose', 'roundBlack'] },
    valentine: { label: "Valentine's Day", hat: ['heartsRed', 'heartsPink', 'bowRed', 'bowPink', 'crownGold'], neck: ['tieRed', 'tiePink', 'scarfPW', 'scarfRP'], face: ['heartRed', 'heartPink'] },
    stpatricks: { label: "St. Patrick's Day", hat: ['leprechaun', 'leprechaunDark', 'shamrocks', 'beanieShamrock', 'capGreen'], neck: ['tieGreen', 'tieOrange', 'scarfGW', 'scarfGO'], face: ['beardOrange', 'starGreen'] },
    spring: { label: 'Spring', hat: ['bunny', 'bunnyCat', 'flowers', 'strawPink', 'beretLavender', 'bowMint'], neck: ['tieLavender', 'tieMint', 'scarfSpring', 'leiPastel'], face: ['roundPink'] },
    summer: { label: 'Summer', hat: ['strawRed', 'strawBlue', 'capRed', 'capBlue', 'visorTeal', 'visorPink'], neck: ['leiPink', 'leiTropical', 'bandanaRed', 'bandanaBlue'], face: ['roundBlack', 'shadesPink'] },
    july4: { label: 'Fourth of July', hat: ['uncleSam', 'capRed', 'capBlue', 'cowboyWhite', 'partyFlag'], neck: ['bandanaRed', 'bandanaBlue', 'tieBlue', 'tieRed'], face: ['starBlue', 'starRed', 'roundBlack'] },
    fall: { label: 'Fall', hat: ['beanieOrange', 'beanieMaroon', 'strawRed', 'cowboyBrown', 'beretBrown', 'capOrange'], neck: ['scarfBG', 'scarfRO', 'scarfGOld', 'bandanaOrange'], face: ['roundBrown'] },
    halloween: { label: 'Halloween', hat: ['witchPurple', 'witchGreen', 'pumpkin', 'devil', 'pirate', 'catBlack'], neck: ['capeRed', 'capePurple', 'tieOrange', 'tiePurple'], face: ['fangs', 'eyePatch'] },
    thanksgiving: { label: 'Thanksgiving', hat: ['pilgrim', 'pilgrimBrown', 'beanieOrange', 'chef', 'strawRed'], neck: ['scarfBG', 'tieBrown', 'tieOrange', 'bib'], face: ['mustacheBrown'], back: ['turkey'] },
    random: { label: 'Random: all seasons', mix: true },
    none: { label: 'No costumes', hat: [], neck: [], face: [] },
  };

  // Every hat x neck x face (x back) combination, each slot allowing "none".
  // The all-empty combination (a plain duck) is left out unless the theme is "none".
  // "Random" pools every season's combinations, so each duck can come from any season.
  DR.costumeCombos = function (theme) {
    const t = DR.THEMES[theme] || DR.THEMES.none;
    if (t.mix) {
      const all = new Set();
      for (const [k, other] of Object.entries(DR.THEMES)) {
        if (other.mix || k === 'none') continue;
        for (const c of DR.costumeCombos(k)) all.add(c);
      }
      return [...all];
    }
    const slots = ['hat', 'neck', 'face', 'back'].map((k) => [''].concat(t[k] || []));
    let combos = [[]];
    for (const opts of slots) combos = combos.flatMap((c) => opts.map((o) => c.concat(o)));
    const keys = combos.map((c) => c.join('|'));
    const real = keys.filter((k) => k.replace(/\|/g, '') !== '');
    return real.length ? real : [keys[0]];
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

  // Sprites are drawn on first use and cached, so a race only builds the costumes it deals.
  const cache = new Map();
  function sprite(key) {
    let c = cache.get(key);
    if (c) return c;
    const parts = key.split('|').filter(Boolean).map((k) => P[k]);
    c = document.createElement('canvas');
    c.width = DR.SPRITE.w;
    c.height = DR.SPRITE.h;
    const g = c.getContext('2d');
    g.translate(PAD_X, PAD_Y);
    for (const p of parts) if (p.back) { g.save(); p.back(g); g.restore(); }
    drawDuck(g);
    // neck, then face, then hat, so hats sit on top of glasses
    for (const p of parts) if (p.front) { g.save(); p.front(g); g.restore(); }
    cache.set(key, c);
    return c;
  }

  // Deal n costumes for a theme: every duck gets a different costume until the
  // theme's combinations run out, then they repeat.
  DR.dealCostumes = function (theme, n) {
    const combos = DR.costumeCombos(theme).slice();
    for (let i = combos.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [combos[i], combos[j]] = [combos[j], combos[i]];
    }
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = sprite(combos[i % combos.length]);
    return out;
  };
})();
