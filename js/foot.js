// Happy Feet: a reflexology chart of the sole of a foot. Press and drag (thumb-walk) across it:
// warm candlelight builds where you press, and the zone under your thumb lights up with its name.
// Light all seven zones for the payoff. Also works with your real thumb on camera.

const canvas = document.getElementById('foot');                      // the chart
const ctx = canvas.getContext('2d');                                 // its pen
const hint = document.getElementById('hint');                        // the line that says what to do
const autoBtn = document.getElementById('auto');                     // "Work it for me"
const handBtn = document.getElementById('hand-on');                  // "Use my thumb"
const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // people who asked for less motion
const chips = Object.fromEntries([...document.querySelectorAll('.zones li')].map(li => [li.dataset.zone, li])); // the zone list

// The foot lives in a 400 x 820 drawing (a right sole seen from below: big toe on the left, arch on the left edge).
const ZONES = { head: 'Head', neck: 'Neck & shoulders', chest: 'Chest', spine: 'Spine', middle: 'Middle', lower: 'Lower back', heel: 'Hips & heel' }; // names
const TOES = [[110, 128, 52], [200, 118, 33], [262, 128, 29], [314, 150, 25], [354, 180, 21]]; // toe centers and sizes, big toe first
let W = 0, H = 0, dpr = 1, s = 1, ox = 0, oy = 0, sole = null;      // canvas size, scale and offset, the sole outline
const warmth = [];                                                   // presses: {x, y, a} in drawing units, fading over time
const pressed = {};                                                  // how much each zone has been worked
let done = false, pointer = null, pressing = false, lastZone = null, labelAt = 0; // state

function size() {                                                    // fit to the canvas
  const r = canvas.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2); // CSS size, sharpness
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); // pixels
  s = Math.min(W / 440, H / 840); ox = (W - 400 * s) / 2; oy = Math.min((H - 820 * s) / 2, 10) - 50 * s; // centered across, near the top so the toes show first // scale the foot to fit, centered
  sole = new Path2D();                                               // the sole, in canvas pixels
  const P = (x, y) => [ox + x * s, oy + y * s];                      // drawing units to pixels
  const m = (x, y) => sole.moveTo(...P(x, y)), c = (a, b, d, e, f, g) => sole.bezierCurveTo(...P(a, b), ...P(d, e), ...P(f, g)); // shorthands
  m(200, 805); c(140, 805, 112, 760, 112, 690); c(112, 620, 158, 560, 152, 480); c(146, 400, 78, 330, 66, 250); // heel, up the curved inner arch to the ball
  c(60, 200, 80, 165, 120, 160); c(180, 150, 290, 160, 340, 190);   // round the ball, under the toes
  c(372, 210, 372, 250, 362, 280); c(350, 360, 332, 440, 322, 530); c(314, 610, 308, 690, 290, 745); c(272, 790, 245, 805, 200, 805); // down the outer edge, round the narrower heel
}
function innerEdge(y) {                                              // the inner edge of the sole at height y (follows the arch)
  const pts = [[210, 70], [330, 90], [480, 150], [600, 125], [690, 112]]; // height, edge
  for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) { const [y0, x0] = pts[i - 1], [y1, x1] = pts[i]; return x0 + (x1 - x0) * (y - y0) / (y1 - y0); } // straight between points
  return 112;
}
const toPx = (x, y) => [ox + x * s, oy + y * s];                      // drawing units to canvas pixels
const toUnits = (x, y) => [(x - ox) / s, (y - oy) / s];               // canvas pixels to drawing units

function zoneAt(x, y) {                                              // which zone a point (drawing units) is in, or null
  for (const [tx, ty, tr] of TOES) if ((x - tx) ** 2 + (y - ty) ** 2 < tr * tr) return 'head'; // a toe: head
  const [px, py] = toPx(x, y); ctx.setTransform(1, 0, 0, 1, 0, 0);   // isPointInPath works in raw pixels
  if (!ctx.isPointInPath(sole, px, py)) return null;                 // off the foot
  if (y > 210 && y < 690 && x < innerEdge(y) + 30) return 'spine';  // a strip along the inner edge
  if (y < 222) return 'neck';                                        // just under the toes
  if (y < 340) return 'chest';                                       // the ball of the foot
  if (y < 470) return 'middle';                                      // the upper arch
  if (y < 600) return 'lower';                                       // the lower arch
  return 'heel';                                                     // the heel
}

