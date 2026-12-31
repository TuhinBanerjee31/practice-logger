let audioCtx = null;

export function unlockAudio() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(enabled, freq, duration = 0.16, type = 'sine', volume = 0.11, delay = 0) {
  if (!enabled) return;
  const ctx = unlockAudio();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTimerEndChime(enabled) {
  playTone(enabled, 587.33, 0.18, 'triangle', 0.14, 0);
  playTone(enabled, 783.99, 0.22, 'triangle', 0.14, 0.14);
  playTone(enabled, 1046.5, 0.34, 'sine', 0.12, 0.28);
}

export function playTickSound(enabled) {
  playTone(enabled, 880, 0.07, 'sine', 0.08, 0);
}

export function playWindowExpiredSound(enabled) {
  playTone(enabled, 392, 0.18, 'triangle', 0.11, 0);
  playTone(enabled, 293.66, 0.28, 'triangle', 0.11, 0.15);
}

export function playSuccessSound(enabled) {
  playTone(enabled, 523.25, 0.12, 'sine', 0.1, 0);
  playTone(enabled, 659.25, 0.2, 'sine', 0.1, 0.1);
}

export function sendBrowserNotification(enabled, title, body) {
  if (!enabled) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, { body, requireInteraction: false });
    n.onclick = () => {
      window.focus();
      n.close();
    };
    setTimeout(() => n.close(), 7000);
  } catch {
    // Ignore notification errors
  }
}
