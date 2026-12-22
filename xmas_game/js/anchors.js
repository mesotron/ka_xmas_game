// Anchor puzzle (scene after the inspector's "NOT SO FAST").
// The player places ground anchors along the two sidewalls of the hoop house
// plan to satisfy the mock regulation on the clipboard. Anchors that break a
// clause get a red X and their clauses are highlighted. A failed inspection
// shows the yelling inspector and his citations; a passed one moves on to
// the next scene.
// The markup lives in index.html (#anchor-game), the styles in style.css.
const AnchorsGame = {
    isActive: false,
    isSolved: false,
    handleSceneChange(scene) {
        this.isActive = scene.gameId === 'anchors';
        document.getElementById('anchor-game').classList.toggle('hidden', !this.isActive);
        if (this.isActive) this._show();
    }
};

{
// ---------------------------------------------------------------- geometry
// The plan is drawn in inches. Anchor positions are whole sixteenths of an
// inch along a sidewall, so every check is exact. Anchors can only sit on
// the two sidewalls, so (f) alignment is automatic.
const S = 16;                         // sixteenths per inch
const LEN = 30 * 12, WID = 14 * 12;   // 30 ft x 14 ft hoop house
const LOAM = [4 * 12, 12 * 12];       // loamy soil along the north side, between survey stakes
const WATER = { N: 18 * 12 + 9, S: 12 * 12 + 6 };  // where the diagonal water line crosses each sidewall
const CLEAR = 24;                     // (f): two feet from a utility line
const WALLY = { N: 0, S: WID };
const PLATE = 12;                     // drawn size of an anchor, inches
const ROOT = document.getElementById('anchor-game');
const INSP = document.getElementById('anc-insp'), FACE = document.getElementById('anc-face');

// Each sidewall split into runs: [from, to, kind]. 'c' runs follow (c); the
// 'd' run is the loamy soil, with anchors exactly every 4 ft from the stakes.
const RUNS = {
  N: [[0, LOAM[0], 'c'], [LOAM[0], LOAM[1], 'd'], [LOAM[1], LEN, 'c']],
  S: [[0, LEN, 'c']]
};
// The fewest equal intervals (each at most 6 ft) that keep every anchor in a
// run at least two feet from the water line.
function fewest(a, b, w) {
  for (let n = Math.ceil((b - a) / 72); n < 200; n++) {
    let ok = true;
    for (let k = 0; k <= n; k++) if (Math.abs(a + (b - a) * k / n - WATER[w]) < CLEAR) ok = false;
    if (ok) return n;
  }
}
const LOAMMARKS = []; for (let x = LOAM[0]; x <= LOAM[1]; x += 48) LOAMMARKS.push(x);
// The one compliant layout (used by the draft tools).
const REQ = (() => {
  const out = {};
  for (const w of ['N', 'S']) {
    const xs = new Set();
    RUNS[w].forEach(([a, b, kind]) => {
      if (kind === 'd') LOAMMARKS.forEach(x => xs.add(x));
      else { const n = fewest(a, b, w); for (let k = 0; k <= n; k++) xs.add(a + (b - a) * k / n); }
    });
    out[w] = [...xs].sort((p, q) => p - q);
  }
  return out;
})();

// ---------------------------------------------------------------- state
let anchors = [];   // {id, w: 'N'|'S', x} with x in sixteenths
let sel = null, hover = null, ghost = null, nextId = 1, fees = 0, inspections = 0, started = false;
const tol = () => 16;                 // (g): one inch, in sixteenths
const WALLNAME = { N: 'north', S: 'south' };

// ---------------------------------------------------------------- text
function fmtLen(n) {                  // n in sixteenths
  n = Math.round(Math.abs(n));
  if (!n) return '0 ft';
  const ft = Math.floor(n / 192), rest = n % 192, inch = Math.floor(rest / 16);
  let f = rest % 16, d = 16;
  while (f && f % 2 === 0) { f /= 2; d /= 2; }
  const frac = f ? `${f}/${d}` : '';
  const inches = inch && frac ? `${inch} ${frac} in` : inch ? `${inch} in` : frac ? `${frac} in` : (ft ? '' : '0 in');
  return ft ? (inches ? `${ft} ft ${inches}` : `${ft} ft`) : inches;
}
const sorted = w => anchors.filter(a => a.w === w).sort((p, q) => p.x - q.x || p.id - q.id);
const labelOf = a => `${a.w}-${sorted(a.w).indexOf(a) + 1}`;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const dir = d => d > 0 ? 'east' : 'west';

// ---------------------------------------------------------------- the rules
// The inspector checks the anchors actually placed against each clause, so it
// never gives the answer away. Returns { per: Map(anchor -> [{clause, msg}]),
// missing: [{clause, msg}] }. "missing" is only reported at inspection.
const LOAMRULE = 'Over loamy soil, anchors go at each stake and every 4 feet between them precisely.';
function evaluate() {
  const t = tol(), per = new Map(), missing = [];
  const flag = (a, clause, msg) => { if (!per.has(a)) per.set(a, []); if (!per.get(a).some(p => p.msg === msg)) per.get(a).push({ clause, msg }); };
  const IN = S;

  for (const w of ['N', 'S']) {
    const row = sorted(w), name = WALLNAME[w];
    const corner = x => `${name}${x ? 'east' : 'west'} corner`;
    const used = new Set();

    // (b) corners: the anchor nearest each corner, if it is within a foot.
    [0, LEN].forEach(cx => {
      const a = row.filter(a => Math.abs(a.x - cx * IN) <= 12 * IN).sort((p, q) => Math.abs(p.x - cx * IN) - Math.abs(q.x - cx * IN))[0];
      if (!a) { missing.push({ clause: 'b', msg: `There is no anchor at the ${corner(cx)}.` }); return; }
      used.add(a);
      const d = a.x - cx * IN;
      if (Math.abs(d) > t) flag(a, 'b', `${labelOf(a)} is ${fmtLen(d)} ${dir(d)} of the ${corner(cx)}.`);
    });

    // (d) loamy soil: every anchor near the loam must sit on a 4 ft mark.
    if (w === 'N') {
      const near = row.filter(a => !used.has(a) && a.x >= (LOAM[0] - 12) * IN && a.x <= (LOAM[1] + 12) * IN);
      near.forEach(a => used.add(a));
      const taken = new Map();
      near.forEach(a => {
        const m = LOAMMARKS.reduce((b, q) => Math.abs(a.x - q * IN) < Math.abs(a.x - b * IN) ? q : b);
        if (Math.abs(a.x - m * IN) > t) flag(a, 'd', `${LOAMRULE} ${labelOf(a)} is at ${fmtLen(a.x)}.`);
        else if (taken.has(m)) flag(a, 'd', `${LOAMRULE} ${labelOf(a)} doubles up on ${labelOf(taken.get(m))}.`);
        else taken.set(m, a);
      });
      LOAMMARKS.forEach(m => { if (!taken.has(m)) missing.push({ clause: 'd', msg: m === LOAM[0] || m === LOAM[1] ? `${LOAMRULE} There's no anchor at the stake at ${fmtLen(m * IN)}.` : `${LOAMRULE} There's nothing at ${fmtLen(m * IN)}.` }); });
    }

    // (c) each ordinary run: intervals equal, none over 6 ft, fewest anchors.
    RUNS[w].filter(r => r[2] === 'c').forEach(([a0, b0]) => {
      const inner = row.filter(a => !used.has(a) && a.x > a0 * IN && a.x < b0 * IN);
      inner.forEach(a => used.add(a));
      const where = `the ${name} run from ${fmtLen(a0 * IN)} to ${fmtLen(b0 * IN)}`;
      const xs = [a0 * IN, ...inner.map(a => a.x), b0 * IN];
      const gaps = xs.slice(1).map((x, i) => x - xs[i]);
      const n = gaps.length, need = fewest(a0, b0, w);
      // too wide
      gaps.forEach((g, i) => {
        if (g <= 72 * IN + 2 * t) return;
        const msg = `On ${where}, there's an interval of ${fmtLen(g)}, which exceeds six feet.`;
        const ends = [inner[i - 1], inner[i]].filter(Boolean);
        if (ends.length) ends.forEach(a => flag(a, 'c', msg)); else missing.push({ clause: 'c', msg });
      });
      // not equal
      const lo = Math.min(...gaps), hi = Math.max(...gaps);
      if (hi - lo > 2 * t) {
        const msg = `Intervals along ${where} must be equal. Here they are ${gaps.map(fmtLen).join(', ')}.`;
        inner.forEach((a, i) => { if (Math.abs(a.x - (a0 * IN + (b0 - a0) * IN * (i + 1) / n)) > t) flag(a, 'c', msg); });
      }
      // more than the fewest
      if (n > need) inner.forEach(a => flag(a, 'c', `${where[0].toUpperCase() + where.slice(1)} has ${inner.length} anchor${inner.length > 1 ? 's' : ''} between its ends. That's more than the fewest permitted.`));
    });

    // (f) the water line, for every anchor on this wall.
    row.forEach(a => {
      const d = Math.abs(a.x - WATER[w] * IN);
      if (d < CLEAR * IN - t) flag(a, 'f', `${labelOf(a)} is ${fmtLen(d)} from a buried water line. Two feet, minimum.`);
    });
  }
  return { per, missing };
}
let live = evaluate();

// ---------------------------------------------------------------- rough drawing
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function smooth(pts, closed) {
  const n = pts.length, f = v => v.toFixed(2);
  const p = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(p(0)[0])},${f(p(0)[1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [x0, y0] = p(i - 1), [x1, y1] = p(i), [x2, y2] = p(i + 1), [x3, y3] = p(i + 2);
    d += ` C${f(x1 + (x2 - x0) / 6)},${f(y1 + (y2 - y0) / 6)} ${f(x2 - (x3 - x1) / 6)},${f(y2 - (y3 - y1) / 6)} ${f(x2)},${f(y2)}`;
  }
  return closed ? d + 'Z' : d;
}
function roughLine(x1, y1, x2, y2, wob, seed, step = 40) {
  const r = rng(seed), n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / step)), pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, e = (i === 0 || i === n) ? .3 : 1; pts.push([x1 + (x2 - x1) * t + (r() - .5) * wob * e, y1 + (y2 - y1) * t + (r() - .5) * wob * e]); }
  return smooth(pts, false);
}
function roughRect(w, h, inset, wob, seed, step) {
  const r = rng(seed), c = [[inset, inset], [w - inset, inset], [w - inset, h - inset], [inset, h - inset]], pts = [];
  for (let k = 0; k < 4; k++) {
    const [x1, y1] = c[k], [x2, y2] = c[(k + 1) % 4], n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / step));
    for (let i = 0; i < n; i++) { const t = i / n; pts.push([x1 + (x2 - x1) * t + (r() - .5) * 2 * wob, y1 + (y2 - y1) * t + (r() - .5) * 2 * wob]); }
  }
  return smooth(pts, true);
}
function edge(el, seed) {
  let svg = el.querySelector(':scope > svg.edge');
  if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'edge'); svg.setAttribute('aria-hidden', 'true'); el.prepend(svg); }
  const w = el.offsetWidth, h = el.offsetHeight; svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = `<path d="${roughRect(w, h, 5, 6, seed, 90)}" fill="#fffefb" stroke="#111" stroke-width="4.5" stroke-linejoin="round"/><path d="${roughRect(w, h, 6, 6, seed + 17, 90)}" fill="none" stroke="#111" stroke-width="2"/>`;
}
function decorate() {
  ROOT.querySelectorAll('.sheet').forEach(s => edge(s, +s.dataset.seed));
  ROOT.querySelectorAll('.btn').forEach((b, i) => {
    let svg = b.querySelector('svg');
    if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('aria-hidden', 'true'); b.prepend(svg); }
    const w = b.offsetWidth, h = b.offsetHeight; svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const fill = b.classList.contains('big') ? 'var(--hi)' : '#fff';
    svg.innerHTML = `<path d="${roughRect(w, h, 3, 2.5, 50 + i * 3, 36)}" fill="${fill}" stroke="#111" stroke-width="3"/><path d="${roughRect(w, h, 4, 3, 90 + i * 5, 36)}" fill="none" stroke="#111" stroke-width="1.2"/>`;
  });
}

