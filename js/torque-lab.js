/* ==========================================================================
   Rimac Nevera & Nevera R · R-AWTV Quad-Motor Torque Vectoring Workbench
   Physics-consistent 100 Hz simulation on transparent RGBA official teardown
   ========================================================================== */
(function () {
  'use strict';

  var stage = document.getElementById('torqueStage');
  var canvas = document.getElementById('torqueCanvas');
  var root = document.getElementById('torque-lab');
  if (!stage || !canvas || !root) return;

  var isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var TEXT = {
    standstill: isEn ? 'STANDSTILL · 0 Nm' : '待命 · 0 Nm',
    regen: isEn ? 'REGEN CAPTURE' : '再生制动回充',
    reverseMax: isEn ? '275.74 km/h REVERSE MAX' : '275.74 km/h 倒挡极限',
    yawNeutral: isEn ? 'YAW · NEUTRAL' : '横摆力矩 · 中性',
    yawTrack: isEn ? 'YAW · CORNER VECTOR +' : '横摆力矩 · 弯心矢量增强',
    yawDrift: isEn ? 'YAW · OVERSTEER SPLIT' : '横摆力矩 · 后轴漂移差速',
    yawReverse: isEn ? 'REV · 4-MOTOR INVERSE' : '倒挡 · 四电机反转',
    yawRegen: isEn ? 'REGEN · -300 kW MAX' : '制动 · 能量逆流回充'
  };

  /* Exact hub & HV powertrain normalized coordinates for 2132x1196 PNG */
  var NODES = {
    FL: { x: 0.244, y: 0.520, label: 'FL' },
    FR: { x: 0.372, y: 0.238, label: 'FR' },
    RL: { x: 0.602, y: 0.742, label: 'RL' },
    RR: { x: 0.735, y: 0.428, label: 'RR' },
    frontAxle: { x: 0.308, y: 0.378 },
    battery: { x: 0.468, y: 0.482 },
    rearAxle: { x: 0.650, y: 0.555 }
  };

  var MODELS = {
    nevera: { maxHp: 1914, maxKw: 1408, vmax: 412 },
    neverar: { maxHp: 2107, maxKw: 1549, vmax: 431 }
  };

  var MODES = {
    cruise: { label: 'CRUISE', bias: 55, yaw: 0.0, cap: 0.72 },
    sport: { label: 'SPORT', bias: 70, yaw: 0.10, cap: 0.90 },
    track: { label: 'TRACK', bias: 78, yaw: 0.24, cap: 1.00 },
    drift: { label: 'DRIFT', bias: 95, yaw: 0.44, cap: 0.96 },
    reverse: { label: 'REVERSE', bias: 60, yaw: 0.0, cap: 0.78, vmax: 276 }
  };

  /* DOM refs */
  var speedValEl = document.getElementById('tlSpeedVal');
  var modeBadgeEl = document.getElementById('tlModeBadge');
  var powerValEl = document.getElementById('tlPowerVal');
  var regenValEl = document.getElementById('tlRegenVal');
  var frontValEl = document.getElementById('tlFrontVal');
  var rearValEl = document.getElementById('tlRearVal');
  var frontBarEl = document.getElementById('tlFrontBar');
  var rearBarEl = document.getElementById('tlRearBar');
  var hpValEl = document.getElementById('tlHpVal');
  var torqueValEl = document.getElementById('tlTorqueVal');
  var biasValEl = document.getElementById('tlBiasVal');
  var yawBadgeEl = document.getElementById('tlYawBadge');
  var speedMaxLabelEl = document.getElementById('tlSpeedMaxLabel');
  var speedSlider = document.getElementById('tlSpeedSlider');
  var biasSlider = document.getElementById('tlBiasSlider');
  var regenBtn = document.getElementById('tlRegenBtn');

  var modelBtns = root.querySelectorAll('[data-tl-model]');
  var viewBtns = root.querySelectorAll('[data-tl-view]');
  var modeBtns = root.querySelectorAll('[data-tl-mode]');

  var state = {
    model: 'nevera',
    view: 'xray',
    mode: 'sport',
    speed: 0,
    bias: 70,
    isBraking: false,
    inView: false,
    introPulse: 0,
    introDone: false,
    pulsePhase: 0,
    fl: 0,
    fr: 0,
    rl: 0,
    rr: 0,
    powerKw: 0,
    powerHp: 0,
    regenKw: 0
  };

  function setSliderFill(input) {
    if (!input) return;
    var min = parseFloat(input.min) || 0;
    var max = parseFloat(input.max) || 100;
    var val = parseFloat(input.value) || 0;
    var pct = Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
    input.style.setProperty('--pct', pct.toFixed(1) + '%');
  }

  function getMaxSpeed() {
    if (state.mode === 'reverse') return MODES.reverse.vmax;
    return MODELS[state.model].vmax;
  }

  function syncSpeedBounds() {
    var maxV = getMaxSpeed();
    speedSlider.max = String(maxV);
    if (state.speed > maxV) {
      state.speed = maxV;
      speedSlider.value = String(Math.round(maxV));
    }
    if (speedMaxLabelEl) {
      var unitTxt = ' <em class="unit">km/h</em>';
      var dispMax = state.mode === 'reverse' ? '275.74' : (state.model === 'neverar' ? '431.45' : '412');
      speedMaxLabelEl.innerHTML = dispMax + unitTxt;
    }
    setSliderFill(speedSlider);
  }

  function computePhysics() {
    var m = MODELS[state.model];
    var md = MODES[state.mode];
    var spd = state.speed;

    if (spd <= 0.2) {
      state.speed = 0;
      state.fl = 0;
      state.fr = 0;
      state.rl = 0;
      state.rr = 0;
      state.powerKw = 0;
      state.powerHp = 0;
      state.regenKw = 0;
      return;
    }

    if (state.isBraking) {
      var brScale = Math.min(1, 0.35 + (spd / 220) * 0.65);
      var fRegen = -Math.round(160 * brScale);
      var rRegen = -Math.round(420 * brScale);
      state.fl = fRegen;
      state.fr = fRegen;
      state.rl = rRegen;
      state.rr = rRegen;
      state.powerKw = 0;
      state.powerHp = 0;
      state.regenKw = Math.round(300 * brScale);
      return;
    }

    var rearShare = state.bias / 100;
    var frontShare = 1 - rearShare;
    var fFactor = Math.min(1, frontShare / 0.23);
    var rFactor = Math.min(1, rearShare / 0.77);

    var accelCurve = Math.sin(Math.min(1, spd / 165) * Math.PI * 0.5);
    var aeroTaper = spd > 260 ? Math.max(0.46, 1 - (spd - 260) / 380) : 1;
    var load = (0.34 + 0.66 * accelCurve) * md.cap * aeroTaper;

    var baseFront = Math.round(270 * load * fFactor);
    var baseRear = Math.round(900 * load * rFactor);
    var sign = state.mode === 'reverse' ? -1 : 1;

    var yaw = md.yaw;
    var fl = Math.min(270, Math.round(baseFront * (1 - yaw * 0.16))) * sign;
    var fr = Math.min(270, Math.round(baseFront * (1 + yaw * 0.16))) * sign;
    var rl = Math.min(900, Math.round(baseRear * (1 - yaw * 0.42))) * sign;
    var rr = Math.min(900, Math.round(baseRear * (1 + yaw * 0.34))) * sign;

    state.fl = fl;
    state.fr = fr;
    state.rl = rl;
    state.rr = rr;
    state.regenKw = 0;

    var absSum = Math.abs(fl) + Math.abs(fr) + Math.abs(rl) + Math.abs(rr);
    var torqueRatio = Math.min(1, absSum / 2340);
    var speedFactor = Math.min(1, 0.24 + (spd / getMaxSpeed()) * 0.88);
    var kw = Math.min(m.maxKw, Math.round(m.maxKw * torqueRatio * speedFactor));
    state.powerKw = kw;
    state.powerHp = Math.min(m.maxHp, Math.round(kw * 1.35962));
  }

  function formatSpeedText(spd) {
    if (spd <= 0) return '000';
    if (state.mode === 'reverse' && spd >= 275.5) return '275.74';
    if (state.model === 'neverar' && state.mode !== 'reverse' && spd >= 430.8) return '431.45';
    return String(Math.round(spd)).padStart(3, '0');
  }

  function updateDOM() {
    var spdTxt = formatSpeedText(state.speed);
    if (speedValEl) speedValEl.innerHTML = spdTxt + ' <em class="unit">km/h</em>';

    if (modeBadgeEl) {
      modeBadgeEl.textContent = state.isBraking && state.speed > 0 ? TEXT.regen : MODES[state.mode].label;
      modeBadgeEl.dataset.mode = state.isBraking && state.speed > 0 ? 'reverse' : state.mode;
    }

    if (powerValEl) powerValEl.innerHTML = state.powerKw.toLocaleString('en-US') + ' <em class="unit">kW</em>';
    if (regenValEl) {
      regenValEl.innerHTML = (state.regenKw > 0 ? '-' + state.regenKw : '0') + ' <em class="unit">kW</em>';
      regenValEl.style.color = state.regenKw > 0 ? 'var(--green-light)' : '';
    }

    var frontSum = Math.abs(state.fl) + Math.abs(state.fr);
    var rearSum = Math.abs(state.rl) + Math.abs(state.rr);
    var isNeg = state.isBraking && state.speed > 0;
    var prefix = (isNeg || (state.mode === 'reverse' && state.speed > 0)) ? '-' : '';

    if (frontValEl) frontValEl.innerHTML = (frontSum > 0 ? prefix + frontSum : '0') + ' <em class="unit">Nm</em>';
    if (rearValEl) rearValEl.innerHTML = (rearSum > 0 ? prefix + rearSum : '0') + ' <em class="unit">Nm</em>';

    if (frontBarEl) {
      frontBarEl.style.width = ((frontSum / 540) * 100).toFixed(1) + '%';
      frontBarEl.classList.toggle('is-regen', isNeg);
    }
    if (rearBarEl) {
      rearBarEl.style.width = ((rearSum / 1800) * 100).toFixed(1) + '%';
      rearBarEl.classList.toggle('is-regen', isNeg);
    }

    var totalNm = frontSum + rearSum;
    if (hpValEl) hpValEl.innerHTML = state.powerHp.toLocaleString('en-US') + ' <em class="unit">hp</em>';
    if (torqueValEl) torqueValEl.innerHTML = (totalNm > 0 ? prefix + totalNm.toLocaleString('en-US') : '0') + ' <em class="unit">Nm</em>';
    if (biasValEl) biasValEl.textContent = (100 - state.bias) + ' / ' + state.bias;

    if (yawBadgeEl) {
      if (state.speed <= 0) {
        yawBadgeEl.textContent = TEXT.standstill;
      } else if (state.isBraking) {
        yawBadgeEl.textContent = TEXT.yawRegen;
      } else if (state.mode === 'reverse') {
        yawBadgeEl.textContent = state.speed >= 275.5 ? TEXT.reverseMax : TEXT.yawReverse;
      } else if (state.mode === 'drift') {
        yawBadgeEl.textContent = TEXT.yawDrift;
      } else if (state.mode === 'track' || state.mode === 'sport') {
        yawBadgeEl.textContent = TEXT.yawTrack;
      } else {
        yawBadgeEl.textContent = TEXT.yawNeutral;
      }
    }
  }

  function resizeCanvas() {
    var rect = stage.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(rect.width * dpr));
    var h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function drawScene() {
    resizeCanvas();
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var w = canvas.width;
    var h = canvas.height;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.clearRect(0, 0, w, h);

    var cyan = '#007699';
    var cyanBright = '#00A7D1';
    var green = '#0E8548';
    var isRegen = state.isBraking && state.speed > 0;
    var isRev = state.mode === 'reverse' && state.speed > 0 && !isRegen;
    var activeColor = isRegen ? green : cyan;

    function pt(node) {
      return { x: node.x * w, y: node.y * h };
    }

    var bat = pt(NODES.battery);
    var fa = pt(NODES.frontAxle);
    var ra = pt(NODES.rearAxle);
    var wheels = [
      { key: 'FL', node: NODES.FL, nm: state.fl, cap: 270 },
      { key: 'FR', node: NODES.FR, nm: state.fr, cap: 270 },
      { key: 'RL', node: NODES.RL, nm: state.rl, cap: 900 },
      { key: 'RR', node: NODES.RR, nm: state.rr, cap: 900 }
    ];

    /* 1. HV Busbar Topology Lines (battery -> axles -> wheels) */
    ctx.save();
    ctx.lineWidth = Math.max(1.5, 1.8 * dpr);
    ctx.strokeStyle = state.speed > 0 || state.introPulse > 0
      ? (isRegen ? 'rgba(14, 133, 72, 0.55)' : 'rgba(0, 118, 153, 0.42)')
      : 'rgba(9, 16, 23, 0.14)';

    function drawLink(a, b) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    drawLink(bat, fa);
    drawLink(bat, ra);
    drawLink(fa, pt(NODES.FL));
    drawLink(fa, pt(NODES.FR));
    drawLink(ra, pt(NODES.RL));
    drawLink(ra, pt(NODES.RR));
    ctx.restore();

    /* 2. Animated HV current pulses when speed > 0 */
    if (state.speed > 0) {
      ctx.save();
      var dir = isRegen ? -1 : (isRev ? 1 : 1);
      var t = (state.pulsePhase * dir + 10) % 1;
      var segments = [
        [bat, fa, Math.abs(state.fl) + Math.abs(state.fr)],
        [bat, ra, Math.abs(state.rl) + Math.abs(state.rr)],
        [fa, pt(NODES.FL), Math.abs(state.fl)],
        [fa, pt(NODES.FR), Math.abs(state.fr)],
        [ra, pt(NODES.RL), Math.abs(state.rl)],
        [ra, pt(NODES.RR), Math.abs(state.rr)]
      ];
      segments.forEach(function (seg) {
        if (seg[2] <= 0) return;
        var p0 = isRegen ? seg[1] : seg[0];
        var p1 = isRegen ? seg[0] : seg[1];
        for (var k = 0; k < 2; k++) {
          var u = (t + k * 0.5) % 1;
          var px = p0.x + (p1.x - p0.x) * u;
          var py = p0.y + (p1.y - p0.y) * u;
          ctx.beginPath();
          ctx.arc(px, py, 3.2 * dpr, 0, Math.PI * 2);
          ctx.fillStyle = isRegen ? green : cyanBright;
          ctx.fill();
        }
      });
      ctx.restore();
    }

    /* 3. Yaw Moment Vector Arc in Track/Drift when speed > 0 */
    if (state.speed > 0 && !isRegen && (state.mode === 'drift' || state.mode === 'track')) {
      ctx.save();
      ctx.strokeStyle = state.mode === 'drift' ? '#B45309' : cyan;
      ctx.lineWidth = 2.2 * dpr;
      ctx.setLineDash([5 * dpr, 4 * dpr]);
      ctx.beginPath();
      ctx.arc(ra.x, ra.y, Math.min(w, h) * 0.17, -Math.PI * 0.38, Math.PI * 0.42);
      ctx.stroke();
      ctx.restore();
    }

    /* 4. Four Wheel Torque Rings & Crisp Readout Pills */
    var ringR = Math.min(w, h) * 0.068;
    var fontSize = Math.max(10, Math.round(11.5 * dpr));
    ctx.font = '600 ' + fontSize + 'px "JetBrains Mono Web", monospace';

    wheels.forEach(function (item) {
      var p = pt(item.node);
      var ratio = Math.min(1, Math.abs(item.nm) / item.cap);

      /* Track ring */
      ctx.beginPath();
      ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(9, 16, 23, 0.16)';
      ctx.lineWidth = 2.2 * dpr;
      ctx.stroke();

      /* Subtle first-entry HUD scan ring */
      if (state.introPulse > 0) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringR + 5 * dpr, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * state.introPulse);
        ctx.strokeStyle = 'rgba(0, 167, 209, 0.55)';
        ctx.lineWidth = 1.6 * dpr;
        ctx.stroke();
      }

      /* Active torque arc */
      if (ratio > 0) {
        ctx.beginPath();
        var startA = -Math.PI * 0.5;
        var span = Math.PI * 2 * ratio * (item.nm < 0 ? -1 : 1);
        ctx.arc(p.x, p.y, ringR, startA, startA + span, item.nm < 0);
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = 4 * dpr;
        ctx.stroke();
      }

      /* Hub core dot */
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = ratio > 0 ? activeColor : '#091017';
      ctx.fill();

      /* Callout pill positioned cleanly off-wheel */
      var offsetX = (item.key === 'FL' || item.key === 'RL') ? -ringR * 2.55 : ringR * 1.18;
      var offsetY = (item.key === 'FR' || item.key === 'RR') ? -ringR * 0.65 : ringR * 0.55;
      var lx = Math.max(8 * dpr, Math.min(w - 108 * dpr, p.x + offsetX));
      var ly = Math.max(14 * dpr, Math.min(h - 28 * dpr, p.y + offsetY));

      var labelStr = item.key + ' ' + item.nm + ' Nm';
      var tw = ctx.measureText(labelStr).width;
      var padX = 8 * dpr;
      var boxW = tw + padX * 2;
      var boxH = 22 * dpr;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.fillRect(lx, ly, boxW, boxH);
      ctx.strokeStyle = ratio > 0 ? activeColor : 'rgba(9, 16, 23, 0.22)';
      ctx.lineWidth = 1 * dpr;
      ctx.strokeRect(lx, ly, boxW, boxH);

      ctx.fillStyle = isRegen ? green : '#091017';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelStr, lx + padX, ly + boxH * 0.52);
    });
  }

  /* Animation Loop gated by IntersectionObserver */
  var rafId = null;
  var lastTime = 0;

  function tick(ts) {
    if (!state.inView) {
      rafId = null;
      return;
    }
    var dt = lastTime ? Math.min(0.05, (ts - lastTime) / 1000) : 0.016;
    lastTime = ts;

    if (state.introPulse > 0) {
      state.introPulse = Math.max(0, state.introPulse - dt * 1.35);
    }

    if (state.isBraking && state.speed > 0) {
      state.speed = Math.max(0, state.speed - dt * 120);
      speedSlider.value = String(Math.round(state.speed));
      setSliderFill(speedSlider);
    }

    if (state.speed > 0) {
      var rate = 0.5 + (state.speed / 431) * 2.2;
      state.pulsePhase = (state.pulsePhase + dt * rate) % 1;
    }

    computePhysics();
    updateDOM();
    drawScene();

    if (state.speed > 0 || state.introPulse > 0 || state.isBraking) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = null;
      lastTime = 0;
    }
  }

  function wakeLoop() {
    computePhysics();
    updateDOM();
    drawScene();
    if (!rafId && state.inView && (state.speed > 0 || state.introPulse > 0 || state.isBraking)) {
      lastTime = 0;
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function cancelIntroPulse() {
    state.introPulse = 0;
    state.introDone = true;
  }

  /* Event Bindings */
  modelBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      cancelIntroPulse();
      state.model = btn.dataset.tlModel;
      modelBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      syncSpeedBounds();
      wakeLoop();
    });
  });

  viewBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      cancelIntroPulse();
      state.view = btn.dataset.tlView;
      viewBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      stage.classList.toggle('is-shell', state.view === 'shell');
    });
  });

  modeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      cancelIntroPulse();
      var m = btn.dataset.tlMode;
      if (!MODES[m]) return;
      state.mode = m;
      modeBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      state.bias = MODES[m].bias;
      biasSlider.value = String(state.bias);
      setSliderFill(biasSlider);
      syncSpeedBounds();
      wakeLoop();
    });
  });

  speedSlider.addEventListener('input', function () {
    cancelIntroPulse();
    state.speed = parseFloat(speedSlider.value) || 0;
    setSliderFill(speedSlider);
    wakeLoop();
  });

  biasSlider.addEventListener('input', function () {
    cancelIntroPulse();
    state.bias = parseInt(biasSlider.value, 10) || 0;
    setSliderFill(biasSlider);
    wakeLoop();
  });

  function startBraking() {
    cancelIntroPulse();
    state.isBraking = true;
    regenBtn.classList.add('is-held');
    wakeLoop();
  }

  function stopBraking() {
    state.isBraking = false;
    regenBtn.classList.remove('is-held');
    wakeLoop();
  }

  if (regenBtn) {
    regenBtn.addEventListener('pointerdown', startBraking);
    regenBtn.addEventListener('pointerup', stopBraking);
    regenBtn.addEventListener('pointerleave', stopBraking);
    regenBtn.addEventListener('pointercancel', stopBraking);
    regenBtn.addEventListener('keydown', function (e) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        startBraking();
      }
    });
    regenBtn.addEventListener('keyup', function (e) {
      if (e.code === 'Space' || e.code === 'Enter') {
        stopBraking();
      }
    });
  }

  /* Viewport Observer: pause rAF offscreen + single subtle first-entry HUD sweep */
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      state.inView = entry.isIntersecting;
      if (state.inView) {
        if (!state.introDone && !reducedMotion) {
          state.introDone = true;
          state.introPulse = 1.0;
        }
        wakeLoop();
      } else {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      }
    });
  }, { threshold: 0.15 });

  observer.observe(root);
  window.addEventListener('resize', drawScene);

  setSliderFill(speedSlider);
  setSliderFill(biasSlider);
  syncSpeedBounds();
  computePhysics();
  updateDOM();
  drawScene();
})();
