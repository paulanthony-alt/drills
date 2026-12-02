/* Chalk — play drawing board, play thumbnails and the route tree. Field is 100 × 100, LOS at y = 70. */

const PLAY_LOS = 70;

function playField(opts = {}) {
  let s = `<rect width="100" height="100" class="turf"/><rect width="100" height="12" class="endzone"/>`;
  if (!opts.thumb) s += `<text x="50" y="7.6" class="ez-text">END ZONE</text>`;
  for (let y = 12; y < 100; y += 10) s += `<line x1="0" x2="100" y1="${y}" y2="${y}" class="yard"/>`;
  for (let y = 12; y < 100; y += 2) s += `<line x1="32" x2="34" y1="${y}" y2="${y}" class="hash"/><line x1="66" x2="68" y1="${y}" y2="${y}" class="hash"/>`;
  s += `<line x1="0" x2="100" y1="${PLAY_LOS}" y2="${PLAY_LOS}" class="los"/>`;
  return s;
}
function playerShape(k) {
  if (k === 'x') return `<g class="a-x big"><path d="M-3.2-3.2L3.2 3.2M3.2-3.2L-3.2 3.2"/></g>`;
  if (k === 'qb') return `<g class="a-c big"><rect x="-3.6" y="-3.6" width="7.2" height="7.2"/><text y="1.3">QB</text></g>`;
  return `<g class="a-o big"><circle r="3.6"/></g>`;
}
function routePath(r) { return 'M' + r.pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L'); }
function arrowDefs(id) {
  return `<defs><marker id="${id}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="arrowhead"/></marker>
  <marker id="${id}x" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="arrowhead x"/></marker></defs>`;
}
function routesSvg(play, mid, opts = {}) {
  return play.routes.map((r, i) => {
    const isX = r.p != null && play.players[r.p] && play.players[r.p].k === 'x';
    return `<path d="${routePath(r)}" class="route${isX ? ' rx' : ''}" marker-end="url(#${mid}${isX ? 'x' : ''})" data-route="${i}"/>` +
      (opts.hit ? `<path d="${routePath(r)}" class="route-hit" data-route="${i}"/>` : '');
  }).join('');
}

function playThumb(play) {
  const mid = 'm' + Math.random().toString(36).slice(2, 8);
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${arrowDefs(mid)}${playField({ thumb: true })}${routesSvg(play, mid)}
    ${play.players.map((p) => `<g transform="translate(${p.x} ${p.y})">${playerShape(p.k)}</g>`).join('')}</svg>`;
}

/* Ramer–Douglas–Peucker: turn a wobbly finger line into a few crisp cuts. */
function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
  let idx = 0, dmax = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i], [ax, ay], [bx, by]);
    if (d > dmax) { dmax = d; idx = i; }
  }
  if (dmax > eps) return simplify(pts.slice(0, idx + 1), eps).slice(0, -1).concat(simplify(pts.slice(idx), eps));
  return [pts[0], pts[pts.length - 1]];
}
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  let f = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0;
  f = Math.max(0, Math.min(1, f));
  return Math.hypot(p[0] - (a[0] + f * dx), p[1] - (a[1] + f * dy));
}

function mountPlayEditor(el, play, onChange) {
  const mid = 'ed';
  let tool = 'route', drag = null, drawing = null, undo = [], animating = false;

  el.innerHTML = `
    <div class="pb-tools" role="toolbar" aria-label="Drawing tools">
      ${[['move', 'Move'], ['route', 'Route'], ['o', '+ O'], ['x', '+ X'], ['erase', 'Erase']].map(([k, l]) =>
        `<button data-tool="${k}" aria-pressed="${k === tool}">${l}</button>`).join('')}
    </div>
    <div class="pb-board"><svg viewBox="0 0 100 100" id="pbSvg" aria-label="Play diagram. Drag to draw routes."></svg></div>
    <p class="pb-hint" id="pbHint"></p>
    <div class="pb-actions">
      <button class="btn-secondary" data-pb="undo">Undo</button>
      <button class="btn-secondary" data-pb="clear">Clear routes</button>
      <button class="btn-primary pb-run" data-pb="run">Run play ${ICON.play}</button>
    </div>`;
  const svg = el.querySelector('#pbSvg'), hint = el.querySelector('#pbHint');
  const HINTS = {
    move: 'Drag a player to move them. Their route comes along.',
    route: 'Start a drag on a player to draw their route. Corners snap sharp.',
    o: 'Tap the field to add an offensive player.',
    x: 'Tap the field to add a defender.',
    erase: 'Tap a player or a route to remove it.'
  };

  function render(moving) {
    svg.innerHTML = arrowDefs(mid) + playField() + routesSvg(play, mid, { hit: tool === 'erase' }) +
      (drawing ? `<path d="M${drawing.pts.map((p) => p.join(' ')).join('L')}" class="route drawing"/>` : '') +
      play.players.map((p, i) => {
        const pos = moving && moving[i] ? moving[i] : [p.x, p.y];
        return `<g data-player="${i}" transform="translate(${pos[0]} ${pos[1]})" class="pl">${playerShape(p.k)}<circle r="6" class="pl-hit"/></g>`;
      }).join('');
    hint.textContent = HINTS[tool];
  }
  const save = () => { play.updated = Date.now(); onChange(); };
  const snapshot = () => { undo.push(JSON.stringify({ players: play.players, routes: play.routes })); if (undo.length > 40) undo.shift(); };
  function pt(e) {
    const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    return [Math.max(1, Math.min(99, q.x)), Math.max(1, Math.min(99, q.y))];
  }
  function nearestPlayer(p, max) {
    let best = -1, bd = max;
    play.players.forEach((pl, i) => { const d = Math.hypot(pl.x - p[0], pl.y - p[1]); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  svg.addEventListener('pointerdown', (e) => {
    if (animating) return;
    const p = pt(e);
    if (tool === 'o' || tool === 'x') { snapshot(); play.players.push({ k: tool, x: p[0], y: p[1] }); save(); render(); return; }
    if (tool === 'erase') {
      const pi = nearestPlayer(p, 5);
      if (pi >= 0) {
        snapshot();
        play.players.splice(pi, 1);
        play.routes = play.routes.filter((r) => r.p !== pi).map((r) => ({ ...r, p: r.p != null && r.p > pi ? r.p - 1 : r.p }));
        save(); render(); return;
      }
      const ri = play.routes.findIndex((r) => r.pts.some((q, j) => j > 0 && segDist(p, r.pts[j - 1], q) < 3));
      if (ri >= 0) { snapshot(); play.routes.splice(ri, 1); save(); render(); }
      return;
    }
    svg.setPointerCapture(e.pointerId);
    if (tool === 'move') {
      const pi = nearestPlayer(p, 7);
      if (pi >= 0) { snapshot(); drag = { pi, last: p }; }
      return;
    }
    if (tool === 'route') {
      const pi = nearestPlayer(p, 7);
      drawing = pi >= 0 ? { p: pi, pts: [[play.players[pi].x, play.players[pi].y]] } : { p: null, pts: [p] };
      render();
    }
  });
  svg.addEventListener('pointermove', (e) => {
    if (drag) {
      const p = pt(e), dx = p[0] - drag.last[0], dy = p[1] - drag.last[1];
      const pl = play.players[drag.pi]; pl.x += dx; pl.y += dy;
      play.routes.forEach((r) => { if (r.p === drag.pi) r.pts = r.pts.map(([x, y]) => [x + dx, y + dy]); });
      drag.last = p; render();
    } else if (drawing) {
      const p = pt(e), l = drawing.pts[drawing.pts.length - 1];
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.2) { drawing.pts.push(p); render(); }
    }
  });
  const end = () => {
    if (drag) { drag = null; save(); }
    if (drawing) {
      const pts = simplify(drawing.pts, 1.8).map(([x, y]) => [Math.round(x * 2) / 2, Math.round(y * 2) / 2]);
      const len = pts.reduce((s, q, i) => i ? s + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0, 0);
      if (pts.length >= 2 && len > 4) {
        snapshot();
        if (drawing.p != null) play.routes = play.routes.filter((r) => r.p !== drawing.p); // one route per player
        play.routes.push({ p: drawing.p, pts });
        save();
      }
      drawing = null; render();
    }
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);

  el.querySelector('.pb-tools').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tool]'); if (!b) return;
    tool = b.dataset.tool;
    el.querySelectorAll('[data-tool]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    render();
  });
  el.querySelector('.pb-actions').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pb]'); if (!b || animating) return;
    if (b.dataset.pb === 'undo' && undo.length) { const s = JSON.parse(undo.pop()); play.players = s.players; play.routes = s.routes; save(); render(); }
    if (b.dataset.pb === 'clear' && play.routes.length) { snapshot(); play.routes = []; save(); render(); }
    if (b.dataset.pb === 'run') runPlay();
  });

  function runPlay() {
    const kfs = play.players.map((_, i) => {
      const r = play.routes.find((x) => x.p === i);
      return r ? pathToKf(r.pts, 20, 0.6) : null;
    });
    const dur = Math.max(1.5, ...kfs.filter(Boolean).map((k) => k[k.length - 1][0])) + 1;
    animating = true; svg.classList.add('running');
    const start = performance.now();
    (function step(now) {
      if (!el.isConnected) return;
      const t = (now - start) / 1000;
      render(kfs.map((k, i) => (k ? kfLinear(k, t) : [play.players[i].x, play.players[i].y])));
      if (t < dur) requestAnimationFrame(step);
      else { animating = false; svg.classList.remove('running'); render(); }
    })(start);
  }
  render();
}

function mountRouteTree(el, sel) {
  const mid = 'rt';
  const r = ROUTE_TREE.find((x) => x.n === sel) || ROUTE_TREE[1];
  el.innerHTML = `
    <div class="rt-board"><svg viewBox="0 0 70 92" aria-label="Route tree, ${esc(r.name)} highlighted">${arrowDefs(mid)}
      <g transform="translate(-2 -6)">${playField({ thumb: true }).replace('END ZONE', '')}
      ${ROUTE_TREE.map((x) => `<path d="${routePath(x)}" class="route ${x.n === r.n ? 'sel' : 'dim'}" ${x.n === r.n ? `marker-end="url(#${mid})"` : ''}/>
        <text x="${x.pts[x.pts.length - 1][0]}" y="${x.pts[x.pts.length - 1][1] - 2.6}" class="rt-num ${x.n === r.n ? 'sel' : ''}">${x.n}</text>`).join('')}
      <g id="rtRunner">${playerShape('o')}</g>
      <g transform="translate(44 88)">${playerShape('qb')}</g></g></svg></div>
    <div class="rt-info"><div><span class="mono rt-big">${r.n}</span><span class="rt-name">${esc(r.name)}</span></div><span class="mono rt-depth">${esc(r.depth)}</span></div>
    <p class="rt-tip">${esc(r.tip)}</p>
    <div class="rt-pick" role="group" aria-label="Choose a route">${ROUTE_TREE.map((x) =>
      `<button data-route-n="${x.n}" aria-pressed="${x.n === r.n}"><span class="mono">${x.n}</span>${esc(x.name)}</button>`).join('')}</div>`;
  const runner = el.querySelector('#rtRunner'), kf = pathToKf(r.pts, 22, 0.4);
  const dur = kf[kf.length - 1][0] + 1.2, start = performance.now();
  (function step(now) {
    if (!el.isConnected || !runner.isConnected) return;
    const t = ((now - start) / 1000) % dur, [x, y] = kfLinear(kf, t);
    runner.setAttribute('transform', `translate(${x} ${y})`);
    requestAnimationFrame(step);
  })(start);
}
