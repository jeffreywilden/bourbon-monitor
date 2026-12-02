// App controller: setup form, race state machine, camera, HUD, reveal, persistence.
(function () {
  const $ = (id) => document.getElementById(id);
  const el = {
    stage: $('stage'), canvas: $('canvas'), setup: $('setup'), title: $('title'), names: $('names'),
    count: $('count'), dupes: $('dupes'), length: $('length'), lenVal: $('len-val'), bg: $('bg'),
    sound: $('sound'), start: $('start'), log: $('log'), logCount: $('log-count'), clearLog: $('clear-log'),
    hud: $('hud'), hudTitle: $('hud-title'), hudTimer: $('hud-timer'), leaders: $('leaders'),
    countdown: $('countdown'), costumes: $('costumes'), hudChanges: $('hud-changes'), banner: $('banner'), reveal: $('reveal'), winnerName: $('winner-name'), winnerMeta: $('winner-meta'),
    again: $('again'), shuffles: $('shuffles'), shufVal: $('shuf-val'), remove: $('remove'), edit: $('edit'), fs: $('fs'),
  };

  const store = {
    get(k, d) { try { const v = localStorage.getItem('duckrace.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('duckrace.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
  };

  const { BAND_TOP, BAND_BOT, START_X } = DR.LAYOUT;
  const renderer = new DR.Renderer(el.canvas);

  let entries = [];       // names, one per duck
  let ducks = [];         // { name, x, y, size, ph, offset }
  let order = [];         // draw order (by y)
  let lanes = 0;          // lane count (0 = open-water scatter for big fields)
  let plan = null;
  let winner = -1;
  let state = 'setup';    // setup | shuffling | countdown | racing | reveal
  let T = 15;             // race seconds
  let raceLen = 3200;     // world units, start line to finish line
  let raceStart = 0, revealStart = 0, nextQuack = 0, lastHud = 0;
  let confetti = [];
  const SHUFFLE_MS = 900;  // one shuffle's swim to new spots
  let shuffleT0 = 0, shuffleToken = 0;
  let leadIdx = -1, leadCand = -1, leadCandSince = 0, leadChanges = 0, stretchShown = false;
  let log = store.get('log', []);
  const cam = { x: 0, y: 540, zoom: 1 };
  const idleCam = { x: START_X, zoom: 1 }; // framing for the setup screen, set by layoutDucks
  let namedAll = true; // every duck shows its name (fields up to DR.ALL_NAMES_MAX)

  // ---------- Settings / persistence ----------
  const settings = Object.assign({ title: '', dupes: false, length: 30, bg: 'river', sound: true, costumes: 'auto', shuffles: 0 }, store.get('settings', {}));
  el.names.value = store.get('names', '');
  el.title.value = settings.title;
  el.dupes.checked = settings.dupes;
  el.length.value = settings.length;
  el.bg.value = settings.bg;
  el.sound.checked = settings.sound;
  el.shuffles.value = settings.shuffles;

  // Costume picker: "Auto" follows the calendar.
  const autoTheme = () => DR.themeForDate(new Date());
  (function fillCostumes() {
    const auto = document.createElement('option');
    auto.value = 'auto';
    auto.textContent = `Auto: ${DR.THEMES[autoTheme()].label}`;
    el.costumes.appendChild(auto);
    for (const [key, t] of Object.entries(DR.THEMES)) {
      const o = document.createElement('option');
      o.value = key;
      o.textContent = t.label;
      el.costumes.appendChild(o);
    }
  })();
  el.costumes.value = DR.THEMES[settings.costumes] || settings.costumes === 'auto' ? settings.costumes : 'auto';
  const currentTheme = () => (el.costumes.value === 'auto' ? autoTheme() : el.costumes.value);
  DR.sound.setEnabled(settings.sound);

  function saveSettings() {
    Object.assign(settings, {
      title: el.title.value.trim(), dupes: el.dupes.checked, length: +el.length.value,
      bg: el.bg.value, sound: el.sound.checked, costumes: el.costumes.value, shuffles: +el.shuffles.value,
    });
    store.set('settings', settings);
  }

  // ---------- Entrants ----------
  function parseEntries() {
    const lines = el.names.value.split(/\r?\n/).map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean);
    if (el.dupes.checked) return { list: lines, removed: 0 };
    const seen = new Set();
    const list = [];
    for (const l of lines) {
      const k = l.toLowerCase();
      if (!seen.has(k)) { seen.add(k); list.push(l); }
    }
    return { list, removed: lines.length - list.length };
  }

  function refreshEntries() {
    const { list, removed } = parseEntries();
    entries = list;
    const n = entries.length;
    el.count.textContent = `${n.toLocaleString()} ${n === 1 ? 'entry' : 'entries'}` + (removed ? ` · ${removed} dupes removed` : '');
    el.start.disabled = n === 0;
    layoutDucks();
  }

  // Build the ducks (costumes, sizes, name tags), then put them in their starting spots.
  function layoutDucks() {
    const n = entries.length;
    lanes = n > 0 && n <= 12 ? n : 0;
    namedAll = n <= DR.ALL_NAMES_MAX;
    const sprites = DR.dealCostumes(currentTheme(), n);
    ducks = entries.map((name, i) => ({ name, x: 0, y: 0, size: 0, offset: 8, ph: Math.random() * 10, spr: sprites[i] }));
    let size, fs, maxChars;
    if (lanes) { size = Math.min(190, ((BAND_BOT - BAND_TOP) / lanes) * 1.45); fs = Math.max(18, Math.min(34, size * 0.3)); maxChars = 22; }
    else if (namedAll) { size = Math.max(34, Math.min(72, 150 * Math.sqrt(8 / n))); fs = Math.max(16, Math.min(26, size * 0.42)); maxChars = 18; }
    else { size = Math.max(26, Math.min(72, 150 * Math.sqrt(8 / n))); fs = 18; maxChars = 18; }
    for (const d of ducks) { d.size = size; DR.sizeTag(d, fs, maxChars); }
    placeDucks(randomOrder(n));
    for (const d of ducks) d.x = START_X - d.offset;
  }

  function randomOrder(n) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Give each duck its starting spot (d.y and d.offset behind the line), filling
  // spots in the order given. Shuffling calls this again with a new order.
  function placeDucks(seq) {
    if (!ducks.length) return;
    const size = ducks[0].size;
    if (lanes) {
      // One lane per duck.
      const lh = (BAND_BOT - BAND_TOP) / lanes;
      seq.forEach((i, k) => { ducks[i].y = BAND_TOP + (k + 0.86) * lh; ducks[i].offset = 8; });
    } else if (namedAll) {
      // Rows of ducks lined up behind the start line, spaced so no name tags overlap.
      const rowH = size * 1.2;
      const rows = Math.max(1, Math.floor((BAND_BOT - BAND_TOP - size * 0.9) / rowH) + 1);
      const rowX = new Array(rows).fill(8);
      seq.forEach((i, k) => {
        const d = ducks[i];
        // fill the shortest row next, so rows stay even
        let r = 0;
        for (let q = 1; q < rows; q++) if (rowX[q] < rowX[r]) r = q;
        if (k < rows) r = k;
        d.y = BAND_TOP + size * 0.9 + r * rowH;
        d.offset = rowX[r];
        rowX[r] += size + d.tw + 18;
      });
    } else {
      // Huge fields: open water, only the leaders are named.
      for (const d of ducks) {
        d.y = BAND_TOP + size * 0.75 + Math.random() * (BAND_BOT - BAND_TOP - size * 0.75);
        d.offset = Math.random() * size * 0.6 + 8;
      }
    }
    for (const d of ducks) d.slot = null; // name tags pick fresh spots
    order = ducks.map((_, i) => i).sort((a, b) => ducks[a].y - ducks[b].y);

    // Setup screen: start line near the right edge, the whole grid (tags too) clear of the setup panel.
    let back = START_X;
    for (const d of ducks) back = Math.min(back, START_X - d.offset - d.size - (namedAll ? d.tw : 0) - 10);
    idleCam.zoom = Math.max(0.5, Math.min(1, 1110 / Math.max(1, START_X - back)));
    idleCam.x = START_X - 870 / idleCam.zoom;
  }

  function resetPositions() {
    for (const d of ducks) d.x = START_X - d.offset;
  }

  // ---------- Race flow ----------
  function startRace() {
    if (state === 'shuffling' || state === 'countdown' || state === 'racing') return;
    refreshEntries();
    const n = entries.length;
    if (!n) return;
    saveSettings();
    DR.sound.unlock();

    T = +el.length.value;
    raceLen = Math.max(3200, 700 * T);
    resetPositions();
    confetti = [];
    cam.x = idleCam.x; cam.y = 540; cam.zoom = idleCam.zoom;

    el.setup.classList.add('away');
    el.reveal.classList.add('hidden');
    el.hud.classList.remove('hidden');
    el.stage.classList.add('racing');
    el.hudTitle.textContent = settings.title || '';
    el.hudTimer.textContent = `${T.toFixed(1)}s`;
    buildStandings();
    leadIdx = leadCand = -1; leadChanges = 0; stretchShown = false;
    el.hudChanges.textContent = '';
    el.banner.classList.remove('show');

    const shuffles = +el.shuffles.value;
    if (shuffles > 0 && n > 1) runShuffles(shuffles);
    else beginCountdown();
  }

  // Swap every duck into a new random spot, `total` times, then start the countdown.
  function runShuffles(total) {
    state = 'shuffling';
    const token = ++shuffleToken;
    const span = el.countdown.querySelector('span');
    span.classList.add('small');
    el.countdown.classList.remove('hidden');
    let k = 0;
    const step = () => {
      if (state !== 'shuffling' || token !== shuffleToken) return;
      if (k === total) { span.classList.remove('small'); beginCountdown(); return; }
      k++;
      span.textContent = `Shuffle ${k} of ${total}`;
      span.classList.remove('pop'); void span.offsetWidth; span.classList.add('pop');
      DR.sound.splash();
      for (const d of ducks) { d.fx = d.x; d.fy = d.y; }
      placeDucks(randomOrder(ducks.length));
      for (const d of ducks) { d.tx = START_X - d.offset; d.ty = d.y; d.y = d.fy; }
      shuffleT0 = performance.now();
      setTimeout(step, SHUFFLE_MS + 250);
    };
    step();
  }

  function beginCountdown() {
    const n = entries.length;
    winner = DR.randomInt(n);           // fair pick happens here, after any shuffles and before the race
    plan = DR.planRace(n, winner, { T, raceLen });
    renderLeaders(true);

    state = 'countdown';
    const steps = ['3', '2', '1', 'GO!'];
    const span = el.countdown.querySelector('span');
    el.countdown.classList.remove('hidden');
    steps.forEach((txt, i) => {
      setTimeout(() => {
        if (state !== 'countdown') return;
        span.textContent = txt;
        span.classList.remove('pop'); void span.offsetWidth; span.classList.add('pop');
        DR.sound.beep(i === 3);
        if (i === 3) {
          DR.sound.splash();
          state = 'racing';
          raceStart = performance.now();
          el.leaders.classList.add('on');
          nextQuack = raceStart + 700;
          setTimeout(() => el.countdown.classList.add('hidden'), 600);
        }
      }, i * 650);
    });
  }

  function finishRace(now) {
    state = 'reveal';
    revealStart = now;
    DR.sound.fanfare();
    burstConfetti();
    const n = entries.length;
    const name = entries[winner];
    log.unshift({ name, n, title: settings.title, at: new Date().toISOString() });
    store.set('log', log);
    renderLog();
    renderLeaders(true);
    setTimeout(() => {
      if (state !== 'reveal') return;
      el.winnerName.textContent = name;
      el.winnerMeta.textContent = [
        settings.title,
        `Entry #${(winner + 1).toLocaleString()} of ${n.toLocaleString()}`,
        new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }),
      ].filter(Boolean).join('  ·  ');
      el.reveal.classList.remove('hidden');
    }, 1100);
  }

  function backToSetup() {
    state = 'setup';
    winner = -1;
    confetti = [];
    el.reveal.classList.add('hidden');
    el.hud.classList.add('hidden');
    el.countdown.classList.add('hidden');
    el.stage.classList.remove('racing');
    el.setup.classList.remove('away');
    refreshEntries();
  }

  function removeWinnerAndRace() {
    const gone = (entries[winner] || '').toLowerCase();
    const kept = el.names.value.split(/\r?\n/).filter((l) => l.trim().replace(/\s+/g, ' ').toLowerCase() !== gone);
    el.names.value = kept.join('\n');
    store.set('names', el.names.value);
    state = 'setup';
    winner = -1;
    refreshEntries();
    if (entries.length) startRace(); else backToSetup();
  }

  // Ducks from last to first, so the leaders' name tags draw on top.
  function byX() {
    return ducks.map((_, i) => i).sort((a, b) => ducks[a].x - ducks[b].x);
  }

  // ---------- Lead changes & banner ----------
  // A new leader has to hold the lead for 0.3 s to count, so near-ties don't flicker.
  function trackLead(i, now, u) {
    if (i === leadIdx) { leadCand = -1; return; }
    if (i !== leadCand) { leadCand = i; leadCandSince = now; return; }
    if (now - leadCandSince < 300) return;
    const first = leadIdx < 0;
    leadIdx = i;
    leadCand = -1;
    if (first || u < 0.05) return;
    leadChanges++;
    el.hudChanges.textContent = `${leadChanges} lead change${leadChanges === 1 ? '' : 's'}`;
    el.hudChanges.classList.remove('bump'); void el.hudChanges.offsetWidth; el.hudChanges.classList.add('bump');
    renderLeaders(true);
  }

  function showBanner(text) {
    el.banner.textContent = text;
    el.banner.classList.remove('show'); void el.banner.offsetWidth; el.banner.classList.add('show');
    DR.sound.beep(false);
  }

  // ---------- HUD ----------
  function topIndices(k) {
    const top = [];
    for (let i = 0; i < ducks.length; i++) {
      const x = ducks[i].x;
      if (top.length < k || x > ducks[top[top.length - 1]].x) {
        let j = top.length < k ? top.length : k - 1;
        top[j] = i;
        while (j > 0 && ducks[top[j - 1]].x < x) { top[j] = top[j - 1]; top[j - 1] = i; j--; }
      }
    }
    return top;
  }

  // ---------- Standings: every duck's place, live ----------
  // Up to DR.ALL_NAMES_MAX ducks are all listed, in 1–3 columns sized to fit
  // the screen; bigger fields list that many from the front. Each duck keeps its
  // own row, which glides to its new place as the order changes.
  const stand = { rows: new Map(), more: null, shown: 0, cols: 1, perCol: 1, rowH: 40, colW: 340, width: 0 };

  function buildStandings() {
    const n = ducks.length;
    const shown = Math.min(n, DR.ALL_NAMES_MAX);
    const cols = shown <= 25 ? 1 : shown <= 100 ? 2 : 3;
    const perCol = Math.ceil(shown / cols);
    const extra = n > shown ? 34 : 0;
    const rowH = Math.min(40, (1080 - 64 - 28 - extra) / perCol);
    const colW = cols === 1 ? 340 : cols === 2 ? 215 : 185;
    Object.assign(stand, { shown, cols, perCol, rowH, colW, width: cols * colW + 32 });
    stand.rows.clear();
    el.leaders.innerHTML = '';
    el.leaders.classList.remove('on');
    el.leaders.style.width = `${cols * colW}px`;
    el.leaders.style.height = `${perCol * rowH + extra}px`;
    el.leaders.style.fontSize = `${Math.max(12, Math.min(24, rowH * 0.6)).toFixed(1)}px`;
    el.leaders.style.setProperty('--row', `${rowH}px`);
    el.leaders.style.setProperty('--col', `${colW - 10}px`);
    stand.more = null;
    if (extra) {
      stand.more = document.createElement('li');
      stand.more.className = 'more';
      stand.more.textContent = `+ ${(n - shown).toLocaleString()} more ducks`;
      el.leaders.appendChild(stand.more);
    }
  }

  function standRow(i) {
    let r = stand.rows.get(i);
    if (!r) {
      const li = document.createElement('li');
      const b = document.createElement('b');
      const s = document.createElement('span');
      s.textContent = ducks[i].name;
      li.append(b, s);
      el.leaders.appendChild(li);
      r = { li, b, rank: -1, cls: '' };
      stand.rows.set(i, r);
    }
    return r;
  }

  function renderLeaders(force) {
    const now = performance.now();
    if (!force && now - lastHud < (ducks.length > 25 ? 600 : 400)) return;
    lastHud = now;
    if (!ducks.length) return;
    let ranked = ducks.length > stand.shown ? topIndices(stand.shown) : byX().reverse();
    if (state === 'reveal' && winner >= 0) ranked = [winner, ...ranked.filter((i) => i !== winner)].slice(0, stand.shown);
    const seen = new Set();
    ranked.forEach((i, rank) => {
      const r = standRow(i);
      seen.add(i);
      if (r.rank !== rank) {
        r.rank = rank;
        r.b.textContent = rank + 1;
        const c = Math.floor(rank / stand.perCol), row = rank % stand.perCol;
        r.li.style.transform = `translate(${c * stand.colW}px, ${row * stand.rowH}px)`;
      }
      const cls = state === 'reveal' && i === winner ? 'win' : rank === 0 ? 'lead' : '';
      if (r.cls !== cls) { r.cls = cls; r.li.className = cls; }
      r.li.hidden = false;
    });
    for (const [i, r] of stand.rows) if (!seen.has(i)) { r.li.hidden = true; r.rank = -1; }
  }

  function renderLog() {
    el.logCount.textContent = log.length;
    el.log.innerHTML = '';
    for (const e of log) {
      const li = document.createElement('li');
      li.textContent = e.name;
      const sm = document.createElement('small');
      const when = new Date(e.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      sm.textContent = `${when} · ${e.n} entries${e.title ? ' · ' + e.title : ''}`;
      li.appendChild(sm);
      el.log.appendChild(li);
    }
  }

  // ---------- Confetti ----------
  function burstConfetti() {
    const colors = ['#ffcf1f', '#ff5a4e', '#3aa6dd', '#7cc46a', '#ffffff', '#ff8fd0'];
    for (let i = 0; i < 260; i++) {
      const fromLeft = i % 2 === 0;
      confetti.push({
        x: fromLeft ? -20 : 1940, y: 700 + Math.random() * 300,
        vx: (fromLeft ? 1 : -1) * (500 + Math.random() * 900), vy: -900 - Math.random() * 900,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
        w: 12 + Math.random() * 10, h: 18 + Math.random() * 12,
        color: colors[i % colors.length],
      });
    }
  }

  function stepConfetti(dt) {
    for (const p of confetti) {
      p.vy += 1500 * dt;
      p.vx *= 1 - 0.9 * dt;
      p.vy = Math.min(p.vy, 420);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    if (confetti.length && confetti.every((p) => p.y > 1150)) confetti = [];
  }

  // ---------- Main loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const k = 1 - Math.exp(-dt * 5);

    if (state === 'racing') {
      const u = Math.min(1, (now - raceStart) / (T * 1000));
      for (let i = 0; i < ducks.length; i++) {
        const d = ducks[i];
        const p = DR.posAt(plan, i, u);
        d.x = START_X + p * raceLen - (1 - p) * d.offset;
      }
      const li = topIndices(1)[0];
      const lead = ducks[li];
      trackLead(li, now, u);
      if (!stretchShown && u >= 0.8 && T >= 10) { stretchShown = true; showBanner('Final stretch!'); }
      // Keep the leader just left of the standings and, in named fields, the last duck's tag on screen.
      const leadAt = 1920 - 24 - stand.width - 110; // leader's screen x
      let zoomTarget = 1;
      if (namedAll) {
        let trail = lead.x;
        for (const d of ducks) {
          // the tag's real left edge (it may have moved to a spot further back) or its usual one
          const usual = d.x - d.size - d.tw - 10;
          const placed = d.tcx !== undefined ? d.tcx - d.tw / 2 - 10 : usual;
          const t = Math.min(usual, placed);
          if (t < trail) trail = t;
        }
        zoomTarget = Math.max(0.55, Math.min(1, (leadAt - 40) / Math.max(1, lead.x - trail)));
      }
      cam.zoom += (zoomTarget - cam.zoom) * k;
      const target = Math.min(lead.x - (leadAt - 960) / cam.zoom, START_X + raceLen - (leadAt - 980) / cam.zoom);
      cam.x += (target - cam.x) * k;
      el.hudTimer.textContent = `${Math.max(0, T * (1 - u)).toFixed(1)}s`;
      renderLeaders(false);
      if (now > nextQuack) { DR.sound.quack(); nextQuack = now + 900 + Math.random() * 1600; }
      if (u >= 1) finishRace(now);
    } else if (state === 'reveal') {
      const w = ducks[winner];
      const zoom = Math.max(1.25, Math.min(5, 190 / w.size)); // winner ~190px on screen
      cam.x += (w.x - w.size * 0.5 - cam.x) * k;
      cam.y += (w.y + 150 / zoom - cam.y) * k;
      cam.zoom += (zoom - cam.zoom) * k;
    } else if (state === 'shuffling') {
      cam.x += (idleCam.x - cam.x) * k;
      cam.y += (540 - cam.y) * k;
      cam.zoom += (idleCam.zoom - cam.zoom) * k;
      // every duck hops out of the water and swims to its new spot
      const p = Math.min(1, (now - shuffleT0) / SHUFFLE_MS);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const hop = Math.sin(Math.PI * p);
      for (const d of ducks) {
        if (d.tx === undefined) continue;
        d.x = d.fx + (d.tx - d.fx) * e;
        d.y = d.fy + (d.ty - d.fy) * e - hop * d.size * 0.5;
      }
      order.sort((a, b) => ducks[a].y - ducks[b].y);
    } else if (state === 'setup') {
      cam.x += (idleCam.x - cam.x) * k;
      cam.y += (540 - cam.y) * k;
      cam.zoom += (idleCam.zoom - cam.zoom) * k;
      for (const d of ducks) d.x += (START_X - d.offset - d.x) * k;
    }

    stepConfetti(dt);

    let tags;
    if (lanes) tags = byX();
    else if (namedAll) tags = state === 'reveal' ? [] : byX();
    else if (state === 'racing') tags = topIndices(Math.min(8, ducks.length));
    else tags = [];

    renderer.render({
      t: now / 1000, cam, bg: el.bg.value, ducks, order,
      startX: START_X, finishX: START_X + raceLen, lanes, bandTop: BAND_TOP, bandBot: BAND_BOT,
      tags, fixedTags: lanes > 0 || state === 'shuffling', winner: state === 'reveal' ? winner : -1, confetti,
    });
    requestAnimationFrame(frame);
  }

  // ---------- Stage scaling & fullscreen ----------
  function fit() {
    const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    el.stage.style.transform = `translate(-50%, -50%) scale(${s})`;
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }

  // ---------- Events ----------
  let debounce;
  el.names.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { store.set('names', el.names.value); refreshEntries(); }, 200);
  });
  el.dupes.addEventListener('change', () => { saveSettings(); refreshEntries(); });
  el.title.addEventListener('input', saveSettings);
  el.bg.addEventListener('change', saveSettings);
  el.costumes.addEventListener('change', () => {
    saveSettings();
    const sprites = DR.dealCostumes(currentTheme(), ducks.length);
    ducks.forEach((d, i) => { d.spr = sprites[i]; });
  });
  el.length.addEventListener('input', () => { el.lenVal.textContent = `${el.length.value} s`; saveSettings(); });
  const shufLabel = () => { const v = +el.shuffles.value; el.shufVal.textContent = v === 0 ? 'Off' : `${v} time${v === 1 ? '' : 's'}`; };
  el.shuffles.addEventListener('input', () => { shufLabel(); saveSettings(); });
  shufLabel();
  el.sound.addEventListener('change', () => { DR.sound.setEnabled(el.sound.checked); saveSettings(); });
  el.start.addEventListener('click', startRace);
  el.again.addEventListener('click', () => { state = 'setup'; startRace(); });
  el.remove.addEventListener('click', removeWinnerAndRace);
  el.edit.addEventListener('click', backToSetup);
  el.fs.addEventListener('click', toggleFullscreen);
  el.clearLog.addEventListener('click', () => {
    if (!log.length || !confirm('Clear the winners list?')) return;
    log = []; store.set('log', log); renderLog();
  });

  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'checkbox' && document.activeElement.type !== 'range';
    if (typing) return;
    if (e.code === 'Space' && state === 'setup' && entries.length) { e.preventDefault(); startRace(); }
    else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
    else if (e.key === 'Escape' && state === 'reveal') backToSetup();
  });

  window.addEventListener('resize', fit);
  fit();
  el.lenVal.textContent = `${el.length.value} s`;
  refreshEntries();
  renderLog();
  requestAnimationFrame(frame);

  // Exposed for testing in the console.
  DR.debug = { get winner() { return winner; }, get entries() { return entries; }, get state() { return state; }, get ducks() { return ducks; }, get cam() { return cam; } };
})();