// ---------- pressing ----------
function press(ux, uy, amount) {                                     // warm a spot and count it for its zone
  const z = zoneAt(ux, uy); if (!z) return;                          // only on the foot
  warmth.push({ x: ux, y: uy, a: Math.min(1, amount) });             // a new warm spot
  if (warmth.length > 420) warmth.shift();                           // keep it light
  pressed[z] = (pressed[z] || 0) + amount;                           // work that zone
  if (pressed[z] > 2.2 && !chips[z].classList.contains('on')) chips[z].classList.add('on'); // zone done: tick it off
  if (z !== lastZone) { lastZone = z; labelAt = performance.now(); } // show its name
  if (!done && Object.keys(ZONES).every(k => (pressed[k] || 0) > 2.2)) { done = true; hint.textContent = 'Every zone, done. Now picture an hour of that, real hands, warm room.'; } // the payoff
  else if (!done && hint.textContent !== `${ZONES[z]}. Keep going.`) hint.textContent = `${ZONES[z]}. Keep going.`;     // where you are
}
function pointerUnits(e) { const r = canvas.getBoundingClientRect(); return toUnits(e.clientX - r.left, e.clientY - r.top); } // event to drawing units
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pressing = true; pointer = pointerUnits(e); press(...pointer, .5); }); // thumb down
canvas.addEventListener('pointermove', e => { pointer = pointerUnits(e); if (pressing) press(...pointer, .22); }); // thumb-walking
canvas.addEventListener('pointerup', () => { pressing = false; });   // thumb up
canvas.addEventListener('pointerleave', () => { if (!pressing) pointer = null; }); // left the chart

// ---------- "Work it for me": a thumb-walk through every zone ----------
const PATH = [[110, 128], [200, 118], [262, 128], [314, 150], [354, 180], [320, 210], [200, 200], [110, 205], [150, 260], [250, 280], [320, 300], [250, 330], [190, 400], [260, 420], [300, 470], [200, 520], [270, 560], [140, 610], [165, 520], [140, 420], [95, 320], [200, 640], [260, 700], [200, 760], [150, 720]]; // a route over the sole
let walk = null;                                                     // the auto thumb, when running
autoBtn.addEventListener('click', () => { walk = { i: 0, t: 0 }; }); // start it
function runWalk(dt) {                                               // move the auto thumb one frame
  if (!walk) return;
  walk.t += dt * (still ? 20 : 3.2);                                 // speed along the route
  while (walk.t >= 1) { walk.t -= 1; walk.i++; if (walk.i >= PATH.length - 1) { walk = null; pointer = null; return; } } // next leg, or done
  const [ax, ay] = PATH[walk.i], [bx, by] = PATH[walk.i + 1];        // this leg
  pointer = [ax + (bx - ax) * walk.t, ay + (by - ay) * walk.t];      // where the thumb is
  press(...pointer, .3);                                             // press as it goes
}

// ---------- drawing ----------
function draw(t) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); // fresh
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.scale(dpr, dpr);           // CSS pixels
  ctx.fillStyle = '#e4dfd7'; ctx.strokeStyle = 'rgba(27,31,58,.55)'; ctx.lineWidth = 2; // river-stone pale, ink outline
  for (const [tx, ty, tr] of TOES) { const [x, y] = toPx(tx, ty); ctx.beginPath(); ctx.ellipse(x, y, tr * s, tr * s * 1.12, 0, 0, 7); ctx.fill(); ctx.stroke(); } // the toes first, so the sole covers where they join
  ctx.fill(sole);                                                    // the sole on top
  ctx.save(); ctx.clip(sole);                                        // zone lines stay inside the sole
  ctx.strokeStyle = 'rgba(27,31,58,.22)'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 5]); // faint dashed chart lines
  for (const y of [222, 340, 470, 600]) { const [a, b] = toPx(40, y), [c] = toPx(380, y); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, b); ctx.stroke(); } // bands across
  ctx.beginPath(); for (let y = 210; y <= 690; y += 10) { const [x, yy] = toPx(innerEdge(y) + 30, y); y === 210 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke(); // the spine strip
  ctx.setLineDash([]);
  ctx.globalCompositeOperation = 'source-atop';                      // warmth only paints on the foot
  for (const w of warmth) {                                          // every warm spot, fading
    const [x, y] = toPx(w.x, w.y), r = 46 * s;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);            // a soft glow
    g.addColorStop(0, `rgba(244,140,60,${.32 * w.a})`); g.addColorStop(1, 'rgba(244,140,60,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    w.a *= still ? .999 : .996;                                      // cools down slowly
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.restore();       // back to normal
  for (let i = warmth.length - 1; i >= 0; i--) if (warmth[i].a < .03) warmth.splice(i, 1); // forget cold spots
  ctx.strokeStyle = 'rgba(27,31,58,.55)'; ctx.lineWidth = 2; ctx.stroke(sole); // the sole's outline
  for (const [k] of Object.entries(ZONES)) if ((pressed[k] || 0) > 2.2 && k === 'head') { for (const [tx, ty, tr] of TOES) { const [x, y] = toPx(tx, ty); ctx.fillStyle = 'rgba(244,162,89,.35)'; ctx.beginPath(); ctx.ellipse(x, y, tr * s, tr * s * 1.12, 0, 0, 7); ctx.fill(); } } // worked toes glow
  if (pointer) {                                                     // the thumb
    const [x, y] = toPx(...pointer);
    ctx.fillStyle = pressing || walk ? 'rgba(244,162,89,.55)' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(x, y, 18 * Math.max(s, .7), 0, 7); ctx.fill(); // a thumb-sized dot
  }
  if (lastZone && performance.now() - labelAt < 1600) {              // the zone's name, for a moment
    const a = Math.min(1, (1600 - (performance.now() - labelAt)) / 400); // fades out at the end
    const [x, y] = pointer ? toPx(...pointer) : [W / 2, H / 2];
    ctx.font = `700 ${Math.round(Math.max(16, 22 * s))}px "Bricolage Grotesque", sans-serif`; ctx.textAlign = 'center';
    const text = ZONES[lastZone], w = ctx.measureText(text).width + 22;
    ctx.globalAlpha = a; ctx.fillStyle = '#1b1f3a'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 62, w, 34, 17); ctx.fill(); // a label above the thumb
    ctx.fillStyle = '#f4a259'; ctx.fillText(text, x, y - 39); ctx.globalAlpha = 1;
  }
}

