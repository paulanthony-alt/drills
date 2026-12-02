/* Chalk — drill book, positions, schedule templates, route tree and preset plays.
   Diagram coordinates: a 100 × 70 box, "upfield" is toward the top (smaller y).
   Actor keyframes are [time in seconds, x, y]. Kinds: o = player, x = defender,
   c = coach / thrower, ball, bag (pad or pillow). */

const SKILLS = {
  catching:  'Hands',
  routes:    'Route running',
  throwing:  'Throwing',
  security:  'Ball security',
  footwork:  'Footwork',
  speed:     'Speed',
  tackling:  'Tackling',
  coverage:  'Coverage',
  line:      'Line play'
};

const POSITIONS = {
  QB: { name: 'Quarterback',     side: 'offense', w: { throwing: 3, footwork: 1.5, security: 1 } },
  WR: { name: 'Receiver',        side: 'offense', w: { catching: 3, routes: 2.5, speed: 1.5 } },
  RB: { name: 'Running back',    side: 'offense', w: { security: 2.5, footwork: 2, speed: 2, catching: 1 } },
  OL: { name: 'Offensive line',  side: 'offense', w: { line: 3, footwork: 1.5 } },
  DL: { name: 'Defensive line',  side: 'defense', w: { line: 3, speed: 1.5, tackling: 1 } },
  LB: { name: 'Linebacker',      side: 'defense', w: { tackling: 3, footwork: 1.5, coverage: 1 } },
  CB: { name: 'Cornerback',      side: 'defense', w: { coverage: 3, speed: 2, footwork: 1.5 } },
  S:  { name: 'Safety',          side: 'defense', w: { coverage: 2, tackling: 2, speed: 1.5, catching: 0.5 } }
};

/* metric types
   count  : yes/no counter against a number of reps   → score = yes / (yes + no)
   time   : stopwatch reps, best time counts          → score maps slow…fast to 0…100
   rating : coach rates form 1–5                       → score = rating × 20
   none   : just the clock                             → nothing recorded */

