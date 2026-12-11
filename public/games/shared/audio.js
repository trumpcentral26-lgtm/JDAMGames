/**
 * Lightweight Web Audio synthesizer for local unblocked HTML5 games.
 * Zero external assets or network requests.
 */
window.ArcadeAudio = (function () {
  let ctx = null;
  let muted = localStorage.getItem('arcadedeck_muted') === '1';

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function tone(freq, duration, type, volume, endFreq) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  return {
    isMuted: function () {
      return muted;
    },
    toggleMute: function () {
      muted = !muted;
      localStorage.setItem('arcadedeck_muted', muted ? '1' : '0');
      return muted;
    },
    click: function () {
      tone(520, 0.05, 'triangle', 0.05, 680);
    },
    score: function () {
      tone(587, 0.08, 'sine', 0.07, 880);
    },
    combo: function (step) {
      const base = 440 * Math.pow(1.06, Math.min(step || 1, 14));
      tone(base, 0.09, 'triangle', 0.07, base * 1.25);
    },
    shoot: function () {
      tone(760, 0.07, 'square', 0.04, 240);
    },
    jump: function () {
      tone(280, 0.11, 'sine', 0.07, 560);
    },
    hit: function () {
      tone(190, 0.14, 'sawtooth', 0.07, 70);
    },
    win: function () {
      tone(523.25, 0.12, 'triangle', 0.08);
      setTimeout(function () { tone(659.25, 0.12, 'triangle', 0.08); }, 100);
      setTimeout(function () { tone(783.99, 0.22, 'triangle', 0.09); }, 200);
    },
    gameOver: function () {
      tone(320, 0.18, 'sawtooth', 0.07, 180);
      setTimeout(function () { tone(180, 0.28, 'sawtooth', 0.07, 90); }, 150);
    },
    reportScore: function (gameId, score) {
      try {
        window.parent.postMessage(
          { type: 'ARCADEDECK_SCORE', gameId: gameId, score: Number(score) || 0 },
          '*'
        );
      } catch (e) {}
    }
  };
})();
