'use strict';

// All interactive state lasts for the current page only.
const tabs = [...document.querySelectorAll('[role="tab"]')];
const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
const gallery = document.querySelector('.gallery');
let current = 0;
function select(index, focus) {
  current = (index + tabs.length) % tabs.length;
  tabs.forEach((tab, i) => {
    tab.setAttribute('aria-selected', String(i === current));
    tab.tabIndex = i === current ? 0 : -1;
    panels[i].hidden = i !== current;
  });
  if (focus) tabs[current].focus({preventScroll: true});
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => select(index, false));
  tab.addEventListener('keydown', e => {
    const next = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1}[e.key];
    if (typeof next !== 'number') return;
    e.preventDefault();
    select(next, true);
  });
});

const downloads = document.querySelector('#download-dialog');
const preview = document.querySelector('#preview-dialog');
if (typeof downloads.showModal === 'function') {
  downloads.append(document.querySelector('#downloads .packages').cloneNode(true));
  document.querySelector('[data-download]').addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    downloads.showModal();
  });
  function enlarge() {
    const shot = panels[current].querySelector('img');
    const target = preview.querySelector('img');
    target.src = shot.src;
    target.alt = shot.alt;
    preview.showModal();
    const offset = current === 0 ? .5 : .32;
    preview.scrollLeft = (preview.scrollWidth - preview.clientWidth) * offset;
  }
  gallery.querySelector('.expand').addEventListener('click', enlarge);
  for (const panel of panels) {
    panel.querySelector('img').addEventListener('click', enlarge);
    panel.addEventListener('keydown', e => {
      if (e.key === 'Enter') enlarge();
    });
  }
  for (const dialog of [downloads, preview]) {
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => {
      const box = dialog.getBoundingClientRect();
      if (e.target === dialog && (e.clientX < box.left || e.clientX > box.right ||
          e.clientY < box.top || e.clientY > box.bottom)) dialog.close();
    });
  }
}

// Both recordings share a timeline. Keep native seeking, playback speed and fullscreen.
function setupDemo() {
  const video = document.querySelector('#startup-demo');
  const action = document.querySelector('.demo-action');
  const error = document.querySelector('.demo-error');
  function showAction() {
    if (document.fullscreenElement === video || video.error) return;
    const focused = document.activeElement === video;
    video.controls = false;
    action.hidden = false;
    action.querySelector('span').textContent = video.ended ? 'Replay demo' : 'Play demo';
    action.querySelector('use').setAttribute('href', video.ended ? '#replay-icon' : '#play-icon');
    if (focused) action.focus({preventScroll: true});
  }
  function showControls() {
    const focused = document.activeElement === action;
    video.controls = true;
    action.hidden = true;
    if (focused) video.focus({preventScroll: true});
  }
  function unavailable() {
    showControls();
    error.hidden = false;
  }
  action.addEventListener('click', () => {
    showControls();
    video.play().catch(unavailable);
  });
  video.addEventListener('ended', showAction);
  video.addEventListener('play', showControls);
  video.addEventListener('error', unavailable);
  video.querySelector('source:last-of-type').addEventListener('error', unavailable);
  video.addEventListener('fullscreenchange', () => {
    if (video.ended) showAction();
  });
  if (video.error) unavailable();
  else showAction();
}
setupDemo();