const DRILLS = [
  /* ---------------- warm-up & movement ---------------- */
  { id: 'warmup', name: 'Dynamic warm-up', side: 'all', cat: 'Warm-up', level: 1, min: 6,
    skills: ['footwork'], positions: [], equip: '2 cones, 15 yards apart',
    summary: 'Loosen up before anything fast. Four trips across: high knees, butt kicks, karaoke, backpedal.',
    steps: ['High knees across — knees to belt height, quick arms.', 'Butt kicks back — heels to the seat.', 'Karaoke across — hips turn, back foot crosses in front then behind.', 'Backpedal back — low, shoulders over toes, look over a shoulder now and then.'],
    cues: [['LOOK FOR', 'Up on the balls of the feet, not flat-footed.'], ['KEEP IT', 'Easy pace. This is to get warm, not tired.']],
    metric: { type: 'rating', label: 'Effort and form' },
    diagram: { dur: 10, cones: [[12, 35], [88, 35]],
      actors: [{ k: 'o', label: '1', kf: [[0, 12, 35], [2.2, 88, 35], [2.5, 88, 35], [4.7, 12, 35], [5, 12, 35],
        [5.5, 22, 32], [6, 32, 38], [6.5, 42, 32], [7, 52, 38], [7.5, 62, 32], [8, 72, 38], [8.4, 88, 35], [8.5, 88, 35], [10, 12, 35]] }],
      caps: [[0, 'High knees across'], [2.4, 'Butt kicks back'], [5, 'Karaoke: hips turn, feet cross'], [8.4, 'Backpedal back']] } },

  { id: 'ladder', name: 'Quick-feet ladder', side: 'all', cat: 'Warm-up', level: 1, min: 5,
    skills: ['footwork', 'speed'], positions: ['RB', 'CB', 'LB', 'WR'], equip: 'Agility ladder, or chalk/tape boxes on the ground',
    summary: 'Fast, light feet through the boxes. Speed comes from rhythm, not stomping.',
    steps: ['Run 1: one foot in each box.', 'Run 2: two feet in each box.', 'Run 3: two in, two out — step in, in, out, out down the ladder.', 'Walk back and go again. 4–6 runs total.'],
    cues: [['LOOK FOR', 'Tiny steps, arms moving, eyes up — not staring at feet.'], ['IF IT GETS MESSY', 'Slow down until it’s clean, then speed up.']],
    metric: { type: 'rating', label: 'Clean and quick' },
    diagram: { dur: 5.5, ladder: [20, 30, 80, 40],
      actors: [{ k: 'o', label: '1', kf: [[0, 14, 35], [0.4, 23, 35], [0.7, 26, 26], [1, 29, 26], [1.3, 32, 35], [1.6, 35, 35], [1.9, 38, 26], [2.2, 41, 26], [2.5, 44, 35], [2.8, 47, 35], [3.1, 50, 26], [3.4, 53, 26], [3.7, 56, 35], [4, 62, 35], [4.3, 68, 26], [4.6, 74, 35], [5, 86, 35]] }],
      caps: [[0, 'In, in…'], [0.7, 'out, out…'], [1.3, 'in, in…'], [1.9, 'out, out. Light feet!']] } },

  { id: 'sprint', name: 'Get-off sprints', side: 'all', cat: 'Speed', level: 1, min: 6,
    skills: ['speed'], positions: ['WR', 'RB', 'CB', 'DL', 'S'], equip: '4 cones for a 20-yard lane, stopwatch (built in)',
    summary: '20-yard sprints from a two-point stance. Time each one — best time counts.',
    steps: ['Two-point stance: feet staggered, front foot behind the line, weight forward.', 'On “go”, drive out low for the first three steps.', 'Pump the arms — cheek to pocket.', 'Run THROUGH the far cones. 4–5 reps, walk back to rest.'],
    cues: [['LOOK FOR', 'A low, powerful start — not standing straight up.'], ['TIMING', 'Tap Start on “go”, Stop as the chest crosses the line.']],
    metric: { type: 'time', fast: 3.4, slow: 4.8, label: '20 yd' },
    diagram: { dur: 4, cones: [[40, 62], [60, 62], [40, 10], [60, 10]], lines: [[40, 62, 60, 62], [40, 10, 60, 10]],
      actors: [{ k: 'c', label: 'C', kf: [[0, 72, 10]] },
        { k: 'o', label: '1', kf: [[0, 50, 64], [0.7, 50, 64], [1.1, 50, 55], [2.8, 50, 4]] }],
      caps: [[0, 'Low stance, weight forward'], [0.7, 'Explode: three low, powerful steps'], [1.6, 'Run through the finish — don’t slow down early']] } },

  { id: 'shuttle', name: '5-10-5 shuttle', side: 'all', cat: 'Speed', level: 2, min: 6,
    skills: ['footwork', 'speed'], positions: ['RB', 'CB', 'LB', 'S'], equip: '3 cones, 5 yards apart',
    summary: 'The change-of-direction test. Sprint, touch the line, turn, sprint the other way.',
    steps: ['Start straddling the middle cone, hand down.', 'Sprint 5 yards right, touch the line with the right hand.', 'Turn and sprint 10 yards left, touch with the left hand.', 'Turn and finish back through the middle. 3–4 reps, full rest between.'],
    cues: [['LOOK FOR', 'Sinking the hips before each turn — no rounded, slow turns.'], ['WATCH', 'Hand actually touches the line every time.']],
    metric: { type: 'time', fast: 5.3, slow: 6.9, label: 'shuttle' },
    diagram: { dur: 5.5, cones: [[20, 35], [50, 35], [80, 35]], lines: [[20, 28, 20, 42], [50, 28, 50, 42], [80, 28, 80, 42]],
      actors: [{ k: 'o', label: '1', kf: [[0, 50, 35], [0.4, 50, 35], [1.3, 80, 35], [1.5, 80, 35], [3.2, 20, 35], [3.4, 20, 35], [4.4, 52, 35], [4.8, 60, 35]] }],
      caps: [[0, 'Start at the middle cone'], [0.4, 'Sprint 5 yards, touch the line'], [1.5, 'Turn: sprint 10 yards, touch'], [3.4, 'Finish through the middle']] } },

  /* ---------------- receiving ---------------- */
  { id: 'diamond', name: 'Diamond catches', side: 'offense', cat: 'Receiving', level: 1, min: 6,
    skills: ['catching'], positions: ['WR', 'RB', 'S'], equip: 'A football, 5–7 yards apart',
    summary: 'The base of every catch. Hands make a diamond, eyes watch the ball all the way in.',
    steps: ['Stand 5–7 yards from the thrower, hands up.', 'Thumbs and pointer fingers touch to make a diamond window.', 'Watch the ball through the window into the hands.', 'Squeeze and pull it to the chest. 20 throws.'],
    cues: [['LOOK FOR', 'Hands out in front, away from the chest — catch with hands, not the body.'], ['IF THEY DROP', 'Shorten the throw. Five easy ones, then back out.']],
    metric: { type: 'count', reps: 20, yes: 'Caught', no: 'Dropped' },
    diagram: { dur: 5, actors: [{ k: 'c', label: 'C', kf: [[0, 50, 12]] }, { k: 'o', label: '1', kf: [[0, 50, 56]] },
      { k: 'ball', kf: [[0.8, 50, 15], [1.8, 50, 51]] }, { k: 'ball', kf: [[3, 50, 15], [4, 50, 51]] }],
      caps: [[0, 'Hands up: thumbs and pointers touch'], [0.8, 'Watch it through the diamond'], [1.8, 'Squeeze, pull it to the chest']] } },

  { id: 'highlow', name: 'High-low hands', side: 'offense', cat: 'Receiving', level: 1, min: 6,
    skills: ['catching'], positions: ['WR', 'RB', 'S'], equip: 'A football',
    summary: 'Teaches which way the hands go. Above the chest: thumbs together. Below the waist: pinkies together.',
    steps: ['Thrower mixes high balls and low balls.', 'High (above the chest): thumbs together, diamond.', 'Low (below the waist): pinkies together, like a basket.', 'Call out “thumbs” or “pinkies” before each catch. 20 throws.'],
    cues: [['LOOK FOR', 'Hands flip before the ball arrives, not after.'], ['MAKE IT A GAME', 'One point per correct call and catch.']],
    metric: { type: 'count', reps: 20, yes: 'Caught', no: 'Dropped' },
    diagram: { dur: 5, actors: [{ k: 'c', label: 'C', kf: [[0, 50, 12]] }, { k: 'o', label: '1', kf: [[0, 50, 54]] },
      { k: 'ball', kf: [[0.6, 50, 15], [1.6, 50, 47]] }, { k: 'ball', kf: [[2.8, 50, 15], [3.8, 47, 61]] }],
      caps: [[0, 'High ball…'], [0.8, 'Thumbs together'], [2.6, 'Low ball…'], [3, 'Pinkies together']] } },

  { id: 'tuckrun', name: 'Catch, tuck, and go', side: 'offense', cat: 'Ball carrying', level: 1, min: 6,
    skills: ['catching', 'security'], positions: ['WR', 'RB'], equip: 'A football, 2 cones 10 yards apart',
    summary: 'Catch it, put it away, then run. In that order.',
    steps: ['Jog toward the thrower and catch the ball.', 'Tuck it high and tight: fingers over the tip, ball against the forearm, bicep and chest.', 'Turn upfield and sprint 10 yards past the cone.', '10 reps. A rep only counts if the tuck happens before the run.'],
    cues: [['LOOK FOR', 'The ball tight to the body — no swinging it like a loaf of bread.'], ['COUNT IT', 'Caught AND tucked = yes. Anything else = no.']],
    metric: { type: 'count', reps: 10, yes: 'Caught + tucked', no: 'Missed' },
    diagram: { dur: 4.5, cones: [[44, 6], [56, 6]], actors: [{ k: 'c', label: 'C', kf: [[0, 15, 22]] },
      { k: 'o', label: '1', kf: [[0, 50, 62], [1.2, 50, 42], [1.6, 50, 40], [3.4, 50, 4]] },
      { k: 'ball', kf: [[0.5, 17, 24], [1.3, 49, 41], [1.6, 50, 40], [3.4, 50, 4]] }],
      caps: [[0, 'Catch it first'], [1.3, 'Tuck: high and tight'], [1.8, 'Then sprint 10 yards']] } },

  { id: 'overshoulder', name: 'Over-the-shoulder catch', side: 'offense', cat: 'Receiving', level: 2, min: 8,
    skills: ['catching', 'speed'], positions: ['WR', 'S', 'CB'], equip: 'A football, open space',
    summary: 'The deep ball. Run full speed, look back late, catch it in front of the face.',
    steps: ['Start at the line and run straight up the field.', 'At about 10 yards, turn the head back over the inside shoulder.', 'Pinkies together, hands out in front of the face.', 'Keep running through the catch. 10 reps, alternate shoulders.'],
    cues: [['LOOK FOR', 'Running full speed — not slowing down to wait for the ball.'], ['IF THEY STRUGGLE', 'Throw it shorter and softer. Speed first, distance later.']],
    metric: { type: 'count', reps: 10, yes: 'Caught', no: 'Dropped' },
    diagram: { dur: 4.2, actors: [{ k: 'c', label: 'C', kf: [[0, 62, 62]] }, { k: 'o', label: '1', kf: [[0, 40, 62], [3.2, 40, 6]] },
      { k: 'ball', kf: [[1.2, 61, 59], [2.8, 40, 13]] }],
      caps: [[0, 'Run full speed'], [1.2, 'Look back over the inside shoulder'], [2.4, 'Pinkies together, catch in front']] } },

  { id: 'release', versus: 'One twin runs the release, the other jams at the line. Log the receiver, then switch.', name: 'Stance and release', side: 'offense', cat: 'Routes', level: 1, min: 6,
    skills: ['routes', 'footwork'], positions: ['WR'], equip: 'A partner (or cone) on the line',
    summary: 'Get off the line clean when someone is right in front of you.',
    steps: ['Stance: inside foot up, knees bent, eyes on the ball.', 'Jab one big step one way.', 'Swipe the defender’s hands down with the other arm.', 'Release the other way and get vertical fast. 6 each side.'],
    cues: [['LOOK FOR', 'A real sell on the jab — head and shoulders go with the foot.'], ['RATE IT', '5 = quick, clean, straight upfield after.']],
    metric: { type: 'rating', label: 'Release quality' },
    diagram: { dur: 4, actors: [{ k: 'x', label: 'D', kf: [[0, 30, 47], [1.4, 30, 47], [1.8, 33, 46]] },
      { k: 'o', label: '1', kf: [[0, 30, 56], [1, 30, 56], [1.4, 35, 53], [1.8, 25, 48], [3.4, 25, 8]] }],
      caps: [[0, 'Stance: knees bent, eyes on the ball'], [1, 'Jab one way'], [1.5, 'Swipe and release the other way'], [2.2, 'Get vertical fast']] } },

  { id: 'slant', name: 'Slant route', side: 'offense', cat: 'Routes', level: 1, min: 8,
    skills: ['routes', 'catching'], positions: ['WR'], equip: 'A football, a cone for the line',
    summary: 'The quickest route in football. Three hard steps, cut at 45° toward the middle.',
    steps: ['Line up wide of the thrower.', 'Three hard steps straight up the field.', 'Plant the outside foot and cut at 45° toward the middle.', 'Hands up right away — the ball comes fast. 10 reps.'],
    cues: [['LOOK FOR', 'A sharp cut, not a lazy curve.'], ['COUNT IT', 'Good route AND catch = yes.']],
    metric: { type: 'count', reps: 10, yes: 'Ran it + caught', no: 'Missed' },
    diagram: { route: [[30, 62], [30, 52], [48, 38]], qb: [56, 66], throwAt: 0.55 } },

  { id: 'out', name: 'Out route', side: 'offense', cat: 'Routes', level: 2, min: 8,
    skills: ['routes', 'catching'], positions: ['WR', 'RB'], equip: 'A football, a cone for the line',
    summary: 'Sell deep, sink the hips, break flat to the sideline.',
    steps: ['Run hard straight up for 5 yards — make it look like a deep route.', 'Chop the feet and sink the hips.', 'Snap the head around and break flat toward the sideline.', 'Catch it and get a foot down in bounds. 10 reps.'],
    cues: [['LOOK FOR', 'The break goes flat or slightly back — never drifting upfield.'], ['COUNT IT', 'Clean break AND catch = yes.']],
    metric: { type: 'count', reps: 10, yes: 'Ran it + caught', no: 'Missed' },
    diagram: { route: [[30, 62], [30, 42], [10, 43]], qb: [56, 66], throwAt: 0.62 } },

  { id: 'curl', name: 'Curl route', side: 'offense', cat: 'Routes', level: 2, min: 8,
    skills: ['routes', 'catching'], positions: ['WR'], equip: 'A football, a cone for the line',
    summary: 'Run deep, stop, turn back to the thrower and come back to the ball.',
    steps: ['Sprint straight up about 8 yards.', 'Sink the hips and stop under control.', 'Turn to the inside, facing the thrower.', 'Step back toward the ball as you catch it. 10 reps.'],
    cues: [['LOOK FOR', 'Coming back to the ball, not waiting for it.'], ['COUNT IT', 'Clean stop AND catch = yes.']],
    metric: { type: 'count', reps: 10, yes: 'Ran it + caught', no: 'Missed' },
    diagram: { route: [[30, 62], [30, 34], [34, 39]], qb: [56, 66], throwAt: 0.7 } },

  { id: 'go', name: 'Go route', side: 'offense', cat: 'Routes', level: 3, min: 8,
    skills: ['routes', 'speed', 'catching'], positions: ['WR'], equip: 'A football, open space',
    summary: 'Release outside and run straight past the defender. Pure speed.',
    steps: ['Release to the outside on the first step.', 'Get back on a straight line up the sideline.', 'Don’t look back until about 15 yards.', 'Find the ball, pinkies together, catch on the run. 8 reps.'],
    cues: [['LOOK FOR', 'Staying straight — not drifting toward the middle or the sideline.'], ['COUNT IT', 'Caught in stride = yes.']],
    metric: { type: 'count', reps: 8, yes: 'Caught in stride', no: 'Missed' },
    diagram: { route: [[30, 62], [26, 56], [26, 6]], qb: [56, 66], throwAt: 0.45 } },

  { id: 'post', name: 'Post route', side: 'offense', cat: 'Routes', level: 3, min: 8,
    skills: ['routes', 'catching'], positions: ['WR'], equip: 'A football, open space',
    summary: 'Straight up, then break toward the goalpost in the middle of the field.',
    steps: ['Sprint straight up for about 10 yards.', 'Plant the outside foot.', 'Break at 45° toward the middle (where the goalpost would be).', 'Look for the ball right after the break. 8 reps.'],
    cues: [['LOOK FOR', 'Full speed into the cut, full speed out of it.'], ['COUNT IT', 'Clean cut AND catch = yes.']],
    metric: { type: 'count', reps: 8, yes: 'Ran it + caught', no: 'Missed' },
    diagram: { route: [[30, 62], [30, 36], [54, 10]], qb: [56, 66], throwAt: 0.55 } },

  /* ---------------- quarterback ---------------- */
  { id: 'grip', name: 'Grip and throw', side: 'offense', cat: 'Throwing', level: 1, min: 8,
    skills: ['throwing'], positions: ['QB'], equip: 'A football, a partner 8–10 yards away',
    summary: 'A good spiral starts with the grip and the front shoulder.',
    steps: ['Grip: fingers across the laces, a little gap between the ball and palm.', 'Stand sideways, front shoulder pointing at the target.', 'Step toward the target with the front foot and throw from beside the ear.', 'Follow through: throwing thumb ends pointing down. 15 throws.'],
    cues: [['LOOK FOR', 'The step goes AT the target, not across the body.'], ['COUNT IT', 'Hits the partner between the shoulders = on target.']],
    metric: { type: 'count', reps: 15, yes: 'On target', no: 'Off target' },
    diagram: { dur: 5, actors: [{ k: 'o', label: 'QB', kf: [[0, 28, 38], [0.9, 28, 38], [1.1, 31, 38]] }, { k: 'c', label: 'C', kf: [[0, 78, 38]] },
      { k: 'ball', kf: [[1.1, 31, 37], [2.1, 76, 37]] }, { k: 'ball', kf: [[3.4, 76, 37], [4.4, 31, 37]] }],
      caps: [[0, 'Fingers on the laces, shoulder points at the target'], [0.9, 'Step and throw from the ear'], [2.2, 'Follow through: thumb down']] } },

  { id: 'drop', name: 'Three-step drop', side: 'offense', cat: 'Throwing', level: 2, min: 8,
    skills: ['throwing', 'footwork'], positions: ['QB'], equip: 'A football, a receiver',
    summary: 'Take the snap, three steps back, set the feet, throw on time.',
    steps: ['Start under center (or in shotgun).', 'One–two–three steps back: big first step.', 'Plant on the third step and set the feet.', 'Throw right away to a receiver running a quick route. 10 reps.'],
    cues: [['LOOK FOR', 'Ball held high at the chest during the drop.'], ['COUNT IT', 'On time AND on target = yes.']],
    metric: { type: 'count', reps: 10, yes: 'On target', no: 'Off target' },
    diagram: { dur: 4, actors: [{ k: 'o', label: 'QB', kf: [[0, 50, 32], [0.4, 50, 32], [1.4, 50, 44]] },
      { k: 'o', label: 'R', kf: [[0, 20, 32], [1.3, 20, 16], [1.6, 22, 19]] },
      { k: 'ball', kf: [[1.5, 50, 43], [2.3, 22, 20]] }],
      caps: [[0, 'Take the snap'], [0.4, 'One, two, three — big first step'], [1.4, 'Plant, set, throw on time']] } },

  /* ---------------- running back ---------------- */
  { id: 'handoff', versus: 'Take turns as QB and running back. Log the running back, then switch.', name: 'Handoff exchange', side: 'offense', cat: 'Ball carrying', level: 1, min: 6,
    skills: ['security'], positions: ['RB', 'QB'], equip: 'A football, two people',
    summary: 'Make a pocket, let the ball come to you, clamp down.',
    steps: ['Running back makes a pocket: inside elbow up, other hand low, palm up.', 'Eyes look up the field, not at the ball.', 'QB places the ball in the pocket.', 'Clamp down with both hands and run through. 15 handoffs.'],
    cues: [['LOOK FOR', 'Elbow up high enough that the ball fits under it.'], ['COUNT IT', 'Clean exchange, no bobble = yes.']],
    metric: { type: 'count', reps: 15, yes: 'Clean', no: 'Bobbled' },
    diagram: { dur: 4, actors: [{ k: 'o', label: 'QB', kf: [[0, 46, 34]] },
      { k: 'o', label: 'RB', kf: [[0, 50, 62], [1.2, 50, 37], [2.8, 50, 4]] },
      { k: 'ball', kf: [[0, 47, 34], [1.05, 47, 34], [1.25, 50, 36], [2.8, 50, 4]] }],
      caps: [[0, 'Pocket: inside elbow up'], [0.7, 'Eyes up the field'], [1.25, 'Clamp down with both hands'], [1.8, 'Run through the hole']] } },

  { id: 'weave', name: 'Cone weave carry', side: 'offense', cat: 'Ball carrying', level: 1, min: 6,
    skills: ['security', 'footwork'], positions: ['RB', 'WR'], equip: '5 cones in a line, 3 yards apart, a football',
    summary: 'Weave through cones keeping the ball in the arm away from the cones.',
    steps: ['Start at the first cone with the ball.', 'Weave in and out of the cones.', 'The ball always stays in the arm farthest from the cone — switch hands when you switch sides.', '6 runs. A run counts if the ball was always on the outside.'],
    cues: [['LOOK FOR', 'The hand switch happens before the cone, not after.'], ['COUNT IT', 'Every switch right = clean run.']],
    metric: { type: 'count', reps: 6, yes: 'Clean run', no: 'Wrong arm' },
    diagram: { dur: 5, cones: [[22, 35], [36, 35], [50, 35], [64, 35], [78, 35]],
      actors: [{ k: 'o', label: '1', kf: [[0, 10, 35], [0.6, 22, 26], [1.2, 36, 44], [1.8, 50, 26], [2.4, 64, 44], [3, 78, 26], [3.6, 90, 35]] }],
      caps: [[0, 'Ball in the arm away from the cone'], [0.9, 'Switch hands as you switch sides'], [2.4, 'Light feet, eyes up']] } },

  { id: 'gauntlet', name: 'Ball-security gauntlet', side: 'offense', cat: 'Ball carrying', level: 2, min: 6,
    skills: ['security'], positions: ['RB', 'WR'], equip: 'A football, family members as the gauntlet',
    summary: 'Run between two lines of people who (gently) slap at the ball.',
    steps: ['Two lines of people, a yard apart.', 'Runner covers the ball with both hands.', 'Gauntlet slaps and pulls at the ball — arms only, no tackling.', 'Keep the legs driving. 8 runs.'],
    cues: [['LOOK FOR', 'Two hands over the ball the whole way.'], ['COUNT IT', 'No fumble = yes.']],
    metric: { type: 'count', reps: 8, yes: 'Held on', no: 'Fumbled' },
    diagram: { dur: 4, actors: [{ k: 'x', label: '', kf: [[0, 40, 18]] }, { k: 'x', label: '', kf: [[0, 40, 34]] }, { k: 'x', label: '', kf: [[0, 40, 50]] },
      { k: 'x', label: '', kf: [[0, 60, 18]] }, { k: 'x', label: '', kf: [[0, 60, 34]] }, { k: 'x', label: '', kf: [[0, 60, 50]] },
      { k: 'o', label: '1', kf: [[0, 50, 66], [3.2, 50, 4]] }, { k: 'ball', kf: [[0, 50, 63], [3.2, 50, 1]] }],
      caps: [[0, 'Two hands over the ball'], [1, 'Keep the legs driving'], [2.4, 'Through and out!']] } },

  { id: 'juke', name: 'Plant and cut', side: 'offense', cat: 'Ball carrying', level: 2, min: 6,
    skills: ['footwork', 'speed'], positions: ['RB', 'WR'], equip: 'A cone (the defender), a football',
    summary: 'Run straight at the defender, plant hard, explode the other way.',
    steps: ['Run straight at the cone.', 'A few yards before it, shorten your steps.', 'Plant hard on the outside foot.', 'Explode the other way at an angle. 6 each direction.'],
    cues: [['LOOK FOR', 'Hips low on the plant — no slipping or rounding.'], ['RATE IT', '5 = sharp, fast, no slowing down.']],
    metric: { type: 'rating', label: 'Cut quality' },
    diagram: { dur: 3.8, actors: [{ k: 'x', label: 'D', kf: [[0, 50, 24]] },
      { k: 'o', label: '1', kf: [[0, 50, 64], [1.1, 50, 38], [1.4, 47, 34], [2.8, 80, 10]] }],
      caps: [[0, 'Run straight at him'], [0.8, 'Short, choppy steps'], [1.3, 'Plant and explode the other way']] } },

  { id: 'mirrorblock', versus: 'One twin blocks, the other rushes holding the pad. Log the blocker, then switch.', name: 'Mirror blocking', side: 'offense', cat: 'Line play', level: 1, min: 6,
    skills: ['line', 'footwork'], positions: ['OL', 'DL'], equip: 'A pillow or pad held by the rusher',
    summary: 'Stay in front of the rusher. Hands inside, short steps, no crossing feet.',
    steps: ['Blocker in a low stance facing the partner.', 'Partner moves side to side holding a pad.', 'Blocker slides to stay square in front — hands inside on the pad.', '15 seconds per rep, 6 reps. Switch roles.'],
    cues: [['LOOK FOR', 'Short choppy steps. Feet never cross.'], ['SAFETY', 'Hands on the pad only, never the face or neck.']],
    metric: { type: 'rating', label: 'Stayed in front' },
    diagram: { dur: 5, actors: [{ k: 'x', label: 'R', kf: [[0, 50, 28], [1, 64, 28], [2.2, 36, 28], [3.4, 58, 28], [4.4, 50, 28]] },
      { k: 'o', label: '1', kf: [[0, 50, 40], [0.2, 50, 40], [1.2, 63, 40], [2.4, 37, 40], [3.6, 57, 40], [4.6, 50, 40]] }],
      caps: [[0, 'Hands inside, thumbs up'], [1.2, 'Short steps — never cross the feet'], [2.6, 'Stay square, in front of him']] } },

  /* ---------------- defense ---------------- */
  { id: 'backpedal', name: 'Backpedal and break', side: 'defense', cat: 'Coverage', level: 1, min: 6,
    skills: ['coverage', 'footwork'], positions: ['CB', 'S', 'LB'], equip: 'Open space, a coach to point',
    summary: 'The cornerback’s basic move. Backpedal, then break toward the ball when the coach points.',
    steps: ['Low stance, weight on the balls of the feet.', 'Backpedal: shoulders over the toes, arms pumping.', 'When the coach points, plant and break at 45° that way.', 'Sprint through 5 yards. 8 reps, mix directions.'],
    cues: [['LOOK FOR', 'Not standing up tall during the backpedal.'], ['RATE IT', '5 = low pedal and an instant break.']],
    metric: { type: 'rating', label: 'Pedal and break' },
    diagram: { dur: 4.4, actors: [{ k: 'c', label: 'C', kf: [[0, 50, 64]] },
      { k: 'x', label: '1', kf: [[0, 50, 50], [2, 50, 22], [2.2, 50, 21], [3.4, 28, 40]] }],
      caps: [[0, 'Low, weight on the balls of the feet'], [0.4, 'Backpedal: shoulders over toes'], [2, 'Coach points: plant and break at 45°']] } },

  { id: 'mirror', versus: 'One twin attacks, the other defends. Log the defender, then switch.', name: 'Mirror drill', side: 'defense', cat: 'Coverage', level: 1, min: 6,
    skills: ['coverage', 'footwork'], positions: ['CB', 'LB', 'S'], equip: '4 cones: a 10-yard-wide lane',
    summary: 'Twin vs twin. Offense tries to slip past, defense shuffles and stays in front.',
    steps: ['Offense stands on one line, defense 3 yards away on the other.', 'Offense shuffles, fakes and sprints side to side between the cones.', 'Defense shuffles to stay nose-to-nose — no crossing feet.', '10 seconds a rep. 8 reps, then switch.'],
    cues: [['LOOK FOR', 'Eyes on the hips — hips don’t fake, heads do.'], ['COUNT IT', 'Stayed in front the whole 10 seconds = win.']],
    metric: { type: 'count', reps: 8, yes: 'Stayed in front', no: 'Got beat' },
    diagram: { dur: 5, cones: [[20, 48], [80, 48], [20, 32], [80, 32]],
      actors: [{ k: 'o', label: 'O', kf: [[0, 50, 50], [1, 70, 50], [1.6, 60, 50], [2.6, 28, 50], [3.6, 56, 50], [4.4, 50, 50]] },
        { k: 'x', label: 'D', kf: [[0, 50, 32], [0.25, 50, 32], [1.25, 69, 32], [1.85, 61, 32], [2.85, 30, 32], [3.85, 55, 32], [4.6, 50, 32]] }],
      caps: [[0, 'Offense tries to get past'], [1, 'Defense shuffles — never crosses the feet'], [2.6, 'Eyes on the hips']] } },

  { id: 'swat', versus: 'One twin runs the route, the other covers. Log the defender, then switch.', name: 'Point and swat', side: 'defense', cat: 'Coverage', level: 2, min: 6,
    skills: ['coverage', 'speed'], positions: ['CB', 'S'], equip: 'A football, a receiver, a thrower',
    summary: 'Defending a pass: run in the receiver’s hip pocket and rake through the hands at the catch.',
    steps: ['Receiver runs a straight go route.', 'Defender runs right on the receiver’s hip.', 'Watch the receiver’s hands — when they go up, the ball is close.', 'Rake one hand down through the hands as the ball arrives. 10 reps.'],
    cues: [['LOOK FOR', 'Playing the hands, not grabbing the jersey.'], ['COUNT IT', 'Ball knocked away = yes.']],
    metric: { type: 'count', reps: 10, yes: 'Knocked away', no: 'Caught on me' },
    diagram: { dur: 4.2, actors: [{ k: 'c', label: 'C', kf: [[0, 62, 64]] },
      { k: 'o', label: 'O', kf: [[0, 40, 62], [3, 40, 10]] },
      { k: 'x', label: '1', kf: [[0, 45, 56], [3, 44, 12]] },
      { k: 'ball', kf: [[1, 61, 61], [2.5, 41, 18], [2.9, 52, 24]] }],
      caps: [[0, 'Run in the hip pocket'], [1.4, 'Eyes on his hands'], [2.4, 'Hands go up: rake through them']] } },

  { id: 'tip', versus: 'Both twins in line. Log the catch for whoever is in back, then swap spots.', name: 'Tip drill', side: 'defense', cat: 'Coverage', level: 3, min: 6,
    skills: ['coverage', 'catching'], positions: ['CB', 'S', 'LB'], equip: 'A football, both twins in a line',
    summary: 'Turn tipped balls into interceptions. Front player tips it up, back player catches.',
    steps: ['Twins line up one behind the other, 3 yards apart, facing the thrower.', 'Thrower throws a high ball to the front player.', 'Front player tips it UP and backward with fingertips.', 'Back player high-points it. 10 reps, then switch spots.'],
    cues: [['LOOK FOR', 'Tipping up, never down.'], ['COUNT IT', 'Back player catches it = yes (counts for whoever is in back).']],
    metric: { type: 'count', reps: 10, yes: 'Picked off', no: 'Hit the ground' },
    diagram: { dur: 3.6, actors: [{ k: 'c', label: 'C', kf: [[0, 50, 8]] }, { k: 'x', label: 'A', kf: [[0, 50, 32]] }, { k: 'x', label: 'B', kf: [[0, 50, 48]] },
      { k: 'ball', kf: [[0.4, 50, 11], [1.2, 50, 29], [1.6, 50, 26], [2.2, 50, 45]] }],
      caps: [[0, 'High ball to the front player'], [1.2, 'Tip it UP with the fingertips'], [1.8, 'Back player high-points it']] } },

  { id: 'formtackle', name: 'Form tackle on a pad', side: 'defense', cat: 'Tackling', level: 1, min: 8,
    skills: ['tackling'], positions: ['LB', 'S', 'DL', 'CB'], equip: 'A big couch cushion, pad or tackling dummy',
    summary: 'Safe tackling form, on a pad, at walking pace first. Never lead with the head.',
    steps: ['Breakdown: feet wide, knees bent, hips low, eyes up, hands ready.', 'Step the near foot between the ball carrier’s feet.', 'Head goes to the side, chest to the pad — never the crown of the helmet/head.', 'Shoot the arms around, grab cloth, and drive with short steps. 8 reps.'],
    cues: [['SAFETY', 'Eyes up and head to the side every rep. Walk-throughs until it’s perfect; no live tackling without pads.'], ['RATE IT', '5 = breakdown, head across, wrap, drive.']],
    metric: { type: 'rating', label: 'Tackle form' },
    diagram: { dur: 4.5, actors: [{ k: 'bag', label: '', kf: [[0, 50, 46], [2.6, 50, 46], [3.6, 50, 58]] },
      { k: 'x', label: '1', kf: [[0, 50, 12], [1.3, 50, 34], [1.9, 50, 36], [2.6, 50, 42], [3.6, 50, 54]] }],
      caps: [[0, 'Approach under control'], [1.3, 'Breakdown: hips low, eyes up'], [2, 'Near foot in, head to the side'], [2.7, 'Wrap the arms and drive the legs']] } },

  { id: 'angle', versus: 'One twin runs, the other takes the angle. Log the defender, then switch.', name: 'Pursuit angles', side: 'defense', cat: 'Tackling', level: 2, min: 6,
    skills: ['tackling', 'speed'], positions: ['LB', 'S', 'CB', 'DL'], equip: 'Flags or a sock in the back pocket',
    summary: 'Don’t chase where the runner is — run to where the runner is going.',
    steps: ['Runner starts on one side and runs at an angle toward the far corner.', 'Defender starts on the other side.', 'Defender takes a straight line to the spot ahead of the runner.', 'Break down and pull the flag. 8 reps, switch.'],
    cues: [['LOOK FOR', 'Taking the angle right away — not running behind the runner.'], ['COUNT IT', 'Flag pulled before the cone = yes.']],
    metric: { type: 'count', reps: 8, yes: 'Flag pulled', no: 'Got away' },
    diagram: { dur: 3.8, cones: [[90, 8]], actors: [{ k: 'o', label: 'O', kf: [[0, 20, 60], [3, 85, 12]] },
      { k: 'x', label: '1', kf: [[0, 88, 64], [1.9, 72, 30], [2.3, 70, 28]] }],
      caps: [[0, 'Runner heads for the corner'], [0.4, 'Run to where he’s going'], [1.9, 'Break down and pull the flag']] } },

  { id: 'flag', versus: 'One twin carries, the other pulls the flag. Log the defender, then switch.', name: 'Flag-pull 1-on-1', side: 'defense', cat: 'Tackling', level: 1, min: 6,
    skills: ['tackling', 'footwork'], positions: ['LB', 'S', 'CB'], equip: '4 cones: a 5-yard-wide lane, flags or socks',
    summary: 'Twin vs twin in a narrow lane. Runner tries to get by, defender pulls the flag.',
    steps: ['Make a lane 5 yards wide and 10 yards long.', 'Runner starts at one end, defender at the other.', 'Runner can fake and cut but must stay in the lane.', 'Defender breaks down and pulls the flag. 8 reps, switch.'],
    cues: [['LOOK FOR', 'Defender breaking down instead of lunging.'], ['COUNT IT', 'Flag pulled = yes.']],
    metric: { type: 'count', reps: 8, yes: 'Flag pulled', no: 'Got by' },
    diagram: { dur: 3.6, cones: [[38, 62], [62, 62], [38, 10], [62, 10]], lines: [[38, 62, 38, 10, 1], [62, 62, 62, 10, 1]],
      actors: [{ k: 'o', label: 'O', kf: [[0, 50, 62], [1, 50, 45], [1.4, 57, 40], [2.2, 44, 30], [2.5, 44, 30]] },
        { k: 'x', label: '1', kf: [[0, 50, 10], [1.2, 50, 28], [1.8, 46, 30], [2.2, 45, 29]] }],
      caps: [[0, 'Runner attacks, defender closes'], [1.2, 'Break down — don’t lunge'], [2, 'Mirror the cut and pull']] } },

  { id: 'getoff', name: 'Get-off and rip', side: 'defense', cat: 'Line play', level: 2, min: 6,
    skills: ['line', 'speed'], positions: ['DL', 'LB'], equip: 'A football to “snap”, a pad held by a partner',
    summary: 'Move the instant the ball moves, then rip under the blocker’s arm.',
    steps: ['Three-point stance: one hand down, weight slightly forward.', 'Watch the ball — move when it moves, not on a sound.', 'Explode forward, then rip: drive the arm up under the blocker’s armpit like an uppercut.', 'Flatten toward the quarterback. 8 reps each side.'],
    cues: [['LOOK FOR', 'First step happens with the ball, not after.'], ['RATE IT', '5 = instant get-off and a tight rip.']],
    metric: { type: 'rating', label: 'Get-off and rip' },
    diagram: { dur: 3.8, actors: [{ k: 'o', label: 'B', kf: [[0, 50, 42]] }, { k: 'ball', kf: [[0, 48, 39], [0.8, 48, 39], [1.1, 48, 46]] },
      { k: 'x', label: '1', kf: [[0, 50, 30], [0.85, 50, 30], [1.2, 55, 37], [1.6, 57, 46], [2.6, 50, 62]] }],
      caps: [[0, 'Three-point stance, eyes on the ball'], [0.85, 'Ball moves — you move'], [1.3, 'Rip under like an uppercut'], [1.9, 'Flatten to the QB']] } },

  { id: 'shuffle', name: 'Shuffle and fill', side: 'defense', cat: 'Tackling', level: 2, min: 6,
    skills: ['tackling', 'footwork'], positions: ['LB'], equip: '3 cones for gaps, a coach to point',
    summary: 'Linebacker footwork: shuffle sideways, then attack the hole the coach points to.',
    steps: ['Start in a two-point stance behind the cones.', 'Shuffle sideways without crossing the feet.', 'When the coach points to a gap, plant and attack downhill through it.', 'Break down 2 yards past the cones. 8 reps.'],
    cues: [['LOOK FOR', 'Shoulders square to the line while shuffling.'], ['RATE IT', '5 = square shuffle, instant downhill fill.']],
    metric: { type: 'rating', label: 'Shuffle and fill' },
    diagram: { dur: 4, cones: [[30, 42], [50, 42], [70, 42]], actors: [{ k: 'c', label: 'C', kf: [[0, 50, 64]] },
      { k: 'x', label: '1', kf: [[0, 60, 22], [1.5, 32, 22], [1.7, 32, 22], [2.8, 40, 52]] }],
      caps: [[0, 'Shuffle — square shoulders'], [1.5, 'Coach points to a gap'], [1.8, 'Attack downhill through it']] } },

  /* ---------------- game ---------------- */
  { id: 'pickup', name: 'Pickup game', side: 'all', cat: 'Game', level: 1, min: 10,
    skills: [], positions: [], equip: 'Plays tab, a football, cones for end zones',
    summary: 'You play QB. One twin on offense, one on defense. Call plays from the Plays tab.',
    steps: ['Mark a 20-yard field with cones.', 'You are the all-time QB. One twin runs routes, the other covers.', 'Show the play on the Plays tab before each snap.', '4 downs to score, then switch sides. Keep score!'],
    cues: [['KEEP IT', 'Fun and fast. Stop while they still want more.'], ['RULE', 'Two-hand touch or flags only.']],
    metric: { type: 'none' },
    diagram: { dur: 4.4, cones: [[8, 14], [92, 14]], lines: [[8, 14, 92, 14, 1]], actors: [{ k: 'c', label: 'QB', kf: [[0, 52, 64], [0.8, 52, 66]] },
      { k: 'o', label: 'O', kf: [[0, 30, 56], [0.8, 30, 46], [2.6, 50, 20]] },
      { k: 'x', label: 'D', kf: [[0, 30, 44], [0.4, 30, 42], [1.2, 33, 38], [2.8, 47, 24]] },
      { k: 'ball', kf: [[1.6, 52, 63], [2.6, 50, 22]] }],
      caps: [[0, 'Show the play, then snap'], [1, 'Offense runs the route, defense covers'], [2.6, '4 downs to score, then switch']] } }
];

