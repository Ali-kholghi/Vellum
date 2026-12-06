import type { WallpaperItem } from './types';

export const BUILTIN_WALLPAPERS: WallpaperItem[] = [
  {
    id: 'kinetic-silk',
    name: 'Kinetic Silk',
    description:
      'Ultra-lightweight fluid interference ribbons that ripple gently under fingertips and glide smoothly across Android home screen pages.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#0F766E',
    surfaceHex: '#0C1618',
    createdAt: '2026-11-12',
    updatedAt: '2026-11-12',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #091315; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var t = 0;
  var offsetX = 0.5, targetOffset = 0.5;
  var pointer = { x: 0.5, y: 0.5, energy: 0 };
  var visible = true;

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function setPointer(clientX, clientY, boost) {
    pointer.x = clientX / Math.max(w, 1);
    pointer.y = clientY / Math.max(h, 1);
    pointer.energy = Math.min(1, pointer.energy + boost);
  }

  window.addEventListener('pointerdown', function(e) { setPointer(e.clientX, e.clientY, 0.9); });
  window.addEventListener('pointermove', function(e) {
    if (e.buttons > 0 || e.pointerType === 'touch') setPointer(e.clientX, e.clientY, 0.35);
    else setPointer(e.clientX, e.clientY, 0.08);
  });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  var bands = [
    { color: 'rgba(19, 138, 126, 0.34)', amp: 46, freq: 0.0055, speed: 0.65, yBase: 0.34 },
    { color: 'rgba(42, 168, 152, 0.25)', amp: 58, freq: 0.0042, speed: 0.48, yBase: 0.48 },
    { color: 'rgba(182, 224, 214, 0.16)', amp: 38, freq: 0.0068, speed: 0.85, yBase: 0.62 },
    { color: 'rgba(218, 174, 114, 0.14)', amp: 44, freq: 0.0049, speed: 0.38, yBase: 0.75 }
  ];

  function draw() {
    if (!visible) { requestAnimationFrame(draw); return; }
    t += 0.012;
    offsetX += (targetOffset - offsetX) * 0.08;
    pointer.energy *= 0.96;

    var bg = ctx.createLinearGradient(0, 0, w * 0.3, h);
    bg.addColorStop(0, '#071214');
    bg.addColorStop(0.55, '#0D1E22');
    bg.addColorStop(1, '#10181D');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft ambient radial bloom following launcher offset
    var gx = w * (0.25 + offsetX * 0.5);
    var gy = h * 0.38;
    var glow = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(w, h) * 0.72);
    glow.addColorStop(0, 'rgba(30, 146, 134, 0.22)');
    glow.addColorStop(0.6, 'rgba(15, 76, 82, 0.06)');
    glow.addColorStop(1, 'rgba(7, 18, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    for (var b = 0; b < bands.length; b++) {
      var band = bands[b];
      ctx.beginPath();
      var baseY = h * band.yBase;
      ctx.moveTo(0, h);
      for (var x = 0; x <= w + 16; x += 14) {
        var nx = x / Math.max(w, 1);
        var dx = nx - pointer.x;
        var dy = band.yBase - pointer.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var ripple = Math.exp(-dist * 5.2) * Math.sin(dist * 24 - t * 6) * 44 * pointer.energy;
        var parallaxShift = (offsetX - 0.5) * (95 + b * 40);
        var wave =
          Math.sin((x + parallaxShift) * band.freq + t * band.speed + b * 1.4) * band.amp +
          Math.cos((x - parallaxShift * 0.5) * (band.freq * 1.6) - t * 0.4) * (band.amp * 0.42);
        ctx.lineTo(x, baseY + wave + ripple);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = band.color;
      ctx.fill();

      ctx.strokeStyle = 'rgba(220, 245, 240, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'obsidian-contours',
    name: 'Obsidian Contours',
    description:
      'Architectural elevation isolines rendered on deep charcoal glass. Touch elevates local terrain peaks in real time.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#C28A4B',
    surfaceHex: '#121214',
    createdAt: '2026-11-15',
    updatedAt: '2026-11-15',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #101113; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var t = 0, offset = 0.5, smoothOffset = 0.5;
  var touch = { x: 0.5, y: 0.45, strength: 0 };
  var visible = true;

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('pointerdown', function(e) {
    touch.x = e.clientX / w; touch.y = e.clientY / h; touch.strength = 1;
  });
  window.addEventListener('pointermove', function(e) {
    touch.x = e.clientX / w; touch.y = e.clientY / h;
    touch.strength = Math.max(touch.strength, e.buttons > 0 ? 1 : 0.45);
  });
  window.addEventListener('vellum:offset', function(e) { offset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function draw() {
    if (!visible) { requestAnimationFrame(draw); return; }
    t += 0.008;
    smoothOffset += (offset - smoothOffset) * 0.08;
    touch.strength *= 0.965;

    ctx.fillStyle = '#111214';
    ctx.fillRect(0, 0, w, h);

    var lines = 22;
    for (var i = 0; i < lines; i++) {
      var ratio = i / (lines - 1);
      var yBase = h * (0.08 + ratio * 0.84);
      ctx.beginPath();
      for (var x = -10; x <= w + 10; x += 12) {
        var nx = x / Math.max(w, 1);
        var shift = (smoothOffset - 0.5) * 1.4;
        var elev =
          Math.sin((nx + shift) * 4.4 + t + i * 0.25) * 16 +
          Math.cos((nx - shift * 0.5) * 8.2 - t * 0.7 + i * 0.14) * 8;
        var dx = nx - touch.x;
        var dy = (yBase / Math.max(h, 1)) - touch.y;
        var d2 = dx * dx + dy * dy;
        var peak = Math.exp(-d2 * 18) * 38 * touch.strength;
        var y = yBase + elev - peak;
        if (x === -10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      var isHighlight = i % 5 === 0;
      ctx.strokeStyle = isHighlight
        ? 'rgba(208, 158, 98, 0.48)'
        : 'rgba(225, 226, 222, ' + (0.09 + ratio * 0.1).toFixed(3) + ')';
      ctx.lineWidth = isHighlight ? 1.35 : 0.9;
      ctx.stroke();
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'solar-chrono',
    name: 'Solar Horizon',
    description:
      'Minimalist sun-arc ambient wallpaper that tracks real local time of day and reacts to touch with warm atmospheric shimmer.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#C25E3B',
    surfaceHex: '#1B1917',
    createdAt: '2026-11-18',
    updatedAt: '2026-11-18',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #191716; touch-action: none; font-family: -apple-system, sans-serif; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var t = 0, offset = 0.5, smoothOffset = 0.5;
  var pulse = 0, visible = true;

  function resize() {
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('pointerdown', function() { pulse = 1; });
  window.addEventListener('vellum:offset', function(e) { offset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function draw() {
    if (!visible) { requestAnimationFrame(draw); return; }
    t += 0.01;
    smoothOffset += (offset - smoothOffset) * 0.07;
    pulse *= 0.94;

    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#16171C');
    sky.addColorStop(0.45, '#2A2326');
    sky.addColorStop(0.72, '#5F3B34');
    sky.addColorStop(1, '#1A1615');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    var sunX = w * (0.28 + smoothOffset * 0.44);
    var sunY = h * 0.56 + Math.sin(t * 0.6) * 8;
    var sunR = Math.min(w, h) * (0.21 + pulse * 0.03);

    // Atmospheric corona
    var halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 2.8);
    halo.addColorStop(0, 'rgba(244, 166, 114, 0.52)');
    halo.addColorStop(0.45, 'rgba(208, 102, 68, 0.16)');
    halo.addColorStop(1, 'rgba(26, 22, 21, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Orbital hairline ring
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.72, Math.min(w, h) * 0.56, Math.PI * 1.12, Math.PI * 1.88);
    ctx.strokeStyle = 'rgba(255, 228, 208, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Solar disc
    var disc = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
    disc.addColorStop(0, '#FBE2C6');
    disc.addColorStop(0.6, '#E89262');
    disc.addColorStop(1, '#B34D38');
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fillStyle = disc;
    ctx.fill();

    // Horizon plane
    var horizonY = h * 0.69;
    var sea = ctx.createLinearGradient(0, horizonY, 0, h);
    sea.addColorStop(0, 'rgba(21, 18, 18, 0.88)');
    sea.addColorStop(1, '#110F0F');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Subtle reflection lines on water
    for (var i = 0; i < 12; i++) {
      var ry = horizonY + 12 + i * ((h - horizonY - 24) / 12);
      var rw = sunR * (1.5 - i * 0.08) + Math.sin(t * 2 + i) * 14;
      ctx.fillStyle = 'rgba(244, 178, 130, ' + (0.24 - i * 0.017).toFixed(3) + ')';
      ctx.fillRect(sunX - rw * 0.5, ry, rw, 1.5);
    }

    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'magnetic-grid',
    name: 'Magnetic Field',
    description:
      'Precision vector compass needles arranged on matte paper slate. Every needle aligns instantaneously to your touch vector.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#2563EB',
    surfaceHex: '#EEF0F3',
    createdAt: '2026-11-22',
    updatedAt: '2026-11-22',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #ECEEEB; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var t = 0, offset = 0.5, smoothOffset = 0.5;
  var ptr = { x: 0, y: 0, active: false };
  var visible = true;

  function resize() {
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!ptr.active) { ptr.x = w * 0.5; ptr.y = h * 0.45; }
  }
  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('pointerdown', function(e) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.active = true; });
  window.addEventListener('pointermove', function(e) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.active = true; });
  window.addEventListener('vellum:offset', function(e) { offset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function draw() {
    if (!visible) { requestAnimationFrame(draw); return; }
    t += 0.015;
    smoothOffset += (offset - smoothOffset) * 0.08;

    ctx.fillStyle = '#ECEEEB';
    ctx.fillRect(0, 0, w, h);

    var targetX = ptr.active ? ptr.x : w * (0.25 + smoothOffset * 0.5) + Math.cos(t * 0.7) * 45;
    var targetY = ptr.active ? ptr.y : h * 0.48 + Math.sin(t * 0.55) * 60;

    var cols = 10, rows = 20;
    var padX = 24, padY = 44;
    var stepX = (w - padX * 2) / (cols - 1);
    var stepY = (h - padY * 2) / (rows - 1);

    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var x = padX + c * stepX;
        var y = padY + r * stepY;
        var dx = targetX - x;
        var dy = targetY - y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var angle = Math.atan2(dy, dx) + (smoothOffset - 0.5) * 0.6;
        var proximity = Math.max(0, 1 - dist / (Math.min(w, h) * 0.72));
        var len = 7 + proximity * 9;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(-len * 0.45, 0);
        ctx.lineTo(len * 0.55, 0);
        ctx.strokeStyle = proximity > 0.35
          ? 'rgba(15, 118, 110, ' + (0.35 + proximity * 0.65).toFixed(2) + ')'
          : 'rgba(24, 28, 32, 0.24)';
        ctx.lineWidth = 1.2 + proximity * 1.1;
        ctx.lineCap = 'round';
        ctx.stroke();

        if (proximity > 0.52) {
          ctx.beginPath();
          ctx.arc(len * 0.55, 0, 1.6, 0, Math.PI * 2);
          ctx.fillStyle = '#0F766E';
          ctx.fill();
        }
        ctx.restore();
      }
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();
</script>
</body>
</html>`,
  },
];

export const STARTER_HTML_TEMPLATE = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #10151c; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var w = 0, h = 0, t = 0, offset = 0.5;
  var ripples = [];

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('pointerdown', function(e) {
    ripples.push({ x: e.clientX, y: e.clientY, r: 8, a: 0.8 });
  });
  window.addEventListener('vellum:offset', function(e) { offset = e.detail.x; });

  function loop() {
    t += 0.015;
    var grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0f1722');
    grad.addColorStop(1, '#182c34');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Ambient center orbit
    var cx = w * (0.3 + offset * 0.4);
    var cy = h * 0.46;
    ctx.beginPath();
    ctx.arc(cx, cy, 74 + Math.sin(t) * 10, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 224, 212, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    for (var i = ripples.length - 1; i >= 0; i--) {
      var rp = ripples[i];
      rp.r += 3.2;
      rp.a *= 0.96;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 224, 212, ' + rp.a.toFixed(3) + ')';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (rp.a < 0.02) ripples.splice(i, 1);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
