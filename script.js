/* ---------- Change these to make the card your own ---------- */
const GIFTS = [
  "Good news you weren't expecting, very soon",
  "Good health for you and everyone you love",
  "A big laugh that makes your stomach hurt",
  "The courage to start the thing you keep dreaming about",
  "Friends who show up, with snacks",
  "A new year kinder than the last one",
];
const TREE_WISHES = [
  "May someone you miss send you a message today.",
  "May your hard work finally pay off.",
  "May you sleep well and wake up happy.",
  "May you find money in an old jacket.",
  "May your family always have a full table.",
  "May the best day of your life still be ahead.",
];

const $ = id => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const COLORS = ["#e02b3c", "#f5c451", "#4fb3d9", "#fff3de", "#f07f3c"];

/* ---------- A card for one person ----------
   Everything lives after the # in the link, so it is never sent to the web server:
   #card=<names and wishes>&pic=<small photo, optional> */
const LINK_MAX = 3900;                 // Telegram cuts messages at 4096 characters
const PIC = /^[wj][\w-]+$/;            // w = webp, j = jpeg, then base64url
const pack = bytes => btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const plain64 = t => t.replace(/-/g, "+").replace(/_/g, "/");
const picURL = p => `data:image/${p[0] === "w" ? "webp" : "jpeg"};base64,${plain64(p.slice(1))}`;

const inLink = new URLSearchParams(location.hash.slice(1));
let card = {};
try {
  const raw = atob(plain64(inLink.get("card") || ""));
  card = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0)))) || {};
} catch { /* no card in the link, or it was cut off: show the normal page */ }
const clip = (key, max) => String(card[key] || "").trim().slice(0, max);
const to = clip("to", 30), by = clip("from", 30), msg = clip("msg", 240);
if (to) {
  document.title = `Merry Christmas, ${to}!`;
  $("dear").textContent = `Dear ${to},`; $("dear").hidden = false;
  if (msg) $("greeting").textContent = msg;
  if (by) { $("from").textContent = `With love, ${by}`; $("from").hidden = false; }
  $("gift-title").textContent = `Six presents, all for ${to}`;
  clip("gifts", 480).split("\n").map(t => t.trim()).filter(Boolean).slice(0, GIFTS.length)
    .forEach((t, i) => { GIFTS[i] = t.slice(0, 80); });   // their own presents first, ours fill the rest
  const pic = inLink.get("pic") || "";
  if (PIC.test(pic)) {
    const img = $("their-pic");
    const show = on => { $("their-photo").hidden = !on; $("photos").classList.toggle("pair", on); };
    img.onerror = () => show(false);
    img.alt = `Photo of ${to}`; img.src = picURL(pic); show(true);
  }
  $("maker").hidden = true;            // the person receiving it just enjoys the card
}
addEventListener("hashchange", () => { if (location.hash.includes("card=")) location.reload(); });
$("go").onclick = e => { e.preventDefault(); $("presents").scrollIntoView(); };   // keeps the card's link intact

let photo = null;                      // the chosen picture, only ever held in this browser
const SHAPE = 914 / 1000;               // same shape as the photo in the site
function framed(width) {
  const c = document.createElement("canvas"), w = Math.min(photo.width, photo.height / SHAPE), h = w * SHAPE;
  c.width = width; c.height = Math.round(width * SHAPE);
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(photo, (photo.width - w) / 2, (photo.height - h) * .35, w, h, 0, 0, c.width, c.height);
  return c;
}
/* Browsers wrap webp in a colour profile we don't need; keeping only the picture saves room. */
function bare(bytes) {
  const v = new DataView(bytes.buffer), tag = i => String.fromCharCode(...bytes.subarray(i, i + 4));
  for (let i = 12; i + 8 <= bytes.length;) {
    const size = v.getUint32(i + 4, true), end = i + 8 + size + (size & 1);
    if (tag(i) === "VP8 ") {
      const out = new Uint8Array(12 + end - i);
      out.set(bytes.subarray(0, 12)); out.set(bytes.subarray(i, end), 12);
      new DataView(out.buffer).setUint32(4, out.length - 8, true);
      return out;
    }
    i = end;
  }
  return bytes;
}
/* Best quality that still fits in `room` characters, or "" if nothing does. */
async function shrink(room) {
  for (const size of [320, 280, 240, 208, 180, 156, 132, 108, 84]) {
    const c = framed(size);
    for (const quality of [.7, .5, .35, .2]) {
      const make = type => new Promise(done => c.toBlob(done, type, quality));
      let blob = await make("image/webp");
      if (blob?.type !== "image/webp") blob = await make("image/jpeg");   // Safari can't write webp
      if (!blob) continue;
      let bytes = new Uint8Array(await blob.arrayBuffer());
      const webp = blob.type === "image/webp";
      if (webp) bytes = bare(bytes);
      if (bytes.length * 4 / 3 + 2 < room) return (webp ? "w" : "j") + pack(bytes);
    }
  }
  return "";
}

