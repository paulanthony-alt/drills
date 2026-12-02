/* Chalk — animated drill diagrams.
   mountDiagram(el, spec, {compact}) draws a turf box, cones, trails and moving actors,
   with synced step captions and play / slow-mo / replay controls. */

const SVGNS = 'http://www.w3.org/2000/svg';

function kfAt(kf, t) {
  if (t <= kf[0][0]) return [kf[0][1], kf[0][2]];
  for (let i = 1; i < kf.length; i++) {
    const a = kf[i - 1], b = kf[i];
    if (t <= b[0]) {
      const f = b[0] === a[0] ? 1 : (t - a[0]) / (b[0] - a[0]);
      const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; // ease in-out per leg
      return [a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
    }
  }
  const z = kf[kf.length - 1];
  return [z[1], z[2]];
}

function actorShape(k, label) {
  if (k === 'x') return `<g class="a-x"><path d="M-2.6-2.6L2.6 2.6M2.6-2.6L-2.6 2.6"/>${label ? `<text y="-4.4">${label}</text>` : ''}</g>`;
  if (k === 'c') return `<g class="a-c"><rect x="-3" y="-3" width="6" height="6"/><text y="1.2">${label}</text></g>`;
  if (k === 'ball') return `<g class="a-ball"><ellipse rx="1.9" ry="1.25"/><path d="M-.9 0h1.8"/></g>`;
  if (k === 'bag') return `<g class="a-bag"><rect x="-5" y="-2.2" width="10" height="4.4" rx="1.6"/></g>`;
  return `<g class="a-o"><circle r="3.1"/><text y="1.2">${label}</text></g>`;
}

function fieldBackdrop(w, h, step) {
  let s = `<rect width="${w}" height="${h}" class="turf"/>`;
  for (let y = step / 2; y < h; y += step) s += `<line x1="0" x2="${w}" y1="${y}" y2="${y}" class="yard"/>`;
  for (let y = step / 2; y < h; y += step / 5) s += `<line x1="${w * 0.33 - 1}" x2="${w * 0.33 + 1}" y1="${y}" y2="${y}" class="hash"/><line x1="${w * 0.67 - 1}" x2="${w * 0.67 + 1}" y1="${y}" y2="${y}" class="hash"/>`;
  return s;
}

function mountDiagram(el, spec, opts = {}) {
  const W = 100, H = 70;
  const actors = spec.actors || [];
  const dur = spec.dur || Math.max(...actors.map((a) => a.kf[a.kf.length - 1][0])) + 1;
  let deco = '';
  (spec.lines || []).forEach(([x1, y1, x2, y2, dash]) => { deco += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="chalkline${dash ? ' dash' : ''}"/>`; });
  if (spec.ladder) {
    const [x1, y1, x2, y2] = spec.ladder;
    deco += `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" class="chalkline" fill="none"/>`;
    for (let x = x1 + 6; x < x2; x += 6) deco += `<line x1="${x}" x2="${x}" y1="${y1}" y2="${y2}" class="chalkline"/>`;
  }
  (spec.cones || []).forEach(([x, y]) => { deco += `<path d="M${x} ${y - 2.2}L${x + 2} ${y + 1.6}H${x - 2}Z" class="cone"/>`; });

  const trails = actors.map((a, i) => {
    if (a.kf.length < 2 || a.k === 'ball') return '';
    const pts = a.kf.map((p) => `${p[1]},${p[2]}`).join(' ');
    return `<polyline points="${pts}" class="trail ${a.k === 'x' ? 'tx' : ''}"/><polyline data-done="${i}" points="" class="trail-done ${a.k === 'x' ? 'tx' : ''}"/>`;
  }).join('');
  const bodies = actors.map((a, i) => `<g data-actor="${i}">${actorShape(a.k, a.label || '')}</g>`).join('');

  el.classList.add('diagram');
  el.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Animated example">${fieldBackdrop(W, H, 14)}${deco}${trails}${bodies}</svg>
    <div class="dg-bar">
      <p class="dg-cap" aria-live="polite"></p>
      <div class="dg-ctl">
        <button data-dg="play" aria-label="Pause">${ICON.pause}</button>
        <button data-dg="slow" aria-pressed="false" title="Slow motion">½×</button>
        <button data-dg="replay" aria-label="Replay">${ICON.replay}</button>
      </div>
    </div>`;

  const svg = el.querySelector('svg'), cap = el.querySelector('.dg-cap');
  const nodes = actors.map((_, i) => svg.querySelector(`[data-actor="${i}"]`));
  const doneLines = actors.map((_, i) => svg.querySelector(`[data-done="${i}"]`));
  const caps = (spec.caps || []).slice().sort((a, b) => a[0] - b[0]);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = reduce ? dur : 0, last = performance.now(), playing = !reduce, speed = 1, hold = 0, capIdx = -2;

  function draw() {
    actors.forEach((a, i) => {
      const first = a.kf[0][0], lastT = a.kf[a.kf.length - 1][0];
      const [x, y] = kfAt(a.kf, t);
      const hidden = a.k === 'ball' && a.kf.length > 1 && (t < first || t > lastT + 0.15);
      nodes[i].setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      nodes[i].style.opacity = hidden ? 0 : 1;
      if (doneLines[i]) {
        const pts = a.kf.filter((p) => p[0] <= t).map((p) => `${p[1]},${p[2]}`);
        pts.push(`${x},${y}`);
        doneLines[i].setAttribute('points', pts.join(' '));
      }
    });
    let ci = -1;
    caps.forEach((c, i) => { if (c[0] <= t) ci = i; });
    if (ci !== capIdx) { capIdx = ci; cap.innerHTML = ci < 0 ? '&nbsp;' : `<span class="mono">${ci + 1}/${caps.length}</span> ${esc(caps[ci][1])}`; }
  }
  function frame(now) {
    if (!el.isConnected) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (playing) {
      if (t >= dur) { hold += dt; if (hold > 1.2) { t = 0; hold = 0; } }
      else t = Math.min(dur, t + dt * speed);
      draw();
    }
    requestAnimationFrame(frame);
  }
  el.querySelector('.dg-ctl').addEventListener('click', (e) => {
    const b = e.target.closest('[data-dg]'); if (!b) return;
    const what = b.dataset.dg;
    if (what === 'play') { playing = !playing; if (playing && t >= dur) t = 0; }
    if (what === 'slow') { speed = speed === 1 ? 0.5 : 1; b.setAttribute('aria-pressed', String(speed !== 1)); }
    if (what === 'replay') { t = 0; hold = 0; playing = true; }
    const pb = el.querySelector('[data-dg="play"]');
    pb.innerHTML = playing ? ICON.pause : ICON.play; pb.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    draw();
  });
  draw();
  requestAnimationFrame(frame);
}

/* Turn a list of points into time keyframes at a steady speed (units per second). */
function pathToKf(pts, speed, t0 = 0) {
  const kf = [[t0, pts[0][0], pts[0][1]]];
  let t = t0;
  for (let i = 1; i < pts.length; i++) {
    t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / speed;
    kf.push([t, pts[i][0], pts[i][1]]);
  }
  return kf;
}

/* Linear position along keyframes (no easing) — used for plays so speed stays honest. */
function kfLinear(kf, t) {
  if (t <= kf[0][0]) return [kf[0][1], kf[0][2]];
  for (let i = 1; i < kf.length; i++) {
    const a = kf[i - 1], b = kf[i];
    if (t <= b[0]) { const f = (t - a[0]) / (b[0] - a[0] || 1); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
  }
  const z = kf[kf.length - 1]; return [z[1], z[2]];
}
