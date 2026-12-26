/* Tap Tempo, Retroactive 60s Capture, Live XY FX Pad, and 4 Momentary Performance FX */
const LIVE_FX = (() => {
  // Tap tempo state
  let taps = [];

  function tapTempo() {
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 2000) {
      taps = [];
    }
    taps.push(now);
    if (taps.length > 5) taps.shift();
    if (taps.length < 2) return null;
    let sum = 0;
    for (let i = 1; i < taps.length; i++) sum += taps[i] - taps[i - 1];
    const avgMs = sum / (taps.length - 1);
    if (avgMs <= 0) return null;
    return Math.max(50, Math.min(200, Math.round(60000 / avgMs)));
  }

  // Retroactive 60-second buffer
  const MAX_AGE_MS = 60000;
  let history = [];

  function pushHit(bank, pad, velocity = 1, timeMs = performance.now()) {
    const cutoff = timeMs - MAX_AGE_MS;
    if (history.length > 400) {
      history = history.filter((h) => h.timeMs >= cutoff);
    }
    const entry = { timeMs, bank, pad, velocity, heldMs: 0 };
    history.push(entry);
    return entry;
  }

  function getRecentCount(bank = null) {
    const cutoff = performance.now() - MAX_AGE_MS;
    return history.filter((h) => h.timeMs >= cutoff && (bank === null || h.bank === bank)).length;
  }

  function captureRecentToLayer(doc, scene, layerIndex) {
    const ly = scene.layers?.[layerIndex];
    if (!ly) return { count: 0, targetLayer: layerIndex };
    const now = performance.now();
    const cutoff = now - MAX_AGE_MS;
    const stepDurMs = 15000 / Math.max(50, Math.min(200, doc.bpm));
    const layerSteps = (ly.beats || scene.beats) * 4;
    const loopMs = layerSteps * stepDurMs;

    let recent = history.filter((h) => h.timeMs >= cutoff && (h.layerIndex === layerIndex || h.bank === layerIndex));
    if (!recent.length) {
      recent = history.filter((h) => h.timeMs >= cutoff);
      if (!recent.length) return { count: 0, targetLayer: layerIndex };
    }

    const lastHit = recent[recent.length - 1];
    const clusterStart = lastHit.timeMs - loopMs;
    const cluster = recent.filter((h) => h.timeMs >= clusterStart);
    const origin = cluster[0].timeMs;

    const added = cluster.map((h) => {
      const ph = ((h.timeMs - origin) / stepDurMs) % layerSteps;
      const ev = {
        t: DATA.quantizePhase(ph),
        k: h.pad,
        b: h.bank ?? 0,
        v: Math.max(0.1, Math.min(1, h.velocity ?? 1))
      };
      if (h.heldMs && h.heldMs > 0) {
        ev.d = Math.max(0.25, Math.min(layerSteps, Math.round((h.heldMs / stepDurMs) * 4) / 4));
      }
      return ev;
    });

    ly.events.push(...added);
    return { count: added.length, targetLayer: layerIndex };
  }

  // Interactive XY Canvas Controller
  let xyCanvas = null;
  let xyCtx = null;
  let xyLocked = false;
  let xyActive = false;
  let xyX = 1; // 0: muffle (350Hz), 1: open (20kHz)
  let xyY = 0; // 0: dry, 1: space echo
  let onXYChange = null;

  function drawXY() {
    if (!xyCanvas || !xyCtx) return;
    const w = xyCanvas.width;
    const h = xyCanvas.height;
    const style = getComputedStyle(document.getElementById('ave-loop-desk'));
    const bg = style.getPropertyValue('--screen').trim() || '#191a1b';
    const ink = style.getPropertyValue('--textmark').trim() || '#63dfca';
    const gridCol = style.getPropertyValue('--edge').trim() || '#666';
    const subCol = style.getPropertyValue('--sub').trim() || '#aaa';

    xyCtx.fillStyle = bg;
    xyCtx.fillRect(0, 0, w, h);

    // Subtle crosshair grid
    xyCtx.strokeStyle = gridCol;
    xyCtx.globalAlpha = 0.35;
    xyCtx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      xyCtx.beginPath();
      xyCtx.moveTo((w * i) / 4, 0);
      xyCtx.lineTo((w * i) / 4, h);
      xyCtx.moveTo(0, (h * i) / 4);
      xyCtx.lineTo(w, (h * i) / 4);
      xyCtx.stroke();
    }
    xyCtx.globalAlpha = 1;

    // Axis hints
    xyCtx.fillStyle = subCol;
    xyCtx.font = '11px sans-serif';
    xyCtx.fillText('Uzay ↑', 8, 15);
    xyCtx.fillText('Boğuk ←', 8, h - 8);
    xyCtx.fillText('→ Parlak', w - 58, h - 8);

    // Active dot
    const px = Math.max(8, Math.min(w - 8, xyX * w));
    const py = Math.max(8, Math.min(h - 8, (1 - xyY) * h));
    xyCtx.strokeStyle = ink;
    xyCtx.lineWidth = 1.5;
    xyCtx.beginPath();
    xyCtx.moveTo(px, 0); xyCtx.lineTo(px, h);
    xyCtx.moveTo(0, py); xyCtx.lineTo(w, py);
    xyCtx.stroke();

    xyCtx.fillStyle = ink;
    xyCtx.beginPath();
    xyCtx.arc(px, py, xyActive || xyLocked ? 8 : 6, 0, Math.PI * 2);
    xyCtx.fill();
  }

  function applyXY(x, y, active) {
    xyX = Math.max(0, Math.min(1, x));
    xyY = Math.max(0, Math.min(1, y));
    xyActive = active;
    drawXY();
    if (onXYChange) onXYChange(xyX, xyY, active || xyLocked);
  }

  function resetXY() {
    xyLocked = false;
    applyXY(1, 0, false);
  }

  function bindXYCanvas(canvasEl, cb) {
    xyCanvas = canvasEl;
    xyCtx = canvasEl.getContext('2d');
    onXYChange = cb;
    let dragging = false;

    const fromEvent = (e) => {
      const r = xyCanvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / Math.max(1, r.width);
      const y = 1 - (e.clientY - r.top) / Math.max(1, r.height);
      return { x, y };
    };

    xyCanvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      xyCanvas.setPointerCapture?.(e.pointerId);
      const pt = fromEvent(e);
      applyXY(pt.x, pt.y, true);
    });
    xyCanvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const pt = fromEvent(e);
      applyXY(pt.x, pt.y, true);
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      if (!xyLocked) applyXY(1, 0, false);
      else drawXY();
    };
    xyCanvas.addEventListener('pointerup', endDrag);
    xyCanvas.addEventListener('pointercancel', endDrag);
    xyCanvas.addEventListener('keydown', (e) => {
      const step = 0.08;
      if (e.key === 'ArrowLeft') { e.preventDefault(); xyLocked = true; applyXY(xyX - step, xyY, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); xyLocked = true; applyXY(xyX + step, xyY, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); xyLocked = true; applyXY(xyX, xyY + step, true); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); xyLocked = true; applyXY(xyX, xyY - step, true); }
      else if (e.key === 'Home' || e.key === 'Escape') { e.preventDefault(); resetXY(); }
    });
    drawXY();
  }

  // Momentary FX timers
  let stutterTimer = 0;
  let rollTimer = 0;
  let brakeTimer = 0;

  function setStutter(on, bpm, setGainFn) {
    clearInterval(stutterTimer);
    stutterTimer = 0;
    if (!on) { setGainFn(1); return; }
    const halfStepMs = Math.max(40, Math.round(7500 / Math.max(50, Math.min(200, bpm))));
    let open = false;
    setGainFn(0.08);
    stutterTimer = setInterval(() => {
      open = !open;
      setGainFn(open ? 1 : 0.06);
    }, halfStepMs);
  }

  function setRoll(on, bpm, triggerFn) {
    clearInterval(rollTimer);
    rollTimer = 0;
    if (!on) return;
    const intervalMs = Math.max(55, Math.round(7500 / Math.max(50, Math.min(200, bpm))));
    triggerFn();
    rollTimer = setInterval(triggerFn, intervalMs);
  }

  function setBrake(on, setBrakeFn) {
    clearInterval(brakeTimer);
    brakeTimer = 0;
    if (!on) { setBrakeFn(1, 20000); return; }
    let step = 0;
    brakeTimer = setInterval(() => {
      step++;
      const t = Math.min(1, step / 10);
      setBrakeFn(Math.max(0.15, 1 - t * 0.85), Math.max(240, 20000 * Math.pow(0.015, t)));
      if (step >= 10) { clearInterval(brakeTimer); brakeTimer = 0; }
    }, 35);
  }

  return {
    tapTempo,
    pushHit,
    getRecentCount,
    captureRecentToLayer,
    bindXYCanvas,
    drawXY,
    resetXY,
    setXYLocked: (v) => { xyLocked = !!v; drawXY(); },
    isXYLocked: () => xyLocked,
    getXY: () => ({ x: xyX, y: xyY, active: xyActive || xyLocked }),
    setStutter,
    setRoll,
    setBrake
  };
})();