let edits = 0;
$("card").onsubmit = async e => {
  e.preventDefault();
  const name = $("to").value.trim(), wish = $("msg").value.trim();
  if (!name || !wish) { $("ready").hidden = true; (name ? $("msg") : $("to")).focus(); return; }
  const data = { to: name, msg: wish };
  if ($("by").value.trim()) data.from = $("by").value.trim();
  if ($("own").value.trim()) data.gifts = $("own").value.trim();
  let url = location.href.split("#")[0] + "#card=" + pack(new TextEncoder().encode(JSON.stringify(data)));
  const version = edits, wanted = !!photo;
  const pic = wanted ? await shrink(LINK_MAX - url.length - 5) : "";
  if (version !== edits) return;       // something changed while the photo was shrinking
  if (pic) url += "&pic=" + pic;
  $("link").value = url; $("preview").href = url; $("ready").hidden = false;
  $("status").textContent = wanted && !pic
    ? "The photo didn't fit, so it was left out. Shorten your wishes and try again."
    : location.protocol === "file:"
      ? "This link only works on your computer until the site is online."
      : `${name}'s card is ready to send!`;
  burst($("ready")); chime();
};
function live() {
  $("live-to").textContent = `Dear ${$("to").value.trim() || "…"},`;
  $("live-msg").textContent = $("msg").value.trim() || "Your wish appears here as you type.";
  $("live-by").textContent = $("by").value.trim() && `With love, ${$("by").value.trim()}`;
}
function changed() { edits++; live(); $("ready").hidden = true; }   // never copy a link with old words
$("card").oninput = changed;
live();

function showPhoto() {
  changed();
  $("live-pic").hidden = $("pic-clear").hidden = !photo;
  if (photo) $("live-pic").src = framed(300).toDataURL("image/jpeg", .8);
}
let picks = 0;
$("pic").onchange = async () => {
  const file = $("pic").files[0], pick = ++picks;
  $("pic-error").textContent = "";
  let next = null;
  if (file) try { next = await createImageBitmap(file); }
  catch { if (pick === picks) { $("pic-error").textContent = "That picture couldn't be opened. Try a JPG or PNG."; $("pic").value = ""; } }
  if (pick === picks) { photo = next; showPhoto(); }
};
$("pic-clear").onclick = () => { picks++; photo = null; $("pic").value = ""; showPhoto(); $("pic").focus(); };
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText($("link").value); $("status").textContent = "Copied! Paste it in a message to them."; }
  catch { $("link").select(); $("status").textContent = "Press Ctrl+C to copy the selected link."; }
};

/* ---------- Knitted hero ---------- */
const FONT = {
  M:["#...#","##.##","#.#.#","#.#.#","#...#","#...#","#...#"],
  E:["#####","#....","#....","####.","#....","#....","#####"],
  R:["####.","#...#","#...#","####.","#.#..","#..#.","#...#"],
  Y:["#...#","#...#",".#.#.","..#..","..#..","..#..","..#.."],
  C:[".####","#....","#....","#....","#....","#....",".####"],
  H:["#...#","#...#","#...#","#####","#...#","#...#","#...#"],
  I:["###",".#.",".#.",".#.",".#.",".#.","###"],
  S:[".####","#....","#....",".###.","....#","....#","####."],
  T:["#####","..#..","..#..","..#..","..#..","..#..","..#.."],
  A:[".###.","#...#","#...#","#####","#...#","#...#","#...#"],
  " ":["...","...","...","...","...","...","..."],
};
const DEER = [
  ".......#.#.#.#", ".......#.#.#.#", "........##.##.", ".........#.#..",
  ".........####.", "#........#####", ".#.......###..", ".###########..",
  ".###########..", ".###########..", ".##.......##..", ".#.#......#.#.",
  ".#.#......#.#.", ".#.#......#.#."];
const FLAKE = [
  ".....#.....", ".#..###..#.", "..#..#..#..", "...#.#.#...", ".#..###..#.", "###########",
  ".#..###..#.", "...#.#.#...", "..#..#..#..", ".#..###..#.", ".....#....."];
const mirror = art => art.map(r => [...r].reverse().join(""));
const word = text => FONT.A.map((_, y) => [...text].map(ch => FONT[ch][y]).join("."));

