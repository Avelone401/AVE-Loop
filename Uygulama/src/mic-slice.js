/* Visual waveform trimmer, microphone recording (MediaRecorder), and 4/8/16-slice pad splitter */
const MIC_SLICE = (() => {
  let canvas = null;
  let ctx2d = null;
  let currentBuf = null;
  let selStart = 0;
  let selEnd = 0;
  let onRangeChange = null;

  let mediaRecorder = null;
  let recStream = null;
  let recChunks = [];
  let isRecording = false;

  function drawWaveform() {
    if (!canvas || !ctx2d) return;
    const w = canvas.width;
    const h = canvas.height;
    const style = getComputedStyle(document.getElementById('ave-loop-desk'));
    const bg = style.getPropertyValue('--screen').trim() || '#191a1b';
    const ink = style.getPropertyValue('--textmark').trim() || '#63dfca';
    const sub = style.getPropertyValue('--sub').trim() || '#888';

    ctx2d.fillStyle = bg;
    ctx2d.fillRect(0, 0, w, h);

    if (!currentBuf || !currentBuf.duration) {
      ctx2d.fillStyle = sub;
      ctx2d.font = '11px sans-serif';
      ctx2d.textAlign = 'center';
      ctx2d.fillText('Ses seçince veya kaydedince dalga burada görünür', w / 2, h / 2 + 4);
      ctx2d.textAlign = 'left';
      return;
    }

    const dur = currentBuf.duration;
    const sPx = Math.max(0, Math.min(w, (selStart / dur) * w));
    const ePx = Math.max(sPx + 2, Math.min(w, (selEnd / dur) * w));

    // Selection highlight
    ctx2d.fillStyle = ink;
    ctx2d.globalAlpha = 0.2;
    ctx2d.fillRect(sPx, 0, ePx - sPx, h);
    ctx2d.globalAlpha = 1;

    // Waveform peaks
    const data = currentBuf.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / w));
    const mid = h / 2;
    for (let x = 0; x < w; x++) {
      let min = 1;
      let max = -1;
      const startIdx = x * step;
      for (let i = 0; i < step; i += Math.max(1, Math.floor(step / 8))) {
        const v = data[startIdx + i] || 0;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      ctx2d.fillStyle = x >= sPx && x <= ePx ? ink : sub;
      const yTop = mid + min * (mid - 4);
      const yBot = mid + max * (mid - 4);
      ctx2d.fillRect(x, yTop, 1, Math.max(1, yBot - yTop));
    }

    // Start & end markers
    ctx2d.fillStyle = ink;
    ctx2d.fillRect(sPx, 0, 2, h);
    ctx2d.fillRect(Math.min(w - 2, ePx), 0, 2, h);
  }

  function bindCanvas(el, cb) {
    canvas = el;
    ctx2d = el.getContext('2d');
    onRangeChange = cb;
    let dragStartSec = null;

    const toSec = (e) => {
      if (!currentBuf) return 0;
      const r = canvas.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
      return frac * currentBuf.duration;
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (!currentBuf) return;
      dragStartSec = toSec(e);
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (dragStartSec === null || !currentBuf) return;
      const cur = toSec(e);
      const s = Math.min(dragStartSec, cur);
      const en = Math.max(dragStartSec, cur);
      if (en - s > 0.02) {
        selStart = Number(s.toFixed(2));
        selEnd = Number(en.toFixed(2));
        drawWaveform();
        if (onRangeChange) onRangeChange(selStart, selEnd);
      }
    });
    const finish = () => { dragStartSec = null; };
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
    drawWaveform();
  }

  function setBuffer(buf, start = 0, end = null) {
    currentBuf = buf;
    selStart = buf ? Math.max(0, Math.min(buf.duration, start)) : 0;
    selEnd = buf ? Math.max(selStart, Math.min(buf.duration, end == null ? buf.duration : end)) : 0;
    drawWaveform();
  }

  function setRange(start, end) {
    if (!currentBuf) return;
    selStart = Math.max(0, Math.min(currentBuf.duration, start));
    selEnd = Math.max(selStart, Math.min(currentBuf.duration, end));
    drawWaveform();
  }

  function buildSlices(draft, count) {
    if (!draft || !draft.blobId || !draft.duration) return [];
    const s0 = Math.max(0, Math.min(draft.duration - 0.01, draft.start || 0));
    const s1 = Math.max(s0 + 0.01, Math.min(draft.duration, draft.end || draft.duration));
    const total = s1 - s0;
    const step = total / count;
    // 4 slices -> Z, X, C, V (12..15); 8 slices -> A..V (8..15); 16 slices -> all 0..15
    const startPad = count === 4 ? 12 : count === 8 ? 8 : 0;
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push({
        pad: startPad + i,
        clip: {
          blobId: draft.blobId,
          name: `${draft.name} ${i + 1}`,
          mime: draft.mime || 'audio/wav',
          start: Number((s0 + i * step).toFixed(4)),
          end: Number((s0 + (i + 1) * step).toFixed(4)),
          duration: draft.duration
        }
      });
    }
    return out;
  }

  async function toggleMicRecording({ onStarted, onFinished, onError }) {
    if (isRecording) {
      try { mediaRecorder?.stop(); } catch {}
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      onError?.('Bu tarayıcıda mikrofon kaydı desteklenmiyor.');
      return;
    }
    try {
      recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recChunks = [];
      mediaRecorder = new MediaRecorder(recStream);
      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recChunks.push(ev.data);
      };
      mediaRecorder.onstop = async () => {
        isRecording = false;
        recStream?.getTracks().forEach((t) => t.stop());
        recStream = null;
        try {
          const mime = mediaRecorder.mimeType || 'audio/webm';
          const blob = new Blob(recChunks, { type: mime });
          const ab = await blob.arrayBuffer();
          onFinished?.(new Uint8Array(ab), mime);
        } catch (err) {
          onError?.('Mikrofon kaydı işlenemedi.');
        }
      };
      mediaRecorder.start();
      isRecording = true;
      onStarted?.();
    } catch {
      isRecording = false;
      onError?.('Mikrofona erişilemedi. Tarayıcı iznini kontrol et.');
    }
  }

  return {
    bindCanvas,
    setBuffer,
    setRange,
    drawWaveform,
    buildSlices,
    toggleMicRecording,
    isMicRecording: () => isRecording
  };
})();
