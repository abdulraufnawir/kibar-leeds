// Use the illustration's native coordinates so the effects follow its responsive crop.
const canvas = document.querySelector('.skyline');
const context = canvas.getContext('2d');
const city = canvas.parentElement.querySelector('img');
const toggle = document.getElementById('motion-toggle');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const { sin, cos, PI } = Math;
let visible = false;
let paused = reduced.matches;
let flightStart;
let flightEnd;
let elapsed = 0;
let last = 0;
let frame;
let depthScene;

function resize() {
  const width = canvas.parentElement.clientWidth;
  const height = canvas.parentElement.clientHeight;
  const ratio = Math.min(devicePixelRatio, 1.6);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  const style = getComputedStyle(city);
  const [px, py] = style.objectPosition.split(' ').map(value => parseFloat(value) / 100);
  let sx = city.width / 1962;
  let sy = city.height / 802;
  if (style.objectFit === 'cover') sx = sy = Math.max(sx, sy);
  const left = city.offsetLeft + (city.width - sx * 1962) * px;
  const top = city.offsetTop + (city.height - sy * 802) * py;
  context.setTransform(sx * ratio, 0, 0, sy * ratio, left * ratio, top * ratio);
  depthScene?.resize(width,height,left,top,sx,sy);
  // Keep the flight in visible sky, clear of the headline and clock tower.
  const stacked = matchMedia('(max-width:780px)').matches;
  flightStart = Math.max(705, (width * (stacked ? .04 : .44) - left) / sx);
  flightEnd = Math.min(1550, (width * .97 - left) / sx);
  paint(elapsed);
}

// Feather a small patch of neighbouring sky behind the moving flock.
const sky = document.createElement('canvas');
sky.width = 180;
sky.height = 124;
const patch = sky.getContext('2d');
function prepareSky() {
  patch.drawImage(city, 520, 248, 180, 124, 0, 0, 180, 124);
  patch.globalCompositeOperation = 'destination-in';
  patch.scale(1, .69);
  const mask = patch.createRadialGradient(90, 90, 62, 90, 90, 90);
  mask.addColorStop(0, 'white');
  mask.addColorStop(1, 'transparent');
  patch.fillStyle = mask;
  patch.fillRect(0, 0, 180, 180);
}

function swallows(t) {
  context.drawImage(sky, 683, 249);
  // Offset each bird along a shared air current. The wrist leads the
  // flexible outer feathers, with short bursts of flapping between glides.
  const flock = [[0,0,.92],[.061,31,.74],[.109,-12,.82],[.177,19,.61],[.51,-28,.56],[.59,-8,.67]];
  flock.forEach(([lag,offset,size],i) => {
    const u=(t/12+1.32-lag)%1;
    const phase=t*(14+i*.63)+i*2.7;
    const flap=Math.max(0,Math.min(1,1.9*sin(t*1.65+i*1.8)+.5));
    const bank=.35*sin(t*1.1+i);
    const y=290-91*sin(PI*u)+offset+7*sin(t*1.7+i)+1.4*flap*sin(phase);
    context.save();
    context.translate(flightStart+(flightEnd-flightStart)*u,y);
    context.rotate(-.27*cos(PI*u)+.07*sin(t+i));
    context.scale(size,size);
    context.globalAlpha=Math.min(1,u*10,(1-u)*9)*(.42+.45*size);
    context.fillStyle='#263f42';
    for(const side of [-1,1]){
      const wrist=-6-7*flap*sin(phase)+side*bank*6;
      const tip=-4-15*flap*sin(phase-.65)+side*bank*17;
      const span=side*(15+4*cos(phase)*flap)-6;
      context.beginPath();
      context.moveTo(4,0);
      context.quadraticCurveTo(3+side*5,wrist-3,span*.42,wrist);
      context.quadraticCurveTo(span*.75,wrist+(tip-wrist)*.48,span,tip);
      context.quadraticCurveTo(span*.62,tip*.38+wrist*.62+2,span*.42-2,wrist+3);
      context.lineTo(-4,1);
      context.fill();
    }
    context.beginPath();
    context.moveTo(-12,-2);
    context.quadraticCurveTo(-5,0,2,-2);
    context.quadraticCurveTo(6,-3,8,-1);
    context.lineTo(12,0);
    context.quadraticCurveTo(2,2,-5,1);
    context.lineTo(-12,3);
    context.lineTo(-8,0);
    context.fill();
    context.restore();
  });
}

