const sign = document.querySelector('.construction-sign');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const amplitude = 5;
const period = 2750;
const duration = 10000;
const stopDuration = 260;

function play() {
  const assembly = sign.querySelector('.construction-sign-assembly');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'construction-sign-control';
  button.setAttribute('aria-label', 'Stop animation: Under construction');
  button.title = 'Stop animation';
  sign.before(button);
  button.append(sign);
  sign.setAttribute('aria-hidden', 'true');

  let frame;
  let angle = 0;
  let stopping = false;
  const start = performance.now();

  function paint(value) {
    angle = value;
    assembly.style.transform = `rotate(${angle}deg)`;
  }

  function restoreImage() {
    sign.removeAttribute('aria-hidden');
    button.replaceWith(sign);
  }

  function finish() {
    cancelAnimationFrame(frame);
    assembly.style.removeProperty('transform');
    reducedMotion.removeEventListener('change', onMotionChange);
    button.removeEventListener('click', stop);
    button.removeAttribute('title');

    if (document.activeElement === button) {
      // Keep visible focus until the visitor moves on. Then restore the static image.
      button.setAttribute('aria-disabled', 'true');
      button.setAttribute('aria-label', 'Under construction');
      button.tabIndex = -1;
      button.addEventListener('blur', restoreImage, { once: true });
    } else {
      restoreImage();
    }
  }

  function onMotionChange() {
    if (reducedMotion.matches) finish();
  }

  function swing(now) {
    const elapsed = Math.max(0, now - start);
    if (elapsed >= duration) {
      finish();
      return;
    }
    const damping = (1 - elapsed / duration) ** 2;
    paint(amplitude * damping * Math.cos(2 * Math.PI * elapsed / period));
    frame = requestAnimationFrame(swing);
  }

  function stop() {
    if (stopping) return;
    stopping = true;
    cancelAnimationFrame(frame);
    const from = angle;
    const stoppedAt = performance.now();

    function steady(now) {
      const progress = Math.min(1, Math.max(0, (now - stoppedAt) / stopDuration));
      if (progress === 1) {
        finish();
      } else {
        paint(from * (1 - progress) ** 3);
        frame = requestAnimationFrame(steady);
      }
    }

    frame = requestAnimationFrame(steady);
  }

  reducedMotion.addEventListener('change', onMotionChange);
  button.addEventListener('click', stop);
  paint(amplitude);
  frame = requestAnimationFrame(swing);
}

if (sign && !reducedMotion.matches) play();
