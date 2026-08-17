/**
 * Carnet Gourmand - Sound Synthesizer & Timer Engine (Web Audio API)
 */

class AudioChime {
  constructor() {
    this.audioCtx = null;
  }

  init() {
    if (!this.audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  playKitchenChime() {
    try {
      this.init();
      if (!this.audioCtx) return;

      const now = this.audioCtx.currentTime;
      
      // Chime note 1: E5 (659.25 Hz)
      this._playTone(659.25, now, 0.4);
      // Chime note 2: G#5 (830.61 Hz)
      this._playTone(830.61, now + 0.15, 0.5);
      // Chime note 3: B5 (987.77 Hz)
      this._playTone(987.77, now + 0.3, 0.7);
      // Repeat double beep
      this._playTone(987.77, now + 0.8, 0.6);
    } catch (e) {
      console.warn('Audio feedback not permitted:', e);
    }
  }

  _playTone(freq, startTime, duration) {
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.3, startTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.audioCtx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }
}

export const soundPlayer = new AudioChime();

export class KitchenTimer {
  constructor(initialSeconds = 0, onTick = null, onFinish = null) {
    this.totalSeconds = initialSeconds;
    this.remainingSeconds = initialSeconds;
    this.timerId = null;
    this.isRunning = false;
    this.onTick = onTick;
    this.onFinish = onFinish;
  }

  setDuration(seconds) {
    this.stop();
    this.totalSeconds = seconds;
    this.remainingSeconds = seconds;
    if (this.onTick) this.onTick(this.remainingSeconds, this.formatTime());
  }

  start() {
    if (this.isRunning || this.remainingSeconds <= 0) return;
    soundPlayer.init();
    this.isRunning = true;

    this.timerId = setInterval(() => {
      this.remainingSeconds--;
      if (this.onTick) {
        this.onTick(this.remainingSeconds, this.formatTime());
      }

      if (this.remainingSeconds <= 0) {
        this.stop();
        soundPlayer.playKitchenChime();
        if (this.onFinish) {
          this.onFinish();
        }
      }
    }, 1000);
  }

  pause() {
    if (!this.isRunning) return;
    clearInterval(this.timerId);
    this.timerId = null;
    this.isRunning = false;
  }

  stop() {
    this.pause();
    this.remainingSeconds = this.totalSeconds;
    if (this.onTick) this.onTick(this.remainingSeconds, this.formatTime());
  }

  reset() {
    this.stop();
  }

  formatTime() {
    const mins = Math.floor(this.remainingSeconds / 60);
    const secs = this.remainingSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
}
