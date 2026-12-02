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
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return migrate(s); } catch (e) { /* storage blocked */ }
  return null;
}
/* Older saves planned practices on set weekdays; now it's just a count, run whenever. */
function migrate(s) {
  const st = s.settings || (s.settings = {});
  if (!st.practices) st.practices = st.weeks && st.days ? st.weeks * Math.max(1, st.days.length) : 30;
  delete st.days; delete st.weeks;
  /* Older saves kept a drill list and checkmarks per twin; the twins practice together now. */
  Object.values(s.sessions || {}).forEach((x) => {
    if (!x.list && x.drills) { x.list = []; Object.values(x.drills).forEach((l) => l.forEach((id) => { if (!x.list.includes(id)) x.list.push(id); })); }
    delete x.drills;
    const d = x.done || {};
    if (Object.values(d).some((v) => v && typeof v === 'object')) {
      const flat = {}; Object.values(d).forEach((v) => Object.keys(v || {}).forEach((id) => { if (v[id]) flat[id] = true; })); x.done = flat;
    }
  });
  if (s.run && s.run.per) Object.values(s.run.per).forEach((x) => { if (!x.seq) x.seq = []; });
  return s;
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
      state = migrate(remoteState);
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
function freshState(names, age, practices) {
  return {
    v: 1, round: 1,
    players: names.map((n, i) => ({ id: 'p' + (i + 1), name: n, age, override: { offense: null, defense: null } })),
    settings: { practices, start: today() },
    sessions: {}, results: [], cur: null, run: null,
    plays: PRESET_PLAYS.map((p, i) => ({ ...JSON.parse(JSON.stringify(p)), id: 'pl' + (i + 1), updated: Date.now() })),
    ui: { player: 'p1', side: 'all', pos: null, playsTab: 'book', route: 2, planOpen: null }
  };
}
const P = (pid) => state.players.find((p) => p.id === pid);

/* ---------------- schedule ---------------- */
const totalSessions = () => state.settings.practices;
/* Phases by how far through the program you are: first 30% fundamentals, then building, then game ready. */
const phaseOf = (k) => { const f = k / totalSessions(); return f < 0.3 ? 0 : f < 0.7 ? 1 : 2; };
const tplOf = (k) => ROTATION[k % ROTATION.length];
function currentIndex() {
  if (state.cur != null && !(state.sessions[state.cur] || {}).completed) return state.cur;
  for (let k = 0; k < totalSessions(); k++) if (!(state.sessions[k] || {}).completed) return k;
  return totalSessions();
}
function sessionDrills(k) {
  const x = state.sessions[k];
  if (x && x.list) return x.list;
  const ph = Math.max(0, phaseOf(k));
  const list = TEMPLATES[tplOf(k)].phases[ph];
  const out = [];
  list.forEach((id) => { if (id === '*') out.push(...teamDrills(k, ph, new Set(list))); else out.push(id); });
  return out;
}
/* Position day: one offensive drill for each twin's best offensive position, plus one
   defensive drill (the shared position if they match, otherwise taking turns). */
function teamDrills(k, ph, exclude) {
  const picked = [];
  const pick = (pid, pos) => {
    const d = DRILLS
      .filter((x) => x.positions.includes(pos) && !exclude.has(x.id) && !picked.includes(x.id) && x.metric.type !== 'none')
      .sort((a, b) => ((a.level > ph + 1) - (b.level > ph + 1)) || ((drillAvg(pid, a.id) ?? -1) - (drillAvg(pid, b.id) ?? -1)) || (b.level - a.level))[0];
    if (d) picked.push(d.id);
  };
  const fs = state.players.map((p) => focusPositions(p.id));
  state.players.forEach((p, i) => pick(p.id, fs[i].offense));
  const who = fs.every((f) => f.defense === fs[0].defense) ? 0 : Math.floor(k / ROTATION.length) % state.players.length;
  pick(state.players[who].id, fs[who].defense);
  return picked;
}
/* Which twin a position-day drill was picked for, e.g. "Leo · WR". */
function drillFor(id) {
  const d = DRILL[id];
  return state.players.map((p) => { const f = focusPositions(p.id); const pos = [f.offense, f.defense].find((x) => d.positions.includes(x)); return pos ? `${p.name} · ${pos}` : null; }).filter(Boolean);
}
function ensureSession(k) {
  if (!state.sessions[k]) state.sessions[k] = { list: sessionDrills(k), done: {}, started: today() };
  const x = state.sessions[k];
  if (!x.list) x.list = sessionDrills(k);
  if (!x.done) x.done = {};
  return x;
}
const isDone = (k, id) => !!(state.sessions[k] && state.sessions[k].done && state.sessions[k].done[id] === true);
/* A drill the position-day slot picked (not one of the template's fixed drills). */
const isPick = (k, id) => tplOf(k) === 'C' && !TEMPLATES.C.phases[Math.max(0, phaseOf(k))].includes(id);
const teamNames = () => state.players.map((p) => p.name).join(' & ');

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
const PRACTICE_OPTIONS = [18, 24, 30, 36, 45];
function renderSetup() {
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
        <p class="lede" style="font-size:15px;line-height:1.5">Tell me who’s playing. You’ll get a run of practices that rotates offense, defense and position days. No set schedule: open the next one whenever you get outside.</p>
      </div>
      <div class="two-col">
        <label class="fld"><span>Twin one</span><input name="n1" required maxlength="16" placeholder="Name" autocomplete="off"></label>
        <label class="fld"><span>Twin two</span><input name="n2" required maxlength="16" placeholder="Name" autocomplete="off"></label>
      </div>
      <label class="fld" style="max-width:120px"><span>Age</span><input name="age" type="number" min="5" max="18" value="10"></label>
      <label class="fld" style="max-width:200px"><span>How many practices</span><select name="practices">${PRACTICE_OPTIONS.map((n) => `<option value="${n}" ${n === 30 ? 'selected' : ''}>${n} practices</option>`).join('')}</select></label>
      <button class="btn-primary" type="submit">Build the first practice ${ICON.arrow}</button>
      <p class="fine">Everything stays on this phone. Back it up from Settings any time.</p>
    </form></div>`);
  $('#setupForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    state = freshState([f.get('n1').trim(), f.get('n2').trim()], Number(f.get('age')) || 10, Number(f.get('practices')) || 30);
    save(); location.hash = '#today'; route();
  });
}

/* ---------------- today ---------------- */
function renderToday() {
  const k = currentIndex();
  if (k >= totalSessions()) return renderComplete();
  const tpl = TEMPLATES[tplOf(k)], ph = PHASES[Math.max(0, phaseOf(k))];
  const ids = sessionDrills(k), drills = ids.map((id) => DRILL[id]);
  let acc = 0, doneMin = 0, doneCount = 0, next = null;
  const rows = drills.map((d) => {
    const done = isDone(k, d.id), mark = pad(acc);
    const tags = [d.versus ? 'Twin vs twin' : '', isPick(k, d.id) ? 'For ' + drillFor(d.id).join(', ') : ''].filter((x) => x && x !== 'For ');
    acc += d.min;
    if (done) { doneMin += d.min; doneCount++; } else if (!next) next = d;
    return `<li class="drill${done ? ' is-done' : ''}">
      <span class="drill-mark">${mark}</span>
      <a class="drill-body" href="#drill-${d.id}"><span class="drill-title">${esc(d.name)}</span><span class="drill-meta">${esc(d.cat)} · ${d.min} min${d.metric.type === 'count' ? ` · ${d.metric.reps} reps` : ''}</span>${tags.length ? `<span class="drill-tag">${esc(tags.join(' · '))}</span>` : ''}</a>
      <button class="check" data-act="check" data-id="${d.id}" aria-pressed="${done}" aria-label="${done ? 'Mark not done' : 'Mark done'}: ${esc(d.name)}"><span class="box">${ICON.check}</span></button></li>`;
  }).join('');
  const pct = acc ? Math.round((doneMin / acc) * 100) : 0;
  const ticks = []; for (let m = 0; m < acc; m += 5) ticks.push(m);
  let focus = `${tpl.focus} ${ph.name}: ${ph.about}`;
  if (tplOf(k) === 'C') {
    focus = 'Both twins do every drill. Each one is picked for one twin’s best position: ' +
      state.players.map((p) => { const f = focusPositions(p.id); return `${esc(p.name)} → ${POSITIONS[f.offense].name} / ${POSITIONS[f.defense].name}`; }).join(', ') + '.';
  }
  const t = today();
  const cta = next
    ? `<a href="#run-${next.id}" class="btn-primary"><span class="stack-2"><span class="mono cta-eyebrow">Up next · both twins</span><span>${esc(next.name)}</span></span>${ICON.arrow}</a>`
    : `<a href="#finish" class="btn-primary"><span class="stack-2"><span class="mono cta-eyebrow">All drills done</span><span>Finish practice — write a note</span></span>${ICON.arrow}</a>`;

  screen(`
    <header class="pad top stack-16">
      <div class="row-between eyebrow"><span>${fmtDay(t)}</span><span>Practice ${k + 1} of ${totalSessions()} <a href="#team" class="gear" aria-label="Settings">${ICON.gear}</a></span></div>
      <div class="team-row"><span>${state.players.map((p) => `${esc(p.name)}<small>${p.age}</small>`).join('<i>&amp;</i>')}</span><span class="mono">together</span></div>
      <div class="stack-6">
        <span class="eyebrow">${esc(tpl.name)}</span>
        <h1 class="display">${esc(tpl.headline)}</h1>
        <p class="lede">${focus}</p>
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
      <li class="list-foot"><a href="#finish">Finish practice early</a><a href="#plan">Pick a different practice</a></li></ol>
    <div class="pad cta-wrap">${cta}</div>
    ${navbar('today')}`);
}
function renderComplete() {
  screen(`
    <div class="scroll pad top stack-16">
      <span class="eyebrow">${totalSessions()} practices</span>
      <h1 class="display">The whole plan is done.</h1>
      <p class="lede">That’s a full season of fundamentals. Check Progress for where each twin ended up, then run it back — the position days will lean even harder into what they’re best at.</p>
      <button class="btn-primary" data-act="newRound">Start round ${state.round + 1} ${ICON.arrow}</button>
      <a href="#progress" class="text-link">See progress</a>
    </div>${navbar('today')}`);
}

/* ---------------- plan ---------------- */
function renderPlan() {
  const cur = currentIndex(), total = totalSessions();
  const doneCount = Object.values(state.sessions).filter((x) => x.completed).length;
  const pct = Math.round((doneCount / total) * 100);
  let html = '';
  PHASES.forEach((ph, pi) => {
    const ks = []; for (let k = 0; k < total; k++) if (phaseOf(k) === pi) ks.push(k);
    if (!ks.length) return;
    html += `<section class="plan-week"><div class="section-head pad-x"><h2>${ph.name}</h2><span>S${ks[0] + 1}–S${ks[ks.length - 1] + 1}</span></div><p class="fine pad" style="padding-top:8px;padding-bottom:4px">${ph.about}</p><ul class="plan-list">` +
      ks.map((k) => {
        const x = state.sessions[k] || {}, tpl = TEMPLATES[tplOf(k)], open = state.ui.planOpen === k;
        const status = x.completed ? 'done' : k === cur ? 'now' : 'later';
        const when = x.completed ? 'Done ' + fmtDay(x.date) : x.started ? 'Started ' + fmtDay(x.started) : '';
        const names = sessionDrills(k).filter((id) => id !== 'warmup' && id !== 'pickup').map((id) => DRILL[id].name);
        const what = tplOf(k) === 'C' ? 'picked for each twin’s best position' : names.slice(0, 3).join(', ');
        const detail = open ? `<div class="plan-detail">
            <div><span class="eyebrow">${esc(teamNames())}</span><ol>${sessionDrills(k).map((id) => `<li><a href="#drill-${id}">${esc(DRILL[id].name)}</a>${isDone(k, id) ? ' ✓' : ''}${isPick(k, id) && drillFor(id).length ? ` <span class="fine">for ${esc(drillFor(id).join(', '))}</span>` : ''}</li>`).join('')}</ol></div>
            ${x.note ? `<p class="plan-note">“${esc(x.note)}”</p>` : ''}
            ${!x.completed && k !== cur ? `<button class="btn-secondary" data-act="runSession" data-k="${k}">Do this one next</button>` : ''}
            ${k === cur ? `<a class="btn-secondary as-btn" href="#today">Open this practice</a>` : ''}
          </div>` : '';
        return `<li class="plan-row is-${status}${open ? ' open' : ''}">
          <button class="plan-btn" data-act="planOpen" data-k="${k}" aria-expanded="${open}">
            <span class="drill-mark">S${k + 1}</span>
            <span class="drill-body"><span class="drill-title">${esc(tpl.name)}${status === 'now' ? ' <em class="pill">Next up</em>' : ''}</span>
              <span class="drill-meta">${esc([when, what].filter(Boolean).join(' · '))}</span></span>
            <span class="plan-state" aria-label="${status === 'done' ? 'Done' : status === 'now' ? 'Next' : 'Upcoming'}">${status === 'done' ? `<span class="box filled">${ICON.check}</span>` : status === 'now' ? '<span class="dot"></span>' : ''}</span>
          </button>${detail}</li>`;
      }).join('') + `</ul></section>`;
  });
  screen(`
    <div class="scroll">
      <header class="pad top stack-16">
        <div class="row-between eyebrow"><span>${total} practices · whenever you can</span><a href="#team" class="gear" aria-label="Settings">${ICON.gear}</a></div>
        <div class="stack-6"><h1 class="display">${cur < total ? `Practice ${cur + 1} of ${total}.` : 'All done.'}</h1>
        <p class="lede">No set days. Open the next practice whenever you get outside, or tap any practice below to do that one instead. They rotate <b>offense</b> → <b>defense</b> → <b>position day</b>.</p></div>
        <div><div class="drive"><div class="drive-fill" style="width:${pct}%"></div><div class="drive-marker" style="width:${pct}%"></div></div>
        <div class="row-between mono small-meta"><span>${doneCount} of ${total} practices</span><span>${pct}%</span></div></div>
      </header>
      <div style="padding-top:4px;padding-bottom:24px">${html}</div>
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
  const inSession = k < totalSessions() && sessionDrills(k).includes(id);
  const per = {}; state.players.forEach((p) => { per[p.id] = { yes: 0, no: 0, seq: [], laps: [], lapStart: null, rating: null }; });
  return { drill: id, sess: inSession ? k : null, elapsed: 0, running: false, last: null, per, showDiagram: true };
}
function runElapsed(r) { return r.elapsed + (r.running ? (Date.now() - r.last) / 1000 : 0); }
function renderRun(id) {
  const d = DRILL[id]; if (!d) return go('#today');
  if (!state.run || state.run.drill !== id) { state.run = newRun(id); save(); }
  const r = state.run, m = d.metric, el = runElapsed(r);
  state.players.forEach((p) => { if (!r.per[p.id]) r.per[p.id] = { yes: 0, no: 0, seq: [], laps: [], lapStart: null, rating: null }; });
  let pos = 'Practice drill';
  if (r.sess != null) { const list = sessionDrills(r.sess); const i = list.indexOf(id); pos = i >= 0 ? `Drill ${i + 1} of ${list.length}` : 'Extra drill'; }
  const duo = (fn) => `<div class="duo">${state.players.map((p) => `<div class="duo-col"><span class="duo-name">${esc(p.name)}</span>${fn(p, r.per[p.id])}</div>`).join('')}</div>`;
  let metric = '';
  if (m.type === 'count') {
    metric = duo((p, me) => {
      const done = me.yes + me.no, n = Math.max(m.reps, done);
      return `<button class="counter" data-act="yes" data-pid="${p.id}" aria-label="${esc(p.name)}: ${esc(m.yes)}"><span>${esc(m.yes)}</span><b>${me.yes}</b></button>
        <button class="counter subtle short" data-act="no" data-pid="${p.id}" aria-label="${esc(p.name)}: ${esc(m.no)}"><span class="c2">${esc(m.no)}</span><b class="hot">${me.no}</b></button>
        <div class="row-between mono tiny-dark"><span>${done}/${m.reps}${done ? ` · ${Math.round((me.yes / done) * 100)}%` : ''}</span>${done ? `<button class="link-dark" data-act="undoRep" data-pid="${p.id}">undo</button>` : ''}</div>
        <div class="throws" aria-hidden="true" style="grid-template-columns:repeat(${n},1fr)">${me.seq.concat(Array(Math.max(0, n - done)).fill('')).map((c) => `<span class="${c}"></span>`).join('')}</div>`;
    });
  } else if (m.type === 'time') {
    metric = duo((p, me) => {
      const best = me.laps.length ? Math.min(...me.laps) : null;
      return `<button class="counter${me.lapStart ? ' live' : ''}" data-act="lap" data-pid="${p.id}" aria-label="${esc(p.name)}: ${me.lapStart ? 'stop' : 'start'} rep"><span>${me.lapStart ? 'Stop' : 'Start rep'}</span><b class="lapc" data-lap="${p.id}">${me.lapStart ? ((Date.now() - me.lapStart) / 1000).toFixed(2) : best ? best.toFixed(2) : '0.00'}</b></button>
        <div class="row-between mono tiny-dark"><span>${me.laps.length} reps · best ${best ? best.toFixed(2) : '—'}</span>${me.laps.length ? `<button class="link-dark" data-act="undoLap" data-pid="${p.id}">undo</button>` : ''}</div>
        <p class="laps mono">${me.laps.map((l) => `<span class="${l === best ? 'best' : ''}">${l.toFixed(2)}</span>`).join('')}</p>`;
    }) + `<p class="fine-dark">Race them side by side: tap both Starts on “go”, each Stop as they cross. Great is under ${m.fast} s.</p>`;
  } else if (m.type === 'rating') {
    const labels = ['Learning it', 'Getting there', 'Okay', 'Good', 'Nailed it'];
    metric = `<div class="stack-12"><span class="eyebrow">${esc(m.label)} — 1 learning it · 5 nailed it</span>${state.players.map((p) => {
      const me = r.per[p.id];
      return `<div class="stack-6"><span class="duo-name">${esc(p.name)}${me.rating ? ` <span class="mono">· ${labels[me.rating - 1]}</span>` : ''}</span>
        <div class="rating" role="radiogroup" aria-label="${esc(p.name)}: ${esc(m.label)}">${[1, 2, 3, 4, 5].map((n) => `<button role="radio" aria-checked="${me.rating === n}" data-act="rate" data-pid="${p.id}" data-n="${n}" aria-label="${n}: ${labels[n - 1]}"><b>${n}</b></button>`).join('')}</div></div>`;
    }).join('')}</div>`;
  } else {
    metric = `<p class="run-free">No counting — just play. Show the play from the <a href="#plays">Plays</a> tab before each snap.</p>`;
  }
  if (d.versus) metric = `<p class="vs-note"><b>Twin vs twin.</b> ${esc(d.versus)}</p>` + metric;
  screen(`
    <div class="scroll pad top-sm stack-18" style="padding-bottom:16px">
      <div class="row-between" style="align-items:center">
        <a href="#today" class="back">${ICON.back}Today</a>
        <span class="eyebrow">${pos}</span>
      </div>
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
    app.querySelectorAll('[data-lap]').forEach((lc) => { const x = state.run.per[lc.dataset.lap]; if (x && x.lapStart) lc.textContent = ((Date.now() - x.lapStart) / 1000).toFixed(2); });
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
    s.done[d.id] = true;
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
      <p class="lede">${esc(teamNames())} got through ${sessionDrills(k).filter((id) => isDone(k, id)).length} of ${sessionDrills(k).length} drills together.</p>
      ${state.players.map((p) => {
        const mine = todays.filter((r) => r.pid === p.id), best = mine.slice().sort((a, b) => b.score - a.score)[0];
        return `<div class="stack-8"><div class="section-head"><h2>${esc(p.name)}</h2><span>${mine.length} logged</span></div>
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
    sum + Object.keys(s.done || {}).reduce((a, id) => a + (DRILL[id] ? DRILL[id].min : 0), 0), 0);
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
  const byDay = {};
  rs.forEach((r) => { (byDay[r.date] = byDay[r.date] || []).push(r.score); });
  const dayKeys = Object.keys(byDay).sort().slice(-10), nW = Math.max(dayKeys.length, 1);
  const bars = dayKeys.map((dk, i) => { const v = Math.round(avg(byDay[dk]));
    return `<div class="bar${i === dayKeys.length - 1 ? ' now' : ''}">${v}<i style="height:${v}px"></i></div>`; }).join('');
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
        <div class="section-head"><h2>Average score by practice</h2><span>last ${dayKeys.length || 0} · 0–100</span></div>
        ${dayKeys.length ? `<div class="bars" style="grid-template-columns:repeat(${nW},1fr)" role="img" aria-label="Average score by practice day">${bars}</div>
        <div class="bar-axis" style="grid-template-columns:repeat(${nW},1fr)">${dayKeys.map((dk, i) => `<span${i === dayKeys.length - 1 ? ' class="cur"' : ''}>${dk.slice(8)}/${dk.slice(5, 7)}</span>`).join('')}</div>` : '<p class="fine">Bars show up after the first logged drill.</p>'}
      </section>
      <section>
        <div class="section-head"><h2>Side by side</h2><span>Level 1–5</span></div>
        <div class="vs-table" role="table" aria-label="Skill levels for both twins">
          <div class="vs-row vs-head" role="row"><span role="columnheader">Skill</span>${state.players.map((pl) => `<span role="columnheader" class="${pl.id === pid ? 'me' : ''}">${esc(pl.name)}</span>`).join('')}</div>
          ${Object.entries(SKILLS).map(([sk, nm]) => {
            const lv = state.players.map((pl) => levelOf(skillScore(pl.id, sk)));
            const top = Math.max(...lv);
            return `<div class="vs-row" role="row"><span role="cell">${nm}</span>${lv.map((l, i) => `<span role="cell" class="mono${l && l === top && lv.filter((x) => x === top).length === 1 ? ' lead' : ''}${state.players[i].id === pid ? ' me' : ''}">${l || '—'}</span>`).join('')}</div>`;
          }).join('')}
        </div>
      </section>
      <section>
        <div class="section-head"><h2>${name}’s skills</h2><span>Level 1–5</span></div>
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
      <label class="fld" style="max-width:200px"><span>How many practices</span><select data-set="practices">${PRACTICE_OPTIONS.concat(PRACTICE_OPTIONS.includes(s.practices) ? [] : [s.practices]).sort((a, b) => a - b).map((n) => `<option value="${n}" ${s.practices === n ? 'selected' : ''}>${n} practices</option>`).join('')}</select>
        <span class="fine">Finished practices stay finished. Changing this shifts when the harder drills start.</span></label>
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
    if (k === 'practices') s.practices = Number(el.value);
    save(); toast('Saved');
  }));
  $('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try { const data = JSON.parse(await file.text()); if (data.v !== 1 || !data.players) throw 0; state = migrate(data); save(); toast('Backup restored'); go('#today'); }
    catch (err) { toast('That file isn’t a Chalk backup'); }
  });
}

