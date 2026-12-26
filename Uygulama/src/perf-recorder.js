/* Live performance recorder: captures scene switches, mutes, volume moves, FX changes, and live pad hits */
const PERF = (() => {
  let recording = false;
  let playing = false;
  let startTime = 0;
  let activeTake = null;
  let playTimers = [];

  function startRecording(doc) {
    stopPlayback();
    const sc = doc.scenes[doc.currentScene] || doc.scenes[0];
    recording = true;
    startTime = performance.now();
    activeTake = {
      id: DATA.uid('perf'),
      createdAt: Date.now(),
      durationSec: 0,
      initial: {
        sceneIndex: doc.currentScene,
        muted: (sc.layers || []).map((ly) => !!ly.muted),
        vol: (sc.layers || []).map((ly) => ly.vol ?? 76)
      },
      events: []
    };
  }

  function recordEvent(ev) {
    if (!recording || !activeTake) return;
    const atSec = Math.max(0, (performance.now() - startTime) / 1000);
    activeTake.events.push({ ...ev, atSec: Math.round(atSec * 1000) / 1000 });
  }

  function stopRecording() {
    if (!recording || !activeTake) return null;
    recording = false;
    activeTake.durationSec = Math.max(0.25, Math.round(((performance.now() - startTime) / 1000) * 100) / 100);
    const done = activeTake;
    activeTake = null;
    return done;
  }

  function playTake(take, handlers) {
    stopPlayback();
    if (!take || !Array.isArray(take.events)) return;
    playing = true;
    if (handlers.onStart) handlers.onStart(take.initial);
    take.events.forEach((ev) => {
      const id = setTimeout(() => {
        if (!playing) return;
        if (handlers.onEvent) handlers.onEvent(ev);
      }, Math.max(0, ev.atSec * 1000));
      playTimers.push(id);
    });
    const endId = setTimeout(() => {
      playing = false;
      playTimers = [];
      if (handlers.onEnd) handlers.onEnd();
    }, Math.max(250, take.durationSec * 1000 + 80));
    playTimers.push(endId);
  }

  function stopPlayback() {
    playing = false;
    playTimers.forEach((id) => clearTimeout(id));
    playTimers = [];
  }

  return {
    isRecording: () => recording,
    isPlaying: () => playing,
    startRecording,
    recordEvent,
    stopRecording,
    playTake,
    stopPlayback
  };
})();