// ---------------------------------------------------------------- plan
const svg = document.getElementById('anc-plan');
const STATIC = (() => {
  const ns = [];
  const r = rng(5), blob = [];
  const cx = (LOAM[0] + LOAM[1]) / 2;
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; blob.push([cx + Math.cos(a) * (62 + r() * 10), -6 + Math.sin(a) * (40 + r() * 10)]); }
  ns.push(`<defs><pattern id="anc-dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".9" fill="#7a5a2b"/><circle cx="5.5" cy="5" r=".6" fill="#7a5a2b"/></pattern></defs>`);
  ns.push(`<path d="${smooth(blob, true)}" fill="url(#anc-dots)" stroke="#7a5a2b" stroke-width="1" stroke-dasharray="3 3"/>`);
  ns.push(`<text x="${cx}" y="-62" text-anchor="middle" class="lbl" fill="#7a5a2b">loamy soil</text>`);
  LOAM.forEach((x, i) => {
    ns.push(`<line x1="${x}" y1="-68" x2="${x}" y2="0" stroke="#7a5a2b" stroke-width=".8" stroke-dasharray="2 2"/>`);
    ns.push(`<path d="M${x},-68 l0,-14" stroke="#111" stroke-width="2.2"/><path d="M${x},-82 l12,3 l-12,4z" fill="#ffe680" stroke="#111" stroke-width="1"/>`);
    ns.push(`<text x="${x + (i ? 4 : -4)}" y="-58" text-anchor="${i ? 'start' : 'end'}" class="sm">stake</text>`);
  });
  for (let x = 60; x < LEN; x += 60) ns.push(`<path d="${roughLine(x, 0, x, WID, 3, 300 + x)}" stroke="#bbb" stroke-width="1.4" fill="none"/>`);
  ns.push(`<path d="${roughLine(0, 0, 0, WID, 1.2, 3, 30)}" stroke="#111" stroke-width="2" fill="none"/>`);
  ns.push(`<path d="${roughLine(LEN, 0, LEN, WID, 1.2, 4, 30)}" stroke="#111" stroke-width="2" fill="none"/>`);
  ns.push(`<text x="-8" y="${WID / 2}" text-anchor="middle" class="sm" transform="rotate(-90 -8 ${WID / 2})">west end wall</text>`);
  ns.push(`<text x="${LEN + 10}" y="${WID / 2}" text-anchor="middle" class="sm" transform="rotate(90 ${LEN + 10} ${WID / 2})">east end wall</text>`);
  const wx = y => WATER.N + (WATER.S - WATER.N) * y / WID;   // the water line runs diagonally under the house
  ns.push(`<path d="${roughLine(wx(-40), -40, wx(WID + 50), WID + 50, 2, 77, 30)}" stroke="#2b6cb0" stroke-width="1.6" stroke-dasharray="6 4" fill="none"/>`);
  ns.push(`<text x="${wx(WID + 50) + 6}" y="${WID + 54}" class="sm" fill="#2b6cb0">buried water line</text>`);
  [[-22, -1], [WID + 22, 1]].forEach(([y, s]) => {
    ns.push(`<path d="${roughLine(0, y, LEN, y, 1, 40 + y, 50)}" stroke="#111" stroke-width="1" fill="none"/>`);
    for (let x = 0; x <= LEN; x += 6) {
      const big = x % 12 === 0;
      ns.push(`<line x1="${x}" y1="${y}" x2="${x}" y2="${y - s * (big ? 5 : 2.5)}" stroke="#111" stroke-width="${big ? 1 : .6}"/>`);
      if (x % 36 === 0) ns.push(`<text x="${x}" y="${y + (s > 0 ? 12 : -8)}" text-anchor="middle" class="sm">${x / 12} ft</text>`);
    }
  });
  ns.push(`<g transform="translate(386 -70)"><path d="M0,14 L0,-10 M-5,-4 L0,-12 L5,-4" stroke="#111" stroke-width="1.6" fill="none"/><text x="0" y="-15" text-anchor="middle" class="lbl">N</text></g>`);
  return ns.join('');
})();
// Sidewalls are drawn on top so they can pulse and take clicks.
const WALLS = ['N', 'S'].map(w => {
  const y = WALLY[w];
  return `<path class="${'{PULSE}'}" d="M0,${y} H${LEN}" stroke="#ffd400" stroke-width="16" stroke-linecap="round" fill="none"/>
    <path d="${roughLine(0, y, LEN, y, 1.2, w === 'N' ? 1 : 2, 30)}" stroke="#111" stroke-width="3" fill="none"/>
    <text x="${w === 'N' ? LEN - 96 : 12}" y="${w === 'N' ? 14 : WID - 8}" class="sm">${WALLNAME[w]} sidewall</text>`;
}).join('');