/* Route drills share a shape: receiver, QB, a ball thrown partway through. */
DRILLS.forEach((d) => {
  const g = d.diagram;
  if (!g.route) return;
  const legs = [0];
  for (let i = 1; i < g.route.length; i++) legs.push(legs[i - 1] + Math.hypot(g.route[i][0] - g.route[i - 1][0], g.route[i][1] - g.route[i - 1][1]));
  const total = legs[legs.length - 1], runT = total / 22; // ~22 units per second
  const kf = g.route.map((p, i) => [0.5 + (legs[i] / total) * runT, p[0], p[1]]);
  kf.unshift([0, g.route[0][0], g.route[0][1]]);
  const tThrow = 0.5 + runT * g.throwAt, end = kf[kf.length - 1];
  g.dur = end[0] + 1.4;
  g.cones = [[g.route[0][0] - 6, g.route[0][1]], [g.route[0][0] + 6, g.route[0][1]]];
  g.actors = [
    { k: 'c', label: 'QB', kf: [[0, g.qb[0], g.qb[1]]] },
    { k: 'o', label: '1', kf },
    { k: 'ball', kf: [[tThrow, g.qb[0], g.qb[1] - 2], [end[0], end[1], end[2]]] }];
  const cut = kf[kf.length - 2];
  g.caps = [[0, d.steps[0]], [0.5, d.steps[1]], [cut[0] - 0.2, d.steps[2]], [end[0] - 0.1, d.steps[3]]];
});

