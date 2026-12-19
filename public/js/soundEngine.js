/**
 * public/js/soundEngine.js
 * ------------------------
 * 100% procedural Web Audio API sound effects for TYPEKART (zero .mp3/.wav files).
 * Generates key ticks (including chipmunk pitch when Lightning-shrunk!), Grand Prix
 * starting lights, kart overtake horn, mystery box chime, cursed trap slide-whistle,
 * blue shell siren, overdrive pulse, and RAM shredder sweep.
 */

(function () {
  let ctx = null;
  let muted = false;
  let overdriveTimer = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
    if (muted) stopOverdrivePulse();
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function playTone(freq, durationSec, type = "sine", gainPeak = 0.08, endFreq = null) {
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  function playKeystroke(isCorrect, streak = 0, isShrunk = false) {
    const pitchBoost = isShrunk ? 1.65 : 1.0;
    if (isCorrect) {
      const base = Math.min(920, 520 + streak * 5) * pitchBoost;
      playTone(base, 0.026, "triangle", 0.045, base * 0.86);
    } else {
      playTone(155 * pitchBoost, 0.075, "sawtooth", 0.06, 98 * pitchBoost);
    }
  }

  function playStartLight(isGo = false) {
    playTone(isGo ? 784 : 392, isGo ? 0.28 : 0.13, "triangle", 0.11);
  }

  // Cheeky double-toot Grand Prix kart horn on overtake!
  function playHorn() {
    playTone(466, 0.07, "square", 0.045);
    playTone(587, 0.07, "square", 0.035);
    setTimeout(() => {
      playTone(466, 0.11, "square", 0.045);
      playTone(587, 0.11, "square", 0.035);
    }, 95);
  }

  // Rising arcade fanfare when smashing a legit Mystery Box
  function playPowerupClaim() {
    playTone(523, 0.08, "triangle", 0.09);
    setTimeout(() => playTone(659, 0.08, "triangle", 0.09), 70);
    setTimeout(() => playTone(784, 0.14, "triangle", 0.1), 140);
  }

  // Comical descending trombone wah-wah when falling for a Cursed Mimic Trap!
  function playTrapCurse() {
    playTone(420, 0.16, "sawtooth", 0.08, 310);
    setTimeout(() => playTone(300, 0.26, "sawtooth", 0.08, 150), 150);
  }

  // Urgent two-tone Blue Shell warning siren
  function playBlueShellSiren() {
    playTone(880, 0.12, "sine", 0.1, 660);
    setTimeout(() => playTone(880, 0.14, "sine", 0.1, 620), 140);
  }

  function startOverdrivePulse() {
    stopOverdrivePulse();
    overdriveTimer = setInterval(() => {
      playTone(110, 0.09, "triangle", 0.07, 70);
      setTimeout(() => playTone(165, 0.08, "triangle", 0.05, 110), 180);
    }, 520);
  }

  function stopOverdrivePulse() {
    if (overdriveTimer) {
      clearInterval(overdriveTimer);
      overdriveTimer = null;
    }
  }

  function playShredder() {
    stopOverdrivePulse();
    const audio = ensureContext();
    if (!audio) return;

    const duration = 0.45;
    const bufferSize = Math.floor(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = audio.createBufferSource();
    noise.buffer = buffer;

    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1600, audio.currentTime);
    filter.frequency.exponentialRampToValueAtTime(220, audio.currentTime + duration);

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.14, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    noise.start();
  }

  window.SoundEngine = {
    unlock,
    setMuted,
    isMuted,
    playKeystroke,
    playStartLight,
    playHorn,
    playPowerupClaim,
    playTrapCurse,
    playBlueShellSiren,
    startOverdrivePulse,
    stopOverdrivePulse,
    playShredder
  };
})();
