import type { LogSeverity } from '../types/network.ts';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.14
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(peakGain, ctx.currentTime + startOffset + 0.02);
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + startOffset + duration
  );

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playSecuritySound(severity: LogSeverity, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (severity === 'info') {
      // Soft modern chime
      playTone(ctx, 523.25, 0, 0.16, 'sine', 0.11);
      playTone(ctx, 659.25, 0.1, 0.22, 'sine', 0.1);
    } else if (severity === 'warning') {
      // Distinct dual attention tone
      playTone(ctx, 587.33, 0, 0.16, 'triangle', 0.13);
      playTone(ctx, 440, 0.18, 0.2, 'triangle', 0.12);
    } else {
      // Critical security alarm pulse
      playTone(ctx, 880, 0, 0.14, 'sawtooth', 0.1);
      playTone(ctx, 622.25, 0.16, 0.14, 'sawtooth', 0.1);
      playTone(ctx, 880, 0.32, 0.22, 'sawtooth', 0.12);
    }
  } catch {
    // Gracefully ignore audio errors on restricted devices
  }
}

export function playSuccessChime(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playTone(ctx, 523.25, 0, 0.12, 'sine', 0.1);
    playTone(ctx, 659.25, 0.09, 0.12, 'sine', 0.1);
    playTone(ctx, 783.99, 0.18, 0.26, 'sine', 0.12);
  } catch {
    // ignore
  }
}