function render() {
  live = evaluate();
  const out = [`<style>.lbl{font:700 11px Kalam,cursive}.sm{font:8px Kalam,cursive;fill:#333}.big{font:700 15px Kalam,cursive;fill:#bbb}.tag{font:700 8px Kalam,cursive;fill:#c62828}</style>`, STATIC];
  out.push(WALLS.replaceAll('{PULSE}', started ? '' : 'pulse').replaceAll('stroke="#ffd400"', `stroke="#ffd400" opacity="${started ? 0 : 1}"`));
  if (!started) out.push(`<text x="${LEN / 2}" y="${WID / 2 + 16}" text-anchor="middle" class="lbl">Click a sidewall to put an anchor in</text>`);

  // ghost anchor while hovering a wall
  if (ghost && !drag) {
    const x = ghost.x / S, y = WALLY[ghost.w];
    out.push(`<g opacity=".55" pointer-events="none"><circle cx="${x}" cy="${y}" r="${PLATE / 2}" fill="#fff" stroke="#111" stroke-width="1.2" stroke-dasharray="2 1.5"/>
      <text x="${x}" y="${ghost.w === 'N' ? y - 30 : y + 34}" text-anchor="middle" class="lbl">${fmtLen(ghost.x)}</text></g>`);
  }

  for (const a of anchors) {
    const x = a.x / S, y = WALLY[a.w], probs = live.per.get(a), on = a === sel;
    const g = [];
    if (probs) {
      // red X underneath the plate, and the failing clauses beside it
      g.push(`<path d="M${x - 10},${y - 10} L${x + 10},${y + 10} M${x + 10},${y - 10} L${x - 10},${y + 10}" stroke="#c62828" stroke-width="3.2" stroke-linecap="round"/>`);
      const cl = [...new Set(probs.map(p => p.clause))].sort().map(c => `(${c})`).join('');
      g.push(`<text x="${x}" y="${a.w === 'N' ? y + 21 : y - 15}" text-anchor="middle" class="tag">${cl}</text>`);
    }
    g.push(`<circle cx="${x}" cy="${y}" r="${PLATE / 2}" fill="${on ? '#ffe680' : '#fff'}" stroke="${probs ? '#c62828' : '#111'}" stroke-width="${on ? 2.2 : 1.5}"/>`);
    g.push(`<path d="M${x - 3.5},${y} h7 M${x},${y - 3.5} v7" stroke="#111" stroke-width=".7"/>`);
    if (on) g.push(`<text x="${x}" y="${a.w === 'N' ? y - 30 : y + 34}" text-anchor="middle" class="lbl">${fmtLen(a.x)}</text>`);
    g.push(`<circle cx="${x}" cy="${y}" r="9" fill="transparent"/>`);
    out.push(`<g class="anc" data-id="${a.id}" style="cursor:grab">${g.join('')}</g>`);
  }
  svg.innerHTML = out.join('');
  panel();
}

