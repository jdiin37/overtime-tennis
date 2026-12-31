// 下載頁(itch.io)的網址。還沒有就留空,按鈕會寫「準備中」。
const DOWNLOAD_URL = '';

const $ = id => document.getElementById(id);
let english = false;

// --- 語言 ---
const texts = [...document.querySelectorAll('[data-en]')].map(node => ({ node, zh: node.textContent, en: node.dataset.en }));
function speak(on) {
  english = on;
  document.documentElement.lang = on ? 'en' : 'zh-Hant';
  for (const one of texts) one.node.textContent = on ? one.en : one.zh;
  for (const image of document.querySelectorAll('[data-en-src]')) image.src = on ? image.dataset.enSrc : image.dataset.zhSrc;
  // 預告片也換語言;看到一半換,就從同一秒接著看(兩支剪得一樣)。
  const film = $('film'), name = on ? 'trailer_en' : 'trailer_zh', at = film.currentTime, playing = !film.paused && !film.ended;
  if (!film.src.includes(name)) {
    film.poster = `img/${name}.jpg`; film.src = `video/${name}.mp4`;
    film.setAttribute('aria-label', on ? 'Trailer, 47 seconds' : '預告片,47 秒');
    if (playing) { film.currentTime = at; film.play().catch(() => {}); }
  }
  $('lang').textContent = on ? '繁體中文' : 'English';
  if (!DOWNLOAD_URL) $('download').textContent = on ? 'Download page coming soon' : '下載頁準備中';
  $('said').textContent = '';
}
$('lang').onclick = () => speak(!english);
if (DOWNLOAD_URL) $('download').href = DOWNLOAD_URL; else $('download').setAttribute('aria-disabled', 'true');
speak(!navigator.language.startsWith('zh'));

// 按「看預告片」就捲過去直接播。
$('watch').onclick = () => { $('film').play().catch(() => {}); };

// --- 換風景 ---
for (const button of document.querySelectorAll('[data-place]')) button.onclick = () => {
  $('place').src = `img/${button.dataset.place}.png`;
  for (const other of document.querySelectorAll('[data-place]')) other.setAttribute('aria-pressed', other === button);
};

// --- 試打一球:按住時球飛過來,在碰到拍子的那一刻放開 ---
const pen = $('court').getContext('2d');
const FLY = 1.0, PERFECT = .06, GOOD = .17, GROUND = 96, RACKET = { x: 92, y: 84 };
const art = {};
for (const name of ['park', 'player', 'mail']) { art[name] = new Image(); art[name].onload = () => draw(); art[name].src = `img/${name}.png`; }
// 狀態:wait 等你按、come 球飛過來、gone 打出去了、miss 沒打到
let state = 'wait', since = 0, power = 0, running = false, mails = [];
const line = () => Array.from({ length: 6 }, (_, i) => ({ x: 206 + i * 28, gone: 0 }));
mails = line();
const age = () => (performance.now() - since) / 1000;

function press() {
  if (state === 'come') return;
  if (state !== 'wait' || mails.some(one => one.gone)) mails = line();
  state = 'come'; since = performance.now(); $('hold').classList.add('down'); $('said').textContent = ''; run();
}
function release() {
  $('hold').classList.remove('down');
  if (state !== 'come') return;
  const off = age() - FLY, near = Math.abs(off);
  since = performance.now();
  if (near > GOOD) { state = 'miss'; say(off < 0 ? ['太早了,球還沒到', 'Too early'] : ['太晚了', 'Too late']); return; }
  state = 'gone'; power = near <= PERFECT ? 6 : 2;
  say(power === 6 ? ['剛好!全部打穿', 'Perfect! Straight through'] : ['打到了,再準一點', 'Close. A little sharper']);
}
const say = words => { $('said').textContent = words[english ? 1 : 0]; };