function stitchTile(color, w, h, dpr) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * 1.45 * dpr);
  const g = c.getContext("2d");
  g.scale(c.width / w, dpr);
  const arm = (x0, x1, shade) => {
    g.beginPath();
    g.moveTo(x0, 0); g.lineTo(x1, h * .5); g.lineTo(x1, h * 1.38); g.lineTo(x0, h * .88); g.closePath();
    g.fillStyle = color; g.fill();
    g.fillStyle = shade; g.fill();
  };
  arm(w * .05, w * .48, "rgba(255,255,255,.07)");
  arm(w * .95, w * .52, "rgba(0,0,0,.09)");
  return c;
}

let knitRun = 0, firstKnit = true;
function knit() {
  const hero = $("hero"), canvas = $("knit"), W = hero.clientWidth;
  const narrow = W < 760;
  const lines = narrow ? ["MERRY", "CHRISTMAS"] : ["MERRY CHRISTMAS"];
  const cols = narrow ? 58 : Math.max(98, Math.round(W / 12.5));
  const w = W / cols, h = w * .86;
  const textTop = 9, titleRows = textTop + lines.length * 10 + 3;
  hero.style.setProperty("--title-h", titleRows * h + "px");
  hero.style.setProperty("--rib-h", 7 * h + "px");

  const H = hero.clientHeight, rows = Math.ceil(H / h), dpr = Math.min(devicePixelRatio || 1, 2);
  const grid = Array.from({ length: rows }, () => Array(cols).fill(0));
  const put = (art, x, y, color) => art.forEach((line, r) => [...line].forEach((ch, c) => {
    if (ch === "#" && grid[y + r] && x + c >= 0 && x + c < cols) grid[y + r][x + c] = color;
  }));
  const zigzag = (y, color) => {
    for (let c = 0; c < cols; c++) {
      const step = Math.abs((c % 6) - 3);
      if (grid[y + step]) grid[y + step][c] = color;
    }
  };
  zigzag(2, 2);
  lines.forEach((t, i) => { const a = word(t); put(a, Math.round((cols - a[0].length) / 2), textTop + i * 10, 1); });

  const p = $("photo"), left = Math.floor(p.offsetLeft / w);
  if (left > 18) {
    const mid = Math.round((p.offsetTop + p.offsetHeight / 2) / h);
    const x = Math.round((left - 14) / 2);
    put(DEER, x, mid - 7, 1); put(mirror(DEER), cols - x - 14, mid - 7, 1);
    const fx = Math.round((left - 11) / 2);
    [mid + 13].forEach(y => { put(FLAKE, fx, y, 2); put(FLAKE, cols - fx - 11, y, 2); });
  }
  const ribTop = rows - 7;
  for (let r = ribTop; r < rows; r++) for (let c = 0; c < cols; c++) grid[r][c] = c % 4 < 2 ? 4 : 3;

  canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext("2d");
  g.scale(dpr, dpr);
  g.fillStyle = "#7f0d1b"; g.fillRect(0, 0, W, H);
  const tiles = ["#ab1728", "#fff3de", "#f5c451", "#8d1020", "#b81b2d"].map(c => stitchTile(c, w, h, dpr));
  const stitch = (r, c, color) => g.drawImage(tiles[color], c * w, r * h - h * .5, w, h * 1.45);
  const animate = firstKnit && !calm;
  firstKnit = false;
  for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) {
    const v = grid[r] ? grid[r][c] : 3;
    stitch(r, c, animate && (v === 1 || v === 2) ? 0 : v);
  }
  const run = ++knitRun;
  if (!animate) return;
  const todo = [];
  grid.forEach((line, r) => {
    const row = [];
    line.forEach((v, c) => { if (v === 1 || v === 2) row.push([r, c, v]); });
    todo.push(...(r % 2 ? row.reverse() : row));   // back and forth, like real knitting
  });
  const start = performance.now(); let done = 0;
  (function step(now) {
    if (run !== knitRun) return;
    const goal = Math.min(todo.length, Math.ceil(todo.length * Math.max(0, now - start) / 1800));
    while (done < goal) stitch(...todo[done++]);
    if (done < todo.length) requestAnimationFrame(step);
  })(start);
}
let lastSize = "";
new ResizeObserver(() => {
  const size = $("hero").clientWidth + "x" + $("hero").clientHeight;
  if (size === lastSize) return;
  knit();
  lastSize = $("hero").clientWidth + "x" + $("hero").clientHeight;
}).observe($("hero"));