function panel() {
  const ro = document.getElementById('anc-readout'), pr = document.getElementById('anc-probs');
  const focus = hover || sel;
  document.querySelectorAll('#anc-pad .btn').forEach(b => b.disabled = !sel);
  if (!focus) ro.innerHTML = `<span class="muted">Nothing selected. Click a sidewall to put an anchor in, or click an anchor to select it.</span>`;
  else ro.innerHTML = `<strong>Anchor ${labelOf(focus)}</strong> on the ${WALLNAME[focus.w]} sidewall${focus !== sel ? ' <span class="muted">(pointing at)</span>' : ''}<br>${fmtLen(focus.x)} from the west end<br>${live.per.get(focus) ? '' : '<span class="ok">Complies.</span>'}`;
  const probs = focus ? (live.per.get(focus) || []) : [];
  pr.innerHTML = probs.map(p => `<li>§(${p.clause}): ${esc(p.msg)}</li>`).join('');
  const bad = new Set(probs.map(p => p.clause));
  document.querySelectorAll('#anc-reg p[data-clause]').forEach(p => p.classList.toggle('flag', bad.has(p.dataset.clause)));
}

// ---------------------------------------------------------------- input
function toPlan(e) {
  const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}
// Which sidewall (if any) a point is on, and where along it, snapped to whole inches.
function onWall(q, loose) {
  const band = loose ? 1e9 : 16;
  const w = Math.abs(q.y - WALLY.N) <= Math.abs(q.y - WALLY.S) ? 'N' : 'S';
  if (Math.abs(q.y - WALLY[w]) > band || q.x < -12 || q.x > LEN + 12) return loose ? { w, x: Math.max(0, Math.min(LEN, Math.round(q.x))) * S } : null;
  return { w, x: Math.max(0, Math.min(LEN, Math.round(q.x))) * S };
}
let drag = null;
svg.addEventListener('pointerdown', e => {
  const g = e.target.closest('.anc'), q = toPlan(e);
  if (g) {
    sel = anchors.find(a => a.id === +g.dataset.id);
    drag = { off: sel.x - Math.round(q.x) * S };
  } else {
    const spot = onWall(q);
    if (!spot) { sel = null; render(); return; }
    sel = { id: nextId++, ...spot };
    anchors.push(sel);
    started = true;
    drag = { off: 0 };
  }
  ghost = null;
  INSP.hidden = true;
  svg.setPointerCapture(e.pointerId);
  render();
});
svg.addEventListener('pointermove', e => {
  const q = toPlan(e);
  if (drag && sel) {
    const spot = onWall(q, true);
    sel.w = spot.w;
    sel.x = Math.max(0, Math.min(LEN * S, spot.x + drag.off));
    render();
    return;
  }
  const g = e.target.closest('.anc');
  const h = g ? anchors.find(a => a.id === +g.dataset.id) : null;
  const spot = g ? null : onWall(q);
  svg.style.cursor = g ? 'grab' : spot ? 'copy' : 'default';
  if (h !== hover || JSON.stringify(spot) !== JSON.stringify(ghost)) { hover = h; ghost = spot; render(); }
});
svg.addEventListener('pointerleave', () => { if (!drag && (hover || ghost)) { hover = null; ghost = null; render(); } });
const endDrag = () => { drag = null; };
svg.addEventListener('pointerup', endDrag);
svg.addEventListener('pointercancel', endDrag);

