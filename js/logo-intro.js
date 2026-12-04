const clock = {
  speed: .65, desktopFade: 700, desktopHold: 100, // Actual milliseconds before the nominal timeline.
  hStart: 100, hEnd: 1050, pusherEnd: 1450,
  smallStarts: [600, 1250], smallDuration: 550,
  compress: 1900, hold: 2060, launch: 2260, touchdown: 2884, recovered: 3184,
  roofStart: 2334, roofEnd: 3184, cableEnd: 3534,
  glide: 3634, end: 4134,
};

const desktopLeadIn = clock.desktopFade + clock.desktopHold;
const wideFadeDelay = 180;
const oFadeDuration = 240; // Real milliseconds.
const smallTakeoff = .10;
const smallTouchdown = .78;
const smallPause = clock.smallStarts[1] - clock.smallStarts[0] - clock.smallDuration;
const prependStart = clock.smallStarts[0] - smallPause - clock.smallDuration;

const reference = {
  width: 276, stageWidth: 640, maxStageWidth: 928, mobileStageWidth: 600,
  landscapeGround: .89, portraitGround: .65, topClearance: .06, verticalRoom: 345,
  hOffset: -365, oCenters: [430, 180.8, 12],
  smallHeights: [150, 132], giantHeight: 300, roofEntryOffset: -460,
  intensity: .90, tilt: 10, contact: 30, squash: 26.6,
};

const roofSettle = {
  duration: 300,
  // Progress, downward reference units, clockwise degrees.
  frames: [
    [0, 0, 0], [.15, 8, 2], [.35, -3, -1.2],
    [.55, 2, .6], [.75, -.5, -.2], [1, 0, 0],
  ],
};

const masterUrl = 'assets/logo/hop-optical.svg';
const storageKey = 'hop-opening-seen-v1';
const svgNS = 'http://www.w3.org/2000/svg';
const clamp = value => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * t;
const progress = (time, start, end) => clamp((time - start) / (end - start));
const smooth = t => t * t * (3 - 2 * t);
const out = t => 1 - (1 - t) ** 3;
const degrees = angle => angle * Math.PI / 180;

function roofSettlingPose(time) {
  const t = progress(time, clock.roofEnd, clock.roofEnd + roofSettle.duration);
  const index = roofSettle.frames.findIndex(([offset]) => offset > t);
  if (index < 0) return [0, 0];
  const [start, y, angle] = roofSettle.frames[index - 1];
  const [end, nextY, nextAngle] = roofSettle.frames[index];
  const blend = smooth(progress(t, start, end));
  return [mix(y, nextY, blend), mix(angle, nextAngle, blend)];
}

function recover(amount, t) {
  const [x, y] = [1 + amount, 1 - amount];
  if (t < .68) {
    const blend = out(t / .68);
    return [mix(x, .98, blend), mix(y, 1.045, blend)];
  }
  const blend = smooth((t - .68) / .32);
  return [mix(.98, 1, blend), mix(1.045, 1, blend)];
}

function smallHop(elapsed, from, to, height) {
  const q = clamp(elapsed / clock.smallDuration);
  const squash = reference.intensity * .65;
  const stretch = .16 + squash * .35;
  const tilt = reference.tilt;
  if (q < .065) {
    const amount = squash * smooth(q / .065);
    return [from, 0, 1 + amount, 1 - amount, 0];
  }
  if (q < smallTakeoff) {
    const t = smooth((q - .065) / .035);
    return [from, 0, mix(1 + squash, 1 - stretch, t), mix(1 - squash, 1 + stretch, t), -tilt * t];
  }
  if (q < smallTouchdown) {
    const u = (q - smallTakeoff) / (smallTouchdown - smallTakeoff);
    const v = u < .40 ? .5 * u / .40 : .5 + .5 * (u - .40) / .60;
    const amount = stretch * Math.abs(Math.cos(Math.PI * v));
    return [mix(from, to, u), -4 * height * v * (1 - v), 1 - amount, 1 + amount, tilt * (2 * v - 1)];
  }

  const contactTime = (q - smallTouchdown) * clock.smallDuration;
  const landingTime = .22 * clock.smallDuration;
  const squashEnd = reference.contact + reference.squash;
  const angle = tilt * (1 - smooth(contactTime / landingTime));
  if (contactTime < reference.contact) {
    const amount = stretch * (1 - smooth(contactTime / reference.contact));
    return [to, 0, 1 - amount, 1 + amount, angle];
  }
  if (contactTime < squashEnd) {
    const amount = squash * smooth((contactTime - reference.contact) / reference.squash);
    return [to, 0, 1 + amount, 1 - amount, angle];
  }
  return [to, 0, ...recover(squash, progress(contactTime, squashEnd, landingTime)), angle];
}

