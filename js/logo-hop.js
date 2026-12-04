const duration = 800;
const roofDelay = 360;
const roofDuration = 280;
const roofRotationScale = 2 / 1.10;
const mouseHover = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Contact heights and roof centers are in master SVG user units.
const variants = {
  light: { hop: 124, shake: 9 * 206.0164900372187 / 220, roofPivot: 109.144315718 },
  dark: { hop: 132.4, shake: 9 * 214.42532636526844 / 220, roofPivot: 100.735479390 },
};

const hopFrames = [
  [0, 'in', 0, 1, 1],
  [112, 'out', 0, 1.590, .410],
  [216, 'out', -.47, .646, 1.472],
  [360, 'in', -1, 1, 1],
  [512, 'in', -.50, .7345, 1.3245],
  [624, 'out', 0, 1.590, .410],
  [728, 'linear', 0, .970, 1.035],
  [800, 'linear', 0, 1, 1],
];
const roofFrames = [
  [0, 'linear', 0, 0],
  [roofDuration * .16, 'linear', -1, 1.10],
  [roofDuration * .39, 'linear', .30, -.70],
  [roofDuration * .61, 'linear', -.25, .40],
  [roofDuration * .80, 'linear', .08, -.175],
  [roofDuration, 'linear', 0, 0],
];

function cubic(t, a, b) {
  return 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
}

function ease(progress, curve) {
  if (curve === 'linear') return progress;
  // CSS ease-in is cubic-bezier(.42, 0, 1, 1), ease-out is (0, 0, .58, 1).
  const [x1, x2] = curve === 'in' ? [.42, 1] : [0, .58];
  let low = 0;
  let high = 1;
  for (let i = 0; i < 18; i++) {
    const t = (low + high) / 2;
    if (cubic(t, x1, x2) < progress) low = t;
    else high = t;
  }
  return cubic((low + high) / 2, 0, 1);
}

function sample(frames, elapsed) {
  const nextIndex = frames.findIndex(([time]) => time > elapsed);
  if (nextIndex === -1) return frames.at(-1).slice(2);
  if (nextIndex === 0) return frames[0].slice(2);
  const [start, curve, ...from] = frames[nextIndex - 1];
  const [end, , ...to] = frames[nextIndex];
  if (elapsed === start) return from;
  const progress = ease((elapsed - start) / (end - start), curve);
  return from.map((value, i) => value + (to[i] - value) * progress);
}

let running = false;

function play(svg, animateColor = true) {
  if (running) return;
  running = true;
  const travel = svg.querySelector('.logo-hop-travel');
  const scale = svg.querySelector('.logo-hop-scale');
  const roof = svg.querySelector('.logo-hop-roof');
  const { hop, shake, roofPivot } = variants[svg.dataset.logoVariant];
  const original = getComputedStyle(svg.closest('.brand-mark')).color;
  const move = !reducedMotion.matches;

  function paint(elapsed) {
    if (move) {
      const [y, xScale, yScale] = sample(hopFrames, elapsed);
      travel.setAttribute('transform', `translate(0 ${y * hop})`);
      scale.setAttribute('transform', `scale(${xScale} ${yScale})`);
      const [roofY, angle] = sample(roofFrames, elapsed - roofDelay);
      roof.setAttribute('transform', `translate(0 ${roofY * shake}) rotate(${angle * roofRotationScale} 170 ${roofPivot})`);
    }
    if (animateColor) {
      const amount = Math.min(1, elapsed / 96, (duration - elapsed) / 128);
      svg.style.setProperty('--logo-hop-color', `color-mix(in srgb, ${original}, var(--orange) ${amount * 100}%)`);
    }
  }

  const start = performance.now();
  function frame(now) {
    const elapsed = Math.max(0, now - start);
    if (elapsed < duration) {
      paint(elapsed);
      requestAnimationFrame(frame);
      return;
    }
    for (const group of [travel, scale, roof]) group.removeAttribute('transform');
    svg.style.removeProperty('--logo-hop-color');
    running = false;
  }

  paint(0);
  requestAnimationFrame(frame);
}

for (const svg of document.querySelectorAll('a.brand-mark [data-logo-variant]')) {
  const mark = svg.closest('.brand-mark');
  const link = mark.closest('a');
  mark.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse' || !mouseHover.matches) return;
    mark.classList.remove('logo-touch-input');
    mark.classList.add('logo-mouse-hover');
    play(svg, false);
  });
  mark.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') mark.classList.remove('logo-mouse-hover');
  });
  const releaseKey = () => link.classList.remove('logo-key-pressed');
  link.addEventListener('keydown', event => {
    if (event.key === 'Enter') link.classList.add('logo-key-pressed');
  });
  link.addEventListener('keyup', releaseKey);
  link.addEventListener('blur', releaseKey);
  window.addEventListener('pagehide', releaseKey);
  mark.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    mark.classList.remove('logo-mouse-hover');
    mark.classList.add('logo-touch-input');
  });
  link.addEventListener('click', event => {
    if (event.detail === 0 && event.pointerType !== 'touch') play(svg);
  });
}