const DRILL = Object.fromEntries(DRILLS.map((d) => [d.id, d]));

/* ---------------- schedule ----------------
   Sessions rotate A → B → C. The phase changes the drills as the program goes on (see phaseOf in app.js). */
const PHASES = [
  { name: 'Fundamentals', about: 'Learn the right way to do it. Slow is fine.' },
  { name: 'Building', about: 'Same skills, more speed and new routes.' },
  { name: 'Game ready', about: 'Deep balls, double moves and live 1-on-1s.' }
];

const TEMPLATES = {
  A: { name: 'Offense day', headline: 'Hands, then feet.',
       focus: 'Catching, routes and carrying the ball.',
       phases: [['warmup', 'release', 'diamond', 'slant', 'handoff', 'pickup'],
                ['warmup', 'highlow', 'out', 'curl', 'tuckrun', 'pickup'],
                ['warmup', 'overshoulder', 'post', 'go', 'drop', 'pickup']] },
  B: { name: 'Defense day', headline: 'Stay low.',
       focus: 'Backpedal, mirror, and safe tackling form.',
       phases: [['warmup', 'backpedal', 'mirror', 'formtackle', 'flag', 'pickup'],
                ['warmup', 'shuttle', 'swat', 'angle', 'shuffle', 'pickup'],
                ['warmup', 'mirror', 'tip', 'getoff', 'flag', 'pickup']] },
  C: { name: 'Position day', headline: 'Play to your strengths.',
       focus: 'Each twin gets drills for the positions they’re best suited to.',
       phases: [['warmup', 'sprint', '*', 'pickup'],
                ['warmup', 'shuttle', '*', 'pickup'],
                ['warmup', 'ladder', '*', 'pickup']] }
};
const ROTATION = ['A', 'B', 'C'];

