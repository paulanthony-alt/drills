/* Chalk — app state, schedule, scoring and screens. Saved in the browser, plus a private cloud copy when opened as a claude.ai page. */

/* ---------------- utils ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const ICON = {
  arrow: '<svg class="arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
  back: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M14 9H4M8 4.5L3.5 9 8 13.5" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
  play: '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 2l9 5-9 5z" fill="currentColor"/></svg>',
  pause: '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 2h3v10H3zM8 2h3v10H8z" fill="currentColor"/></svg>',
  replay: '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7a4.5 4.5 0 1 0 1.4-3.3M2.5 1.5v2.8h2.8" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" stroke="var(--paper)" stroke-width="1.8" fill="none"/></svg>',
  gear: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="2.6" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M9 1.5v2.2M9 14.3v2.2M1.5 9h2.2M14.3 9h2.2M3.7 3.7l1.5 1.5M12.8 12.8l1.5 1.5M3.7 14.3l1.5-1.5M12.8 5.2l1.5-1.5" stroke="currentColor" stroke-width="1.4"/></svg>'
};
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const fmtDay = (s) => { const d = parseISO(s); return `${DAY_NAMES[d.getDay()]} ${pad(d.getDate())} ${d.toLocaleString('en', { month: 'short' })}`; };
const fmtClock = (s) => `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`;

/* ---------------- state ---------------- */
const KEY = 'chalk.v1';
let state = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return s; } catch (e) { /* storage blocked */ }
  return null;
}
function save() {
  if (!state) return;
  state.savedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked: cloud copy still saves */ }
  queueCloudSave();
}

/* Cloud copy: when this runs as a claude.ai page, progress is also kept in a private
   per-person store, so it survives cleared browser data and works on any device. */
const cloud = { doc: null, timer: null, writing: false, again: false };
function queueCloudSave() {
  if (!cloud.doc) return;
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(cloudWrite, 700);
}
async function cloudWrite() {
  if (!cloud.doc) return;
  if (cloud.writing) { cloud.again = true; return; }
  cloud.writing = true;
  try { await cloud.doc.set({ json: state ? JSON.stringify(state) : '', savedAt: state ? state.savedAt : Date.now() }); }
  catch (e) { /* stays in the browser copy; next save retries */ }
  cloud.writing = false;
  if (cloud.again) { cloud.again = false; cloudWrite(); }
}
async function connectCloud() {
  if (!window.claude || typeof window.claude.use !== 'function') return;
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return;
    const id = await user.id();
    if (!id) return;
    const doc = db.doc(`data/users/${id}/chalk`);
    const snap = await doc.get();
    cloud.doc = doc;
    const remote = snap.exists ? snap.data() : null;
    const remoteState = remote && remote.json ? JSON.parse(remote.json) : null;
    if (remoteState && remoteState.v === 1 && (!state || (remoteState.savedAt || 0) > (state.savedAt || 0))) {
      state = remoteState;
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
      if (!location.hash.startsWith('#run-')) route();
    } else if (state) cloudWrite();
  } catch (e) { /* offline or not signed in: browser copy only */ }
}
/* Two-tap confirm, since in-page dialogs aren't available everywhere. */
function armed(b, label) {
  if (b.dataset.armed === '1') return true;
  const old = b.textContent; b.dataset.armed = '1'; b.textContent = label;
  setTimeout(() => { if (b.isConnected) { b.dataset.armed = ''; b.textContent = old; } }, 3500);
  return false;
}
function freshState(names, age, days, weeks) {
  return {
    v: 1, round: 1,
    players: names.map((n, i) => ({ id: 'p' + (i + 1), name: n, age, override: { offense: null, defense: null } })),
    settings: { days, weeks, start: today() },
    sessions: {}, results: [], cur: null, run: null,
    plays: PRESET_PLAYS.map((p, i) => ({ ...JSON.parse(JSON.stringify(p)), id: 'pl' + (i + 1), updated: Date.now() })),
    ui: { player: 'p1', side: 'all', pos: null, playsTab: 'book', route: 2, planOpen: null }
  };
}
const P = (pid) => state.players.find((p) => p.id === pid);

/* ---------------- schedule ---------------- */
const perWeek = () => Math.max(1, state.settings.days.length);
const totalSessions = () => state.settings.weeks * perWeek();
const weekOf = (k) => Math.floor(k / perWeek()) + 1;
const phaseOf = (k) => { const w = weekOf(k); return PHASES.findIndex((p) => w >= p.weeks[0] && w <= p.weeks[1]); };
const tplOf = (k) => ROTATION[k % ROTATION.length];
function currentIndex() {
  if (state.cur != null && !(state.sessions[state.cur] || {}).completed) return state.cur;
  for (let k = 0; k < totalSessions(); k++) if (!(state.sessions[k] || {}).completed) return k;
  return totalSessions();
}
const isPracticeDay = (d) => state.settings.days.includes(d.getDay());
function plannedDates() {
  const out = {}, d = new Date(); d.setHours(12);
  let k = currentIndex(), guard = 0;
  while (k < totalSessions() && guard++ < 800) {
    if (state.sessions[k] && state.sessions[k].completed) { k++; continue; }
    if (isPracticeDay(d)) { out[k] = iso(d); k++; }
    d.setDate(d.getDate() + 1);
  }
  return out;
}
function nextPracticeDate() {
  const d = new Date(); d.setHours(12);
  for (let i = 0; i < 8; i++) { if (isPracticeDay(d)) return iso(d); d.setDate(d.getDate() + 1); }
  return null;
}
function sessionDrills(k, pid) {
  const s = state.sessions[k];
  if (s && s.drills && s.drills[pid]) return s.drills[pid];
  const ph = Math.max(0, phaseOf(k));
  const list = TEMPLATES[tplOf(k)].phases[ph];
  const out = [];
  list.forEach((id) => { if (id === '*') out.push(...personalDrills(pid, ph, new Set(list))); else out.push(id); });
  return out;
}
function personalDrills(pid, ph, exclude) {
  const f = focusPositions(pid), picked = [];
  const pick = (pos, n) => DRILLS
    .filter((d) => d.positions.includes(pos) && !exclude.has(d.id) && !picked.includes(d.id) && d.metric.type !== 'none')
    .sort((a, b) => ((a.level > ph + 1) - (b.level > ph + 1)) || ((drillAvg(pid, a.id) ?? -1) - (drillAvg(pid, b.id) ?? -1)) || (b.level - a.level))
    .slice(0, n).forEach((d) => picked.push(d.id));
  pick(f.offense, 2); pick(f.defense, 1);
  return picked;
}
function ensureSession(k) {
  if (!state.sessions[k]) state.sessions[k] = { drills: {}, done: {}, started: today() };
  const s = state.sessions[k];
  state.players.forEach((p) => { if (!s.drills[p.id]) s.drills[p.id] = sessionDrills(k, p.id); if (!s.done[p.id]) s.done[p.id] = {}; });
  return s;
}
const isDone = (k, pid, id) => !!(state.sessions[k] && state.sessions[k].done && state.sessions[k].done[pid] && state.sessions[k].done[pid][id]);

