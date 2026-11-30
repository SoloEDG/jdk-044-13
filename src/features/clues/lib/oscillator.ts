import type { SoundSource } from "../../../shared/types";
export function sourceIsAudible(source: SoundSource, time: number) {
  return (
    source.active && (time + source.phase) % source.interval < source.duration
  );
}
export function toneForSource(source: SoundSource, sampleRate: number) {
  const n = Math.max(1, Math.floor(source.duration * sampleRate)),
    data = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    data[i] =
      Math.sin(2 * Math.PI * source.pitch * t) *
      Math.min(1, t * 55) *
      Math.max(0, 1 - t / source.duration) *
      0.36;
  }
  return data;
}
/**
 * 共鸣器放大后的音色：基频更亮，并叠加一条柔和的二次谐波，
 * 让玩家在真实场景里能立刻听出“被共鸣带接住”的脉冲。
 */
export function toneForResonance(source: SoundSource, sampleRate: number) {
  const n = Math.max(1, Math.floor(source.duration * sampleRate)),
    data = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate,
      envelope = Math.min(1, t * 70) * Math.max(0, 1 - t / source.duration);
    data[i] =
      (Math.sin(2 * Math.PI * source.pitch * t) +
        0.32 * Math.sin(2 * Math.PI * source.pitch * 2 * t)) *
      envelope *
      0.34;
  }
  return data;
}