/* ---------------- actions ---------------- */
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
const ACTIONS = {
  player: (b) => { state.ui.player = b.dataset.pid; save(); route(); },
  check: (b) => {
    const s = ensureSession(currentIndex()), id = b.dataset.id;
    if (s.done[id]) delete s.done[id]; else s.done[id] = true;
    save(); route();
  },
  planOpen: (b) => { const k = +b.dataset.k; state.ui.planOpen = state.ui.planOpen === k ? null : k; save(); route(); },
  runSession: (b) => { state.cur = +b.dataset.k; state.ui.planOpen = null; save(); go('#today'); toast(`S${state.cur + 1} is up next`); },
  side: (b) => { state.ui.side = b.dataset.side; save(); route(); },
  pos: (b) => { state.ui.pos = b.dataset.pos || null; save(); route(); },
  yes: (b) => rep('c', b.dataset.pid), no: (b) => rep('d', b.dataset.pid),
  undoRep: (b) => { const me = state.run.per[b.dataset.pid], last = me.seq.pop(); if (last === 'c') me.yes--; else if (last === 'd') me.no--; save(); route(); },
  lap: (b) => {
    const me = state.run.per[b.dataset.pid];
    if (me.lapStart) { me.laps.push(Math.round((Date.now() - me.lapStart) / 10) / 100); me.lapStart = null; }
    else me.lapStart = Date.now();
    save(); route();
  },
  undoLap: (b) => { state.run.per[b.dataset.pid].laps.pop(); save(); route(); },
  rate: (b) => { const me = state.run.per[b.dataset.pid], n = +b.dataset.n; me.rating = me.rating === n ? null : n; save(); route(); },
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
function rep(kind, pid) {
  const me = state.run.per[pid];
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