// Coordinates are tied to the facets of the mark in its 480 × 460 viewBox.
// Render only when the prism is in view. Keep one lit frame for reduced motion.
function refract(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const prism = document.querySelector('.prism');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = [
    '255,75,62', '255,139,60', '255,218,89', '99,255,151', '47,234,254',
    '66,146,255', '124,97,255', '193,99,255', '255,128,220'
  ];
  const white = '236,249,255';
  const rgb = (c, a) => 'rgba(' + c + ',' + Math.max(0, Math.min(1, a)) + ')';
  let w, h, x, y, size, unit, focus = 0, target = 0;
  let visible = false, frame = 0, last = 0, elapsed = 0;
  function resize() {
    const box = canvas.getBoundingClientRect();
    const rect = prism.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    w = box.width;
    h = box.height;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    x = rect.x - box.x;
    y = rect.y - box.y;
    size = rect.width;
    unit = size / 480;
    start();
  }
  function streak(x0, y0, x1, y1, c, a, b, width, mid) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, rgb(c, a));
    if (mid != null) g.addColorStop(.58, rgb(c, mid));
    g.addColorStop(1, rgb(c, b));
    ctx.strokeStyle = g;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  function sparkle(px, py, radius, c, energy) {
    const g = ctx.createRadialGradient(px, py, 0, px, py, radius);
    g.addColorStop(0, rgb(c, energy));
    g.addColorStop(.13, rgb(c, energy * .62));
    g.addColorStop(.36, rgb(c, energy * .17));
    g.addColorStop(1, rgb(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(px-radius, py-radius, radius*2, radius*2);
  }
  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const swing = 4 * Math.sin(t * .85) + focus * 14;
    const entryY = 221 + swing;
    const exitY = 202 + swing * .7;
    const ax = x + (240 - (entryY - 10) * 23/41) * unit;
    const bx = x + (240 + (exitY - 10) * 23/41) * unit;
    const ay = y + entryY * unit;
    const by = y + exitY * unit;
    const left = Math.max(1, ax);
    const right = Math.max(1, w - bx);
    const reach = Math.min(size, right);
    const pulse = Math.pow(.5 + .5 * Math.cos(t * 2.2), 4);
    const power = .73 + pulse * .27;
    const px = Math.max(unit, .63);

    // The incident rays converge on the left bevel.
    for (let j = -2; j <= 2; ++j) {
      const slope = .15 + j * .085 + .022 * Math.sin(t + j);
      const startY = ay + slope * left;
      const a = j === 0 ? .97 : .22;
      streak(0, startY, ax, ay + j * px, white, 0, a, j === 0 ? 1.4*px : .75, a * .72);
      if (j === 0) streak(0,startY,ax,ay,'137,201,255',0,.13,4*px);
      const k = (t * .43 + (j + 3) * .381) % 1;
      const trail = Math.max(k - .21, 0);
      const glow = Math.min(1,k * 5) * (j === 0 ? 1 : .62);
      streak(ax*trail, startY+(ay-startY)*trail, ax*k, startY+(ay-startY)*k,white,0,glow,px);
      sparkle(ax*k, startY+(ay-startY)*k, 5 * px,white,glow);
    }
    // The interior collects a fine line of color before it separates.
    for (let i = 0; i < palette.length; ++i) {
      const color = palette[i];
      const n = (i - 4) / 4;
      const innerY = by + n * 4 * unit;
      const slope = n * (.48 + .035 * Math.sin(t * 1.4)) - .07;
      const outerY = innerY + slope * reach;
      streak(ax,ay,bx,innerY,color,.2,.46,.95 * px);
      streak(bx,innerY,w,outerY,color,.15,0,10*px,.025);
      streak(bx,innerY,w,outerY,color,.94,.05,1.7*px,.71 * power);
      streak(bx,innerY,w,outerY + 10*n*px,color,.38,.01,.75*px);
      // A bright travelling point fades before it leaves the viewport.
      const k = (t * .44 + i * .067) % 1;
      const gain = Math.sin(Math.PI * k) * .95;
      const tail = Math.max(0,k-.29);
      const endX = bx + k * right;
      const endY = innerY + (outerY - innerY) * k;
      streak(bx+right*tail,innerY+(outerY-innerY)*tail,endX,endY,color,0,gain,2*px);
      sparkle(endX,endY,8*px,color,gain);
      sparkle(endX,endY,2*px,white,gain);
    }
    sparkle(ax,ay,24*px,white,power);
    sparkle(bx,by,36*px,'206,196,255',power);
    for (const [xx,yy] of [[ax,ay],[bx,by]]) {
      sparkle(xx,yy,8*px,white,1);
      streak(xx-36*px,yy,xx+36*px,yy,white,0,0,.85*px,power);
      streak(xx,yy-17*px,xx,yy+17*px,white,0,0,.8*px,power);
    }
    // White rays passing above and below the prism never split.
    for (let i = 0; i < 8; i++) {
      const k = (t * (.104 + i*.003) + i*.3819) % 1;
      const sign = i%2 ? -1 : 1;
      const head = w*k;
      const tail = Math.max(0, head - size*.54);
      const at = q => y + size * .47 + sign * size * (.515 - .12*i/8 + .32*(q - x - size*.5)/w);
      const gain = .36 * Math.sin(k*Math.PI);
      streak(tail,at(tail),head,at(head),white,0,gain,.75);
      sparkle(head,at(head),3,white,gain);
    }
  }
  function tick(now) {
    frame = 0;
    const delta = last === 0 ? 0 : Math.min(60,now-last);
    last = now;
    elapsed += delta / 1000;
    focus += (target - focus) * (1 - Math.exp(-delta / 155));
    draw(reduced.matches ? 0 : elapsed);
    if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
  }
  function start() {
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  canvas.parentElement.parentElement.addEventListener('pointermove', e => {
    if (reduced.matches || e.pointerType !== 'mouse') return;
    target = Math.max(-1, Math.min(1, (e.clientY - canvas.getBoundingClientRect().top) * 2/h - 1));
  });
  canvas.parentElement.parentElement.addEventListener('pointerleave', () => target = 0);
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  });
  watcher.observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  reduced.addEventListener('change', start);
  document.addEventListener('visibilitychange', start);
  resize();
}
refract(document.querySelector('.optics canvas'));
