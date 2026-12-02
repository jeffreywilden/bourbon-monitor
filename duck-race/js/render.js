// Canvas renderer: river, lane ropes, distance markers, finish line, ducks,
// name tags and confetti. World units match stage pixels at zoom 1.
window.DR = window.DR || {};

(function () {
  const W = 1920;
  const H = 1080;
  const WATER_TOP = 250;
  DR.LAYOUT = { W, H, WATER_TOP, BAND_TOP: 330, BAND_BOT: 1040, START_X: 0 };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  DR.tagFont = (fs) => `800 ${fs}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
  const measureCtx = document.createElement('canvas').getContext('2d');
  // Name tag size for a duck: sets d.fs, d.label and d.tw (tag width, world px).
  DR.sizeTag = function (d, fs, maxChars) {
    d.fs = fs;
    d.label = d.name.length > maxChars ? d.name.slice(0, maxChars - 1) + '…' : d.name;
    measureCtx.font = DR.tagFont(fs);
    d.tw = measureCtx.measureText(d.label).width + fs * 0.9;
  };

  DR.Renderer = function (canvas) {
    const SP = DR.SPRITE;
    const ctx = canvas.getContext('2d');
    let green = false;

    function worldTransform(cam) {
      ctx.setTransform(cam.zoom, 0, 0, cam.zoom, W / 2 - cam.x * cam.zoom, H / 2 - cam.y * cam.zoom);
    }

    function drawBackground(s, x0, x1) {
      const { cam } = s;
      if (s.bg === 'green') {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#00b140';
        ctx.fillRect(0, 0, W, H);
        worldTransform(cam);
        return;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#8fd3ff');
      sky.addColorStop(1, '#d9f1ff');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      worldTransform(cam);

      // far bank with rolling hills
      ctx.fillStyle = '#7cc46a';
      ctx.fillRect(x0, 150, x1 - x0, WATER_TOP - 150 + 2);
      ctx.fillStyle = '#5aa94b';
      const step = 260;
      for (let x = Math.floor(x0 / step) * step - step; x < x1 + step; x += step) {
        const h = 40 + ((Math.sin(x * 0.013) + 1) * 30);
        ctx.beginPath();
        ctx.ellipse(x, 160, step * 0.75, h, 0, Math.PI, 0);
        ctx.fill();
      }
      ctx.fillStyle = '#4c9a3f';
      ctx.fillRect(x0, WATER_TOP - 14, x1 - x0, 14);

      // water
      const water = ctx.createLinearGradient(0, WATER_TOP, 0, 1300);
      water.addColorStop(0, '#3aa6dd');
      water.addColorStop(1, '#1667a8');
      ctx.fillStyle = water;
      ctx.fillRect(x0, WATER_TOP, x1 - x0, 1700);
      // bank edge foam
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fillRect(x0, WATER_TOP, x1 - x0, 5);
    }

    function drawWaves(s, x0, x1) {
      if (s.bg === 'green') return;
      ctx.strokeStyle = 'rgba(255,255,255,.22)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      const drift = s.t * 18;
      for (let row = 0, y = WATER_TOP + 30; y < 1500; row++, y += 46) {
        const off = (row % 2) * 95 + drift * (row % 3 === 0 ? 1 : 0.6);
        const sp = 190;
        const start = Math.floor((x0 - off) / sp) * sp + off - sp;
        ctx.beginPath();
        for (let x = start; x < x1 + sp; x += sp) {
          const bob = Math.sin(s.t * 1.6 + x * 0.01 + row) * 4;
          ctx.moveTo(x, y + bob);
          ctx.quadraticCurveTo(x + 18, y - 9 + bob, x + 36, y + bob);
        }
        ctx.stroke();
      }
    }

    function drawCourse(s) {
      const { startX, finishX, lanes, bandTop, bandBot } = s;
      const L = finishX - startX;

      // distance markers every 10 m (race is 100 m)
      for (let m = 90; m >= 10; m -= 10) {
        const x = finishX - (m / 100) * L;
        ctx.strokeStyle = s.bg === 'green' ? 'rgba(255,255,255,.4)' : 'rgba(255,255,255,.28)';
        ctx.lineWidth = 3;
        ctx.setLineDash([18, 18]);
        ctx.beginPath();
        ctx.moveTo(x, WATER_TOP + 10);
        ctx.lineTo(x, 1600);
        ctx.stroke();
        ctx.setLineDash([]);
        // sign on bank
        ctx.fillStyle = '#ffffff';
        roundRect(ctx, x - 52, 168, 104, 52, 12);
        ctx.fill();
        ctx.fillStyle = '#1d4f7a';
        ctx.font = '800 30px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(m + 'm', x, 195);
      }

      // start rope
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(startX, WATER_TOP);
      ctx.lineTo(startX, 1600);
      ctx.stroke();

      // lane ropes with buoys
      if (lanes > 0) {
        const lh = (bandBot - bandTop) / lanes;
        for (let i = 1; i < lanes; i++) {
          const y = bandTop + i * lh;
          ctx.strokeStyle = 'rgba(255,255,255,.35)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(startX, y);
          ctx.lineTo(finishX, y);
          ctx.stroke();
          const sp = 140;
          for (let x = startX + sp; x < finishX; x += sp) {
            ctx.fillStyle = (Math.round(x / sp) % 2) ? '#ff5a4e' : '#ffffff';
            ctx.beginPath();
            ctx.arc(x, y, 7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // finish line (checkered) + banner
      const sq = 24;
      for (let y = WATER_TOP, r = 0; y < 1600; y += sq, r++) {
        for (let c = 0; c < 2; c++) {
          ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
          ctx.fillRect(finishX + c * sq, y, sq, sq);
        }
      }
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(finishX - 6, 40, 12, WATER_TOP - 40);
      ctx.fillRect(finishX + 2 * sq - 6, 40, 12, WATER_TOP - 40);
      ctx.fillStyle = '#e8322b';
      roundRect(ctx, finishX - 130, 40, 2 * sq + 260, 80, 14);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '900 52px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FINISH', finishX + sq, 82);
    }

    function drawDuck(d, t, highlight) {
      const s = d.size / 256;
      const bob = Math.sin(t * 2.6 + d.ph) * d.size * 0.035;
      const tilt = Math.sin(t * 2.1 + d.ph * 1.7) * 0.05;
      const x = d.x;
      const y = d.y + bob;

      if (highlight) {
        const r = d.size * 0.9;
        const g = ctx.createRadialGradient(x - d.size * 0.5, y - d.size * 0.25, 0, x - d.size * 0.5, y - d.size * 0.25, r);
        g.addColorStop(0, 'rgba(255,235,120,.85)');
        g.addColorStop(1, 'rgba(255,235,120,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x - d.size * 0.5, y - d.size * 0.25, r, 0, Math.PI * 2);
        ctx.fill();
      }

      const small = d.size < 50; // big fields: cheaper path, no tilt or ripple
      if (small) {
        ctx.drawImage(d.spr, x - SP.ax * s, y - SP.ay * s, SP.w * s, SP.h * s);
      } else {
        ctx.save();
        ctx.translate(x - 130 * s, y);
        ctx.rotate(tilt);
        ctx.drawImage(d.spr, -SP.bodyX * s, -SP.ay * s, SP.w * s, SP.h * s);
        ctx.restore();
      }

      if (green) return;
      // water line over the bottom of the duck
      ctx.fillStyle = 'rgba(40,130,200,.55)';
      ctx.beginPath();
      ctx.ellipse(x - 128 * s, y + 6 * s, 118 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      if (small) return;
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = Math.max(1.5, 4 * s);
      ctx.beginPath();
      ctx.ellipse(x - 128 * s, y + 4 * s, 122 * s, 18 * s, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }

    function drawTag(d, t, gold) {
      const bob = Math.sin(t * 2.6 + d.ph) * d.size * 0.035;
      const fs = gold ? Math.max(10, Math.min(34, d.size * 0.3)) : d.fs;
      ctx.font = DR.tagFont(fs);
      const label = d.label;
      const w = gold ? ctx.measureText(label).width + fs * 0.9 : d.tw;
      const h = fs * 1.5;
      let cx, yb;
      if (gold) { // above the head
        cx = d.x - d.size * 0.5;
        yb = d.y + bob - d.size * 1.02;
      } else {    // where placeTags put it (normally right behind the tail)
        cx = d.tcx;
        yb = d.tcy + bob + h / 2;
      }
      ctx.fillStyle = gold ? '#ffcf33' : 'rgba(255,255,255,.95)';
      roundRect(ctx, cx - w / 2, yb - h, w, h, h / 2);
      ctx.fill();
      ctx.strokeStyle = gold ? '#b8860b' : 'rgba(20,60,100,.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#12324f';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, yb - h / 2 + 1);
    }

    // Find a spot for every name tag so they don't cover each other. Leaders pick
    // first. Each tag tries: behind the duck, a bit higher, a bit lower, over the
    // head, ahead of the beak, further behind. A tag keeps its last spot while that
    // stays free, so tags don't jitter between frames.
    const CW = 160, CH = 40;
    function placeTags(s, list) {
      const grid = new Map();
      const cells = (r, fn) => {
        for (let gx = Math.floor(r.x0 / CW); gx <= Math.floor(r.x1 / CW); gx++)
          for (let gy = Math.floor(r.y0 / CH); gy <= Math.floor(r.y1 / CH); gy++) fn(gx * 100003 + gy);
      };
      const overlap = (r) => {
        let area = 0;
        cells(r, (key) => {
          const cell = grid.get(key);
          if (!cell) return;
          for (const o of cell) {
            const w = Math.min(r.x1, o.x1) - Math.max(r.x0, o.x0);
            const h = Math.min(r.y1, o.y1) - Math.max(r.y0, o.y0);
            if (w > 0 && h > 0) area += w * h;
          }
        });
        return area;
      };
      const add = (r) => cells(r, (key) => { let c = grid.get(key); if (!c) grid.set(key, (c = [])); c.push(r); });
      const cands = new Array(8);
      for (let k = list.length - 1; k >= 0; k--) {
        const d = s.ducks[list[k]];
        const w = d.tw, h = d.fs * 1.5, sz = d.size;
        const by = d.y - sz * 0.26, bx = d.x - sz * 0.98 - 6 - w / 2;
        cands[0] = [bx, by]; cands[1] = [bx, by - h * 0.95]; cands[2] = [bx, by + h * 0.95];
        cands[3] = [d.x - sz * 0.5, d.y - sz * 1.05 - h / 2]; cands[4] = [d.x + 8 + w / 2, by]; cands[5] = [bx - w - 8, by];
        cands[6] = [bx, by - h * 1.9]; cands[7] = [bx, by + h * 1.9];
        let best = 0, bestA = Infinity, bestR = null;
        const tryOrder = s.fixedTags ? [0] : d.slot != null ? [d.slot, 0, 1, 2, 3, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
        for (const c of tryOrder) {
          const [cx, cy] = cands[c];
          const r = { x0: cx - w / 2 - 3, x1: cx + w / 2 + 3, y0: cy - h / 2 - 1, y1: cy + h / 2 + 1 };
          const a = overlap(r);
          if (a < bestA) { bestA = a; best = c; bestR = r; }
          if (a === 0) break;
        }
        d.slot = best;
        d.tcx = cands[best][0];
        d.tcy = cands[best][1];
        add(bestR);
      }
    }

    function drawConfetti(list) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (const p of list) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 1.3)));
        ctx.restore();
      }
    }

    // s: { t, cam:{x,y,zoom}, bg, ducks, order, startX, finishX, lanes, bandTop, bandBot,
    //      tags: array of duck indices to label, winner: index or -1, confetti }
    this.render = function (s) {
      green = s.bg === 'green';
      const halfW = W / 2 / s.cam.zoom;
      const x0 = s.cam.x - halfW - 50;
      const x1 = s.cam.x + halfW + 50;
      drawBackground(s, x0, x1);
      drawWaves(s, x0, x1);
      drawCourse(s);
      for (const i of s.order) {
        const d = s.ducks[i];
        if (d.x < x0 - 10 || d.x - d.size > x1 + 10) continue;
        drawDuck(d, s.t, i === s.winner);
      }
      placeTags(s, s.tags);
      for (const i of s.tags) {
        const d = s.ducks[i];
        if (d.x < x0 - 10 || d.x - d.size > x1 + 10) continue;
        if (i !== s.winner) drawTag(d, s.t, false);
      }
      if (s.winner >= 0) drawTag(s.ducks[s.winner], s.t, true);
      drawConfetti(s.confetti);
    };
  };
})();