/* ---------------- scoring ---------------- */
function scoreFor(drill, r) {
  const m = drill.metric;
  if (m.type === 'count') return r.yes + r.no ? Math.round((r.yes / (r.yes + r.no)) * 100) : null;
  if (m.type === 'time') return r.best ? Math.round(clamp((m.slow - r.best) / (m.slow - m.fast), 0, 1) * 100) : null;
  if (m.type === 'rating') return r.rating ? r.rating * 20 : null;
  return null;
}
const resultsFor = (pid) => state.results.filter((r) => r.pid === pid && DRILL[r.drill]);
function drillAvg(pid, id) { const s = resultsFor(pid).filter((r) => r.drill === id).slice(-3).map((r) => r.score); return avg(s); }
function skillScore(pid, skill, opts = {}) {
  let rs = resultsFor(pid).filter((r) => DRILL[r.drill].skills.includes(skill));
  if (opts.before) rs = rs.filter((r) => r.date < opts.before);
  const s = rs.slice(-6).map((r) => r.score);
  return s.length ? avg(s) : null;
}
const levelOf = (score) => (score == null ? 0 : clamp(Math.ceil(score / 20), 1, 5));
function positionFits(pid) {
  return Object.entries(POSITIONS).map(([key, pos]) => {
    let num = 0, den = 0, all = 0;
    Object.entries(pos.w).forEach(([sk, w]) => { all += w; const s = skillScore(pid, sk); if (s != null) { num += s * w; den += w; } });
    const cov = den / all;
    return { key, side: pos.side, fit: cov >= 0.5 ? Math.round(num / den) : null, cov };
  });
}
function bestPosition(pid, side) {
  const f = positionFits(pid).filter((x) => x.side === side && x.fit != null).sort((a, b) => b.fit - a.fit || b.cov - a.cov);
  return f.length ? f[0].key : null;
}
function focusPositions(pid) {
  const p = P(pid), i = state.players.indexOf(p);
  const fallback = [['WR', 'CB'], ['RB', 'LB']][i % 2];
  return {
    offense: p.override.offense || bestPosition(pid, 'offense') || fallback[0],
    defense: p.override.defense || bestPosition(pid, 'defense') || fallback[1],
    auto: !p.override.offense && !p.override.defense
  };
}
function fmtResult(r) {
  const d = DRILL[r.drill];
  if (d.metric.type === 'count') return `${r.yes}/${r.yes + r.no}`;
  if (d.metric.type === 'time') return `${r.best.toFixed(2)} s`;
  if (d.metric.type === 'rating') return `${r.rating}/5`;
  return '—';
}

/* ---------------- shell ---------------- */
const app = $('#app');
const TABS = [['today', 'Today'], ['plan', 'Plan'], ['drills', 'Drills'], ['plays', 'Plays'], ['progress', 'Progress']];
const navbar = (cur) => `<nav class="navbar" aria-label="Main">${TABS.map(([k, l]) => `<a href="#${k}"${k === cur ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
const playerTabs = (dark) => `<div class="tabs${dark ? ' dark' : ''}" role="tablist" aria-label="Player">${state.players.map((p) =>
  `<button class="tab" role="tab" aria-selected="${p.id === state.ui.player}" data-act="player" data-pid="${p.id}">${esc(p.name)}<small>${p.age}</small></button>`).join('')}</div>`;
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}
function screen(html, cls = '') { app.innerHTML = `<section class="screen is-active ${cls}">${html}</section>`; app.scrollTop = 0; }