function letterPose(time, ratio, prepend = false) {
  const [start, second, final] = reference.oCenters.map(x => (x - 12) * ratio);
  const first = (start + second) / 2;
  if (time < clock.smallStarts[0]) {
    if (prepend) {
      return smallHop(time - prependStart, start + (start - first), start, reference.smallHeights[0] * ratio);
    }
    return [start, 0, 1, 1, 0];
  }
  if (time < clock.smallStarts[1]) {
    return smallHop(time - clock.smallStarts[0], start, first, reference.smallHeights[0] * ratio);
  }
  if (time < clock.compress) {
    return smallHop(time - clock.smallStarts[1], first, second, reference.smallHeights[1] * ratio);
  }

  const intensity = reference.intensity;
  if (time < clock.launch) {
    const amount = intensity * smooth(progress(time, clock.compress, clock.hold));
    return [second, 0, 1 + amount, 1 - amount, 0];
  }
  if (time < clock.touchdown) {
    const u = progress(time, clock.launch, clock.touchdown);
    const reach = smooth(Math.min(1, u / .07, (1 - u) / .07));
    const direction = Math.cos(Math.PI * u);
    const stretch = (.16 + intensity * .35) * Math.abs(direction);
    return [
      mix(second, final, u), -4 * reference.giantHeight * ratio * u * (1 - u),
      mix(1 + intensity, 1 - stretch, reach), mix(1 - intensity, 1 + stretch, reach),
      -reference.tilt * direction * reach,
    ];
  }
  if (time < clock.recovered) {
    return [final, 0, ...recover(intensity, progress(time, clock.touchdown, clock.recovered)), 0];
  }
  return [final, 0, 1, 1, 0];
}

function element(tag, attributes = {}) {
  const node = document.createElementNS(svgNS, tag);
  set(node, attributes);
  return node;
}