function nudge(dx) { if (!sel) return; INSP.hidden = true; sel.x = Math.max(0, Math.min(LEN * S, sel.x + dx)); render(); }
document.querySelectorAll('#anc-pad [data-dx]').forEach(b => b.addEventListener('click', () => nudge(+b.dataset.dx)));
function removeSel() { if (!sel) return; INSP.hidden = true; anchors = anchors.filter(a => a !== sel); sel = null; hover = null; render(); }
document.getElementById('anc-del').addEventListener('click', removeSel);
document.getElementById('anc-reset').addEventListener('click', () => { INSP.hidden = true; anchors = []; sel = null; hover = null; render(); });
addEventListener('keydown', e => {
  if (!AnchorsGame.isActive || !sel) return;
  const k = e.shiftKey ? 192 : 16;
  if (e.key === 'ArrowLeft') { e.preventDefault(); nudge(-k); }
  if (e.key === 'ArrowRight') { e.preventDefault(); nudge(k); }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); }
  if (e.key === 'Escape') { sel = null; render(); }
});

// ---------------------------------------------------------------- inspection
function inspect() {
  const { per, missing } = evaluate();
  const cites = [...new Set([...[...per.values()].flat().map(p => `§(${p.clause}): ${p.msg}`), ...missing.map(p => `§(${p.clause}): ${p.msg}`)])];
  inspections++;
  if (inspections > 1) fees += 75;
  document.getElementById('anc-fees').textContent = inspections > 1 ? `Inspections: ${inspections}. Re-inspection fees owed: $${fees}.00` : '';
  if (!cites.length) {
    AnchorsGame.isSolved = true;
    INSP.hidden = true;
    Game.nextScene();
    return;
  }
  const lines = ['NOT SO FAST.', 'Oh dear.', 'I\'m afraid not.', 'Hmm. No.', 'Back to the tape measure.'];
  document.getElementById('anc-verdict').innerHTML = `<p class="say">${lines[(inspections - 1) % lines.length]}</p><p class="count">${cites.length} citation${cites.length > 1 ? 's' : ''}:</p><ul class="cites">${cites.map(c => `<li>${esc(c)}</li>`).join('')}</ul>`;
  INSP.hidden = false;
  FACE.classList.remove('shake'); void FACE.offsetWidth; FACE.classList.add('shake');
}
document.getElementById('anc-inspect').addEventListener('click', inspect);

render();
const obs = new ResizeObserver(() => { if (AnchorsGame.isActive) decorate(); });
ROOT.querySelectorAll('.sheet').forEach(s => obs.observe(s));
if (document.fonts) document.fonts.ready.then(() => { if (AnchorsGame.isActive) decorate(); });
AnchorsGame._show = () => { render(); decorate(); };
// The draft tools are gone; this places the answer from the console when testing.
AnchorsGame._placeAnswer = () => { anchors = []; nextId = 1; started = true; for (const w of ['N', 'S']) REQ[w].forEach(x => anchors.push({ id: nextId++, w, x: x * S })); sel = null; render(); };
}
