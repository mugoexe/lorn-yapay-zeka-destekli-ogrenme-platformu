"use client";

function playBeep(freqHz: number, durationSec: number, type: OscillatorType = "sine") {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freqHz;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // Tarayıcı otomatik ses kısıtlamasında sessizce devam et
  }
}

export function playMatchSuccessTone(muted: boolean) {
  if (!muted) playBeep(660, 0.12, "triangle");
}

export function playMatchErrorTone(muted: boolean) {
  if (!muted) playBeep(210, 0.18, "sawtooth");
}

export function playLineClearTone(muted: boolean) {
  if (!muted) playBeep(880, 0.22, "sine");
}