function set(node, attributes) {
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

// The outer contour of the approved o has absolute quadratic segments.
// Evaluate each transformed quadratic's vertical extremum, including endpoints.
function outline(path) {
  const contour = path.getAttribute('d').split('Z')[0];
  const number = /-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/gi;
  const points = contour.match(number).map(Number);
  const transform = path.getAttribute('transform').match(number).map(Number);
  if (!/^M[\d\s.Q-]+$/.test(contour) || (points.length - 2) % 4 || transform.length !== 4) {
    throw new Error('Unexpected HoP o contour');
  }
  const [x, y, sx, sy] = transform;
  const segments = [];
  for (let i = 0; i + 5 < points.length; i += 4) {
    segments.push(Array.from({ length: 3 }, (_, j) => [
      x + sx * points[i + j * 2], y + sy * points[i + j * 2 + 1],
    ]));
  }
  return segments;
}

function lowestPoint(segments, cx, cy, sx, sy, angle) {
  const sine = Math.sin(degrees(angle)) * sx;
  const cosine = Math.cos(degrees(angle)) * sy;
  let lowest = -Infinity;
  for (const segment of segments) {
    const [a, b, c] = segment.map(([x, y]) => sine * (x - cx) + cosine * (y - cy));
    lowest = Math.max(lowest, a, c);
    const t = (a - b) / (a - 2 * b + c);
    if (t > 0 && t < 1) lowest = Math.max(lowest, mix(mix(a, b, t), mix(b, c, t), t));
  }
  return lowest;
}

async function loadMaster() {
  const response = await fetch(masterUrl, { signal: AbortSignal.timeout(1500) });
  if (!response.ok) throw new Error('HoP master unavailable');
  const xml = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
  const path = id => {
    const node = document.importNode(xml.getElementById(id), true);
    node.removeAttribute('id');
    for (const child of node.querySelectorAll('[id]')) child.removeAttribute('id');
    return node;
  };
  const o = path('letter-o');
  const roof = path('hop-roof');
  const symbol = xml.getElementById('hop-on-light');
  const box = symbol.getAttribute('viewBox').split(/\s+/).map(Number);
  const roofOffset = Number(symbol.querySelector('use[transform]').getAttribute('transform').split(' ')[1].slice(0, -1));
  const [, , apexX, apexY] = roof.firstElementChild.getAttribute('d').match(/-?[\d.]+/g).map(Number);
  return { box, roof, roofOffset, apexX, apexY, o, h: path('letter-H'), p: path('letter-P'), segments: outline(o) };
}

function scene(stage, master) {
  const paper = element('rect', { fill: 'var(--paper)' });
  const logo = element('g', { fill: 'currentColor' });
  const stroke = Number(master.roof.getAttribute('stroke-width')) * .60;
  const tool = () => element('line', { stroke: 'var(--orange)', 'stroke-width': stroke, 'stroke-linecap': 'round' });
  const shaft = tool(), blade = tool(), cable = tool();
  const h = element('g'), travel = element('g'), turn = element('g'), deform = element('g'), roof = element('g');
  const glyph = element('g');
  glyph.append(master.o);
  deform.append(glyph);
  turn.append(deform);
  travel.append(turn);
  h.append(shaft, blade, master.h);
  const roofGlyph = element('g', { transform: `translate(0 ${master.roofOffset})` });
  roofGlyph.append(master.roof);
  const roofReaction = element('g');
  roofReaction.append(roofGlyph);
  roof.append(cable, roofReaction);
  const initialAssembly = element('g');
  initialAssembly.append(master.p, h, travel);
  logo.append(initialAssembly, roof);
  stage.replaceChildren(paper, logo);

  const [left, top, width, viewHeight] = master.box;
  const ratio = width / reference.width;
  const center = left + width / 2;
  const lettersGround = 255;
  const hBox = master.h.getBBox();
  const hMatrix = master.h.transform.baseVal.consolidate().matrix;
  const hLeft = hMatrix.e + hBox.x * hMatrix.a;
  const hWidth = hBox.width * hMatrix.a;
  const hHeight = -hBox.height * hMatrix.d;
  const hMid = lettersGround - hHeight / 2;
  const xs = master.segments.flatMap(segment => segment.map(([x]) => x));
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = lowestPoint(master.segments, cx, 0, 1, 1, 0);
  const apex = master.apexY + master.roofOffset;
  const roofBounds = master.roof.getBBox();
  const roofPivotY = roofBounds.y + roofBounds.height / 2 + master.roofOffset;
  set(glyph, { transform: `translate(${-cx} ${-cy})` });
  const shaftEnd = hLeft - stroke / 2;
  const shortestShaftStart = shaftEnd - hWidth * 2.25;
  set(shaft, { x2: shaftEnd, y1: hMid, y2: hMid });
  set(blade, { x1: hLeft - stroke / 2, x2: hLeft - stroke / 2, y1: hMid - hHeight * .575, y2: hMid + hHeight * .575 });

  // Bound the actual glyph's swept width using maximum squash, stretch and tilt.
  const halfWidth = Math.max(...xs) - cx;
  const glyphHeight = cy - Math.min(...master.segments.flatMap(segment => segment.map(([, y]) => y)));
  const squash = reference.intensity * .65;
  const stretch = .16 + squash * .35;
  const tilt = Math.sin(degrees(reference.tilt));
  const reachY = glyphHeight * (1 + stretch) + 2 * halfWidth * (1 + squash) * tilt;
  const flightTime = mix(smallTakeoff, smallTouchdown, .75) * clock.smallDuration;
  const horizontalBounds = time => {
    const [dx, , sx, sy, angle] = letterPose(prependStart + time, ratio, true);
    return [
      cx + dx - lowestPoint(master.segments, cx, cy, sx, sy, angle - 90),
      cx + dx + lowestPoint(master.segments, cx, cy, sx, sy, angle + 90),
    ];
  };

  function extraHopFits(w, height, stageX, size, ground) {
    const clearance = 8;
    if (height * ground - (reference.smallHeights[0] * ratio + reachY) * size < clearance) return false;
    const [left, right] = horizontalBounds(flightTime).map(x => stageX + x * size);
    // By 75% of the flight, at least half the glyph should be inside the stage.
    if (Math.min(w, right) - Math.max(0, left) < (right - left) / 2) return false;

    // Check the transformed outline through touchdown, squash and recovery.
    for (let step = 0; step <= 32; step++) {
      const time = mix(smallTouchdown, 1, step / 32) * clock.smallDuration;
      const [left, right] = horizontalBounds(time).map(x => stageX + x * size);
      if (left < clearance || right > w - clearance) return false;
    }
    return true;
  }

  // Choose the choreography once, so a resize does not switch poses mid-hop.
  let prepend;
  return (elapsed, target, desktopLandscape = false) => {
    const time = Math.max(0, elapsed);
    const bounds = stage.getBoundingClientRect();
    const { width: w, height: height } = bounds;
    const stageWidth = w < 768 ? reference.mobileStageWidth : reference.stageWidth;
    const size = Math.min(w / stageWidth, reference.maxStageWidth / reference.stageWidth,
      height * (reference.landscapeGround - reference.topClearance) / (reference.verticalRoom * ratio));
    const stageX = w / 2 - center * size;
    const ground = height >= w ? reference.portraitGround : reference.landscapeGround;
    const stageY = height * ground - lettersGround * size;
    prepend ??= desktopLandscape && extraHopFits(w, height, stageX, size, ground);
    const glide = progress(time, clock.glide, clock.end);
    let x = stageX, y = stageY, scale = size;
    if (glide > 0) {
      const dest = target.getBoundingClientRect();
      const to = Math.min(dest.width / width, dest.height / viewHeight);
      const t = smooth(glide);
      x = mix(x, dest.left - bounds.left + (dest.width - width * to) / 2 - left * to, t);
      y = mix(y, dest.top - bounds.top + (dest.height - viewHeight * to) / 2 - top * to, t);
      scale = mix(size, to, t);
    }
    const fadeTime = elapsed / clock.speed + desktopLeadIn - (prepend ? wideFadeDelay : 0);
    const opacity = desktopLandscape ? smooth(progress(fadeTime, 0, clock.desktopFade)) : 1;
    set(initialAssembly, { opacity });
    // Begin the reveal late in anticipation so the o becomes distinct in flight.
    const firstHopStart = prepend ? prependStart : clock.smallStarts[0];
    const oRevealStart = firstHopStart + smallTakeoff * clock.smallDuration - 30 * clock.speed;
    const oOpacity = desktopLandscape
      ? smooth(progress(elapsed, oRevealStart, oRevealStart + oFadeDuration * clock.speed))
      : 1;
    set(paper, { width: w, height, opacity: 1 - smooth(progress(glide, .24, 1)) });
    set(logo, { transform: `translate(${x} ${y}) scale(${scale})` });

    const hOffset = reference.hOffset * ratio;
    const hX = mix(hOffset, 0, smooth(progress(time, clock.hStart, clock.hEnd)));
    set(h, { transform: `translate(${hX} 0)` });
    const retract = progress(time, clock.hEnd, clock.pusherEnd);
    const toolX = out(retract) * Math.min(hOffset, (-stageX / size) - hLeft - stroke);
    for (const part of [shaft, blade]) set(part, {
      transform: `translate(${toolX} 0)`, visibility: retract === 1 || (desktopLandscape && time < clock.hStart) ? 'hidden' : 'visible',
    });

    if (retract < 1) {
      // Convert the viewport edge into the moving shaft’s local coordinates.
      const offstageStart = (-x - 1) / scale - hX - toolX - stroke / 2;
      set(shaft, { x1: Math.min(shortestShaftStart, offstageStart) });
    }

    const [oX, oY, sx, sy, angle] = letterPose(elapsed, ratio, prepend);
    const bottom = lowestPoint(master.segments, cx, cy, sx, sy, angle);
    // Blend the master's typographic overshoot back after grounded recovery.
    const overshoot = (cy - lettersGround) * smooth(progress(time, clock.recovered, clock.cableEnd));
    set(travel, { opacity: oOpacity, transform: `translate(${cx + oX} ${lettersGround + oY - bottom + overshoot})` });
    set(turn, { transform: `rotate(${angle})` });
    set(deform, { transform: `scale(${sx} ${sy})` });

    const descent = progress(time, clock.roofStart, clock.roofEnd);
    const roofLowest = 159 + master.roofOffset + Number(master.roof.getAttribute('stroke-width')) / 2;
    // Keep the same offstage approach on short displays so the roof stays
    // above the o through the crossing. Taller stages may need more travel.
    const roofStart = Math.min(reference.roofEntryOffset * ratio, -stageY / size - roofLowest - 1);
    const roofY = mix(roofStart, 0, smooth(descent));
    set(roof, { transform: `translate(0 ${roofY})` });
    const [settleY, settleAngle] = roofSettlingPose(time);
    set(roofReaction, {
      transform: `translate(0 ${settleY * ratio}) rotate(${settleAngle} ${master.apexX} ${roofPivotY})`,
    });
    const cableTop = -stageY / size - roofY;
    const cableEnd = mix(apex, cableTop, out(progress(time, clock.roofEnd, clock.cableEnd)));
    set(cable, {
      x1: master.apexX, x2: master.apexX, y1: cableTop, y2: cableEnd,
      visibility: time >= clock.roofStart && time < clock.cableEnd && cableEnd > cableTop ? 'visible' : 'hidden',
    });
  };
}

const dialog = document.querySelector('.logo-intro');
const stage = dialog.querySelector('.logo-intro-stage');
const target = document.querySelector('.brand > .brand-mark svg');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let generation = 0;
let stop;
let master;

function seen() {
  try { return localStorage.getItem(storageKey) === '1'; }
  catch { return true; }
}

async function play(replay = false) {
  if (reduced.matches || stop || typeof dialog.showModal !== 'function') return;
  if (!replay && (seen() || window.scrollY)) return;
  const attempt = ++generation;
  let interacted = false;
  const cancelAuto = () => { interacted = true; };
  const events = ['pointerdown', 'keydown', 'scroll'];
  if (!replay) for (const event of events) addEventListener(event, cancelAuto, { capture: true, passive: true });

  const listeners = new AbortController();
  const { signal } = listeners;
  let raf, watchdog, shown = false;
  const root = document.documentElement;
  const finish = (completed = false) => {
    listeners.abort();
    cancelAnimationFrame(raf);
    clearTimeout(watchdog);
    if (completed && !reduced.matches) root.classList.add('logo-intro-complete');
    root.classList.remove('logo-intro-playing', 'logo-intro-scrollbar');
    if (dialog.open) dialog.close();
    stage.replaceChildren();
    stop = undefined;
    if (shown) {
      try { localStorage.setItem(storageKey, '1'); } catch { /* The page is already usable. */ }
    }
  };

  const skip = event => {
    event.preventDefault();
    event.stopPropagation();
    finish();
  };
  addEventListener('pagehide', () => {
    if (attempt === generation) generation++;
    if (shown) finish();
  }, { signal });

  try {
    master ??= loadMaster();
    const geometry = await master;
    if (attempt !== generation || interacted || reduced.matches || document.hidden) return;
    const dest = target.getBoundingClientRect();
    if (!dest.width || dest.bottom <= 0 || dest.top >= innerHeight) return;
    dialog.showModal();
    shown = true;
    stage.parentElement.focus({ preventScroll: true });
    stop = finish;
    // Dismiss on click, after the pointer gesture has been delivered to the modal.
    dialog.addEventListener('click', skip, { signal });
    dialog.addEventListener('cancel', skip, { signal });
    reduced.addEventListener('change', () => { if (reduced.matches) finish(); }, { signal });
    const paint = scene(stage, {
      ...geometry, h: geometry.h.cloneNode(true), o: geometry.o.cloneNode(true),
      p: geometry.p.cloneNode(true), roof: geometry.roof.cloneNode(true),
    });
    if (innerWidth > root.clientWidth) root.classList.add('logo-intro-scrollbar');
    root.classList.add('logo-intro-playing');
    const { width, height } = stage.getBoundingClientRect();
    const desktopLandscape = width >= 768 && width > height;
    const leadIn = desktopLandscape ? desktopLeadIn : 0;
    paint(-leadIn * clock.speed, target, desktopLandscape);
    const start = performance.now();
    const frame = now => {
      try {
        const elapsed = Math.max(0, now - start);
        const time = (elapsed - leadIn) * clock.speed;
        if (time >= clock.end) {
          paint(clock.end, target);
          finish(true);
        } else {
          paint(time, target, desktopLandscape);
          raf = requestAnimationFrame(frame);
        }
      } catch {
        finish();
      }
    };
    watchdog = setTimeout(finish, leadIn + clock.end / clock.speed + 600);
    raf = requestAnimationFrame(frame);
  } catch {
    master = undefined;
    if (shown) finish();
  } finally {
    if (!shown) listeners.abort();
    if (!replay) for (const event of events) removeEventListener(event, cancelAuto, true);
  }
}

play(new URLSearchParams(location.search).get('intro') === 'replay');
