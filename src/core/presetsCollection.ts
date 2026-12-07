import type { WallpaperItem } from './types';

export const EXTENDED_BUILTIN_WALLPAPERS: WallpaperItem[] = [
  {
    id: 'rain-on-glass',
    name: 'Rain on Glass',
    description:
      'Soft nocturnal city bokeh seen through rain-beaded glass, with fine resting droplets and smooth rolling drops gliding down the pane.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#6EA8BD',
    surfaceHex: '#0F1821',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-09',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #0c141c; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var bgCanvas = document.createElement('canvas');
  var bgCtx = bgCanvas.getContext('2d');
  var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var visible = true, t = 0;
  var offsetX = 0.5, targetOffset = 0.5;
  var staticDrops = [], runners = [], trailBeads = [];

  var bokehSeeds = [
    { x: 0.18, y: 0.24, r: 0.14, c: [232, 168, 92, 0.28] },
    { x: 0.78, y: 0.20, r: 0.16, c: [96, 168, 198, 0.26] },
    { x: 0.52, y: 0.36, r: 0.19, c: [242, 196, 128, 0.20] },
    { x: 0.26, y: 0.56, r: 0.15, c: [198, 92, 82, 0.20] },
    { x: 0.80, y: 0.62, r: 0.18, c: [110, 178, 196, 0.22] },
    { x: 0.42, y: 0.78, r: 0.16, c: [228, 152, 84, 0.24] },
    { x: 0.68, y: 0.44, r: 0.11, c: [215, 232, 240, 0.16] },
    { x: 0.14, y: 0.76, r: 0.12, c: [108, 152, 188, 0.20] }
  ];

  function buildBackdrop() {
    var bw = Math.max(2, Math.floor(w * 1.16));
    var bh = Math.max(2, Math.floor(h));
    bgCanvas.width = bw;
    bgCanvas.height = bh;
    var grad = bgCtx.createLinearGradient(0, 0, 0, bh);
    grad.addColorStop(0, '#091119');
    grad.addColorStop(0.42, '#121E2A');
    grad.addColorStop(0.76, '#18242F');
    grad.addColorStop(1, '#0E151C');
    bgCtx.fillStyle = grad;
    bgCtx.fillRect(0, 0, bw, bh);

    var scale = Math.min(bw, bh);
    for (var i = 0; i < bokehSeeds.length; i++) {
      var b = bokehSeeds[i];
      var bx = b.x * bw, by = b.y * bh, br = b.r * scale;
      var rg = bgCtx.createRadialGradient(bx, by, br * 0.08, bx, by, br);
      rg.addColorStop(0, 'rgba(' + b.c[0] + ',' + b.c[1] + ',' + b.c[2] + ',' + b.c[3] + ')');
      rg.addColorStop(0.58, 'rgba(' + b.c[0] + ',' + b.c[1] + ',' + b.c[2] + ',' + (b.c[3] * 0.45) + ')');
      rg.addColorStop(1, 'rgba(' + b.c[0] + ',' + b.c[1] + ',' + b.c[2] + ',0)');
      bgCtx.fillStyle = rg;
      bgCtx.beginPath();
      bgCtx.arc(bx, by, br, 0, Math.PI * 2);
      bgCtx.fill();
    }

    var haze = bgCtx.createLinearGradient(0, 0, bw, bh);
    haze.addColorStop(0, 'rgba(180, 210, 226, 0.05)');
    haze.addColorStop(0.5, 'rgba(20, 32, 44, 0.10)');
    haze.addColorStop(1, 'rgba(235, 195, 145, 0.04)');
    bgCtx.fillStyle = haze;
    bgCtx.fillRect(0, 0, bw, bh);
  }

  function makeRunner(x, y) {
    return {
      x: x,
      y: y,
      r: 3.4 + Math.random() * 2.8,
      vy: 0.45 + Math.random() * 0.85,
      vx: 0,
      wobble: Math.random() * Math.PI * 2,
      pause: Math.random() * 1.4,
      trailAccum: 0,
      warm: Math.random() < 0.45
    };
  }

  function initDrops() {
    staticDrops = [];
    runners = [];
    trailBeads = [];
    var staticCount = Math.min(88, Math.max(54, Math.floor((w * h) / 4600)));
    for (var i = 0; i < staticCount; i++) {
      staticDrops.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.05 + Math.pow(Math.random(), 2.1) * 2.7,
        warm: Math.random() < 0.45
      });
    }
    var runnerCount = Math.min(18, Math.max(11, Math.floor(w / 28)));
    for (var j = 0; j < runnerCount; j++) {
      runners.push(makeRunner(Math.random() * w, Math.random() * h));
    }
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildBackdrop();
    initDrops();
  }
  window.addEventListener('resize', resize);
  resize();

  function addTouchDrop(cx, cy) {
    runners.push(makeRunner(cx + (Math.random() - 0.5) * 6, cy));
    if (runners.length > 30) runners.shift();
  }
  window.addEventListener('pointerdown', function(e) { addTouchDrop(e.clientX, e.clientY); });
  window.addEventListener('pointermove', function(e) {
    if ((e.buttons > 0 || e.pointerType === 'touch') && Math.random() < 0.25) {
      addTouchDrop(e.clientX, e.clientY);
    }
  });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function drawDrop(x, y, rx, ry, warm, detailed, alpha) {
    if (!detailed) {
      ctx.beginPath();
      ctx.arc(x + 0.5, y + 0.7, rx * 1.04, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(4, 9, 14, ' + (0.28 * alpha).toFixed(3) + ')';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = warm
        ? 'rgba(215, 198, 174, ' + (0.24 * alpha).toFixed(3) + ')'
        : 'rgba(176, 214, 232, ' + (0.22 * alpha).toFixed(3) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 242, 250, ' + (0.24 * alpha).toFixed(3) + ')';
      ctx.lineWidth = 0.55;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x - rx * 0.3, y - ry * 0.28, Math.max(0.55, rx * 0.28), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.70 * alpha).toFixed(3) + ')';
      ctx.fill();
      return;
    }

    ctx.beginPath();
    ctx.ellipse(x + 0.7, y + ry * 0.22, rx * 1.04, ry * 0.96, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(4, 9, 14, ' + (0.34 * alpha).toFixed(3) + ')';
    ctx.fill();

    var grad = ctx.createRadialGradient(x - rx * 0.25, y - ry * 0.25, rx * 0.1, x, y + ry * 0.15, ry * 1.15);
    grad.addColorStop(0, 'rgba(220, 240, 248, ' + (0.34 * alpha).toFixed(3) + ')');
    grad.addColorStop(0.55, 'rgba(120, 162, 188, ' + (0.14 * alpha).toFixed(3) + ')');
    grad.addColorStop(0.86, warm
      ? 'rgba(235, 186, 130, ' + (0.24 * alpha).toFixed(3) + ')'
      : 'rgba(155, 206, 226, ' + (0.22 * alpha).toFixed(3) + ')');
    grad.addColorStop(1, 'rgba(228, 244, 252, ' + (0.42 * alpha).toFixed(3) + ')');

    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 242, 250, ' + (0.28 * alpha).toFixed(3) + ')';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(x - rx * 0.32, y - ry * 0.26, Math.max(0.75, rx * 0.27), Math.max(0.65, ry * 0.18), -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.74 * alpha).toFixed(3) + ')';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x + rx * 0.14, y + ry * 0.44, Math.max(0.65, rx * 0.22), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245, 214, 168, ' + (0.36 * alpha).toFixed(3) + ')';
    ctx.fill();
  }

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.016;
    offsetX += (targetOffset - offsetX) * 0.07;

    var bgShift = -offsetX * (bgCanvas.width - w);
    ctx.drawImage(bgCanvas, bgShift, 0, bgCanvas.width, h);

    // Distant rain streaks outside window
    ctx.strokeStyle = 'rgba(195, 220, 236, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var s = 0; s < 22; s++) {
      var sx = ((s * 97 + t * 48) % (w + 80)) - 40;
      var sy = ((s * 173 + t * 440) % (h + 120)) - 60;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 5, sy + 28);
    }
    ctx.stroke();

    // Fine resting glass beads
    for (var i = 0; i < staticDrops.length; i++) {
      var sd = staticDrops[i];
      drawDrop(sd.x, sd.y, sd.r, sd.r * 1.08, sd.warm, sd.r >= 3.0, 1);
    }

    // Subtle fading micro-beads left behind rolling drops
    for (var tb = trailBeads.length - 1; tb >= 0; tb--) {
      var b = trailBeads[tb];
      b.alpha -= 0.0028;
      if (b.alpha <= 0.02) { trailBeads.splice(tb, 1); continue; }
      drawDrop(b.x, b.y, b.r, b.r * 1.08, b.warm, false, b.alpha);
    }

    // Smoothly gliding runner raindrops
    for (var j = 0; j < runners.length; j++) {
      var rn = runners[j];
      rn.pause -= 0.016;
      if (rn.pause > 0) {
        rn.vy *= 0.90;
      } else {
        rn.vy = Math.min(3.4, rn.vy + 0.018 + rn.r * 0.005);
        rn.wobble += 0.068;
        rn.vx = Math.sin(rn.wobble) * 0.25;
        if (Math.random() < 0.008) rn.pause = 0.24 + Math.random() * 0.65;
      }

      rn.x += rn.vx;
      rn.y += rn.vy;
      rn.trailAccum += rn.vy;

      if (rn.trailAccum > 13) {
        rn.trailAccum = 0;
        trailBeads.push({
          x: rn.x + (Math.random() - 0.5) * 1.8,
          y: rn.y - rn.r * 1.15,
          r: 0.95 + Math.random() * 1.05,
          warm: rn.warm,
          alpha: 0.76
        });
        if (trailBeads.length > 140) trailBeads.shift();
      }

      if (rn.y > h + 22) {
        runners[j] = makeRunner(Math.random() * w, -12 - Math.random() * 28);
        continue;
      }

      var ry = rn.r * (1.16 + Math.min(0.24, rn.vy * 0.06));
      drawDrop(rn.x, rn.y, rn.r, ry, rn.warm, true, 1);
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'alpine-snowfall',
    name: 'Alpine Snowfall',
    description:
      'Serene twilight snowstorm with three depth-of-field parallax layers, rotating crystalline flakes, and touch-driven mountain breeze gusts.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#93C5FD',
    surfaceHex: '#0C1826',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-06',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #0b1624; touch-action: none; }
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
  var gust = { x: 0.5, y: 0.5, vx: 0, vy: 0, energy: 0 };
  var lastPtr = null;
  var flakes = [];

  function initFlakes() {
    flakes = [];
    var total = 105;
    for (var i = 0; i < total; i++) {
      // Layer 0: distant dust, Layer 1: mid crystals, Layer 2: foreground soft bokeh
      var layer = i < 52 ? 0 : (i < 92 ? 1 : 2);
      var r = layer === 0 ? (1.0 + Math.random() * 1.4) :
              layer === 1 ? (2.6 + Math.random() * 3.0) :
                            (6.5 + Math.random() * 6.5);
      flakes.push({
        layer: layer,
        x: Math.random() * w,
        y: Math.random() * h,
        r: r,
        vy: layer === 0 ? (0.35 + Math.random() * 0.45) :
            layer === 1 ? (0.85 + Math.random() * 0.75) :
                          (1.45 + Math.random() * 0.9),
        vx: 0,
        swayAmp: 0.3 + Math.random() * 0.75,
        swayFreq: 0.6 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 0.018,
        alpha: layer === 0 ? (0.28 + Math.random() * 0.30) :
               layer === 1 ? (0.58 + Math.random() * 0.34) :
                             (0.16 + Math.random() * 0.18)
      });
    }
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initFlakes();
  }
  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('pointerdown', function(e) {
    lastPtr = { x: e.clientX, y: e.clientY };
    gust.x = e.clientX;
    gust.y = e.clientY;
    gust.vx = (Math.random() - 0.5) * 3.5;
    gust.vy = -1.2;
    gust.energy = 1;
  });
  window.addEventListener('pointermove', function(e) {
    if (e.buttons > 0 || e.pointerType === 'touch') {
      if (lastPtr) {
        gust.vx = Math.max(-7, Math.min(7, (e.clientX - lastPtr.x) * 0.38));
        gust.vy = Math.max(-4, Math.min(4, (e.clientY - lastPtr.y) * 0.25));
      }
      lastPtr = { x: e.clientX, y: e.clientY };
      gust.x = e.clientX;
      gust.y = e.clientY;
      gust.energy = 1;
    }
  });
  window.addEventListener('pointerup', function() { lastPtr = null; });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function drawCrystal(x, y, r, rot, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = 'rgba(232, 244, 255, ' + alpha.toFixed(3) + ')';
    ctx.lineWidth = 0.95;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (var k = 0; k < 3; k++) {
      var a = (k * Math.PI) / 3;
      var cx = Math.cos(a) * r, sy = Math.sin(a) * r;
      ctx.moveTo(-cx, -sy);
      ctx.lineTo(cx, sy);
      // Tiny crystal barbs
      if (r > 3.4) {
        var bx = Math.cos(a) * r * 0.58, by = Math.sin(a) * r * 0.58;
        var a1 = a + 0.65, a2 = a - 0.65, bl = r * 0.32;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a1) * bl, by + Math.sin(a1) * bl);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a2) * bl, by + Math.sin(a2) * bl);
        ctx.moveTo(-bx, -by);
        ctx.lineTo(-bx - Math.cos(a1) * bl, -by - Math.sin(a1) * bl);
        ctx.moveTo(-bx, -by);
        ctx.lineTo(-bx - Math.cos(a2) * bl, -by - Math.sin(a2) * bl);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.015;
    offsetX += (targetOffset - offsetX) * 0.06;
    gust.energy *= 0.965;

    // Deep arctic twilight sky
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#08111E');
    sky.addColorStop(0.52, '#122236');
    sky.addColorStop(0.86, '#1C3147');
    sky.addColorStop(1, '#243B52');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Soft silver moonlight glow drifting with launcher offset
    var mx = w * (0.28 + offsetX * 0.44);
    var my = h * 0.22;
    var moon = ctx.createRadialGradient(mx, my, 8, mx, my, Math.max(w, h) * 0.65);
    moon.addColorStop(0, 'rgba(186, 218, 248, 0.16)');
    moon.addColorStop(0.5, 'rgba(120, 168, 212, 0.06)');
    moon.addColorStop(1, 'rgba(12, 24, 38, 0)');
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, w, h);

    // Subtle distant alpine ridge silhouettes at bottom
    var ridgeShift = (offsetX - 0.5) * 45;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (var rx = 0; rx <= w + 20; rx += 20) {
      var ry = h * 0.87 - Math.sin((rx + ridgeShift) * 0.0065) * 28 - Math.cos((rx + ridgeShift) * 0.014) * 14;
      ctx.lineTo(rx, ry);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 20, 34, 0.42)';
    ctx.fill();

    var globalWind = Math.sin(t * 0.35) * 0.45 + 0.22;

    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      var depthScale = f.layer === 0 ? 0.35 : (f.layer === 1 ? 0.85 : 1.55);

      // Apply touch breeze gust
      if (gust.energy > 0.02) {
        var dx = f.x - gust.x, dy = f.y - gust.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 170) {
          var influence = (1 - dist / 170) * gust.energy * 0.18 * depthScale;
          f.vx += gust.vx * influence;
        }
      }
      f.vx *= 0.96;

      var sway = Math.sin(t * f.swayFreq + f.phase) * f.swayAmp;
      f.x += (globalWind * depthScale + sway * 0.55 + f.vx);
      f.y += f.vy;
      f.rot += f.rotSpeed;

      var px = f.x - (offsetX - 0.5) * (34 * depthScale);
      if (f.y > h + 20) { f.y = -20; f.x = Math.random() * w; f.vx = 0; }
      if (f.x < -30) f.x = w + 30;
      if (f.x > w + 30) f.x = -30;

      if (f.layer === 2) {
        // Large out-of-focus foreground snow bokeh
        var bg = ctx.createRadialGradient(px, f.y, 0, px, f.y, f.r);
        bg.addColorStop(0, 'rgba(236, 246, 255, ' + (f.alpha * 1.15).toFixed(3) + ')');
        bg.addColorStop(0.6, 'rgba(205, 228, 248, ' + (f.alpha * 0.55).toFixed(3) + ')');
        bg.addColorStop(1, 'rgba(180, 214, 244, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(px, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.layer === 1) {
        drawCrystal(px, f.y, f.r, f.rot, f.alpha);
      } else {
        ctx.beginPath();
        ctx.arc(px, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(220, 238, 255, ' + f.alpha.toFixed(3) + ')';
        ctx.fill();
      }
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'velvet-lava-lamp',
    name: 'Velvet Lava Lamp',
    description:
      'Hypnotic liquid metaball wax rising, fusing, and splitting inside warm plum-obsidian studio glass with soft tungsten under-lighting.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#F97316',
    surfaceHex: '#1A0D16',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-06',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #140a12; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var off = document.createElement('canvas');
  var offCtx = off.getContext('2d');
  var fw = 84, fh = 152;
  off.width = fw;
  off.height = fh;
  var imgData = offCtx.createImageData(fw, fh);
  var data = imgData.data;

  var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var visible = true, t = 0;
  var offsetX = 0.5, targetOffset = 0.5;

  var blobs = [
    { x: 0.42, y: 0.78, vx: 0.0005, vy: -0.0014, r: 0.21, phase: 0.0 },
    { x: 0.60, y: 0.52, vx: -0.0004, vy: -0.0011, r: 0.17, phase: 1.4 },
    { x: 0.35, y: 0.28, vx: 0.0004, vy: 0.0010, r: 0.15, phase: 2.8 },
    { x: 0.56, y: 0.88, vx: -0.0003, vy: -0.0009, r: 0.22, phase: 4.1 },
    { x: 0.48, y: 0.38, vx: 0.0003, vy: 0.0008, r: 0.13, phase: 5.2 },
    { x: 0.28, y: 0.65, vx: 0.0005, vy: -0.0010, r: 0.14, phase: 3.6 },
    { x: 0.68, y: 0.22, vx: -0.0004, vy: 0.0012, r: 0.12, phase: 0.9 }
  ];

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
  window.addEventListener('resize', resize);
  resize();

  function impulse(cx, cy) {
    var nx = cx / Math.max(w, 1);
    var ny = cy / Math.max(h, 1);
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var dx = b.x - nx, dy = b.y - ny;
      var dist = Math.sqrt(dx * dx + dy * dy) + 0.06;
      if (dist < 0.45) {
        var push = (0.45 - dist) * 0.012;
        b.vx += (dx / dist) * push;
        b.vy += (dy / dist) * push - 0.0022;
      }
    }
  }
  window.addEventListener('pointerdown', function(e) { impulse(e.clientX, e.clientY); });
  window.addEventListener('pointermove', function(e) {
    if (e.buttons > 0 || e.pointerType === 'touch') impulse(e.clientX, e.clientY);
  });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.012;
    offsetX += (targetOffset - offsetX) * 0.06;

    // Thermal buoyancy simulation (warmer at bottom -> rises, cools at top -> sinks)
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var thermal = (b.y - 0.50) * 0.00011;
      b.vy -= thermal;
      b.vx += Math.sin(t * 0.7 + b.phase) * 0.00003;
      b.vx *= 0.992;
      b.vy *= 0.994;
      var maxV = 0.0038;
      if (b.vy > maxV) b.vy = maxV;
      if (b.vy < -maxV) b.vy = -maxV;

      b.x += b.vx;
      b.y += b.vy;

      if (b.x < 0.16) { b.x = 0.16; b.vx = Math.abs(b.vx) * 0.7; }
      if (b.x > 0.84) { b.x = 0.84; b.vx = -Math.abs(b.vx) * 0.7; }
      if (b.y < 0.12) { b.y = 0.12; b.vy = Math.abs(b.vy) * 0.65 + 0.0008; }
      if (b.y > 0.90) { b.y = 0.90; b.vy = -Math.abs(b.vy) * 0.65 - 0.0010; }
    }

    var aspect = fh / fw;
    var pShift = (offsetX - 0.5) * 0.08;
    var idx = 0;

    for (var py = 0; py < fh; py++) {
      var ny = py / fh;
      var baseWarmth = Math.pow(ny, 1.9);
      for (var px = 0; px < fw; px++) {
        var nx = px / fw;
        var field = 0;

        for (var k = 0; k < blobs.length; k++) {
          var bl = blobs[k];
          var dx = (nx - (bl.x + pShift));
          var dy = (ny - bl.y) * aspect;
          var d2 = dx * dx + dy * dy + 0.0012;
          field += (bl.r * bl.r) / d2;
        }
        // Subtle warm reservoir wax pool at very bottom
        var poolDist = (1.03 - ny) * aspect;
        field += 0.045 / (poolDist * poolDist + 0.015);

        // Background plum-obsidian vessel gradient with warm base glow
        var r = 18 + baseWarmth * 44;
        var g = 10 + baseWarmth * 16;
        var blCol = 20 + (1 - ny) * 14;

        if (field > 0.82) {
          // Soft outer rim glow
          var edge = Math.min(1, (field - 0.82) / 0.34);
          var inner = Math.min(1, Math.max(0, (field - 1.12) / 0.85));
          var core = Math.min(1, Math.max(0, (field - 1.75) / 1.1));
          // Vertical temperature tint: rose-coral near top, molten amber-gold near bottom
          var waxR = 195 + inner * 55 + core * 5;
          var waxG = 38 + inner * 95 + baseWarmth * 48 + core * 62;
          var waxB = 64 + (1 - baseWarmth) * 32 - inner * 20 + core * 36;
          r = r + (waxR - r) * edge;
          g = g + (waxG - g) * edge;
          blCol = blCol + (waxB - blCol) * edge;
        } else if (field > 0.42) {
          var halo = (field - 0.42) / 0.40;
          halo = halo * halo * 0.42;
          r += halo * 125;
          g += halo * 34;
          blCol += halo * 42;
        }

        data[idx++] = r > 255 ? 255 : r;
        data[idx++] = g > 255 ? 255 : g;
        data[idx++] = blCol > 255 ? 255 : blCol;
        data[idx++] = 255;
      }
    }

    offCtx.putImageData(imgData, 0, 0);
    ctx.drawImage(off, 0, 0, w, h);

    // Subtle glass cylinder specular edge reflections for luxury hardware finish
    var glassLeft = ctx.createLinearGradient(0, 0, w * 0.16, 0);
    glassLeft.addColorStop(0, 'rgba(255, 224, 200, 0.08)');
    glassLeft.addColorStop(1, 'rgba(255, 224, 200, 0)');
    ctx.fillStyle = glassLeft;
    ctx.fillRect(0, 0, w * 0.16, h);

    var glassRight = ctx.createLinearGradient(w * 0.86, 0, w, 0);
    glassRight.addColorStop(0, 'rgba(255, 210, 180, 0)');
    glassRight.addColorStop(1, 'rgba(255, 210, 180, 0.06)');
    ctx.fillStyle = glassRight;
    ctx.fillRect(w * 0.86, 0, w * 0.14, h);

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'molten-basalt',
    name: 'Molten Basalt',
    description:
      'Slow volcanic magma veins flowing beneath cooling obsidian rock plates with drifting ember sparks and touch-heated fissures.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#EA580C',
    surfaceHex: '#120B08',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-06',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #100907; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var off = document.createElement('canvas');
  var offCtx = off.getContext('2d');
  var fw = 92, fh = 164;
  off.width = fw;
  off.height = fh;
  var imgData = offCtx.createImageData(fw, fh);
  var data = imgData.data;

  var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var visible = true, t = 0;
  var offsetX = 0.5, targetOffset = 0.5;
  var heat = { x: 0.5, y: 0.5, energy: 0 };
  var embers = [];

  function initEmbers() {
    embers = [];
    for (var i = 0; i < 34; i++) {
      embers.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.9 + Math.random() * 1.9,
        vy: 0.35 + Math.random() * 0.85,
        phase: Math.random() * Math.PI * 2,
        life: Math.random()
      });
    }
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    initEmbers();
  }
  window.addEventListener('resize', resize);
  resize();

  function triggerHeat(cx, cy) {
    heat.x = cx / Math.max(w, 1);
    heat.y = cy / Math.max(h, 1);
    heat.energy = Math.min(1.2, heat.energy + 0.65);
    for (var k = 0; k < 3; k++) {
      embers.push({
        x: cx + (Math.random() - 0.5) * 26,
        y: cy + (Math.random() - 0.5) * 26,
        r: 1.2 + Math.random() * 1.8,
        vy: 0.9 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
        life: 0.1
      });
    }
    if (embers.length > 52) embers.splice(0, embers.length - 52);
  }
  window.addEventListener('pointerdown', function(e) { triggerHeat(e.clientX, e.clientY); });
  window.addEventListener('pointermove', function(e) {
    if (e.buttons > 0 || e.pointerType === 'touch') triggerHeat(e.clientX, e.clientY);
  });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.011;
    offsetX += (targetOffset - offsetX) * 0.06;
    heat.energy *= 0.975;

    var pShift = (offsetX - 0.5) * 0.9;
    var flowY = t * 0.42;
    var idx = 0;

    for (var py = 0; py < fh; py++) {
      var ny = py / fh;
      var y = ny * 5.2 - flowY;
      for (var px = 0; px < fw; px++) {
        var nx = px / fw;
        var x = nx * 3.1 + pShift;

        // Domain-warped ridge noise producing organic basalt plates & glowing lava rivers
        var wx = x + Math.sin(y * 1.35 + t * 0.55) * 0.62 + Math.cos(x * 1.8 - y * 0.9) * 0.34;
        var wy = y + Math.cos(x * 1.55 - t * 0.45) * 0.58 + Math.sin(y * 2.1 + x * 0.7) * 0.32;

        var v1 = Math.sin(wx * 2.1 + wy * 1.4);
        var v2 = Math.cos(wx * 1.6 - wy * 2.3 + t * 0.35);
        var v3 = Math.sin((wx + wy) * 3.2 - t * 0.25) * 0.45;
        var ridge = 1 - Math.abs(v1 + v2 * 0.85 + v3) * 0.52;

        // Interactive fingertip magma flare
        if (heat.energy > 0.02) {
          var hdx = nx - heat.x, hdy = (ny - heat.y) * 1.7;
          var hd = Math.sqrt(hdx * hdx + hdy * hdy);
          if (hd < 0.34) {
            ridge += (1 - hd / 0.34) * 0.48 * heat.energy;
          }
        }

        // Basalt crust vs incandescent magma palette
        var r = 15, g = 11, b = 10;
        if (ridge > 0.52) {
          var m = Math.min(1, (ridge - 0.52) / 0.48);
          var m2 = m * m;
          var m3 = m2 * m;
          r = 22 + m * 233;
          g = 12 + m2 * 142 + m3 * 92;
          b = 10 + m3 * 135;
        } else {
          // Subtle warm obsidian rock texture
          var crust = Math.max(0, ridge) * 20;
          r = 16 + crust * 0.9;
          g = 13 + crust * 0.65;
          b = 12 + crust * 0.55;
        }

        data[idx++] = r > 255 ? 255 : r;
        data[idx++] = g > 255 ? 255 : g;
        data[idx++] = b > 255 ? 255 : b;
        data[idx++] = 255;
      }
    }

    offCtx.putImageData(imgData, 0, 0);
    ctx.drawImage(off, 0, 0, w, h);

    // Rising glowing ember sparks
    for (var i = 0; i < embers.length; i++) {
      var em = embers[i];
      em.y -= em.vy;
      em.x += Math.sin(t * 2.2 + em.phase) * 0.45;
      em.life += 0.008;
      if (em.y < -10 || em.life > 1) {
        em.x = Math.random() * w;
        em.y = h + Math.random() * 20;
        em.life = 0;
      }
      var alpha = Math.sin(em.life * Math.PI) * 0.85;
      ctx.beginPath();
      ctx.arc(em.x, em.y, em.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 206, 118, ' + alpha.toFixed(3) + ')';
      ctx.fill();
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'amber-bourbon',
    name: 'Amber Bourbon',
    description:
      'Macro view inside a crystal rocks glass of aged bourbon with swirling amber caustics and translucent ice cubes gently bobbing and melting.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#D97706',
    surfaceHex: '#230F06',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-06',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #1c0b04; touch-action: none; }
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
  var swirlEnergy = 0;
  var cubes = [], bubbles = [], streaks = [];

  function initScene() {
    var minDim = Math.min(w, h);
    var baseSize = Math.max(54, minDim * 0.25);
    cubes = [
      { x: w * 0.44, y: h * 0.39, vx: 0.14, vy: 0.08, rot: 0.35, vrot: 0.0022, size: baseSize * 1.06, melt: 0.0, bob: 0.0 },
      { x: w * 0.62, y: h * 0.56, vx: -0.11, vy: 0.12, rot: -0.48, vrot: -0.0019, size: baseSize * 0.94, melt: 0.28, bob: 2.1 },
      { x: w * 0.34, y: h * 0.61, vx: 0.09, vy: -0.10, rot: 0.85, vrot: 0.0016, size: baseSize * 0.84, melt: 0.55, bob: 4.3 }
    ];
    bubbles = [];
    for (var i = 0; i < 28; i++) {
      bubbles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.9 + Math.random() * 2.1,
        vy: 0.16 + Math.random() * 0.32,
        phase: Math.random() * Math.PI * 2
      });
    }
    streaks = [];
    for (var j = 0; j < 14; j++) {
      streaks.push({
        cubeIdx: j % 3,
        angle: Math.random() * Math.PI * 2,
        dist: 0.4 + Math.random() * 0.9,
        len: 28 + Math.random() * 44,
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
    initScene();
  }
  window.addEventListener('resize', resize);
  resize();

  function stirAt(cx, cy) {
    swirlEnergy = Math.min(1, swirlEnergy + 0.45);
    for (var i = 0; i < cubes.length; i++) {
      var c = cubes[i];
      var dx = c.x - cx, dy = c.y - cy;
      var dist = Math.sqrt(dx * dx + dy * dy) + 20;
      if (dist < 240) {
        var force = (1 - dist / 240) * 1.45;
        c.vx += (dx / dist) * force - (dy / dist) * force * 0.45;
        c.vy += (dy / dist) * force + (dx / dist) * force * 0.45;
        c.vrot += (Math.random() - 0.5) * 0.016;
      }
    }
  }
  window.addEventListener('pointerdown', function(e) { stirAt(e.clientX, e.clientY); });
  window.addEventListener('pointermove', function(e) {
    if (e.buttons > 0 || e.pointerType === 'touch') stirAt(e.clientX, e.clientY);
  });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function roundedRectPath(s, rad) {
    var hs = s * 0.5;
    ctx.beginPath();
    ctx.moveTo(-hs + rad, -hs);
    ctx.lineTo(hs - rad, -hs);
    ctx.quadraticCurveTo(hs, -hs, hs, -hs + rad);
    ctx.lineTo(hs, hs - rad);
    ctx.quadraticCurveTo(hs, hs, hs - rad, hs);
    ctx.lineTo(-hs + rad, hs);
    ctx.quadraticCurveTo(-hs, hs, -hs, hs - rad);
    ctx.lineTo(-hs, -hs + rad);
    ctx.quadraticCurveTo(-hs, -hs, -hs + rad, -hs);
    ctx.closePath();
  }

  function drawIceCube(c) {
    // Slow continuous melt-and-replenish cycle
    var meltScale = 1 - Math.sin(c.melt * Math.PI) * 0.16;
    var s = c.size * meltScale;
    var rad = s * (0.20 + Math.sin(c.melt * Math.PI) * 0.08);
    var bobY = Math.sin(t * 1.15 + c.bob) * 3.5;

    ctx.save();
    ctx.translate(c.x + (offsetX - 0.5) * 28, c.y + bobY);
    ctx.rotate(c.rot);

    // Deep amber submerged cast shadow
    ctx.save();
    ctx.translate(7, 11);
    roundedRectPath(s * 1.03, rad);
    ctx.fillStyle = 'rgba(26, 8, 2, 0.44)';
    ctx.fill();
    ctx.restore();

    // Cool refractive dilution halo around melting cube
    var halo = ctx.createRadialGradient(0, 0, s * 0.35, 0, 0, s * 0.92);
    halo.addColorStop(0, 'rgba(255, 228, 178, 0.16)');
    halo.addColorStop(0.55, 'rgba(245, 178, 86, 0.08)');
    halo.addColorStop(1, 'rgba(180, 92, 24, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // Translucent crystal ice body catching warm bourbon light
    roundedRectPath(s, rad);
    var iceGrad = ctx.createLinearGradient(-s * 0.5, -s * 0.5, s * 0.5, s * 0.5);
    iceGrad.addColorStop(0, 'rgba(255, 246, 232, 0.46)');
    iceGrad.addColorStop(0.32, 'rgba(248, 206, 146, 0.22)');
    iceGrad.addColorStop(0.68, 'rgba(198, 120, 44, 0.18)');
    iceGrad.addColorStop(1, 'rgba(255, 236, 204, 0.40)');
    ctx.fillStyle = iceGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 245, 228, 0.48)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Inner beveled ice facet
    roundedRectPath(s * 0.72, rad * 0.7);
    var innerGrad = ctx.createLinearGradient(-s * 0.35, -s * 0.35, s * 0.35, s * 0.35);
    innerGrad.addColorStop(0, 'rgba(255, 250, 240, 0.24)');
    innerGrad.addColorStop(0.5, 'rgba(255, 220, 170, 0.06)');
    innerGrad.addColorStop(1, 'rgba(255, 244, 220, 0.20)');
    ctx.fillStyle = innerGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 248, 235, 0.24)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Subtle trapped frost veil inside ice core
    var frost = ctx.createRadialGradient(-s * 0.08, -s * 0.06, 1, 0, 0, s * 0.30);
    frost.addColorStop(0, 'rgba(255, 252, 245, 0.34)');
    frost.addColorStop(0.6, 'rgba(255, 238, 210, 0.10)');
    frost.addColorStop(1, 'rgba(255, 238, 210, 0)');
    ctx.fillStyle = frost;
    ctx.beginPath();
    ctx.arc(-s * 0.05, -s * 0.04, s * 0.30, 0, Math.PI * 2);
    ctx.fill();

    // Crisp specular edge highlight
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, -s * 0.44);
    ctx.lineTo(s * 0.24, -s * 0.44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.restore();
  }

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.013;
    offsetX += (targetOffset - offsetX) * 0.06;
    swirlEnergy *= 0.975;

    // Rich aged Kentucky bourbon radial lighting (dark oak mahogany rim -> golden amber core)
    var lx = w * (0.42 + (offsetX - 0.5) * 0.28 + Math.sin(t * 0.45) * 0.04);
    var ly = h * (0.44 + Math.cos(t * 0.38) * 0.04);
    var maxR = Math.max(w, h) * 0.78;
    var bg = ctx.createRadialGradient(lx, ly, maxR * 0.05, w * 0.5, h * 0.5, maxR);
    bg.addColorStop(0, '#E08A24');
    bg.addColorStop(0.28, '#B85910');
    bg.addColorStop(0.62, '#6A2408');
    bg.addColorStop(0.88, '#311004');
    bg.addColorStop(1, '#1A0802');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Warm liquid caustic shimmer ribbons inside glass
    for (var r = 0; r < 3; r++) {
      var cx = w * (0.32 + r * 0.18 + Math.sin(t * (0.5 + r * 0.15) + r) * 0.08);
      var cy = h * (0.34 + r * 0.16 + Math.cos(t * (0.42 + r * 0.12) + r) * 0.08);
      var rad = Math.min(w, h) * (0.34 + r * 0.08);
      var caustic = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      caustic.addColorStop(0, 'rgba(255, 198, 96, 0.18)');
      caustic.addColorStop(0.55, 'rgba(220, 118, 28, 0.06)');
      caustic.addColorStop(1, 'rgba(90, 28, 6, 0)');
      ctx.fillStyle = caustic;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle crystal tumbler rim vignette
    var rimR = Math.min(w, h) * 0.62;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, rimR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 224, 174, 0.08)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Update ice cube buoyant motion & gentle soft collisions
    var padX = Math.min(w, h) * 0.18;
    var padY = h * 0.20;
    for (var i = 0; i < cubes.length; i++) {
      var c = cubes[i];
      c.melt = (c.melt + 0.00045) % 1;
      // Gentle convection drift toward glass center
      c.vx += (w * 0.5 - c.x) * 0.00004 + Math.sin(t * 0.6 + c.bob) * 0.008;
      c.vy += (h * 0.5 - c.y) * 0.00004 + Math.cos(t * 0.5 + c.bob) * 0.008;
      c.vx *= 0.985;
      c.vy *= 0.985;
      c.vrot *= 0.992;
      if (Math.abs(c.vrot) < 0.0012) c.vrot += (i % 2 === 0 ? 0.00008 : -0.00008);

      c.x += c.vx;
      c.y += c.vy;
      c.rot += c.vrot;

      if (c.x < padX) { c.x = padX; c.vx = Math.abs(c.vx) * 0.6; }
      if (c.x > w - padX) { c.x = w - padX; c.vx = -Math.abs(c.vx) * 0.6; }
      if (c.y < padY) { c.y = padY; c.vy = Math.abs(c.vy) * 0.6; }
      if (c.y > h - padY) { c.y = h - padY; c.vy = -Math.abs(c.vy) * 0.6; }
    }

    // Soft elastic clink between cubes
    for (var a = 0; a < cubes.length; a++) {
      for (var b = a + 1; b < cubes.length; b++) {
        var c1 = cubes[a], c2 = cubes[b];
        var dx = c2.x - c1.x, dy = c2.y - c1.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        var minDist = (c1.size + c2.size) * 0.56;
        if (dist < minDist) {
          var overlap = (minDist - dist) * 0.5;
          var nx = dx / dist, ny = dy / dist;
          c1.x -= nx * overlap; c1.y -= ny * overlap;
          c2.x += nx * overlap; c2.y += ny * overlap;
          c1.vx -= nx * 0.14; c1.vy -= ny * 0.14;
          c2.vx += nx * 0.14; c2.vy += ny * 0.14;
          c1.vrot -= 0.0015; c2.vrot += 0.0015;
        }
      }
    }

    // Shimmering cold melt-water dilution wisps trailing off the ice cubes
    ctx.lineCap = 'round';
    for (var s = 0; s < streaks.length; s++) {
      var st = streaks[s];
      var host = cubes[st.cubeIdx];
      var ang = st.angle + Math.sin(t * 0.55 + st.phase) * 0.45 + swirlEnergy * 0.8;
      var sx = host.x + (offsetX - 0.5) * 28 + Math.cos(ang) * host.size * 0.48;
      var sy = host.y + Math.sin(ang) * host.size * 0.48;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        sx + Math.cos(ang + 0.5) * st.len * 0.55,
        sy + Math.sin(ang + 0.5) * st.len * 0.55,
        sx + Math.cos(ang + 0.9) * st.len,
        sy + Math.sin(ang + 0.9) * st.len
      );
      ctx.strokeStyle = 'rgba(255, 224, 168, 0.11)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Draw ice cubes
    for (var q = 0; q < cubes.length; q++) {
      drawIceCube(cubes[q]);
    }

    // Subtle rising golden micro-bubbles
    for (var m = 0; m < bubbles.length; m++) {
      var bb = bubbles[m];
      bb.y -= bb.vy;
      bb.x += Math.sin(t * 1.4 + bb.phase) * 0.18;
      if (bb.y < -10) { bb.y = h + 10; bb.x = Math.random() * w; }
      ctx.beginPath();
      ctx.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 224, 162, 0.22)';
      ctx.fill();
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'boreal-veil',
    name: 'Boreal Veil',
    description:
      'Minimalist Nordic night sky with pinpoint stars and vertically striated emerald and glacier-cyan aurora curtains gliding across the horizon.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#10B981',
    surfaceHex: '#050D14',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-06',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #040b12; touch-action: none; }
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
  var pulse = { x: 0.5, energy: 0 };
  var stars = [];

  function initStars() {
    stars = [];
    for (var i = 0; i < 64; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h * 0.72,
        r: 0.55 + Math.random() * 1.15,
        phase: Math.random() * Math.PI * 2,
        baseAlpha: 0.25 + Math.random() * 0.55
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

  function boost(cx) {
    pulse.x = cx / Math.max(w, 1);
    pulse.energy = Math.min(1, pulse.energy + 0.65);
  }
  window.addEventListener('pointerdown', function(e) { boost(e.clientX); });
  window.addEventListener('pointermove', function(e) {
    if (e.buttons > 0 || e.pointerType === 'touch') boost(e.clientX);
  });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  var curtains = [
    { yBase: 0.44, height: 0.34, speed: 0.42, freq: 0.0052, colBot: [16, 185, 129], colTop: [56, 189, 248], alpha: 0.34 },
    { yBase: 0.52, height: 0.36, speed: -0.34, freq: 0.0044, colBot: [20, 184, 166], colTop: [99, 102, 241], alpha: 0.24 },
    { yBase: 0.37, height: 0.28, speed: 0.58, freq: 0.0066, colBot: [52, 211, 153], colTop: [34, 211, 238], alpha: 0.26 }
  ];

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.012;
    offsetX += (targetOffset - offsetX) * 0.06;
    pulse.energy *= 0.965;

    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#03080F');
    sky.addColorStop(0.55, '#07141F');
    sky.addColorStop(1, '#0C1E28');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle pinpoint Nordic stars
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      var tw = st.baseAlpha * (0.65 + 0.35 * Math.sin(t * 1.4 + st.phase));
      ctx.beginPath();
      ctx.arc(st.x - (offsetX - 0.5) * 16, st.y, st.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(226, 240, 255, ' + tw.toFixed(3) + ')';
      ctx.fill();
    }

    // Vertically striated aurora curtains
    ctx.globalCompositeOperation = 'screen';
    var step = Math.max(5, Math.floor(w / 62));

    for (var c = 0; c < curtains.length; c++) {
      var cur = curtains[c];
      var shift = (offsetX - 0.5) * (80 + c * 35);
      for (var x = 0; x <= w + step; x += step) {
        var nx = x / Math.max(w, 1);
        var wave =
          Math.sin((x + shift) * cur.freq + t * cur.speed + c * 1.8) * 34 +
          Math.cos((x - shift * 0.4) * cur.freq * 1.7 - t * 0.55) * 18;
        var yBot = h * cur.yBase + wave;
        var rayH = h * cur.height * (0.72 + 0.28 * Math.sin(x * 0.025 + t * 0.9 + c));
        var shimmer = 0.55 + 0.45 * Math.sin(x * 0.055 - t * 1.3 + c * 2.1);

        var pBoost = Math.exp(-Math.pow((nx - pulse.x) * 4.5, 2)) * pulse.energy * 0.55;
        var rayAlpha = Math.min(0.65, cur.alpha * shimmer + pBoost);

        var g = ctx.createLinearGradient(x, yBot, x, yBot - rayH);
        g.addColorStop(0, 'rgba(' + cur.colBot[0] + ',' + cur.colBot[1] + ',' + cur.colBot[2] + ',0)');
        g.addColorStop(0.18, 'rgba(' + cur.colBot[0] + ',' + cur.colBot[1] + ',' + cur.colBot[2] + ',' + rayAlpha.toFixed(3) + ')');
        g.addColorStop(0.62, 'rgba(' + cur.colTop[0] + ',' + cur.colTop[1] + ',' + cur.colTop[2] + ',' + (rayAlpha * 0.42).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + cur.colTop[0] + ',' + cur.colTop[1] + ',' + cur.colTop[2] + ',0)');

        ctx.fillStyle = g;
        ctx.fillRect(x, yBot - rayH, step + 1.5, rayH);
      }
    }
    ctx.globalCompositeOperation = 'source-over';

    // Calm reflective fjord horizon mist at bottom
    var mist = ctx.createLinearGradient(0, h * 0.78, 0, h);
    mist.addColorStop(0, 'rgba(6, 18, 26, 0)');
    mist.addColorStop(0.5, 'rgba(12, 34, 42, 0.35)');
    mist.addColorStop(1, 'rgba(4, 10, 16, 0.85)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, h * 0.78, w, h * 0.22);

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'kyoto-ripple',
    name: 'Kyoto Ripple',
    description:
      'Tranquil overhead Japanese stone pond in deep jade water with articulated minimalist koi fish and touch-reactive concentric ripples.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#DC4A2F',
    surfaceHex: '#0A191A',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-06',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #091718; touch-action: none; }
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
  var stones = [], ripples = [], koiList = [];
  var attractTarget = null;

  function makeKoi(x, y, angle, speed, bodyColor, spotColor, scale) {
    var segs = [];
    for (var i = 0; i < 12; i++) {
      segs.push({ x: x - Math.cos(angle) * i * 6 * scale, y: y - Math.sin(angle) * i * 6 * scale });
    }
    return {
      x: x, y: y, angle: angle, speed: speed, turnRate: 0,
      bodyColor: bodyColor, spotColor: spotColor, scale: scale,
      tailPhase: Math.random() * Math.PI * 2, segs: segs
    };
  }

  function initPond() {
    stones = [];
    for (var i = 0; i < 14; i++) {
      stones.push({
        x: Math.random() * w,
        y: Math.random() * h,
        rx: 18 + Math.random() * 34,
        ry: 14 + Math.random() * 24,
        rot: Math.random() * Math.PI,
        shade: 14 + Math.floor(Math.random() * 14)
      });
    }
    koiList = [
      makeKoi(w * 0.35, h * 0.42, -0.6, 0.92, '#F4F1EA', '#D94B2B', 1.0),
      makeKoi(w * 0.68, h * 0.62, 2.2, 0.80, '#E8A848', '#F8DF9C', 0.88),
      makeKoi(w * 0.50, h * 0.25, 1.1, 0.74, '#E85D3F', '#F7F3EC', 0.78)
    ];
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

  function dropRipple(cx, cy) {
    ripples.push({ x: cx, y: cy, r: 6, maxR: 150, alpha: 0.42 });
    ripples.push({ x: cx, y: cy, r: 2, maxR: 110, alpha: 0.26 });
    attractTarget = { x: cx, y: cy, ttl: 240 };
    if (ripples.length > 26) ripples.splice(0, ripples.length - 26);
  }
  window.addEventListener('pointerdown', function(e) { dropRipple(e.clientX, e.clientY); });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  function drawKoi(k) {
    var segs = k.segs;
    var sc = k.scale;

    // Soft underwater shadow offset
    ctx.save();
    ctx.translate(10, 14);
    for (var s = 0; s < segs.length; s++) {
      var rad = (s < 3 ? (7.5 + s * 1.4) : Math.max(1.8, 11.2 - (s - 2) * 1.05)) * sc;
      ctx.beginPath();
      ctx.arc(segs[s].x, segs[s].y, rad, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 10, 11, 0.22)';
      ctx.fill();
    }
    ctx.restore();

    // Pectoral fins
    var finBase = segs[2];
    var finAngle = Math.atan2(segs[1].y - segs[3].y, segs[1].x - segs[3].x);
    ctx.save();
    ctx.translate(finBase.x, finBase.y);
    ctx.rotate(finAngle);
    ctx.fillStyle = 'rgba(248, 245, 238, 0.36)';
    for (var side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.ellipse(-2 * sc, side * 12 * sc, 9 * sc, 4.2 * sc, side * (0.65 + Math.sin(k.tailPhase) * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Flowing tail fin
    var tail = segs[segs.length - 1];
    var tailPrev = segs[segs.length - 2];
    var tailAng = Math.atan2(tail.y - tailPrev.y, tail.x - tailPrev.x);
    ctx.save();
    ctx.translate(tail.x, tail.y);
    ctx.rotate(tailAng);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10 * sc, -9 * sc, 18 * sc, -4 * sc);
    ctx.quadraticCurveTo(11 * sc, 0, 18 * sc, 4 * sc);
    ctx.quadraticCurveTo(10 * sc, 9 * sc, 0, 0);
    ctx.fillStyle = 'rgba(250, 246, 238, 0.45)';
    ctx.fill();
    ctx.restore();

    // Articulated smooth body
    for (var j = segs.length - 1; j >= 0; j--) {
      var r = (j < 3 ? (6.8 + j * 1.35) : Math.max(1.8, 10.6 - (j - 2) * 1.0)) * sc;
      ctx.beginPath();
      ctx.arc(segs[j].x, segs[j].y, r, 0, Math.PI * 2);
      ctx.fillStyle = k.bodyColor;
      ctx.fill();

      // Kohaku / gold markings on upper torso
      if (j === 2 || j === 3 || j === 6) {
        ctx.beginPath();
        ctx.arc(segs[j].x, segs[j].y, r * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = k.spotColor;
        ctx.fill();
      }
    }
  }

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.014;
    offsetX += (targetOffset - offsetX) * 0.06;

    // Deep jade-slate pond gradient
    var bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#081517');
    bg.addColorStop(0.5, '#0D2123');
    bg.addColorStop(1, '#09191B');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Submerged smooth river stones
    var stoneShift = (offsetX - 0.5) * 32;
    for (var s = 0; s < stones.length; s++) {
      var st = stones[s];
      ctx.save();
      ctx.translate(st.x + stoneShift, st.y);
      ctx.rotate(st.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, st.rx, st.ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + st.shade + ',' + (st.shade + 16) + ',' + (st.shade + 18) + ', 0.42)';
      ctx.fill();
      ctx.restore();
    }

    // Update & draw koi
    if (attractTarget) {
      attractTarget.ttl -= 1;
      if (attractTarget.ttl <= 0) attractTarget = null;
    }

    for (var i = 0; i < koiList.length; i++) {
      var k = koiList[i];
      k.tailPhase += 0.11 * k.speed;

      // Smooth organic steering + soft screen margin turning
      var desired = k.angle + Math.sin(t * 0.65 + i * 2.3) * 0.015;
      if (attractTarget) {
        var adx = attractTarget.x - k.x, ady = attractTarget.y - k.y;
        var adist = Math.sqrt(adx * adx + ady * ady);
        if (adist > 36 && adist < 260) {
          var targetAng = Math.atan2(ady, adx);
          var diff = Math.atan2(Math.sin(targetAng - k.angle), Math.cos(targetAng - k.angle));
          desired = k.angle + diff * 0.028;
        }
      }

      var margin = 52;
      if (k.x < margin || k.x > w - margin || k.y < margin || k.y > h - margin) {
        var toCenter = Math.atan2(h * 0.5 - k.y, w * 0.5 - k.x);
        var cdiff = Math.atan2(Math.sin(toCenter - k.angle), Math.cos(toCenter - k.angle));
        desired = k.angle + cdiff * 0.045;
      }

      k.angle = desired;
      k.x += Math.cos(k.angle) * k.speed;
      k.y += Math.sin(k.angle) * k.speed;

      // Spine follow kinematics with gentle swimming wave
      k.segs[0].x = k.x;
      k.segs[0].y = k.y;
      var segLen = 5.4 * k.scale;
      for (var j = 1; j < k.segs.length; j++) {
        var prev = k.segs[j - 1], cur = k.segs[j];
        var ang = Math.atan2(cur.y - prev.y, cur.x - prev.x);
        var swim = Math.sin(k.tailPhase - j * 0.55) * (j * 0.012);
        cur.x = prev.x + Math.cos(ang + swim) * segLen;
        cur.y = prev.y + Math.sin(ang + swim) * segLen;
      }

      drawKoi(k);
    }

    // Occasional ambient water droplet ripple
    if (Math.random() < 0.006 && ripples.length < 18) {
      ripples.push({ x: Math.random() * w, y: Math.random() * h, r: 4, maxR: 110, alpha: 0.22 });
    }

    // Concentric surface ripples
    for (var r = ripples.length - 1; r >= 0; r--) {
      var rp = ripples[r];
      rp.r += 1.25;
      rp.alpha *= 0.982;
      if (rp.alpha < 0.015 || rp.r > rp.maxR) { ripples.splice(r, 1); continue; }
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(182, 232, 226, ' + rp.alpha.toFixed(3) + ')';
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }

    // Subtle sunlit surface sheen
    var sheen = ctx.createRadialGradient(w * (0.25 + offsetX * 0.5), h * 0.25, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    sheen.addColorStop(0, 'rgba(176, 235, 224, 0.08)');
    sheen.addColorStop(1, 'rgba(8, 21, 23, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'dune-harmonics',
    name: 'Dune Harmonics',
    description:
      'Architectural desert minimalism with sculpted sandstone ridges, warm golden-hour rim light, wind-blown grains, and tactile harmonic waves.',
    author: 'Vellum Studio',
    source: 'builtin',
    accentHex: '#C8A379',
    surfaceHex: '#1D1814',
    createdAt: '2026-12-06',
    updatedAt: '2026-12-06',
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #1c1713; touch-action: none; }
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
  var touchWave = { x: 0.5, y: 0.5, energy: 0 };
  var grains = [];

  function initGrains() {
    grains = [];
    for (var i = 0; i < 55; i++) {
      grains.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: 0.45 + Math.random() * 0.95,
        r: 0.6 + Math.random() * 1.1,
        alpha: 0.14 + Math.random() * 0.24
      });
    }
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initGrains();
  }
  window.addEventListener('resize', resize);
  resize();

  function ping(cx, cy) {
    touchWave.x = cx / Math.max(w, 1);
    touchWave.y = cy / Math.max(h, 1);
    touchWave.energy = 1;
  }
  window.addEventListener('pointerdown', function(e) { ping(e.clientX, e.clientY); });
  window.addEventListener('pointermove', function(e) {
    if (e.buttons > 0 || e.pointerType === 'touch') ping(e.clientX, e.clientY);
  });
  window.addEventListener('vellum:offset', function(e) { targetOffset = e.detail.x; });
  window.addEventListener('vellum:visibility', function(e) { visible = e.detail.visible; });

  var ridges = [
    { y: 0.24, amp: 24, freq: 0.0046, top: '#5D4A3A', bot: '#2A211B', rim: 'rgba(244, 224, 196, 0.24)', speed: 0.22 },
    { y: 0.39, amp: 32, freq: 0.0052, top: '#785E48', bot: '#32261E', rim: 'rgba(246, 226, 196, 0.30)', speed: -0.18 },
    { y: 0.55, amp: 36, freq: 0.0042, top: '#967658', bot: '#382B22', rim: 'rgba(250, 232, 204, 0.34)', speed: 0.26 },
    { y: 0.71, amp: 34, freq: 0.0058, top: '#B18E6C', bot: '#2C221A', rim: 'rgba(255, 240, 214, 0.38)', speed: -0.22 },
    { y: 0.86, amp: 26, freq: 0.0049, top: '#4B3A2C', bot: '#18130F', rim: 'rgba(242, 214, 178, 0.22)', speed: 0.16 }
  ];

  function loop() {
    if (!visible) { requestAnimationFrame(loop); return; }
    t += 0.011;
    offsetX += (targetOffset - offsetX) * 0.06;
    touchWave.energy *= 0.965;

    // Warm desert dusk backdrop
    var sky = ctx.createLinearGradient(0, 0, w * 0.25, h);
    sky.addColorStop(0, '#1B1612');
    sky.addColorStop(0.35, '#2E251E');
    sky.addColorStop(1, '#15110E');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle low desert sun bloom
    var sunX = w * (0.28 + offsetX * 0.44);
    var sun = ctx.createRadialGradient(sunX, h * 0.14, 6, sunX, h * 0.14, Math.max(w, h) * 0.55);
    sun.addColorStop(0, 'rgba(242, 202, 152, 0.24)');
    sun.addColorStop(0.5, 'rgba(182, 134, 88, 0.08)');
    sun.addColorStop(1, 'rgba(27, 22, 18, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Sculpted sandstone dune ridges
    for (var i = 0; i < ridges.length; i++) {
      var rg = ridges[i];
      var baseY = h * rg.y;
      var shift = (offsetX - 0.5) * (60 + i * 32);

      ctx.beginPath();
      ctx.moveTo(0, h);
      for (var x = 0; x <= w + 16; x += 12) {
        var nx = x / Math.max(w, 1);
        var dy = rg.y - touchWave.y;
        var dx = nx - touchWave.x;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var harm = Math.exp(-dist * 4.8) * Math.sin(dist * 22 - t * 6) * 26 * touchWave.energy;

        var crest =
          Math.sin((x + shift) * rg.freq + t * rg.speed + i * 1.9) * rg.amp +
          Math.cos((x - shift * 0.45) * rg.freq * 1.8 - t * 0.2) * (rg.amp * 0.35) +
          harm;
        ctx.lineTo(x, baseY + crest);
      }
      ctx.lineTo(w, h);
      ctx.closePath();

      var duneGrad = ctx.createLinearGradient(0, baseY - rg.amp, 0, baseY + h * 0.24);
      duneGrad.addColorStop(0, rg.top);
      duneGrad.addColorStop(1, rg.bot);
      ctx.fillStyle = duneGrad;
      ctx.fill();

      // Golden-hour sunlit rim line along crest
      ctx.strokeStyle = rg.rim;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Fine wind-blown sunlit sand grains
    for (var g = 0; g < grains.length; g++) {
      var gr = grains[g];
      gr.x += gr.vx + touchWave.energy * 1.4;
      gr.y += Math.sin(t + g) * 0.14;
      if (gr.x > w + 10) { gr.x = -10; gr.y = Math.random() * h; }
      ctx.beginPath();
      ctx.arc(gr.x, gr.y, gr.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(248, 228, 198, ' + gr.alpha.toFixed(3) + ')';
      ctx.fill();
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