/* ---------- String lights around the photo ---------- */
const N = 9;
document.querySelectorAll(".bulbs").forEach(string => {
for (let side = 0; side < 4; side++) for (let i = 0; i < N; i++) {
  const t = (i / N) * 100, b = document.createElement("i");
  const [x, y] = [[t, 0], [100, t], [100 - t, 100], [0, 100 - t]][side];
  b.style.cssText = `left:${x}%;top:${y}%;--c:${["#ff4d5e", "#ffd15c", "#46c98b", "#62c6f2"][(side * N + i) % 4]};--d:-${(i % 4) * .4}s`;
  string.append(b);
}
});

/* ---------- Snow ---------- */
const sky = $("snow"), sg = sky.getContext("2d");
let flakes = [], storm = 0;
function sizeSky() { sky.width = innerWidth; sky.height = innerHeight; }
const flake = y => ({ x: Math.random() * innerWidth, y, r: 1 + Math.random() * 3, v: .5 + Math.random() * 1.3, p: Math.random() * 6 });
sizeSky(); addEventListener("resize", sizeSky);
if (!calm) {
  flakes = Array.from({ length: Math.min(90, innerWidth / 12) }, () => flake(Math.random() * innerHeight));
  const base = flakes.length;
  let last = performance.now();
  requestAnimationFrame(function fall(now) {
    const dt = Math.min(3, (now - last) / 16.7); last = now;
    sg.clearRect(0, 0, sky.width, sky.height);
    if (now < storm && flakes.length < 500) for (let i = 0; i < 6; i++) flakes.push(flake(-10));
    const speed = now < storm ? 2.6 : 1;
    sg.fillStyle = "#fff"; sg.strokeStyle = "#b9c9d466"; sg.beginPath();
    flakes = flakes.filter(f => {
      f.y += f.v * speed * dt; f.x += Math.sin(now / 900 + f.p) * .5 * dt;
      if (f.y > sky.height + 5) { if (flakes.length > base && now > storm && Math.random() < .8) return false; Object.assign(f, flake(-5)); }
      sg.moveTo(f.x + f.r, f.y); sg.arc(f.x, f.y, f.r, 0, 7);
      return true;
    });
    sg.fill(); sg.stroke();
    requestAnimationFrame(fall);
  });
}
$("blizzard").onclick = e => {
  storm = performance.now() + 6000; chime();
  if (calm) burst(e.currentTarget);
};

/* ---------- Confetti ---------- */
function burst(el) {
  if (calm) return;
  const b = el.getBoundingClientRect();
  for (let i = 0; i < 26; i++) {
    const d = document.createElement("div"); d.className = "bit";
    d.style.cssText = `left:${b.left + b.width / 2}px;top:${b.top + b.height / 2}px;background:${COLORS[i % 5]}`;
    document.body.append(d);
    const x = (Math.random() - .5) * 340, y = -80 - Math.random() * 190;
    d.animate([{ transform: "none" }, { transform: `translate(${x}px,${y}px) rotate(300deg)`, offset: .4, easing: "ease-in" },
      { transform: `translate(${x * 1.3}px,${y + 420}px) rotate(800deg)`, opacity: 0 }],
      { duration: 1300 + Math.random() * 700, easing: "ease-out" }).onfinish = () => d.remove();
  }
}

/* ---------- Presents ---------- */
const DOTS = "radial-gradient(#fff5 18%,transparent 20%) 0 0/26px 26px";
const STRIPES = "repeating-linear-gradient(45deg,#fff3 0 10px,transparent 10px 26px)";
const CHECKS = "repeating-linear-gradient(#0002 0 14px,transparent 14px 28px),repeating-linear-gradient(90deg,#0002 0 14px,transparent 14px 28px)";
const WRAPS = [["#c21d30", "#f5c451", DOTS], ["#1f7a4d", "#e8394a", STRIPES], ["#eeb33b", "#a91424", CHECKS],
  ["#1c6f8c", "#f5c451", STRIPES], ["#e0632b", "#0d3526", DOTS], ["#a91424", "#1f7a4d", CHECKS]];
let opened = 0;
GIFTS.forEach((text, i) => {
  const [c, r, wrap] = WRAPS[i % WRAPS.length];
  const g = document.createElement("button");
  g.type = "button"; g.className = "gift"; g.setAttribute("aria-label", `Open present ${i + 1}`);
  g.style.setProperty("--c", c); g.style.setProperty("--r", r); g.style.setProperty("--wrap", wrap);
  g.innerHTML = '<span class="note"></span><span class="box"></span><span class="lid"><span class="bow"></span></span>';
  g.firstChild.textContent = text;
  g.onclick = () => {
    if (g.classList.contains("open")) return;
    g.classList.add("open"); g.setAttribute("aria-label", text);
    opened++; burst(g); chime();
    const left = GIFTS.length - opened;
    $("count").textContent = left ? `${text}. ${left} more to open!` : "All open! Every one of them is yours to keep.";
  };
  $("gifts").append(g);
});

