# Chalk — youth football practice

A phone-first practice app for teaching two beginners (10-year-old twins) football.
Open `index.html` in a browser, or host the folder on any static host (GitHub Pages works).
No build step, no server, no account — everything is saved in the browser on that device
(Settings → Download backup to keep a copy or move phones).

## What's in it

- **Today** — the next practice, shared by both twins: one checklist, since they practice
  together. Tap a drill to watch its example, then *Up next* opens on-field mode with a clock
  and both twins side by side: caught/dropped counters for each, two stopwatches so they can
  race, or a 1–5 form rating for each. Twin-vs-twin drills say who attacks, who defends and
  whose result to log.
- **Plan** — a run of practices (30 by default, adjustable) with no set days: open the next
  one whenever you get outside, or tap any practice to do that one next. Practices rotate
  **Offense day → Defense day → Position day**, and the drills get harder across three
  phases: Fundamentals (first 30%), Building (next 40%), Game ready (the rest).
- **Drills** — 31 offensive, defensive, warm-up and speed drills, filterable by side and
  position. Each one has an animated diagram with step-by-step captions (play / ½× slow-mo /
  replay), steps, coaching cues, and a link to real video examples.
- **Plays** — a drawing board for pickup games (drag from a player to draw a route; corners
  snap sharp; *Run play* animates everyone), six starter plays, and an animated 1–9 route tree.
- **Progress** — a side-by-side skill comparison, each twin's skill levels, weekly score chart, recent results, practice notes, and
  **best positions**: every result feeds skill scores (hands, routes, speed, coverage…), each
  position weights those skills, and Position day picks one drill for each twin's best
  offensive position plus a defensive one; both twins do all of them. You can override the focus position.

## Files

- `index.html` — shell
- `css/styles.css` — design tokens and components
- `js/data.js` — drills, positions, schedule templates, route tree, preset plays
- `js/anim.js` — animated drill diagrams
- `js/playbook.js` — play editor, thumbnails, route tree
- `js/app.js` — state, schedule, scoring, screens
- `sw.js`, `manifest.webmanifest` — works offline at the field and can be added to the home screen