/* ---------------- setup (first run) ---------------- */
function renderSetup() {
  const days = [1, 3, 6];
  screen(`
    <div class="scroll">
    <header class="pad top stack-16">
      <div class="row-between eyebrow"><span>${fmtDay(today())}</span><span>New season</span></div>
    </header>
    <div class="field-art" aria-hidden="true" style="margin:20px var(--gutter) 0">
      <div class="major"><b>10</b></div><div></div><div class="major"><b>20</b></div><div></div><div class="major"><b>30</b></div>
      <hr style="top:46px"><hr style="top:92px">
    </div>
    <form class="pad stack-16" id="setupForm" style="padding-top:24px;padding-bottom:32px">
      <div class="stack-8">
        <h1 class="display">Nothing on the field yet.</h1>
        <p class="lede" style="font-size:15px;line-height:1.5">Tell me who’s playing and which days you can practice. You’ll get a ten-week plan that rotates offense, defense and position days.</p>
      </div>
      <div class="two-col">
        <label class="fld"><span>Twin one</span><input name="n1" required maxlength="16" placeholder="Name" autocomplete="off"></label>
        <label class="fld"><span>Twin two</span><input name="n2" required maxlength="16" placeholder="Name" autocomplete="off"></label>
      </div>
      <label class="fld" style="max-width:120px"><span>Age</span><input name="age" type="number" min="5" max="18" value="10"></label>
      <fieldset class="fld"><legend>Practice days</legend>
        <div class="chips">${DAY_NAMES.map((d, i) => `<label class="chip"><input type="checkbox" name="day" value="${i}" ${days.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
      </fieldset>
      <button class="btn-primary" type="submit">Build the first practice ${ICON.arrow}</button>
      <p class="fine">Everything stays on this phone. Back it up from Settings any time.</p>
    </form></div>`);
  $('#setupForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const days = f.getAll('day').map(Number);
    if (!days.length) { toast('Pick at least one practice day'); return; }
    state = freshState([f.get('n1').trim(), f.get('n2').trim()], Number(f.get('age')) || 10, days, 10);
    save(); location.hash = '#today'; route();
  });
}

/* ---------------- today ---------------- */
function renderToday() {
  const k = currentIndex(), pid = state.ui.player, p = P(pid);
  if (k >= totalSessions()) return renderComplete();
  const tpl = TEMPLATES[tplOf(k)], ph = PHASES[Math.max(0, phaseOf(k))];
  const ids = sessionDrills(k, pid), drills = ids.map((id) => DRILL[id]);
  let acc = 0, doneMin = 0, doneCount = 0, next = null;
  const rows = drills.map((d) => {
    const done = isDone(k, pid, d.id), mark = pad(acc);
    acc += d.min;
    if (done) { doneMin += d.min; doneCount++; } else if (!next) next = d;
    return `<li class="drill${done ? ' is-done' : ''}">
      <span class="drill-mark">${mark}</span>
      <a class="drill-body" href="#drill-${d.id}"><span class="drill-title">${esc(d.name)}</span><span class="drill-meta">${esc(d.cat)} · ${d.min} min${d.metric.type === 'count' ? ` · ${d.metric.reps} reps` : ''}</span></a>
      <button class="check" data-act="check" data-id="${d.id}" aria-pressed="${done}" aria-label="${done ? 'Mark not done' : 'Mark done'}: ${esc(d.name)}"><span class="box">${ICON.check}</span></button></li>`;
  }).join('');
  const pct = acc ? Math.round((doneMin / acc) * 100) : 0;
  const ticks = []; for (let m = 0; m < acc; m += 5) ticks.push(m);
  let focus = `${tpl.focus} ${ph.name}: ${ph.about}`;
  if (tplOf(k) === 'C') {
    const f = focusPositions(pid);
    focus = `Built around ${esc(p.name)}’s ${f.auto ? 'best fits' : 'chosen positions'}: ${POSITIONS[f.offense].name} and ${POSITIONS[f.defense].name}.`;
  }
  const t = today(), practiceToday = isPracticeDay(new Date()) || (state.sessions[k] && state.sessions[k].started === t);
  const rest = practiceToday ? '' : `<p class="rest-note">Rest day on the plan — next practice ${fmtDay(nextPracticeDate() || t)}. Practice anyway if you like.</p>`;
  const allDone = state.players.every((pl) => sessionDrills(k, pl.id).every((id) => isDone(k, pl.id, id)));
  const cta = next
    ? `<a href="#run-${next.id}" class="btn-primary"><span class="stack-2"><span class="mono cta-eyebrow">Up next · ${esc(p.name)}</span><span>${esc(next.name)}</span></span>${ICON.arrow}</a>`
    : `<a href="#finish" class="btn-primary"><span class="stack-2"><span class="mono cta-eyebrow">${allDone ? 'All drills done' : `${esc(p.name)} is done`}</span><span>Finish practice — write a note</span></span>${ICON.arrow}</a>`;

  screen(`
    <header class="pad top stack-16">
      <div class="row-between eyebrow"><span>${fmtDay(t)}</span><span>Week ${weekOf(k)} of ${state.settings.weeks} · S${k + 1} <a href="#team" class="gear" aria-label="Settings">${ICON.gear}</a></span></div>
      ${playerTabs()}
      <div class="stack-6">
        <span class="eyebrow">${esc(tpl.name)}</span>
        <h1 class="display">${esc(tpl.headline)}</h1>
        <p class="lede">${focus}</p>${rest}
      </div>
    </header>
    <div class="pad" style="padding-top:18px;padding-bottom:6px" aria-label="Session progress">
      <div class="drive">
        <div class="drive-fill" style="width:${pct}%"></div>
        <div class="drive-ticks" aria-hidden="true" style="grid-template-columns:repeat(${ticks.length},1fr)">${ticks.map((m) => `<span>${m}</span>`).join('')}</div>
        <div class="drive-marker" style="width:${pct}%"></div>
      </div>
      <div class="row-between mono small-meta"><span>${doneMin} of ${acc} min</span><span>${doneCount}/${drills.length} drills</span></div>
    </div>
    <ol class="drills scroll">${rows}
      <li class="list-foot"><a href="#finish">Finish practice early</a><a href="#plan">See the whole plan</a></li></ol>
    <div class="pad cta-wrap">${cta}</div>
    ${navbar('today')}`);
}
function renderComplete() {
  screen(`
    <div class="scroll pad top stack-16">
      <span class="eyebrow">${state.settings.weeks} weeks · ${totalSessions()} practices</span>
      <h1 class="display">The whole plan is done.</h1>
      <p class="lede">That’s a full season of fundamentals. Check Progress for where each twin ended up, then run it back — the position days will lean even harder into what they’re best at.</p>
      <button class="btn-primary" data-act="newRound">Start round ${state.round + 1} ${ICON.arrow}</button>
      <a href="#progress" class="text-link">See progress</a>
    </div>${navbar('today')}`);
}

/* ---------------- plan ---------------- */
function renderPlan() {
  const cur = currentIndex(), dates = plannedDates(), total = totalSessions();
  const doneCount = Object.values(state.sessions).filter((s) => s.completed).length;
  const pct = Math.round((doneCount / total) * 100);
  const wk = Math.min(state.settings.weeks, weekOf(Math.min(cur, total - 1)));
  let html = '';
  for (let w = 1; w <= state.settings.weeks; w++) {
    const ks = []; for (let k = (w - 1) * perWeek(); k < w * perWeek(); k++) ks.push(k);
    const ph = PHASES[Math.max(0, phaseOf(ks[0]))];
    html += `<section class="plan-week"><div class="section-head pad-x"><h2>Week ${w}</h2><span>${ph.name}</span></div><ul class="plan-list">` +
      ks.map((k) => {
        const s = state.sessions[k] || {}, tpl = TEMPLATES[tplOf(k)], open = state.ui.planOpen === k;
        const status = s.completed ? 'done' : k === cur ? 'now' : 'later';
        const date = s.completed ? s.date : dates[k];
        const names = sessionDrills(k, state.players[0].id).filter((id) => id !== 'warmup' && id !== 'pickup').map((id) => DRILL[id].name);
        const detail = open ? `<div class="plan-detail">
            ${state.players.map((pl) => `<div><span class="eyebrow">${esc(pl.name)}</span><ol>${sessionDrills(k, pl.id).map((id) => `<li><a href="#drill-${id}">${esc(DRILL[id].name)}</a>${isDone(k, pl.id, id) ? ' ✓' : ''}</li>`).join('')}</ol></div>`).join('')}
            ${s.note ? `<p class="plan-note">“${esc(s.note)}”</p>` : ''}
            ${!s.completed && k !== cur ? `<button class="btn-secondary" data-act="runSession" data-k="${k}">Practice this one today</button>` : ''}
            ${k === cur ? `<a class="btn-secondary as-btn" href="#today">Open today’s practice</a>` : ''}
          </div>` : '';
        return `<li class="plan-row is-${status}${open ? ' open' : ''}">
          <button class="plan-btn" data-act="planOpen" data-k="${k}" aria-expanded="${open}">
            <span class="drill-mark">S${k + 1}</span>
            <span class="drill-body"><span class="drill-title">${esc(tpl.name)}${status === 'now' ? ' <em class="pill">Next up</em>' : ''}</span>
              <span class="drill-meta">${date ? fmtDay(date) : '—'}${tplOf(k) === 'C' ? ' · personalised per twin' : ' · ' + esc(names.slice(0, 3).join(', '))}</span></span>
            <span class="plan-state" aria-label="${status === 'done' ? 'Done' : status === 'now' ? 'Next' : 'Upcoming'}">${status === 'done' ? `<span class="box filled">${ICON.check}</span>` : status === 'now' ? '<span class="dot"></span>' : ''}</span>
          </button>${detail}</li>`;
      }).join('') + `</ul></section>`;
  }
  screen(`
    <div class="scroll">
      <header class="pad top stack-16">
        <div class="row-between eyebrow"><span>${state.settings.weeks} weeks · ${state.settings.days.slice().sort().map((d) => DAY_NAMES[d]).join(' ')}</span><a href="#team" class="gear" aria-label="Settings">${ICON.gear}</a></div>
        <div class="stack-6"><h1 class="display">Week ${wk} of ${state.settings.weeks}.</h1>
        <p class="lede">Practices rotate <b>offense</b> → <b>defense</b> → <b>position day</b>. Missed a day? Nothing breaks — the next practice just waits for you.</p></div>
        <div><div class="drive"><div class="drive-fill" style="width:${pct}%"></div><div class="drive-marker" style="width:${pct}%"></div></div>
        <div class="row-between mono small-meta"><span>${doneCount} of ${total} practices</span><span>${pct}%</span></div></div>
      </header>
      <div style="padding-top:12px;padding-bottom:24px">${html}</div>
    </div>${navbar('plan')}`);
}

/* ---------------- drills library ---------------- */
function renderDrills() {
  const { side, pos } = state.ui;
  const list = DRILLS.filter((d) => (side === 'all' || d.side === side || (side === 'warmup' && (d.cat === 'Warm-up' || d.cat === 'Speed' || d.cat === 'Game'))) && (!pos || d.positions.includes(pos)));
  const sides = [['all', 'All'], ['offense', 'Offense'], ['defense', 'Defense'], ['warmup', 'Warm-up & speed']];
  const picks = state.players.map((pl) => { const f = focusPositions(pl.id); return `<button class="pick" data-act="pos" data-pos="${f.offense}">${esc(pl.name)} · ${f.offense}</button><button class="pick" data-act="pos" data-pos="${f.defense}">${esc(pl.name)} · ${f.defense}</button>`; }).join('');
  screen(`
    <div class="scroll">
      <header class="pad top stack-12">
        <span class="eyebrow">${DRILLS.length} drills · every one has a moving example</span>
        <h1 class="display">Drill book.</h1>
        <div class="seg" role="group" aria-label="Side of the ball">${sides.map(([k, l]) => `<button data-act="side" data-side="${k}" aria-pressed="${side === k}">${l}</button>`).join('')}</div>
        <div class="chips scroll-x" role="group" aria-label="Position">
          <button class="chip-btn" data-act="pos" data-pos="" aria-pressed="${!pos}">Any position</button>
          ${Object.entries(POSITIONS).map(([k, v]) => `<button class="chip-btn" data-act="pos" data-pos="${k}" aria-pressed="${pos === k}" title="${v.name}">${k}</button>`).join('')}
        </div>
        <div class="picks"><span class="eyebrow">Best fits so far</span><div class="chips">${picks}</div></div>
        ${pos ? `<p class="lede"><b>${POSITIONS[pos].name}</b> — leans on ${Object.keys(POSITIONS[pos].w).map((s) => SKILLS[s].toLowerCase()).join(', ')}.</p>` : ''}
      </header>
      <ul class="drills">${list.map((d) => `<li class="drill lib">
        <span class="drill-mark">${pad(d.min)}′</span>
        <a class="drill-body" href="#drill-${d.id}"><span class="drill-title">${esc(d.name)}</span>
          <span class="drill-meta">${esc(d.cat)} · Level ${d.level}${d.positions.length ? ' · ' + d.positions.join(' ') : ''}</span></a>
        <span class="chev" aria-hidden="true">${ICON.arrow}</span></li>`).join('') || '<li class="empty-row pad">No drills match.</li>'}</ul>
    </div>${navbar('drills')}`);
}

/* ---------------- drill detail ---------------- */
function renderDrill(id) {
  const d = DRILL[id]; if (!d) return go('#drills');
  const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`youth football ${d.name} drill`);
  screen(`
    <div class="scroll">
      <div class="pad top-sm row-between" style="align-items:center"><a href="${backHref()}" class="back">${ICON.back}Back</a><span class="eyebrow">${esc(d.cat)} · Level ${d.level}</span></div>
      <header class="pad stack-8" style="padding-top:10px">
        <h1 class="display">${esc(d.name)}</h1>
        <p class="lede">${esc(d.summary)}</p>
      </header>
      <div class="pad" style="padding-top:16px"><div data-diagram="${d.id}"></div></div>
      <section class="pad stack-10" style="padding-top:22px">
        <div class="section-head"><h2>How to do it</h2><span>${d.min} min</span></div>
        <ol class="steps">${d.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      </section>
      <section class="pad stack-10" style="padding-top:18px">
        <div class="section-head"><h2>Coaching cues</h2><span>${esc(d.metric.type === 'none' ? 'Just play' : d.metric.type === 'time' ? 'Timed' : d.metric.type === 'count' ? d.metric.reps + ' reps' : 'Rated 1–5')}</span></div>
        <dl class="cues light">${d.cues.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}<dt>GEAR</dt><dd>${esc(d.equip)}</dd></dl>
      </section>
      <section class="pad stack-10" style="padding-top:18px;padding-bottom:20px">
        <div class="section-head"><h2>Builds</h2><span>${d.positions.join(' · ') || 'Everyone'}</span></div>
        <p class="tags">${d.skills.map((s) => `<span>${SKILLS[s]}</span>`).join('') || '<span>Fun</span>'}</p>
        <a class="text-link" href="${yt}" target="_blank" rel="noopener">Watch real examples on YouTube ↗</a>
      </section>
    </div>
    <div class="pad cta-wrap"><a href="#run-${d.id}" class="btn-primary">Start drill ${ICON.arrow}</a></div>`);
  mountDiagram($('[data-diagram]'), d.diagram);
}

/* ---------------- run (on-field) ---------------- */
let tickTimer = null;
function newRun(id) {
  const k = currentIndex();
  const inSession = k < totalSessions() && state.players.some((p) => sessionDrills(k, p.id).includes(id));
  const per = {}; state.players.forEach((p) => { per[p.id] = { yes: 0, no: 0, laps: [], lapStart: null, rating: null }; });
  return { drill: id, sess: inSession ? k : null, elapsed: 0, running: false, last: null, per, showDiagram: true };
}
function runElapsed(r) { return r.elapsed + (r.running ? (Date.now() - r.last) / 1000 : 0); }
function renderRun(id) {
  const d = DRILL[id]; if (!d) return go('#today');
  if (!state.run || state.run.drill !== id) { state.run = newRun(id); save(); }
  const r = state.run, pid = state.ui.player, me = r.per[pid] || (r.per[pid] = { yes: 0, no: 0, laps: [], lapStart: null, rating: null });
  const m = d.metric, el = runElapsed(r);
  let pos = '';
  if (r.sess != null) { const list = sessionDrills(r.sess, pid); const i = list.indexOf(id); pos = i >= 0 ? `Drill ${i + 1} of ${list.length}` : 'Extra drill'; }
  else pos = 'Practice drill';
  let metric = '';
  if (m.type === 'count') {
    const thrown = me.yes + me.no, n = Math.max(m.reps, thrown);
    metric = `
      <div class="counters">
        <button class="counter" data-act="yes"><span>${esc(m.yes)}</span><b>${me.yes}</b></button>
        <button class="counter subtle" data-act="no"><span class="c2">${esc(m.no)}</span><b class="hot">${me.no}</b></button>
      </div>
      <div class="stack-8">
        <div class="row-between mono tiny-dark"><span>${thrown} of ${m.reps} reps${thrown ? ` · <button class="link-dark" data-act="undoRep">undo</button>` : ''}</span><span>${thrown ? Math.round((me.yes / thrown) * 100) + '% ' + esc(m.yes.toLowerCase()) : '—'}</span></div>
        <div class="throws" aria-hidden="true" style="grid-template-columns:repeat(${n},1fr)">${(me.seq || []).concat(Array(Math.max(0, n - thrown)).fill('')).map((c) => `<span class="${c}"></span>`).join('')}</div>
      </div>`;
  } else if (m.type === 'time') {
    const best = me.laps.length ? Math.min(...me.laps) : null;
    metric = `
      <button class="counter wide${me.lapStart ? ' live' : ''}" data-act="lap"><span>${me.lapStart ? 'Stop — crossed the line' : 'Start rep — on “go”'}</span><b id="lapClock">${me.lapStart ? ((Date.now() - me.lapStart) / 1000).toFixed(2) : best ? best.toFixed(2) : '0.00'}</b></button>
      <div class="row-between mono tiny-dark"><span>${me.laps.length} reps · best ${best ? best.toFixed(2) + ' s' : '—'}${me.laps.length ? ` · <button class="link-dark" data-act="undoLap">undo</button>` : ''}</span><span>great: under ${m.fast} s</span></div>
      <p class="laps mono">${me.laps.map((l) => `<span class="${l === best ? 'best' : ''}">${l.toFixed(2)}</span>`).join('')}</p>`;
  } else if (m.type === 'rating') {
    const labels = ['Learning it', 'Getting there', 'Okay', 'Good', 'Nailed it'];
    metric = `
      <div class="stack-8"><span class="eyebrow">${esc(m.label)} — tap one</span>
      <div class="rating" role="radiogroup" aria-label="${esc(m.label)}">${[1, 2, 3, 4, 5].map((n) => `<button role="radio" aria-checked="${me.rating === n}" data-act="rate" data-n="${n}"><b>${n}</b><span>${labels[n - 1]}</span></button>`).join('')}</div></div>`;
  } else {
    metric = `<p class="run-free">No counting — just play. Show the play from the <a href="#plays">Plays</a> tab before each snap.</p>`;
  }
  screen(`
    <div class="scroll pad top-sm stack-18" style="padding-bottom:16px">
      <div class="row-between" style="align-items:center">
        <a href="#today" class="back">${ICON.back}Today</a>
        <span class="eyebrow">${pos}</span>
      </div>
      ${playerTabs(true)}
      <div class="stack-8">
        <h1 class="display" style="font-size:36px;line-height:1.02">${esc(d.name)}</h1>
        <p class="run-cue">${esc(d.summary)}</p>
      </div>
      <div>
        <button class="link-dark toggle" data-act="toggleDiagram" aria-expanded="${r.showDiagram}">${r.showDiagram ? 'Hide example' : 'Watch the example'}</button>
        ${r.showDiagram ? `<div data-diagram="${d.id}" style="margin-top:10px"></div>` : ''}
      </div>
      <div class="clock">
        <div class="stack-4"><span class="eyebrow">${r.running ? 'Running' : el ? 'Paused' : 'Ready'}</span>
        <span class="clock-num${el > d.min * 60 ? ' over' : ''}" role="timer" id="clock">${fmtClock(el)}</span></div>
        <span class="mono of">of ${fmtClock(d.min * 60)}</span>
      </div>
      ${metric}
      <dl class="cues">${d.cues.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
    </div>
    <div class="pad run-actions">
      <button class="btn-secondary dark" data-act="clock" aria-pressed="${r.running}">${r.running ? 'Pause' : el ? 'Resume' : 'Start clock'}</button>
      <button class="btn-primary light" data-act="finishDrill">Done — save ${ICON.arrow}</button>
    </div>`, 'on-dark');
  if (r.showDiagram) mountDiagram($('[data-diagram]'), d.diagram);
  clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    if (!location.hash.startsWith('#run-') || !state.run) return clearInterval(tickTimer);
    const c = $('#clock'); if (c) { const e = runElapsed(state.run); c.textContent = fmtClock(e); c.classList.toggle('over', e > d.min * 60); }
    const me2 = state.run.per[state.ui.player], lc = $('#lapClock');
    if (lc && me2 && me2.lapStart) lc.textContent = ((Date.now() - me2.lapStart) / 1000).toFixed(2);
  }, 50);
}
function finishDrill() {
  const r = state.run, d = DRILL[r.drill];
  let saved = 0;
  state.players.forEach((p) => {
    const x = r.per[p.id]; if (!x) return;
    const res = { id: Date.now().toString(36) + p.id, date: today(), pid: p.id, drill: d.id, sess: r.sess, round: state.round };
    if (d.metric.type === 'count') { if (!(x.yes + x.no)) return; Object.assign(res, { yes: x.yes, no: x.no }); }
    else if (d.metric.type === 'time') { if (!x.laps.length) return; Object.assign(res, { best: Math.min(...x.laps), laps: x.laps }); }
    else if (d.metric.type === 'rating') { if (!x.rating) return; res.rating = x.rating; }
    else return;
    res.score = scoreFor(d, res);
    state.results.push(res); saved++;
  });
  if (r.sess != null) {
    const s = ensureSession(r.sess);
    state.players.forEach((p) => { if (s.drills[p.id].includes(d.id)) s.done[p.id][d.id] = true; });
  }
  state.run = null; save();
  toast(saved ? `Saved ${saved === 1 ? 'one result' : 'both results'}` : 'Marked done');
  go(r.sess != null ? '#today' : '#drill-' + d.id);
}

/* ---------------- finish practice ---------------- */
function renderFinish() {
  const k = currentIndex(); if (k >= totalSessions()) return go('#today');
  const tpl = TEMPLATES[tplOf(k)];
  const todays = state.results.filter((r) => r.sess === k && r.round === state.round);
  const s = state.sessions[k] || {};
  screen(`
    <div class="scroll pad top stack-22">
      <div class="stack-6"><span class="eyebrow">${fmtDay(today())} · S${k + 1} · ${esc(tpl.name)}</span><h1 class="display">Practice done.</h1></div>
      ${state.players.map((p) => {
        const ids = sessionDrills(k, p.id), done = ids.filter((id) => isDone(k, p.id, id)).length;
        const mine = todays.filter((r) => r.pid === p.id), best = mine.slice().sort((a, b) => b.score - a.score)[0];
        return `<div class="stack-8"><div class="section-head"><h2>${esc(p.name)}</h2><span>${done}/${ids.length} drills</span></div>
          <dl class="stats"><div><dt>Logged</dt><dd>${mine.length}</dd></div><div><dt>Avg score</dt><dd>${mine.length ? Math.round(avg(mine.map((r) => r.score))) : '—'}</dd></div>
          <div><dt>Best</dt><dd class="sm">${best ? esc(DRILL[best.drill].name) + ' ' + fmtResult(best) : '—'}</dd></div></dl></div>`;
      }).join('')}
      <div class="stack-8">
        <label for="note" class="lbl">What did you notice?</label>
        <textarea id="note" rows="4" placeholder="One thing that clicked, one thing for next time.">${esc(s.note || '')}</textarea>
      </div>
    </div>
    <div class="pad cta-wrap"><button class="btn-primary" data-act="saveSession">Save practice ${ICON.arrow}</button></div>`);
}

/* ---------------- plays ---------------- */
function renderPlays() {
  const tab = state.ui.playsTab;
  screen(`
    <div class="scroll">
      <header class="pad top stack-12">
        <span class="eyebrow">Pickup: you at QB, one twin on each side</span>
        <h1 class="display">${tab === 'book' ? 'Playbook.' : 'Route tree.'}</h1>
        <div class="tabs" role="tablist"><button class="tab" role="tab" aria-selected="${tab === 'book'}" data-act="playsTab" data-tab="book">Playbook<small>${state.plays.length}</small></button>
          <button class="tab" role="tab" aria-selected="${tab === 'tree'}" data-act="playsTab" data-tab="tree">Route tree<small>1–9</small></button></div>
      </header>
      ${tab === 'book' ? `<div class="pad play-grid" style="padding-top:16px;padding-bottom:24px">
        <button class="play-card new" data-act="newPlay"><span class="plus">+</span><span>Draw a new play</span></button>
        ${state.plays.map((p) => `<a class="play-card" href="#play-${p.id}">${playThumb(p)}<span>${esc(p.name)}</span></a>`).join('')}
      </div>` : `<div class="pad" style="padding-top:14px;padding-bottom:24px" id="tree"></div>`}
    </div>${navbar('plays')}`);
  if (tab === 'tree') mountRouteTree($('#tree'), state.ui.route);
}
function renderPlay(id) {
  const play = state.plays.find((p) => p.id === id); if (!play) return go('#plays');
  screen(`
    <div class="scroll">
      <div class="pad top-sm row-between" style="align-items:center"><a href="#plays" class="back">${ICON.back}Plays</a>
        <span class="row-gap"><button class="link" data-act="dupPlay" data-id="${id}">Copy</button><button class="link danger" data-act="delPlay" data-id="${id}">Delete</button></span></div>
      <div class="pad" style="padding-top:6px"><input class="play-name" id="playName" value="${esc(play.name)}" maxlength="40" aria-label="Play name"></div>
      <div class="pad" style="padding-top:10px;padding-bottom:20px" id="editor"></div>
    </div>`);
  mountPlayEditor($('#editor'), play, save);
  $('#playName').addEventListener('input', (e) => { play.name = e.target.value || 'Untitled play'; save(); });
}

/* ---------------- progress ---------------- */
function renderProgress() {
  const pid = state.ui.player, p = P(pid), rs = resultsFor(pid);
  const sessionsDone = Object.values(state.sessions).filter((s) => s.completed).length;
  const minutes = Object.entries(state.sessions).filter(([, s]) => s.completed).reduce((sum, [, s]) =>
    sum + Object.keys(s.done[pid] || {}).reduce((a, id) => a + (DRILL[id] ? DRILL[id].min : 0), 0), 0);
  const weekAgo = iso(new Date(Date.now() - 7 * 864e5));
  const skills = Object.entries(SKILLS).map(([k, name]) => {
    const now = skillScore(pid, k), before = skillScore(pid, k, { before: weekAgo });
    return { k, name, score: now, lvl: levelOf(now), up: now != null && before != null && now - before >= 5 ? now - before : 0 };
  });
  const mover = skills.filter((s) => s.up).sort((a, b) => b.up - a.up)[0];
  const fits = positionFits(pid), f = focusPositions(pid);
  const fitBlock = (side) => {
    const list = fits.filter((x) => x.side === side).sort((a, b) => (b.fit ?? -1) - (a.fit ?? -1));
    const best = bestPosition(pid, side), chosen = p.override[side];
    return `<div class="stack-6"><div class="row-between"><span class="eyebrow">${side}</span>
      <label class="mini-select">Focus <select data-act="override" data-side="${side}">
        <option value="">Auto${best ? ' (' + best + ')' : ''}</option>
        ${list.map((x) => `<option value="${x.key}" ${chosen === x.key ? 'selected' : ''}>${POSITIONS[x.key].name}</option>`).join('')}</select></label></div>
      ${list.map((x) => `<div class="fit${x.key === f[side] ? ' top' : ''}">
        <span class="fit-name">${POSITIONS[x.key].name}${x.key === f[side] ? `<em>${chosen ? 'chosen' : 'best fit'}</em>` : ''}</span>
        <span class="fit-bar"><i style="width:${x.fit ?? 0}%"></i></span><span class="mono fit-num">${x.fit ?? '—'}</span></div>`).join('')}</div>`;
  };
  // weekly average score since the start date
  const start = parseISO(state.settings.start), nW = state.settings.weeks;
  const weeks = Array.from({ length: nW }, () => []);
  rs.forEach((r) => { const w = Math.floor((parseISO(r.date) - start) / (7 * 864e5)); if (w >= 0 && w < nW) weeks[w].push(r.score); });
  const curW = clamp(Math.floor((parseISO(today()) - start) / (7 * 864e5)), 0, nW - 1);
  const bars = weeks.map((a, i) => { const v = a.length ? Math.round(avg(a)) : null;
    return `<div class="bar${i === curW ? ' now' : ''}">${v ?? ''}<i style="height:${v ?? 0}px"></i></div>`; }).join('');
  const notes = Object.entries(state.sessions).filter(([, s]) => s.note).sort((a, b) => (b[1].date || '').localeCompare(a[1].date || ''));
  const recent = rs.slice(-8).reverse();
  const name = esc(p.name);
  screen(`
    <div class="scroll pad top stack-26">
      <header class="stack-12">
        <div class="row-between eyebrow"><span>${name} · ${POSITIONS[f.offense].name} / ${POSITIONS[f.defense].name}</span><a href="#team" class="gear" aria-label="Settings">${ICON.gear}</a></div>
        ${playerTabs()}
        <h1 class="display">${sessionsDone ? `${sessionsDone} practice${sessionsDone === 1 ? '' : 's'} in.` : 'Just getting started.'}</h1>
        <p class="lede">${rs.length} drills logged${minutes ? `, ${Math.floor(minutes / 60) ? Math.floor(minutes / 60) + ' h ' : ''}${minutes % 60} min on the grass` : ''}. ${mover ? `${mover.name} has moved the most this week.` : rs.length ? 'Keep logging — trends show up after a week.' : 'Log drill results and the positions below fill in on their own.'}</p>
      </header>
      <section class="stack-12">
        <div class="section-head"><h2>Best positions</h2><span>from drill scores</span></div>
        <p class="fine">Each position leans on different skills. The top one drives ${name}’s position-day drills. Override it if you know better.</p>
        ${fitBlock('offense')}${fitBlock('defense')}
      </section>
      <section class="stack-12">
        <div class="section-head"><h2>Average score by week</h2><span>0–100</span></div>
        <div class="bars" style="grid-template-columns:repeat(${nW},1fr)" role="img" aria-label="Average score by week">${bars}</div>
        <div class="bar-axis" style="grid-template-columns:repeat(${nW},1fr)">${weeks.map((_, i) => `<span${i === curW ? ' class="cur"' : ''}>W${i + 1}</span>`).join('')}</div>
      </section>
      <section>
        <div class="section-head"><h2>Skills</h2><span>Level 1–5</span></div>
        ${skills.map((s) => `<div class="skill"><span class="skill-name">${s.name}${s.up ? '<em>up this week</em>' : ''}</span>
          <span class="hashes" role="img" aria-label="${s.name}: level ${s.lvl} of 5">${[1, 2, 3, 4, 5].map((i) => `<span class="${i <= s.lvl ? 'on' : ''}"></span>`).join('')}</span>
          <span class="mono lvl">${s.lvl || '—'}</span></div>`).join('')}
      </section>
      <section class="stack-8">
        <div class="section-head"><h2>Recent results</h2><span>${rs.length} total</span></div>
        ${recent.length ? `<ul class="results">${recent.map((r) => `<li><span class="mono">${fmtDay(r.date).slice(0, 6)}</span><a href="#drill-${r.drill}">${esc(DRILL[r.drill].name)}</a><span class="mono">${fmtResult(r)}</span></li>`).join('')}</ul>` : '<p class="fine">Nothing yet. Tap Done — save after a drill to log it.</p>'}
      </section>
      <section class="stack-10" style="padding-bottom:24px">
        <div class="section-head"><h2>Your notes</h2><span>${notes.length}</span></div>
        ${notes.length ? notes.slice(0, 6).map(([k, s]) => `<div class="note"><span class="eyebrow">${s.date ? fmtDay(s.date) : ''} · S${+k + 1}</span><p>${esc(s.note)}</p></div>`).join('') : '<p class="fine">Notes you write after practice show up here.</p>'}
      </section>
    </div>${navbar('progress')}`);
}

/* ---------------- settings ---------------- */
function renderSettings() {
  const s = state.settings;
  screen(`
    <div class="scroll pad top-sm stack-22" style="padding-bottom:30px">
      <div class="row-between" style="align-items:center"><a href="${backHref()}" class="back">${ICON.back}Back</a><span class="eyebrow">Settings</span></div>
      <h1 class="display">The team.</h1>
      ${state.players.map((p, i) => `<div class="two-col">
        <label class="fld"><span>Twin ${i + 1}</span><input data-set="name" data-pid="${p.id}" value="${esc(p.name)}" maxlength="16"></label>
        <label class="fld" style="max-width:90px"><span>Age</span><input data-set="age" data-pid="${p.id}" type="number" min="5" max="18" value="${p.age}"></label></div>`).join('')}
      <fieldset class="fld"><legend>Practice days</legend>
        <div class="chips">${DAY_NAMES.map((d, i) => `<label class="chip"><input type="checkbox" data-set="day" value="${i}" ${s.days.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
        <span class="fine">Changing days re-spaces the plan. Finished practices stay finished.</span>
      </fieldset>
      <label class="fld" style="max-width:160px"><span>Program length</span><select data-set="weeks">${[6, 8, 10, 12].map((w) => `<option value="${w}" ${s.weeks === w ? 'selected' : ''}>${w} weeks</option>`).join('')}</select></label>
      <div class="stack-8"><div class="section-head"><h2>Backup</h2><span>this phone only</span></div>
        <p class="fine">Data lives in this browser. Download a backup now and then, or to move to another phone.</p>
        <div class="row-gap"><button class="btn-secondary" data-act="export">Download backup</button>
        <label class="btn-secondary as-btn">Restore<input type="file" accept="application/json" id="importFile" hidden></label></div></div>
      <div class="stack-8"><div class="section-head"><h2>Start over</h2><span></span></div>
        <button class="btn-secondary danger" data-act="reset">Erase everything</button></div>
    </div>`);
  app.querySelectorAll('[data-set]').forEach((el) => el.addEventListener('change', () => {
    const k = el.dataset.set;
    if (k === 'name') P(el.dataset.pid).name = el.value.trim() || P(el.dataset.pid).name;
    if (k === 'age') P(el.dataset.pid).age = Number(el.value) || 10;
    if (k === 'day') {
      const days = [...app.querySelectorAll('[data-set="day"]:checked')].map((x) => Number(x.value));
      if (!days.length) { el.checked = true; toast('Keep at least one day'); return; }
      s.days = days;
    }
    if (k === 'weeks') s.weeks = Number(el.value);
    save(); toast('Saved');
  }));
  $('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try { const data = JSON.parse(await file.text()); if (data.v !== 1 || !data.players) throw 0; state = data; save(); toast('Backup restored'); go('#today'); }
    catch (err) { toast('That file isn’t a Chalk backup'); }
  });
}

/* ---------------- actions ---------------- */
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
const ACTIONS = {
  player: (b) => { state.ui.player = b.dataset.pid; save(); route(); },
  check: (b) => {
    const k = currentIndex(), s = ensureSession(k), pid = state.ui.player;
    s.done[pid][b.dataset.id] = !s.done[pid][b.dataset.id]; save(); route();
  },
  planOpen: (b) => { const k = +b.dataset.k; state.ui.planOpen = state.ui.planOpen === k ? null : k; save(); route(); },
  runSession: (b) => { state.cur = +b.dataset.k; state.ui.planOpen = null; save(); go('#today'); toast(`S${state.cur + 1} is now today’s practice`); },
  side: (b) => { state.ui.side = b.dataset.side; save(); route(); },
  pos: (b) => { state.ui.pos = b.dataset.pos || null; save(); route(); },
  yes: () => rep('c'), no: () => rep('d'),
  undoRep: () => { const me = state.run.per[state.ui.player], last = (me.seq || []).pop(); if (last === 'c') me.yes--; else if (last === 'd') me.no--; save(); route(); },
  lap: () => {
    const me = state.run.per[state.ui.player];
    if (me.lapStart) { me.laps.push(Math.round((Date.now() - me.lapStart) / 10) / 100); me.lapStart = null; }
    else me.lapStart = Date.now();
    save(); route();
  },
  undoLap: () => { state.run.per[state.ui.player].laps.pop(); save(); route(); },
  rate: (b) => { state.run.per[state.ui.player].rating = +b.dataset.n; save(); route(); },
  clock: () => {
    const r = state.run;
    if (r.running) { r.elapsed = runElapsed(r); r.running = false; }
    else { r.running = true; r.last = Date.now(); r.showDiagram = false; }
    save(); route();
  },
  toggleDiagram: () => { state.run.showDiagram = !state.run.showDiagram; save(); route(); },
  finishDrill: () => finishDrill(),
  saveSession: () => {
    const k = currentIndex(), s = ensureSession(k);
    s.note = $('#note').value.trim(); s.completed = true; s.date = today(); state.cur = null; save();
    const n = currentIndex();
    toast(n < totalSessions() ? `Saved. Next up: ${TEMPLATES[tplOf(n)].name}` : 'Saved. That’s the whole plan!');
    go('#today');
  },
  newRound: () => { state.round++; state.sessions = {}; state.cur = null; state.settings.start = today(); save(); go('#today'); },
  playsTab: (b) => { state.ui.playsTab = b.dataset.tab; save(); route(); },
  newPlay: () => {
    const id = 'pl' + Date.now().toString(36);
    state.plays.unshift({ id, name: 'New play', updated: Date.now(), players: [{ k: 'qb', x: 50, y: 80 }, { k: 'o', x: 22, y: 70 }, { k: 'x', x: 22, y: 60 }], routes: [] });
    save(); go('#play-' + id);
  },
  dupPlay: (b) => {
    const src = state.plays.find((p) => p.id === b.dataset.id), id = 'pl' + Date.now().toString(36);
    state.plays.unshift({ ...JSON.parse(JSON.stringify(src)), id, name: src.name + ' (copy)' }); save(); go('#play-' + id); toast('Copied');
  },
  delPlay: (b) => { if (!armed(b, 'Tap again to delete')) return; state.plays = state.plays.filter((p) => p.id !== b.dataset.id); save(); go('#plays'); },
  export: async () => {
    const name = `chalk-backup-${today()}.json`, text = JSON.stringify(state, null, 1);
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;
    if (dl) { try { await dl.save({ filename: name, data: text }); } catch (e) { toast('Backup not saved'); } return; }
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  reset: (b) => {
    if (!armed(b, 'Tap again — this erases everything')) return;
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    state = null; cloudWrite(); go('#setup');
  }
};
function rep(kind) {
  const me = state.run.per[state.ui.player];
  me.seq = me.seq || [];
  if (kind === 'c') me.yes++; else me.no++;
  me.seq.push(kind);
  if (!state.run.running && !state.run.elapsed) { state.run.running = true; state.run.last = Date.now(); state.run.showDiagram = false; }
  save(); route();
}
app.addEventListener('click', (e) => {
  const rn = e.target.closest('[data-route-n]');
  if (rn) { state.ui.route = +rn.dataset.routeN; save(); mountRouteTree($('#tree'), state.ui.route); return; }
  const b = e.target.closest('[data-act]');
  if (!b || b.tagName === 'SELECT') return;
  const fn = ACTIONS[b.dataset.act]; if (fn) { e.preventDefault(); fn(b); }
});
app.addEventListener('change', (e) => {
  const sel = e.target.closest('select[data-act="override"]'); if (!sel) return;
  P(state.ui.player).override[sel.dataset.side] = sel.value || null;
  // position-day drills for an un-started session follow the new focus
  save(); route(); toast('Position focus updated');
});

/* ---------------- router ---------------- */
let prevHash = '#drills', lastHash = null;
function backHref() { return prevHash && prevHash !== location.hash ? prevHash : '#today'; }
function route() {
  if (location.hash !== lastHash) { if (lastHash && !lastHash.startsWith('#run') && !lastHash.startsWith('#team')) prevHash = lastHash; lastHash = location.hash; }
  if (!state) { if (location.hash !== '#setup') history.replaceState(null, '', '#setup'); return renderSetup(); }
  const h = (location.hash || '#today').slice(1), cut = h.indexOf('-');
  const name = cut < 0 ? h : h.slice(0, cut), arg = cut < 0 ? '' : h.slice(cut + 1);
  if (name !== 'run') clearInterval(tickTimer);
  ({ today: renderToday, plan: renderPlan, drills: renderDrills, drill: () => renderDrill(arg), run: () => renderRun(arg),
     finish: renderFinish, plays: renderPlays, play: () => renderPlay(arg), progress: renderProgress, team: renderSettings,
     setup: () => go('#today') }[name] || renderToday)();
}
addEventListener('hashchange', route);
route();
connectCloud();

if (window === window.top && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