function ballAt() {
  if (state === 'come') { const t = age() / FLY; return { x: 360 - (360 - RACKET.x) * t, y: RACKET.y - 62 * Math.sin(Math.PI * Math.min(t, 1.15)) }; }
  if (state === 'gone') return { x: RACKET.x + age() * 520, y: RACKET.y + Math.min(age() * 30, 4) };
  if (state === 'miss') return { x: RACKET.x - 20 - age() * 90, y: Math.min(RACKET.y + age() * 90, 132) };
  return null;
}
function dot(x, y, size, color) { pen.fillStyle = color; pen.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size); }
function draw() {
  pen.imageSmoothingEnabled = false;
  pen.fillStyle = '#0d0d24'; pen.fillRect(0, 0, 384, 150);
  if (art.park.width) for (let x = 0; x < 384; x += art.park.width) pen.drawImage(art.park, 0, 0, art.park.width, 104, x, GROUND - 104, art.park.width, 104);
  ['#14262f', '#172d35', '#1a343b', '#1d3b40', '#204145'].forEach((color, i) => { pen.fillStyle = color; pen.fillRect(0, GROUND + i * 11, 384, 11 + (i === 4 ? 10 : 0)); });
  pen.fillStyle = '#8fa5a6'; pen.fillRect(0, 138, 384, 1);
  const ball = ballAt();
  mails.forEach((one, i) => {
    if (state === 'gone' && i < power && !one.gone && ball.x >= one.x) one.gone = performance.now();
    const part = one.gone ? (performance.now() - one.gone) / 350 : 0;
    if (part >= 1 || !art.mail.width) return;
    pen.globalAlpha = 1 - part;
    // 被打到的那一格往上彈開。
    pen.drawImage(art.mail, one.gone ? 72 : 0, 0, 24, 22, one.x - 12, Math.round(110 - 22 - part * 26), 24, 22);
    pen.globalAlpha = 1;
  });
  const pose = state === 'come' ? 1 : state === 'gone' ? (age() < .16 ? 2 : 3) : 0;
  pen.fillStyle = 'rgba(13,13,26,.4)'; pen.fillRect(48, 129, 40, 3);
  if (art.player.width) pen.drawImage(art.player, pose * 108, 0, 108, 94, 10, 42, 108, 94);
  if (state === 'come') {
    // 蓄力的那一條,剛好的地方是亮的。
    const t = Math.min(age() / (FLY + GOOD), 1), w = 60, full = FLY + GOOD;
    pen.fillStyle = '#0d0d1a'; pen.fillRect(36, 140, w + 2, 6);
    pen.fillStyle = '#e3f25c'; pen.fillRect(37 + w * (FLY - PERFECT) / full, 141, w * PERFECT * 2 / full, 4);
    pen.fillStyle = '#7fd4ff'; pen.fillRect(37, 142, w * t, 2);
  }
  if (ball) {
    if (state === 'gone') for (let i = 12; i > 0; i--) if (ball.x - i * 5 > RACKET.x) dot(ball.x - i * 5, ball.y, Math.max(8 - i / 2, 2), power === 6 ? (i < 5 ? '#fff4b8' : i < 9 ? '#ffb33d' : '#ff5a2e') : '#f4e6d8');
    dot(ball.x, ball.y, 8, '#0d0d1a'); dot(ball.x, ball.y, 6, '#e3f25c'); dot(ball.x - 1, ball.y - 1, 2, '#fff');
  }
}
function run() { if (!running) { running = true; requestAnimationFrame(step); } }
function step() {
  // 一直不放:球就過去了。
  if (state === 'come' && age() > FLY + GOOD) release();
  if ((state === 'gone' || state === 'miss') && age() > 1.3) state = 'wait';
  draw();
  if (state === 'wait') { running = false; return; }
  requestAnimationFrame(step);
}
for (const target of [$('hold'), $('court')]) {
  target.addEventListener('pointerdown', event => { if (event.button === 0) press(); });
  target.addEventListener('contextmenu', event => event.preventDefault());
}
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
$('hold').addEventListener('keydown', event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!event.repeat) press(); } });
$('hold').addEventListener('keyup', event => { if (event.key === ' ' || event.key === 'Enter') release(); });
// 沒有選到任何東西、小遊戲在畫面上時,空白鍵也能打,不然會捲頁。
const seen = () => { const box = $('court').getBoundingClientRect(); return box.top < innerHeight * .8 && box.bottom > innerHeight * .2; };
addEventListener('keydown', event => { if (event.key === ' ' && document.activeElement === document.body && seen()) { event.preventDefault(); if (!event.repeat) press(); } });
addEventListener('keyup', event => { if (event.key === ' ' && document.activeElement === document.body) release(); });

// --- 畫面捲到眼前才亮 ---
const eye = new IntersectionObserver(list => { for (const one of list) one.target.classList.toggle('on', one.isIntersecting); }, { rootMargin: '-22% 0px -22% 0px' });
for (const image of document.querySelectorAll('.lit')) eye.observe(image);

// --- 開場的花瓣:很少、很慢;不想看動畫的人就不動 ---
const sky = $('petals'), brush = sky.getContext('2d'), CELL = 4;
const petals = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), v: .012 + Math.random() * .02, sway: Math.random() * 6 }));
let top_seen = true, last = 0;
new IntersectionObserver(list => { top_seen = list[0].isIntersecting; if (top_seen && !still) requestAnimationFrame(fall); }).observe(sky);
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
function fall(now) {
  if (!top_seen) { last = 0; return; }
  const step = last ? Math.min((now - last) / 1000, .1) : 0; last = now;
  const w = Math.ceil(sky.clientWidth / CELL), h = Math.ceil(sky.clientHeight / CELL);
  if (sky.width !== w || sky.height !== h) { sky.width = w; sky.height = h; }
  brush.clearRect(0, 0, w, h);
  for (const one of petals) {
    one.y += one.v * step; one.x += (Math.sin(now / 1400 + one.sway) * .006 - .006) * step;
    if (one.y > 1) { one.y = 0; one.x = Math.random(); }
    if (one.x < 0) one.x = 1;
    brush.fillStyle = one.sway > 3 ? '#a8658c' : '#74486f';
    brush.fillRect(Math.floor(one.x * w), Math.floor(one.y * h), 1, 1);
  }
  if (!still) requestAnimationFrame(fall);
}
requestAnimationFrame(fall);