/* ---------- Wishing tree ---------- */
const SPOTS = [[50,23],[41,36],[60,35],[50,43],[34,56],[66,55],[50,60],[25,62.5],[75,62],[42,69],[59,71],[31,75],[70,77],[18,82],[83,82],[50,83],[37,86],[62,88]];
const KEY = "christmas-wishes", ROOM = SPOTS.length - TREE_WISHES.length;
let mine = [];
try { mine = (JSON.parse(localStorage.getItem(KEY)) || []).slice(-ROOM); } catch { /* storage unavailable */ }
// Built-in wishes are spread over the tree; yours fill the gaps.
const builtIn = [0, 2, 4, 8, 11, 15], free = SPOTS.map((_, i) => i).filter(i => !builtIn.includes(i));

function read(el, text) {
  document.querySelectorAll(".orn.on").forEach(o => o.classList.remove("on"));
  el.classList.add("on"); $("reading").textContent = text;
}
function hang(text, spot, label) {
  $("tree").querySelector(`[data-spot="${spot}"]`)?.remove();
  const o = document.createElement("button");
  o.type = "button"; o.className = "orn"; o.dataset.spot = spot; o.setAttribute("aria-label", label);
  o.style.cssText = `left:${SPOTS[spot][0]}%;top:${SPOTS[spot][1]}%;--c:${COLORS[spot % 5]}`;
  o.onclick = () => { read(o, text); chime(); };
  $("tree").append(o);
  return o;
}
TREE_WISHES.forEach((t, i) => hang(t, builtIn[i], `Read wish ${i + 1}`));
mine.forEach((t, i) => hang(t, free[i], "Read your wish"));
let next = mine.length % ROOM;
$("form").onsubmit = e => {
  e.preventDefault();
  const text = $("wish").value.trim();
  if (!text) return;
  mine[next] = text;
  const o = hang(text, free[next], "Read your wish");
  next = (next + 1) % ROOM;          // when the tree is full, the oldest wish makes room
  try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch { /* still shown, just not saved */ }
  o.classList.add("new"); read(o, `${text} (May it come true!)`);
  $("wish").value = ""; burst(o); chime();
};

/* ---------- Bells: everything is synthesised, no audio files ---------- */
let audio;
function bell(freq, when, vol = .12, len = 1) {
  [[1, 1], [2.76, .3], [5.4, .12]].forEach(([m, v]) => {
    const o = audio.createOscillator(), a = audio.createGain();
    o.frequency.value = freq * m;
    a.gain.setValueAtTime(vol * v, when);
    a.gain.exponentialRampToValueAtTime(.0001, when + len / Math.sqrt(m));
    o.connect(a).connect(audio.destination); o.start(when); o.stop(when + len);
  });
}
function wake() { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (!document.hidden) audio.resume(); }
function chime() { wake(); [784, 988, 1175, 1568].forEach((f, i) => bell(f, audio.currentTime + i * .07, .05)); }

const C = 523.25, D = 587.33, E = 659.25, F = 698.46, G = 783.99;
const start = [[E,1],[E,1],[E,2],[E,1],[E,1],[E,2],[E,1],[G,1],[C,1.5],[D,.5],[E,4],[F,1],[F,1],[F,1.5],[F,.5],[F,1],[E,1],[E,1],[E,.5],[E,.5]];
const TUNE = [...start, [E,1],[D,1],[D,1],[E,1],[D,2],[G,2], ...start, [G,1],[G,1],[F,1],[D,1],[C,4]];
let timer, at = 0, due = 0;
function play() {
  while (due < audio.currentTime + .3) {
    const [f, beats] = TUNE[at];
    bell(f, due, .1, 1.1); if (beats >= 1) bell(f / 2, due, .04, .8);
    due += beats * .3; at = (at + 1) % TUNE.length;
  }
}
$("music").onclick = () => {
  const on = !timer;
  if (on) { wake(); at = 0; due = audio.currentTime + .1; play(); timer = setInterval(play, 100); }
  else { clearInterval(timer); timer = 0; }
  $("music").textContent = on ? "Stop music" : "Play music";
};
document.addEventListener("visibilitychange", () => { if (audio) document.hidden ? audio.suspend() : audio.resume(); });