/* ---------------- route tree (receiver on the left, middle of the field to the right) ---------------- */
const ROUTE_TREE = [
  { n: 1, name: 'Flat',     pts: [[22, 80], [20, 76], [4, 74]],      depth: '1–2 yards', tip: 'Quick out to the sideline. Look for the ball right away.' },
  { n: 2, name: 'Slant',    pts: [[22, 80], [22, 72], [40, 58]],     depth: '3 steps',   tip: 'Three hard steps, plant the outside foot, cut at 45° to the middle.' },
  { n: 3, name: 'Comeback', pts: [[22, 80], [22, 44], [16, 50]],     depth: '12 yards',  tip: 'Sell deep, stop hard, come back toward the sideline.' },
  { n: 4, name: 'Curl',     pts: [[22, 80], [22, 56], [26, 61]],     depth: '8 yards',   tip: 'Sprint, stop, turn to the inside and come back to the ball.' },
  { n: 5, name: 'Out',      pts: [[22, 80], [22, 62], [4, 62]],      depth: '5 yards',   tip: 'Sink the hips and break flat to the sideline.' },
  { n: 6, name: 'In (Dig)', pts: [[22, 80], [22, 58], [52, 58]],     depth: '6 yards',   tip: 'Break flat across the middle. Catch it and turn upfield.' },
  { n: 7, name: 'Corner',   pts: [[22, 80], [22, 52], [6, 34]],      depth: '10 yards',  tip: 'Break toward the back corner of the end zone.' },
  { n: 8, name: 'Post',     pts: [[22, 80], [22, 52], [44, 30]],     depth: '10 yards',  tip: 'Break toward the goalpost in the middle.' },
  { n: 9, name: 'Go',       pts: [[22, 80], [19, 76], [19, 12]],     depth: 'Deep',      tip: 'Release outside and run straight past the defender.' }
];

