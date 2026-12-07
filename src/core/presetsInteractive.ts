import type { WallpaperItem } from './types';

export const INTERACTIVE_BUILTIN_WALLPAPERS: WallpaperItem[] = [
  {
    id: 'misty-glass',
    name: 'Misty Glass',
    description:
      'Steamy condensation window over a quiet alpine twilight view. Draw anywhere with your finger—strokes stay clear for 10 seconds before soft fog slowly returns.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#94B8C4',
    surfaceHex: '#18242C',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-08',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #16222a; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var sceneCanvas = document.createElement('canvas');
  var sceneCtx = sceneCanvas.getContext('2d');
  var fogBase = document.createElement('canvas');
  var fogBaseCtx = fogBase.getContext('2d');
  var fogWork = document.createElement('canvas');
  var fogWorkCtx = fogWork.getContext('2d');
  var brushSprite = document.createElement('canvas');
  brushSprite.width = 64;
  brushSprite.height = 64;
  var bsCtx = brushSprite.getContext('2d');
  var bsGrad = bsCtx.createRadialGradient(32, 32, 8, 32, 32, 32);
  bsGrad.addColorStop(0, 'rgba(0,0,0,1)');
  bsGrad.addColorStop(0.65, 'rgba(0,0,0,0.72)');
  bsGrad.addColorStop(1, 'rgba(0,0,0,0)');
  bsCtx.fillStyle = bsGrad;
  bsCtx.fillRect(0, 0, 64, 64);

  var w = 0, h = 0, fw = 0, fh = 0, scale = 0.5;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var visible = true, t = 0;
  var offsetX = 0.5, targetOffset = 0.5;
  var strokes = []; // { x, y, r, born }
  var lastDraw = null;

  var HOLD_MS = 10000;
  var FADE_MS = 4500;

  function buildClearScene() {
    var sw = Math.max(2, Math.floor(w * 1.16));
    var sh = Math.max(2, Math.floor(h));
    sceneCanvas.width = sw;
    sceneCanvas.height = sh;

    // Crisp alpine dusk vista outside the window
    var sky = sceneCtx.createLinearGradient(0, 0, 0, sh);
    sky.addColorStop(0, '#0D1B2A');
    sky.addColorStop(0.36, '#1E3448');
    sky.addColorStop(0.62, '#4A5E6D');
    sky.addColorStop(0.80, '#B07B56');
    sky.addColorStop(1, '#1A242B');
    sceneCtx.fillStyle = sky;
    sceneCtx.fillRect(0, 0, sw, sh);

    // Warm distant amber sunset / cabin glow
    var glow = sceneCtx.createRadialGradient(sw * 0.52, sh * 0.66, 10, sw * 0.52, sh * 0.66, Math.max(sw, sh) * 0.58);
    glow.addColorStop(0, 'rgba(255, 206, 142, 0.52)');
    glow.addColorStop(0.45, 'rgba(218, 140, 88, 0.20)');
    glow.addColorStop(1, 'rgba(20, 34, 48, 0)');
    sceneCtx.fillStyle = glow;
    sceneCtx.fillRect(0, 0, sw, sh);

    // Distant mountain range 1
    sceneCtx.beginPath();
    sceneCtx.moveTo(0, sh);
    for (var x = 0; x <= sw + 16; x += 16) {
      var y1 = sh * 0.68 - Math.sin(x * 0.0085 + 0.6) * 42 - Math.cos(x * 0.019) * 18;
      sceneCtx.lineTo(x, y1);
    }
    sceneCtx.lineTo(sw, sh);
    sceneCtx.closePath();
    sceneCtx.fillStyle = '#203240';
    sceneCtx.fill();

    // Closer pine-ridge silhouette
    sceneCtx.beginPath();
    sceneCtx.moveTo(0, sh);
    for (var x2 = 0; x2 <= sw + 12; x2 += 12) {
      var y2 = sh * 0.78 - Math.sin(x2 * 0.011 + 2.2) * 30 - Math.cos(x2 * 0.028) * 10;
      sceneCtx.lineTo(x2, y2);
    }
    sceneCtx.lineTo(sw, sh);
    sceneCtx.closePath();
    sceneCtx.fillStyle = '#121E26';
    sceneCtx.fill();

    // Warm distant lights along valley floor
    var lights = [
      [0.24, 0.79, 2.2, '#FFD79A'], [0.27, 0.80, 1.6, '#FFB970'],
      [0.54, 0.77, 2.6, '#FFE2B0'], [0.58, 0.78, 1.8, '#FFC478'],
      [0.74, 0.81, 2.0, '#FFD492'], [0.41, 0.82, 1.7, '#9ED8EA']
    ];
    for (var i = 0; i < lights.length; i++) {
      var l = lights[i];
      var lx = l[0] * sw, ly = l[1] * sh;
      var lg = sceneCtx.createRadialGradient(lx, ly, 0.5, lx, ly, l[2] * 9);
      lg.addColorStop(0, l[3]);
      lg.addColorStop(1, 'rgba(255, 200, 130, 0)');
      sceneCtx.fillStyle = lg;
      sceneCtx.beginPath();
      sceneCtx.arc(lx, ly, l[2] * 9, 0, Math.PI * 2);
      sceneCtx.fill();
    }
  }

  function buildFogTexture() {
    fw = Math.max(2, Math.floor(w * scale));
    fh = Math.max(2, Math.floor(h * scale));
    fogBase.width = fw;
    fogBase.height = fh;
    fogWork.width = fw;
    fogWork.height = fh;

    // Soft steamed-glass condensation gradient
    var fg = fogBaseCtx.createLinearGradient(0, 0, fw * 0.25, fh);
    fg.addColorStop(0, 'rgba(196, 212, 222, 0.86)');
    fg.addColorStop(0.45, 'rgba(210, 222, 230, 0.84)');
    fg.addColorStop(0.82, 'rgba(222, 214, 206, 0.86)');
    fg.addColorStop(1, 'rgba(176, 192, 204, 0.88)');
    fogBaseCtx.fillStyle = fg;
    fogBaseCtx.fillRect(0, 0, fw, fh);

    // Subtle organic steam clouds & fine frost grain
    for (var i = 0; i < 48; i++) {
      var gx = Math.random() * fw, gy = Math.random() * fh;
      var gr = 18 + Math.random() * 52;
      var cg = fogBaseCtx.createRadialGradient(gx, gy, 1, gx, gy, gr);
      cg.addColorStop(0, i % 2 === 0 ? 'rgba(240, 246, 250, 0.14)' : 'rgba(130, 152, 168, 0.10)');
      cg.addColorStop(1, 'rgba(210, 224, 232, 0)');
      fogBaseCtx.fillStyle = cg;
      fogBaseCtx.beginPath();
      fogBaseCtx.arc(gx, gy, gr, 0, Math.PI * 2);
      fogBaseCtx.fill();
    }
    for (var j = 0; j < 260; j++) {
      fogBaseCtx.fillStyle = 'rgba(255, 255, 255, ' + (0.04 + Math.random() * 0.08).toFixed(3) + ')';
      fogBaseCtx.fillRect(Math.random() * fw, Math.random() * fh, 1.2, 1.2);
    }
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildClearScene();
    buildFogTexture();
  }
  window.addEventListener('resize', resize);
  resize();

  function addStrokePoint(x, y, r) {
    var now = performance.now();
    strokes.push({ x: x, y: y, r: r, born: now });
    if (strokes.length > 950) strokes.shift();
  }

  function drawLine(x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var steps = Math.max(1, Math.ceil(dist / 7));
    for (var i = 1; i <= steps; i++) {
      var f = i / steps;
      addStrokePoint(x0 + dx * f, y0 + dy * f, 20 + Math.random() * 4);
    }
  }

  window.addEventListener('pointerdown', function(e) {
    lastDraw = { x: e.clientX, y: e.clientY };
    addStrokePoint(e.clientX, e.clientY, 22);
  });
  window.addEventListener('pointermove', function(e) {
    if (e.buttons > 0 || e.pointerType === 'touch') {
      if (lastDraw) {
        drawLine(lastDraw.x, lastDraw.y, e.clientX, e.clientY);
      } else {
        addStrokePoint(e.clientX, e.clientY, 21);
      }
      lastDraw = { x: e.clientX, y: e.clientY };
    }
  });
  window.addEventListener('pointerup', function() { lastDraw = null; });
  window.addEventListener('pointercancel', function() { lastDraw = null; });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.015;
    offsetX += (targetOffset - offsetX) * 0.06;
    var now = performance.now();

    // 1. Draw crisp clear scene behind the glass
    var shift = -offsetX * (sceneCanvas.width - w);
    ctx.drawImage(sceneCanvas, shift, 0, sceneCanvas.width, h);

    // 2. Compose fog mask with exact 10s hold + smooth 4.5s re-fogging
    fogWorkCtx.globalCompositeOperation = 'source-over';
    fogWorkCtx.clearRect(0, 0, fw, fh);
    fogWorkCtx.drawImage(fogBase, 0, 0);

    if (strokes.length > 0) {
      fogWorkCtx.globalCompositeOperation = 'destination-out';
      var writeIdx = 0;
      for (var i = 0; i < strokes.length; i++) {
        var st = strokes[i];
        var age = now - st.born;
        if (age >= HOLD_MS + FADE_MS) continue;
        strokes[writeIdx++] = st;

        var clearAlpha = 1;
        if (age > HOLD_MS) {
          var p = (age - HOLD_MS) / FADE_MS;
          clearAlpha = 1 - (p * p * (3 - 2 * p));
        }

        var sx = st.x * scale, sy = st.y * scale, sr = st.r * scale;
        fogWorkCtx.globalAlpha = clearAlpha;
        fogWorkCtx.drawImage(brushSprite, sx - sr, sy - sr, sr * 2, sr * 2);
      }
      fogWorkCtx.globalAlpha = 1;
      strokes.length = writeIdx;
    }

    // 3. Composite steamed fog onto window
    ctx.drawImage(fogWork, 0, 0, w, h);

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'celestial-fireworks',
    name: 'Celestial Fireworks',
    description:
      'Velvet midnight sky over reflective water with graceful chrysanthemum and willow fireworks—tap anywhere to detonate a grand-finale burst.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#F59E0B',
    surfaceHex: '#070C1A',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-06',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #060a17; touch-action: none; }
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
  var visible = true, t = 0;
  var offsetX = 0.5, targetOffset = 0.5;
  var stars = [], rockets = [], sparks = [], flashes = [];
  var autoTimer = 35;

  var palettes = [
    ['#FDE68A', '#F59E0B', '#FFFBEB'],
    ['#FDA4AF', '#F43F5E', '#FFE4E6'],
    ['#7DD3FC', '#38BDF8', '#E0F2FE'],
    ['#6EE7B7', '#10B981', '#D1FAE5'],
    ['#C4B5FD', '#818CF8', '#EEF2FF']
  ];

  function initStars() {
    stars = [];
    for (var i = 0; i < 56; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h * 0.72,
        r: 0.55 + Math.random() * 1.0,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initStars();
  }
  window.addEventListener('resize', resize);
  resize();

  function detonate(x, y, grand) {
    var pal = palettes[Math.floor(Math.random() * palettes.length)];
    var secondPal = palettes[Math.floor(Math.random() * palettes.length)];
    var count = grand ? 112 : 54;
    var baseSpeed = grand ? 4.4 : 2.9;
    var kind = grand ? 2 : Math.floor(Math.random() * 3); // 0: chrysanthemum, 1: willow, 2: dual-ring grand

    flashes.push({ x: x, y: y, r: grand ? 150 : 90, alpha: grand ? 0.34 : 0.20, col: pal[0] });

    for (var i = 0; i < count; i++) {
      var angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      var ringFactor = (kind === 2 && i % 3 === 0) ? 0.52 : (0.65 + Math.random() * 0.5);
      var speed = baseSpeed * ringFactor;
      var isInner = (kind === 2 && i % 3 === 0);
      sparks.push({
        x: x, y: y, px: x, py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: kind === 1 ? 0.962 : 0.972,
        grav: kind === 1 ? 0.048 : 0.032,
        alpha: 1,
        decay: (grand ? 0.010 : 0.013) + Math.random() * 0.008,
        size: (grand ? 2.1 : 1.6) + Math.random() * 0.9,
        color: isInner ? secondPal[0] : pal[i % pal.length],
        twinkle: Math.random() < 0.35
      });
    }
    if (sparks.length > 420) sparks.splice(0, sparks.length - 420);
  }

  function launchRocket(tx, ty, grand) {
    var startX = tx + (Math.random() - 0.5) * 34;
    var startY = h * 0.84;
    var dy = startY - ty;
    var frames = Math.max(22, Math.min(40, Math.floor(dy / 10)));
    rockets.push({
      x: startX, y: startY, px: startX, py: startY,
      vx: (tx - startX) / frames,
      vy: (ty - startY) / frames,
      ttl: frames,
      grand: grand
    });
  }

  window.addEventListener('pointerdown', function(e) {
    var ty = Math.min(e.clientY, h * 0.72);
    detonate(e.clientX, ty, true);
  });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.016;
    offsetX += (targetOffset - offsetX) * 0.06;

    // Slight motion-trail persistence against velvet midnight sky
    var horizonY = h * 0.82;
    var sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, 'rgba(5, 8, 20, 0.32)');
    sky.addColorStop(0.6, 'rgba(10, 18, 38, 0.32)');
    sky.addColorStop(1, 'rgba(18, 28, 52, 0.34)');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY);

    // Subtle stars
    var starShift = (offsetX - 0.5) * 20;
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      var a = 0.25 + 0.35 * Math.sin(t * 1.5 + st.phase);
      ctx.fillStyle = 'rgba(226, 236, 255, ' + a.toFixed(3) + ')';
      ctx.fillRect(st.x - starShift, st.y, st.r, st.r);
    }

    // Auto launch cadence
    autoTimer -= 1;
    if (autoTimer <= 0) {
      launchRocket(w * (0.18 + Math.random() * 0.64), h * (0.16 + Math.random() * 0.34), false);
      autoTimer = 68 + Math.floor(Math.random() * 64);
    }

    // Ambient burst flashes
    ctx.globalCompositeOperation = 'lighter';
    for (var f = flashes.length - 1; f >= 0; f--) {
      var fl = flashes[f];
      fl.alpha *= 0.88;
      if (fl.alpha < 0.01) { flashes.splice(f, 1); continue; }
      var fg = ctx.createRadialGradient(fl.x, fl.y, 2, fl.x, fl.y, fl.r);
      fg.addColorStop(0, fl.col);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = fl.alpha;
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ascending rockets
    for (var r = rockets.length - 1; r >= 0; r--) {
      var rk = rockets[r];
      rk.px = rk.x; rk.py = rk.y;
      rk.x += rk.vx; rk.y += rk.vy;
      rk.ttl -= 1;
      ctx.beginPath();
      ctx.moveTo(rk.px, rk.py);
      ctx.lineTo(rk.x, rk.y);
      ctx.strokeStyle = 'rgba(255, 226, 168, 0.85)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.stroke();
      if (rk.ttl <= 0) {
        detonate(rk.x, rk.y, rk.grand);
        rockets.splice(r, 1);
      }
    }

    // Exploding firework sparks
    for (var i = sparks.length - 1; i >= 0; i--) {
      var sp = sparks[i];
      sp.px = sp.x; sp.py = sp.y;
      sp.vx *= sp.drag;
      sp.vy = sp.vy * sp.drag + sp.grav;
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.alpha -= sp.decay;
      if (sp.alpha <= 0.02 || sp.y > horizonY) { sparks.splice(i, 1); continue; }

      var visAlpha = sp.twinkle ? sp.alpha * (0.45 + 0.55 * Math.sin(t * 28 + i)) : sp.alpha;
      ctx.save();
      ctx.globalAlpha = Math.max(0, visAlpha);
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = sp.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sp.px, sp.py);
      ctx.lineTo(sp.x, sp.y);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';

    // Quiet reflective dark water below horizon
    var water = ctx.createLinearGradient(0, horizonY, 0, h);
    water.addColorStop(0, '#070E1D');
    water.addColorStop(1, '#03060E');
    ctx.fillStyle = water;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Subtle shimmer reflections of active flashes & sparks in water
    for (var rf = 0; rf < flashes.length; rf++) {
      var flr = flashes[rf];
      var ry = horizonY + (horizonY - flr.y) * 0.24;
      if (ry < h) {
        var rg = ctx.createRadialGradient(flr.x, ry, 2, flr.x, ry, flr.r * 0.8);
        rg.addColorStop(0, flr.col);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalAlpha = flr.alpha * 0.45;
        ctx.fillStyle = rg;
        ctx.fillRect(flr.x - flr.r, horizonY, flr.r * 2, h - horizonY);
        ctx.restore();
      }
    }

    // Crisp horizon seam
    ctx.fillStyle = 'rgba(148, 178, 214, 0.14)';
    ctx.fillRect(0, horizonY, w, 1);

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'dusk-flock',
    name: 'Dusk Flock',
    description:
      'Amber-dusk sky with gliding bird silhouettes across parallax cloud layers. Tap any bird to scatter a soft puff of fluttering feathers.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#D98C5F',
    surfaceHex: '#182032',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-08',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #161d2d; touch-action: none; }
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
  var visible = true, t = 0;
  var offsetX = 0.5, targetOffset = 0.5;
  var birds = [], feathers = [], pulses = [], clouds = [];

  function spawnBird(fromEdge) {
    var dir = Math.random() < 0.5 ? 1 : -1;
    var depth = 0.58 + Math.random() * 0.72;
    return {
      x: fromEdge ? (dir === 1 ? -46 : w + 46) : (Math.random() * w),
      y: h * (0.14 + Math.random() * 0.50),
      vx: dir * (0.85 + Math.random() * 0.95) * depth,
      vy: (Math.random() - 0.5) * 0.14,
      dir: dir,
      depth: depth,
      flap: Math.random() * Math.PI * 2,
      flapSpeed: 0.13 + Math.random() * 0.06,
      glideTimer: Math.random() < 0.35 ? (40 + Math.random() * 75) : 0,
      flapCooldown: 55 + Math.random() * 90,
      falling: false,
      rot: 0,
      vrot: 0,
      alpha: 1
    };
  }

  function initSky() {
    birds = [];
    for (var i = 0; i < 10; i++) birds.push(spawnBird(false));
    clouds = [];
    for (var c = 0; c < 6; c++) {
      clouds.push({
        x: Math.random() * w,
        y: h * (0.18 + c * 0.095),
        rx: 75 + Math.random() * 95,
        ry: 16 + Math.random() * 18,
        speed: 0.09 + Math.random() * 0.12,
        alpha: 0.07 + Math.random() * 0.07
      });
    }
    feathers = [];
    pulses = [];
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initSky();
  }
  window.addEventListener('resize', resize);
  resize();

  function shootAt(cx, cy) {
    var hitAny = false;
    var parallaxShift = (offsetX - 0.5) * 40;
    for (var i = 0; i < birds.length; i++) {
      var b = birds[i];
      if (b.falling) continue;
      var bx = b.x - parallaxShift * b.depth;
      var dx = bx - cx, dy = b.y - cy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (!hitAny && dist < 46 * b.depth) {
        hitAny = true;
        b.falling = true;
        b.vx *= 0.35;
        b.vy = -1.5;
        b.vrot = (Math.random() < 0.5 ? 1 : -1) * 0.14;
        for (var f = 0; f < 10; f++) {
          var ang = Math.random() * Math.PI * 2;
          var spd = 0.7 + Math.random() * 2.0;
          feathers.push({
            x: bx, y: b.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.55,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 0.10,
            phase: Math.random() * Math.PI * 2,
            size: (4.5 + Math.random() * 3.8) * b.depth,
            alpha: 0.92
          });
        }
      } else if (dist < 175) {
        b.glideTimer = 0;
        b.vy -= (1 - dist / 175) * 1.15;
        b.flapSpeed = Math.min(0.28, b.flapSpeed + 0.08);
      }
    }
    pulses.push({ x: cx, y: cy, r: 6, maxR: hitAny ? 40 : 26, hit: hitAny, alpha: 0.82 });
    if (feathers.length > 65) feathers.splice(0, feathers.length - 65);
  }

  window.addEventListener('pointerdown', function(e) { shootAt(e.clientX, e.clientY); });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  // Realistic ornithological bird silhouette with articulated two-joint cambered wings, head, beak & forked tail
  function drawBird(b, drawX) {
    var s = 15.5 * b.depth;
    var depthAlpha = b.alpha * (0.62 + 0.38 * Math.min(1, b.depth));
    var bodyFill = b.depth > 0.92 ? '#121623' : '#242B3E';
    var farWingFill = b.depth > 0.92 ? '#1E2538' : '#31394F';

    // Wingbeat kinematics: shoulder leads, outer primary feathers flex with phase lag
    var gliding = b.glideTimer > 0 && !b.falling;
    var phase = b.flap;
    var shoulderLift = b.falling ? -0.45 : (gliding ? -0.22 : Math.sin(phase));
    var tipLag = b.falling ? -0.65 : (gliding ? -0.14 : Math.sin(phase - 0.72));

    var nearWristX = -s * 0.06;
    var nearWristY = -s * 0.08 + shoulderLift * s * 0.56;
    var nearTipX = -s * 0.62 + Math.abs(tipLag) * s * 0.14;
    var nearTipY = nearWristY + tipLag * s * 0.62 - s * 0.06;

    // Far wing slightly foreshortened and offset forward/up for true 3D side-quarter perspective
    var farWristX = s * 0.12;
    var farWristY = -s * 0.12 + shoulderLift * s * 0.44 - s * 0.08;
    var farTipX = -s * 0.30 + Math.abs(tipLag) * s * 0.10;
    var farTipY = farWristY + tipLag * s * 0.46 - s * 0.12;

    ctx.save();
    ctx.translate(drawX, b.y);
    var pitch = b.falling ? b.rot : Math.max(-0.35, Math.min(0.35, b.vy * 0.14 * b.dir));
    ctx.rotate(pitch);
    ctx.scale(b.dir, 1);
    ctx.globalAlpha = depthAlpha;

    // 1. Far wing (drawn behind body for depth)
    ctx.fillStyle = farWingFill;
    ctx.beginPath();
    ctx.moveTo(s * 0.16, -s * 0.06);
    ctx.quadraticCurveTo(farWristX + s * 0.10, farWristY - s * 0.06, farTipX, farTipY);
    ctx.quadraticCurveTo(farWristX - s * 0.18, farWristY + s * 0.12, -s * 0.18, -s * 0.02);
    ctx.closePath();
    ctx.fill();

    // 2. Aerodynamic bird body: fanned tail -> arched back -> neck & head -> sharp beak -> curved breast
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    // Upper forked tail feather
    ctx.moveTo(-s * 1.06, -s * 0.11);
    ctx.lineTo(-s * 0.54, -s * 0.06);
    // Smooth back & shoulder
    ctx.quadraticCurveTo(-s * 0.10, -s * 0.21, s * 0.36, -s * 0.14);
    // Neck & crown of head
    ctx.quadraticCurveTo(s * 0.54, -s * 0.20, s * 0.66, -s * 0.10);
    // Pointed beak
    ctx.lineTo(s * 0.85, -s * 0.04);
    ctx.lineTo(s * 0.67, s * 0.01);
    // Throat & full aerodynamic breast tapering to tail base
    ctx.quadraticCurveTo(s * 0.44, s * 0.18, s * 0.04, s * 0.19);
    ctx.quadraticCurveTo(-s * 0.30, s * 0.16, -s * 0.56, s * 0.05);
    // Lower forked tail feather & notch
    ctx.lineTo(-s * 1.02, s * 0.12);
    ctx.lineTo(-s * 0.78, s * 0.01);
    ctx.closePath();
    ctx.fill();

    // 3. Near articulated cambered wing (broad secondary inner wing tapering into swept primaries)
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.moveTo(s * 0.24, -s * 0.03);
    // Leading edge: shoulder to wrist to wingtip
    ctx.quadraticCurveTo(nearWristX + s * 0.18, nearWristY - s * 0.07, nearWristX, nearWristY);
    ctx.quadraticCurveTo((nearWristX + nearTipX) * 0.52, (nearWristY + nearTipY) * 0.48 - s * 0.04, nearTipX, nearTipY);
    // Trailing edge with realistic primary-to-secondary camber returning to rear flank
    ctx.quadraticCurveTo(nearWristX - s * 0.26, nearWristY + s * 0.20, -s * 0.28, s * 0.08);
    ctx.closePath();
    ctx.fill();

    // Subtle warm sunset under-rim highlight on foreground birds
    if (b.depth > 0.88 && !b.falling) {
      ctx.strokeStyle = 'rgba(246, 178, 122, 0.28)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(s * 0.62, s * 0.02);
      ctx.quadraticCurveTo(s * 0.24, s * 0.18, -s * 0.34, s * 0.11);
      ctx.stroke();
    }

    ctx.restore();
  }

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.015;
    offsetX += (targetOffset - offsetX) * 0.06;

    // Warm cinematic golden-dusk sky
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#12192B');
    sky.addColorStop(0.38, '#26324B');
    sky.addColorStop(0.68, '#7A4F48');
    sky.addColorStop(0.86, '#D6895E');
    sky.addColorStop(1, '#261D22');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Low setting sun halo
    var sunX = w * (0.34 + offsetX * 0.32);
    var sunY = h * 0.79;
    var sun = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, Math.max(w, h) * 0.52);
    sun.addColorStop(0, 'rgba(255, 224, 174, 0.52)');
    sun.addColorStop(0.38, 'rgba(235, 146, 94, 0.22)');
    sun.addColorStop(1, 'rgba(40, 48, 72, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Drifting twilight clouds
    for (var c = 0; c < clouds.length; c++) {
      var cl = clouds[c];
      cl.x += cl.speed;
      if (cl.x - cl.rx > w) cl.x = -cl.rx;
      var cg = ctx.createRadialGradient(cl.x, cl.y, 4, cl.x, cl.y, cl.rx);
      cg.addColorStop(0, 'rgba(255, 214, 184, ' + cl.alpha.toFixed(3) + ')');
      cg.addColorStop(1, 'rgba(255, 214, 184, 0)');
      ctx.save();
      ctx.translate(cl.x - (offsetX - 0.5) * 24, cl.y);
      ctx.scale(1, cl.ry / cl.rx);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, cl.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Update & render birds with realistic flap-then-glide cadence
    var parallaxShift = (offsetX - 0.5) * 40;
    for (var i = 0; i < birds.length; i++) {
      var b = birds[i];
      if (b.falling) {
        b.vy += 0.14;
        b.x += b.vx;
        b.y += b.vy;
        b.rot += b.vrot;
        b.alpha = Math.max(0, b.alpha - 0.015);
        if (b.y > h * 0.90 || b.alpha <= 0.02) {
          birds[i] = spawnBird(true);
          continue;
        }
      } else {
        if (b.glideTimer > 0) {
          b.glideTimer -= 1;
          b.vy += (0.012 - b.vy * 0.02); // Gentle soaring descent
        } else {
          b.flap += b.flapSpeed;
          b.flapSpeed += (0.145 - b.flapSpeed) * 0.02;
          // Subtle vertical lift bob synced to wing downstroke
          b.vy += (-Math.cos(b.flap) * 0.018 - b.vy * 0.035);
          b.flapCooldown -= 1;
          if (b.flapCooldown <= 0 && Math.abs(Math.sin(b.flap)) < 0.25) {
            b.glideTimer = 45 + Math.random() * 80;
            b.flapCooldown = 80 + Math.random() * 110;
          }
        }
        b.x += b.vx;
        b.y += b.vy;
        if (b.y < h * 0.11) b.vy += 0.07;
        if (b.y > h * 0.66) { b.vy -= 0.07; b.glideTimer = 0; }
        if ((b.dir === 1 && b.x > w + 60) || (b.dir === -1 && b.x < -60)) {
          birds[i] = spawnBird(true);
          continue;
        }
      }
      drawBird(b, b.x - parallaxShift * b.depth);
    }

    // Fluttering curved quill feathers
    for (var f = feathers.length - 1; f >= 0; f--) {
      var ft = feathers[f];
      ft.vx *= 0.96;
      ft.vy = ft.vy * 0.95 + 0.032;
      ft.x += ft.vx + Math.sin(t * 3.6 + ft.phase) * 0.52;
      ft.y += ft.vy;
      ft.rot += ft.vrot;
      ft.alpha -= 0.0065;
      if (ft.alpha <= 0.02 || ft.y > h) { feathers.splice(f, 1); continue; }
      ctx.save();
      ctx.translate(ft.x, ft.y);
      ctx.rotate(ft.rot);
      ctx.beginPath();
      ctx.moveTo(-ft.size, 0);
      ctx.quadraticCurveTo(0, -ft.size * 0.42, ft.size, 0);
      ctx.quadraticCurveTo(0, ft.size * 0.26, -ft.size, 0);
      ctx.fillStyle = 'rgba(22, 26, 40, ' + ft.alpha.toFixed(3) + ')';
      ctx.fill();
      ctx.restore();
    }

    // Minimalist tap reticle rings
    for (var p = pulses.length - 1; p >= 0; p--) {
      var pl = pulses[p];
      pl.r += (pl.maxR - pl.r) * 0.22;
      pl.alpha *= 0.86;
      if (pl.alpha < 0.03) { pulses.splice(p, 1); continue; }
      ctx.beginPath();
      ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
      ctx.strokeStyle = pl.hit
        ? 'rgba(255, 234, 198, ' + pl.alpha.toFixed(3) + ')'
        : 'rgba(255, 255, 255, ' + (pl.alpha * 0.45).toFixed(3) + ')';
      ctx.lineWidth = pl.hit ? 1.8 : 1.0;
      ctx.stroke();
    }

    // Distant mountain ridge silhouette at bottom
    var ridgeShift = (offsetX - 0.5) * 30;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (var rx = 0; rx <= w + 18; rx += 18) {
      var ry = h * 0.87 - Math.sin((rx + ridgeShift) * 0.008) * 24 - Math.cos((rx + ridgeShift) * 0.021) * 10;
      ctx.lineTo(rx, ry);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = '#12151E';
    ctx.fill();

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'pond-hunter',
    name: 'Pond Hunter',
    description:
      'Minimalist botanical pond where a watchful corner frog tracks buzzing flies and flicks its elastic tongue automatically—or instantly on any fly you tap.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#4ADE80',
    surfaceHex: '#0A1C1A',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-08',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #091a18; touch-action: none; }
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
  var visible = true, t = 0;
  var offsetX = 0.5, targetOffset = 0.5;
  var flies = [], ripples = [], pads = [];

  var frog = {
    x: 68, y: 520, angle: -0.65, targetAngle: -0.65,
    blink: 0, blinkTimer: 160, gulp: 0,
    tongue: { active: false, progress: 0, retracting: false, targetFly: null, tx: 0, ty: 0 },
    autoHuntTimer: 140
  };

  function spawnFly(fromEdge) {
    var fx = fromEdge
      ? (Math.random() < 0.5 ? w + 20 : Math.random() * w)
      : (w * 0.25 + Math.random() * w * 0.68);
    var fy = fromEdge
      ? (Math.random() < 0.5 ? -20 : Math.random() * h * 0.65)
      : (h * 0.14 + Math.random() * h * 0.58);
    var vx = (Math.random() - 0.5) * 1.4;
    var vy = (Math.random() - 0.5) * 1.4;
    return {
      x: fx, y: fy,
      vx: vx, vy: vy,
      heading: Math.atan2(vy, vx),
      wingPhase: Math.random() * Math.PI * 2,
      buzzPhase: Math.random() * Math.PI * 2,
      caught: false
    };
  }

  function initPond() {
    frog.x = Math.max(58, w * 0.18);
    frog.y = h - Math.max(76, h * 0.14);
    pads = [
      { x: frog.x, y: frog.y, r: Math.max(46, Math.min(w, h) * 0.17), notch: 0.45, color: '#1B4D3E', isHome: true },
      { x: w * 0.78, y: h * 0.24, r: 34, notch: 2.4, color: '#174036', isHome: false },
      { x: w * 0.84, y: h * 0.68, r: 28, notch: 4.1, color: '#1A483C', isHome: false },
      { x: w * 0.22, y: h * 0.28, r: 24, notch: 1.2, color: '#163D34', isHome: false }
    ];
    flies = [];
    for (var i = 0; i < 6; i++) flies.push(spawnFly(false));
    ripples = [];
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initPond();
  }
  window.addEventListener('resize', resize);
  resize();

  function strikeFly(fly) {
    if (!fly || frog.tongue.active) return;
    frog.tongue.active = true;
    frog.tongue.progress = 0;
    frog.tongue.retracting = false;
    frog.tongue.targetFly = fly;
    frog.tongue.tx = fly.x;
    frog.tongue.ty = fly.y;
    frog.targetAngle = Math.atan2(fly.y - frog.y, fly.x - frog.x);
    frog.autoHuntTimer = 175 + Math.floor(Math.random() * 110);
  }

  window.addEventListener('pointerdown', function(e) {
    var cx = e.clientX, cy = e.clientY;
    ripples.push({ x: cx, y: cy, r: 5, maxR: 92, alpha: 0.36 });

    // Pick closest fly to user's tap (generous 85px radius, or closest fly if tapping near one)
    var best = null, bestDist = 95;
    for (var i = 0; i < flies.length; i++) {
      var f = flies[i];
      if (f.caught) continue;
      var d = Math.hypot(f.x - cx, f.y - cy);
      if (d < bestDist) { bestDist = d; best = f; }
    }
    if (best) {
      strikeFly(best);
    } else if (!frog.tongue.active) {
      // Quick exploratory tongue flick toward tap point
      frog.tongue.active = true;
      frog.tongue.progress = 0;
      frog.tongue.retracting = false;
      frog.tongue.targetFly = null;
      frog.tongue.tx = cx;
      frog.tongue.ty = cy;
      frog.targetAngle = Math.atan2(cy - frog.y, cx - frog.x);
    }
  });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function drawLilyPad(p, shift) {
    var px = p.x + shift * (p.isHome ? 0.3 : 0.7);
    var py = p.y + Math.sin(t * 0.9 + p.notch) * 2.0;

    ctx.save();
    ctx.translate(px, py);

    // Submerged shadow
    ctx.beginPath();
    ctx.arc(5, 7, p.r, p.notch + 0.18, p.notch + Math.PI * 2 - 0.18);
    ctx.lineTo(5, 7);
    ctx.closePath();
    ctx.fillStyle = 'rgba(2, 10, 10, 0.32)';
    ctx.fill();

    // Pad body
    ctx.beginPath();
    ctx.arc(0, 0, p.r, p.notch + 0.18, p.notch + Math.PI * 2 - 0.18);
    ctx.lineTo(0, 0);
    ctx.closePath();
    var pg = ctx.createRadialGradient(-p.r * 0.25, -p.r * 0.25, 4, 0, 0, p.r);
    pg.addColorStop(0, '#2A6F56');
    pg.addColorStop(1, p.color);
    ctx.fillStyle = pg;
    ctx.fill();

    // Subtle botanical veins
    ctx.strokeStyle = 'rgba(134, 214, 174, 0.14)';
    ctx.lineWidth = 1;
    for (var v = 0; v < 7; v++) {
      var a = p.notch + 0.55 + v * 0.82;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * p.r * 0.85, Math.sin(a) * p.r * 0.85);
      ctx.stroke();
    }

    // Small lotus blossom on upper-right pad
    if (!p.isHome && p.r > 30) {
      for (var pet = 0; pet < 6; pet++) {
        ctx.save();
        ctx.rotate((pet * Math.PI) / 3 + 0.2);
        ctx.beginPath();
        ctx.ellipse(6, 0, 7, 3.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(248, 226, 232, 0.85)';
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
    }

    ctx.restore();
  }

  function drawFrog(fx, fy) {
    var breath = 1 + Math.sin(t * 2.4) * 0.032 + frog.gulp * 0.11;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(frog.angle);

    // Soft contact shadow on lily pad
    ctx.beginPath();
    ctx.ellipse(-2, 4, 22, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(4, 18, 14, 0.36)';
    ctx.fill();

    // Folded hind legs
    ctx.fillStyle = '#3B9A62';
    ctx.beginPath();
    ctx.ellipse(-10, -14, 12, 6.5, -0.45, 0, Math.PI * 2);
    ctx.ellipse(-10, 14, 12, 6.5, 0.45, 0, Math.PI * 2);
    ctx.fill();

    // Front toes perched forward
    ctx.strokeStyle = '#4BB474';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -10); ctx.lineTo(17, -14);
    ctx.moveTo(8, 10); ctx.lineTo(17, 14);
    ctx.stroke();

    // Sculpted botanical tree-frog body
    var bodyGrad = ctx.createRadialGradient(4, -4, 3, 0, 0, 22);
    bodyGrad.addColorStop(0, '#6EE79B');
    bodyGrad.addColorStop(0.58, '#3FA86B');
    bodyGrad.addColorStop(1, '#266E47');
    ctx.beginPath();
    ctx.ellipse(0, 0, 21 * breath, 16.5 * breath, 0, 0, Math.PI * 2);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Subtle dorsal ridge highlight
    ctx.beginPath();
    ctx.ellipse(-3, 0, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(210, 255, 224, 0.18)';
    ctx.fill();

    // Expressive tracking eyes
    var eyePos = [{ x: 11, y: -9 }, { x: 11, y: 9 }];
    for (var e = 0; e < 2; e++) {
      var ep = eyePos[e];
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, 5.4, 0, Math.PI * 2);
      ctx.fillStyle = '#52C47E';
      ctx.fill();

      if (frog.blink > 0.1) {
        ctx.strokeStyle = '#143826';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ep.x - 3, ep.y);
        ctx.lineTo(ep.x + 3, ep.y);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(ep.x + 0.8, ep.y, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#F7F9EC';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(ep.x + 2.0, ep.y, 2.0, 0, Math.PI * 2);
        ctx.fillStyle = '#0F1815';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(ep.x + 2.5, ep.y - 0.8, 0.75, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.016;
    offsetX += (targetOffset - offsetX) * 0.06;
    var shift = (offsetX - 0.5) * 28;
    var frogX = frog.x + shift * 0.3;
    var frogY = frog.y + Math.sin(t * 0.9 + 0.45) * 2.0;

    // Deep tranquil jade pond
    var bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#071514');
    bg.addColorStop(0.5, '#0C2321');
    bg.addColorStop(1, '#081817');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft sunlit water caustics
    var caustic = ctx.createRadialGradient(w * (0.3 + offsetX * 0.4), h * 0.3, 12, w * 0.5, h * 0.45, Math.max(w, h) * 0.72);
    caustic.addColorStop(0, 'rgba(92, 198, 172, 0.10)');
    caustic.addColorStop(1, 'rgba(7, 21, 20, 0)');
    ctx.fillStyle = caustic;
    ctx.fillRect(0, 0, w, h);

    // Ripples
    for (var r = ripples.length - 1; r >= 0; r--) {
      var rp = ripples[r];
      rp.r += 1.3;
      rp.alpha *= 0.975;
      if (rp.alpha < 0.015 || rp.r > rp.maxR) { ripples.splice(r, 1); continue; }
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(170, 232, 216, ' + rp.alpha.toFixed(3) + ')';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Lily pads
    for (var p = 0; p < pads.length; p++) {
      drawLilyPad(pads[p], shift);
    }

    // Update flies & find nearest target for frog gaze / auto-hunt
    var nearestFly = null, nearestDist = 9999;
    for (var i = 0; i < flies.length; i++) {
      var f = flies[i];
      f.wingPhase += 0.85;
      f.buzzPhase += 0.06;
      if (!f.caught) {
        f.vx += Math.sin(t * 2.1 + f.buzzPhase) * 0.09 + (Math.random() - 0.5) * 0.14;
        f.vy += Math.cos(t * 1.8 + f.buzzPhase) * 0.09 + (Math.random() - 0.5) * 0.14;
        f.vx *= 0.95;
        f.vy *= 0.95;
        f.x += f.vx;
        f.y += f.vy;

        // Keep flies hovering inside scenic pond region
        if (f.x < 28) f.vx += 0.3;
        if (f.x > w - 28) f.vx -= 0.3;
        if (f.y < 36) f.vy += 0.3;
        if (f.y > h - 64) f.vy -= 0.3;

        var d = Math.hypot(f.x - frogX, f.y - frogY);
        if (d < nearestDist) { nearestDist = d; nearestFly = f; }
      }
    }

    // Frog gaze, blink & automatic hunting cadence
    frog.gulp *= 0.92;
    frog.blinkTimer -= 1;
    if (frog.blinkTimer <= 0) {
      frog.blink = 1;
      frog.blinkTimer = 140 + Math.floor(Math.random() * 160);
    } else if (frog.blink > 0) {
      frog.blink = Math.max(0, frog.blink - 0.14);
    }

    if (!frog.tongue.active && nearestFly) {
      frog.targetAngle = Math.atan2(nearestFly.y - frogY, nearestFly.x - frogX);
      frog.autoHuntTimer -= 1;
      if (frog.autoHuntTimer <= 0 && nearestDist < Math.max(w, h) * 0.62) {
        strikeFly(nearestFly);
      }
    }
    var adiff = Math.atan2(Math.sin(frog.targetAngle - frog.angle), Math.cos(frog.targetAngle - frog.angle));
    frog.angle += adiff * 0.12;

    // Tongue strike physics
    var mouthX = frogX + Math.cos(frog.angle) * 18;
    var mouthY = frogY + Math.sin(frog.angle) * 18;

    if (frog.tongue.active) {
      var tn = frog.tongue;
      if (!tn.retracting) {
        if (tn.targetFly && !tn.targetFly.caught) {
          tn.tx = tn.targetFly.x;
          tn.ty = tn.targetFly.y;
        }
        tn.progress += 0.19;
        if (tn.progress >= 1) {
          tn.progress = 1;
          tn.retracting = true;
          if (tn.targetFly) {
            tn.targetFly.caught = true;
            ripples.push({ x: tn.tx, y: tn.ty, r: 4, maxR: 70, alpha: 0.42 });
          }
        }
      } else {
        tn.progress -= 0.15;
        if (tn.progress <= 0) {
          tn.active = false;
          tn.progress = 0;
          if (tn.targetFly) {
            var idx = flies.indexOf(tn.targetFly);
            if (idx >= 0) flies[idx] = spawnFly(true);
            frog.gulp = 1;
          }
          tn.targetFly = null;
        }
      }

      var tipX = mouthX + (tn.tx - mouthX) * tn.progress;
      var tipY = mouthY + (tn.ty - mouthY) * tn.progress;

      if (tn.targetFly && tn.targetFly.caught) {
        tn.targetFly.x = tipX;
        tn.targetFly.y = tipY;
      }

      // Draw frog first, then elastic coral-pink tongue on top
      drawFrog(frogX, frogY);

      ctx.beginPath();
      ctx.moveTo(mouthX, mouthY);
      ctx.lineTo(tipX, tipY);
      ctx.strokeStyle = '#F4728A';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tipX, tipY, 4.4, 0, Math.PI * 2);
      ctx.fillStyle = '#FB92A8';
      ctx.fill();
    } else {
      drawFrog(frogX, frogY);
    }

    // Draw realistic top-down buzzing houseflies (segmented body, amber compound eyes, veined vibrating wings, water shadow)
    for (var j = 0; j < flies.length; j++) {
      var fl = flies[j];
      var spd = Math.hypot(fl.vx, fl.vy);
      if (!fl.caught && spd > 0.15) {
        var desired = Math.atan2(fl.vy, fl.vx);
        var hdiff = Math.atan2(Math.sin(desired - fl.heading), Math.cos(desired - fl.heading));
        fl.heading += hdiff * 0.18;
      }

      // Hover shadow projected onto the pond surface below the fly
      ctx.save();
      ctx.translate(fl.x + 6, fl.y + 10);
      ctx.rotate(fl.heading);
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 10, 10, 0.30)';
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(fl.x, fl.y);
      ctx.rotate(fl.heading);

      // Tiny fine legs tucked beneath thorax
      ctx.strokeStyle = 'rgba(18, 24, 26, 0.78)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(1.5, -2); ctx.lineTo(4.5, -5.2);
      ctx.moveTo(1.5, 2); ctx.lineTo(4.5, 5.2);
      ctx.moveTo(-0.5, -2.2); ctx.lineTo(-1.2, -5.6);
      ctx.moveTo(-0.5, 2.2); ctx.lineTo(-1.2, 5.6);
      ctx.moveTo(-2.8, -2); ctx.lineTo(-5.8, -4.6);
      ctx.moveTo(-2.8, 2); ctx.lineTo(-5.8, 4.6);
      ctx.stroke();

      // Segmented oval abdomen (metallic olive-charcoal with subtle pale bands so it reads cleanly)
      ctx.beginPath();
      ctx.ellipse(-3.6, 0, 4.2, 2.7, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#364144';
      ctx.fill();
      ctx.strokeStyle = 'rgba(182, 204, 198, 0.38)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(-2.4, -2.1); ctx.lineTo(-2.4, 2.1);
      ctx.moveTo(-4.4, -2.3); ctx.lineTo(-4.4, 2.3);
      ctx.moveTo(-6.2, -1.6); ctx.lineTo(-6.2, 1.6);
      ctx.stroke();

      // Thorax
      ctx.beginPath();
      ctx.ellipse(1.1, 0, 2.7, 2.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#242D30';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(1.2, -0.5, 1.5, 0.7, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(176, 206, 202, 0.34)';
      ctx.fill();

      // Head + two reddish-amber compound eyes + tiny antennae
      ctx.beginPath();
      ctx.arc(4.2, 0, 1.85, 0, Math.PI * 2);
      ctx.fillStyle = '#1B2225';
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.ellipse(4.6, -1.15, 1.05, 0.75, 0.3, 0, Math.PI * 2);
      ctx.ellipse(4.6, 1.15, 1.05, 0.75, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(195, 215, 210, 0.55)';
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(5.6, -0.6); ctx.lineTo(7.1, -1.6);
      ctx.moveTo(5.6, 0.6); ctx.lineTo(7.1, 1.6);
      ctx.stroke();

      // High-frequency vibrating translucent V-swept wings (motion-blur double pass + crisp wing rim)
      var buzz = Math.sin(fl.wingPhase);
      var wingSweep = 0.58 + buzz * 0.28;
      for (var pass = 0; pass < 2; pass++) {
        var sweep = pass === 0 ? wingSweep : (wingSweep - buzz * 0.22);
        var wAlpha = pass === 0 ? 0.58 : 0.24;
        ctx.fillStyle = 'rgba(226, 244, 252, ' + wAlpha.toFixed(2) + ')';
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (wAlpha * 1.15).toFixed(2) + ')';
        ctx.lineWidth = 0.65;

        // Left wing (sweeps outward -Y and backward -X)
        ctx.save();
        ctx.translate(1.2, -1.2);
        ctx.rotate(-sweep);
        ctx.beginPath();
        ctx.ellipse(0, -4.8, 2.2, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
        if (pass === 0) ctx.stroke();
        ctx.restore();

        // Right wing (sweeps outward +Y and backward -X)
        ctx.save();
        ctx.translate(1.2, 1.2);
        ctx.rotate(sweep);
        ctx.beginPath();
        ctx.ellipse(0, 4.8, 2.2, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
        if (pass === 0) ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
];