function glow(x, y, radius, strength) {
  const light = context.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, 'rgba(255,245,175,' + strength + ')');
  light.addColorStop(.4, 'rgba(255,190,58,' + strength * .55 + ')');
  light.addColorStop(1, 'rgba(255,161,32,0)');
  context.fillStyle = light;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

const star = new Path2D('M0 -1 Q.06 -.1 .75 0 Q.06 .1 0 1 Q-.06 .1 -.75 0 Q-.06 -.1 0 -1');
function sparkle(x, y, size) {
  if (size < .5) return;
  glow(x, y, size * 2.4, .68);
  context.save();
  context.translate(x, y);
  context.scale(size, size);
  context.fillStyle = '#fffde4';
  context.fill(star);
  context.restore();
}

function river(t) {
  for (let i = 0; i < 110; i++) {
    const y = 664 + i * 1.1;
    const x = 1464 + sin(i * 41) * (70 + i) + 15 * sin(t * 1.5 + i);
    const crest = .5 + .5 * sin(i * 23 + t * 3 + sin(t + i));
    context.fillStyle = 'rgba(255,248,181,' + crest * .8 + ')';
    context.beginPath();
    context.ellipse(x, y, 2 + crest * 20, 1 + crest, 0, 0, 2 * PI);
    context.fill();
    if (i % 9 === 0) sparkle(x, y, 10 * crest ** 6);
  }
}

function paint(t) {
  depthScene?.draw(t);
  context.clearRect(0, 0, 1962, 802);
  swallows(t);
  context.save();
  context.globalCompositeOperation = 'screen';
  glow(1463, 377, 240 + 40 * sin(t), .72 + .14 * sin(t));
  if (!depthScene) glow(1613, 307, 32, .5 + .23 * sin(t * 1.3));
  if (!depthScene) sparkle(1630, 119, 10 + 9 * sin(t * 1.8));
  river(t);
  // Rising motes brighten and fade independently along the riverbanks.
  for (let i = 0; i < 86; i++) {
    const age = (i * .618 + t / (7 + i % 8)) % 1;
    const x = 1060 + (i * 313 % 900) + 32 * sin(t * .6 + i) - age * 76;
    const y = 715 - age * (350 + i * 197 % 330);
    const pulse = sin(age * PI) * (.6 + .4 * sin(2.5 * t + i));
    sparkle(x, y, pulse * (i % 5 ? 6 : 14));
  }
  context.restore();
}

function tick(now) {
  frame = requestAnimationFrame(tick);
  if (now - last < 33) return;
  elapsed += Math.min(now - last, 65) / 1000;
  last = now;
  paint(elapsed);
}

function syncMotion() {
  cancelAnimationFrame(frame);
  const enabled = city.classList.contains('current');
  toggle.hidden = !enabled;
  if (enabled && visible && !paused && !document.hidden) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

function setPaused(value) {
  paused = value;
  canvas.hidden = paused && reduced.matches;
  if (depthScene) depthScene.canvas.hidden = canvas.hidden;
  toggle.classList.toggle('paused', paused);
  toggle.children[0].hidden = paused;
  toggle.children[1].hidden = !paused;
  syncMotion();
}
toggle.onclick = () => setPaused(!paused);

function initialise() {
  prepareSky();
  if (new URLSearchParams(location.search).get("scene") !== "canvas") {
    import("./autumn.js?v=flight5").then(({ createScene }) => {
      depthScene = createScene(city, canvas);
      depthScene.canvas.hidden = canvas.hidden;
      resize();
    }).catch(error => console.warn("Using Canvas fallback", error));
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  }).observe(canvas.parentElement);
  new MutationObserver(syncMotion).observe(city, { attributes: true, attributeFilter: ['class'] });
  setPaused(reduced.matches);
  reduced.addEventListener('change', () => setPaused(reduced.matches));
  document.addEventListener('visibilitychange', syncMotion);
}
if (city.naturalWidth) initialise();
else city.addEventListener('load', initialise, { once: true });