/* ---------------- preset plays for pickup ----------------
   Field: 100 × 100, line of scrimmage at y = 70, offense moves up. */
const PRESET_PLAYS = [
  { name: 'Quick slant', players: [{ k: 'qb', x: 50, y: 80 }, { k: 'o', x: 22, y: 70 }, { k: 'x', x: 22, y: 60 }],
    routes: [{ p: 1, pts: [[22, 70], [22, 63], [40, 50]] }, { p: 2, pts: [[22, 60], [34, 52]] }] },
  { name: 'Out', players: [{ k: 'qb', x: 50, y: 80 }, { k: 'o', x: 24, y: 70 }, { k: 'x', x: 24, y: 58 }],
    routes: [{ p: 1, pts: [[24, 70], [24, 56], [6, 56]] }, { p: 2, pts: [[24, 58], [20, 50]] }] },
  { name: 'Curl', players: [{ k: 'qb', x: 50, y: 80 }, { k: 'o', x: 22, y: 70 }, { k: 'x', x: 22, y: 60 }],
    routes: [{ p: 1, pts: [[22, 70], [22, 48], [26, 53]] }, { p: 2, pts: [[22, 60], [22, 42]] }] },
  { name: 'Slant and go', players: [{ k: 'qb', x: 50, y: 80 }, { k: 'o', x: 22, y: 70 }, { k: 'x', x: 22, y: 60 }],
    routes: [{ p: 1, pts: [[22, 70], [22, 63], [30, 57], [30, 14]] }, { p: 2, pts: [[22, 60], [32, 54], [34, 46]] }] },
  { name: 'Post', players: [{ k: 'qb', x: 50, y: 80 }, { k: 'o', x: 22, y: 70 }, { k: 'x', x: 24, y: 54 }],
    routes: [{ p: 1, pts: [[22, 70], [22, 48], [48, 24]] }] },
  { name: 'Smash (two receivers)', players: [{ k: 'qb', x: 50, y: 80 }, { k: 'o', x: 12, y: 70 }, { k: 'o', x: 30, y: 70 }, { k: 'x', x: 14, y: 60 }],
    routes: [{ p: 1, pts: [[12, 70], [12, 62], [14, 65]] }, { p: 2, pts: [[30, 70], [30, 54], [12, 38]] }] }
];