// ---------- thumb tracking ----------
let landmarker = null, camOn = false;                                // hand model and camera state
handBtn.addEventListener('click', async () => {                      // "Use my thumb"
  if (camOn) { stopCam(); return; }                                  // pressing again turns it off
  handBtn.textContent = 'Starting camera…';                          // working on it
  try {
    const video = document.getElementById('cam');                    // hidden video
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } }); // front camera
    await video.play();                                              // start the feed
    if (!landmarker) {                                               // load the hand model once
      const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'); // MediaPipe
      const files = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'); // its engine
      landmarker = await vision.HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 1 }); // one hand
    }
    camOn = true; handBtn.textContent = 'Turn camera off'; // on
    hint.textContent = 'Give a thumbs-up and move it over the foot.'; // new instruction
    watch(video);                                                    // start watching
  } catch (err) { handBtn.textContent = 'Camera unavailable'; hint.textContent = 'No camera here. The mouse, a finger or the buttons all work.'; }      // no camera or no permission
});
function watch(video) {                                              // follow the thumb tip
  if (!camOn) return;
  const res = landmarker.detectForVideo(video, performance.now());   // find the hand
  const h = res.landmarks && res.landmarks[0];                       // first hand
  if (h) { pointer = toUnits((1 - h[4].x) * W, h[4].y * H); pressing = true; press(...pointer, .18); } // thumb tip, mirrored; it presses as it moves
  else { pressing = false; }                                         // no hand
  requestAnimationFrame(() => watch(video));                         // next frame
}
function stopCam() {                                                 // camera off
  camOn = false; pressing = false; pointer = null; const v = document.getElementById('cam');
  if (v.srcObject) v.srcObject.getTracks().forEach(t => t.stop());   // release the camera
  v.srcObject = null; handBtn.textContent = 'Use my thumb'; // back to start
}

// ---------- loop ----------
let last = performance.now();                                        // frame timing
function frame(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; runWalk(dt); draw(t); requestAnimationFrame(frame); } // one frame
size(); addEventListener('resize', () => { if (canvas.getBoundingClientRect().width !== W) size(); }); // fit, refit when the width changes
requestAnimationFrame(frame);                                        // go

// ---------- open now, and today's row ----------
(function openState() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })); // spa time
  const d = now.getDay(), m = now.getHours() * 60 + now.getMinutes(); // weekday, minutes since midnight
  const badge = document.getElementById('open-badge');
  if (d !== 2 && m >= 600 && m < 1260) { badge.classList.add('is-open'); badge.textContent = 'Open until 9 PM'; } else badge.textContent = d === 2 ? 'Closed Tuesdays' : 'Closed now'; // 10 to 9, closed Tuesdays
  document.querySelectorAll('.week tr').forEach(r => { if (r.dataset.days === String(d)) r.classList.add('is-today'); }); // today
})();
