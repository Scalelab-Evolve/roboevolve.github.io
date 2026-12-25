// Stippled orthographic model. Units are local drawing coordinates, not recorded simulation data.
(() => {
  const canvas = document.getElementById('arm');
  const ctx = canvas.getContext('2d');
  const toggle = document.getElementById('motion-toggle');
  const prefersStill = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const { sin, cos, sqrt } = Math;
  let state = 1729;
  const random = () => (state = state * 16807 % 2147483647) / 2147483647;
  const clouds = [[], [], [], []];

  // Build surfaces around the link axis. Each profile is a list of [distance, radius] pairs.
  function lathe(x, y, z, ux, uy, profile, tone = 0) {
    const axial = !ux && !uy;
    for (let k = 1; k < profile.length; ++k) {
      const [a, r] = profile[k - 1];
      const [b, s] = profile[k];
      const length = Math.hypot(a - b, r - s);
      const n = Math.PI * (r + s) * length * (tone === 1 ? .61 : .45);
      for (let i = 0; i < n; i++) {
        const t = random(), angle = random() * tau;
        const h = a + (b - a) * t, radius = r + (s - r) * t;
        const side = radius * cos(angle), depth = radius * sin(angle);
        const u = (r - s) / length, v = (b - a) / length;
        const light = axial ? .7 * u - .55 * v * sin(angle) - .38 * v * cos(angle)
          : -.65 * (u * uy + v * ux * cos(angle)) + .45 * v * sin(angle) - .35 * (u * ux - v * uy * cos(angle));
        const edge = axial ? u : v * sin(angle);
        if (tone === 0 && random() < .5 + light * .47 + (edge < 0 ? .25 : 0)) continue;
        const ink = tone || (Math.abs(edge) < .2 ? 2 : 0);
        if (axial) clouds[ink].push(x + side, y + depth, z + h);
        else clouds[ink].push(x + ux * h - uy * side, y + uy * h + ux * side, z + depth);
      }
    }
  }

  // Pivot housings, bearing races and the fastener pattern on each end cap.
  function joint(x, y, z, r) {
    const rotor = (profile, tone) => lathe(x, y, z, 0, 0, profile.map(([h, d]) => [h * r, d * r]), tone);
    rotor([[-.88, 0], [-.88, .84], [-.74, 1], [.74, 1], [.88, .84], [.88, 0]]);
    rotor([[.46, 1.01], [.58, 1.01], [.58, .94]], 1);
    rotor([[.89, .82], [.93, .78], [.93, .68], [.9, .66]], 1);
    rotor([[.91, .53], [.97, .45], [.97, 0]]);
    rotor([[.98, .41], [.98, .37]], 2);
    for (let i = 0; i < 8; ++i) {
      lathe(x + .59 * r * cos(tau * i / 8), y + .59 * r * sin(tau * i / 8), z + r * .92,
        0, 0, [[0, 0], [0, .065 * r], [2, .065 * r]], 1);
    }
  }

  function link(x, y, ex, ey, r, s) {
    const l = Math.hypot(ex - x, ey - y);
    const shaft = (profile, tone) => lathe(x, y, 0, (ex - x) / l, (ey - y) / l, profile, tone);
    shaft([[0, r], [r, r], [r + 9, r * .9], [l - s - 14, s * .86], [l - s, s], [l, s]]);
    shaft([[r, r + .5], [r + 4, r + .5], [r + 7, r * .94]], 1);
    shaft([[l - s - 10, s * .91], [l - s - 7, s * .95]], 2);
  }

  // Turntable, shoulder, elbow and wrist.
  lathe(595, 509, 0, 0, -1, [[0, 0], [0, 83], [9, 83], [13, 74], [13, 63], [64, 59], [80, 50], [91, 49]]);
  lathe(595, 509, 0, 0, -1, [[3, 83], [8, 83], [10, 79]], 1);
  lathe(595, 509, 0, 0, -1, [[24, 63], [33, 63], [34, 61]], 1);
  link(595, 414, 504, 113, 46, 37);
  link(504, 113, 248, 156, 35, 26);
  joint(595, 414, 0, 55);
  joint(504, 113, 0, 48);
  joint(248, 156, 0, 32);
  link(248, 156, 202, 180, 23, 19);
  joint(202, 180, 0, 23);

  // Parallel gripper, tilted bottle and cup.
  const ux = .48, uy = sqrt(1 - ux * ux);
  lathe(202, 180, 0, ux, uy, [[0, 19], [13, 20], [19, 25], [33, 25], [37, 19]], 1);
  for (const side of [-1, 1]) {
    lathe(207, 189, 0, 0, 0, [[side * 13, 12], [side * 41, 12], [side * 41, 0]], 1);
    lathe(202, 180, side * 38, ux, uy, [[8, 11], [32, 11], [53, 7], [96, 7], [96, 0]], 1);
    lathe(202, 180, side * 35, ux, uy, [[61, 9], [91, 9]], 2);
  }
  const bottle = (profile, tone) => lathe(242, 253, 0, uy, -ux, profile, tone);
  bottle([[-106, 12], [-77, 12], [-70, 15], [-58, 28], [-48, 31], [60, 31], [65, 27], [65, 0]]);
  bottle([[-108, 10], [-108, 15], [-102, 15], [-102, 12], [-98, 12], [-98, 15], [-95, 15]], 2);
  bottle([[-44, 31], [-41, 31], [-40, 31], [-38, 31]], 2);
  bottle([[54, 31], [58, 31], [62, 28]], 2);
  lathe(107, 506, 0, 0, -1, [[0, 0], [0, 39], [6, 43], [88, 50], [91, 49], [91, 45], [86, 45], [20, 40]]);
  lathe(107, 506, 0, 0, -1, [[89, 50], [91, 50], [91, 46]], 2);
  lathe(107, 506, 0, 0, -1, [[58, 0], [58, 43]], 3);
  for (const [x, r] of [[595, 95], [107, 57]]) {
    for (let i = 0; i < r * 60; ++i) {
      const a = tau * random(), d = r * sqrt(random()) * (1 + random() ** 5 * .95);
      clouds[0].push(x + d * cos(a), 510, d * sin(a));
    }
  }
  const points = clouds.map(array => Float32Array.from(array));
  const stream = Array.from({ length: 1000 }, () => [random(), random() - .5, random() - .5]);
  // Draw the cloud into one pixel buffer instead of making a canvas call per point.
  const bitmap = ctx.createImageData(1140, 893);
  const pixels = bitmap.data;
  const inks = [[24, 34, 33, .4], [21, 28, 27, .66], [14, 23, 22, .56], [195, 75, 36, .71]];

  function stamp(i, ink, weight) {
    pixels[i] = ink[0];
    pixels[i + 1] = ink[1];
    pixels[i + 2] = ink[2];
    pixels[i + 3] += (255 - pixels[i + 3]) * ink[3] * weight;
  }

  let time = 0, yaw = 0, target = 0, visible = false, frame, previous;
  function draw() {
    const angle = .23 + .085 * sin(time * .55) + yaw;
    const a = cos(angle), b = sin(angle);
    const tilt = .245 + .035 * cos(time * .55);
    const c = cos(tilt), d = sin(tilt);
    pixels.fill(0);
    function dot(x, y, z, ink) {
      const dx = x - 359;
      const px = (370 + dx * a + z * b) * 1.5;
      const py = (295 + (y - 295) * c + (z * a - dx * b) * d) * 1.5;
      if (px < 0 || px >= bitmap.width - 2) return;
      const col = Math.floor(px), row = Math.floor(py);
      const start = 4 * (row * bitmap.width + col);
      const right = px - col, bottom = py - row;
      // Distribute a two-pixel point across the surrounding pixels for smooth parallax.
      for (let j = 0; j < 3; j++) {
        const i = start + 4 * j * bitmap.width;
        const weight = j === 0 ? 1 - bottom : j === 1 ? 1 : bottom;
        stamp(i, ink, (1 - right) * weight);
        stamp(i + 4, ink, weight);
        stamp(i + 8, ink, right * weight);
      }
    }
    points.forEach((cloud, index) => {
      for (let i = 0; i < cloud.length; i += 3) dot(cloud[i], cloud[i+1], cloud[i+2], inks[index]);
    });
    for (const [start, x, z] of stream) {
      const t = (start + time * 1.85) % 1;
      const spread = 11 + 7 * t;
      dot(147 - 45 * t + x * spread, 305 + 25 * t + 118 * t * t, z * spread, inks[3]);
    }
    ctx.putImageData(bitmap, 0, 0);
  }

  function step(now) {
    if (now - previous >= 32) {
      time += Math.min(.1, (now - previous) / 1000);
      previous = now;
      yaw += (target - yaw) * .1;
      draw();
    }
    frame = requestAnimationFrame(step);
  }
  function update() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || document.body.classList.contains('still')) return;
    previous = performance.now();
    frame = requestAnimationFrame(step);
  }
  function motion(still) {
    document.body.classList.toggle('still', still);
    document.dispatchEvent(new Event('motionchange'));
    toggle.setAttribute('aria-label', still ? label('Play animation', '播放动画') : label('Pause animation', '暂停动画'));
    update();
  }
  toggle.onclick = () => motion(!document.body.classList.contains('still'));
  motion(prefersStill.matches);
  prefersStill.onchange = e => motion(e.matches);
  document.addEventListener('visibilitychange', update);
  canvas.onpointermove = e => { target = .32 * (e.offsetX / canvas.clientWidth - .5); };
  canvas.onpointerleave = () => { target = 0; };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  draw();
})();
