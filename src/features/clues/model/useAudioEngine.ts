import { useCallback, useEffect, useRef } from "react";
import type {
  Resonator,
  ResonatorMount,
  Room,
  SoundSource,
} from "../../../shared/types";
import {
  sourceIsAudible,
  toneForResonance,
  toneForSource,
} from "../lib/oscillator";
import { isSuppressed, resonanceHearing } from "../model/resonance";

interface Voice {
  gain: GainNode;
  baseGain: number;
}

export interface SoundRecord {
  sourceId: string;
  occluded: boolean;
  boosted: boolean;
  resonatorId?: string;
  mount?: ResonatorMount;
}

export function useAudioEngine(
  room: Room,
  enabled: boolean,
  resonators: Resonator[],
  mounts: Record<string, ResonatorMount>,
  onSound: (record: SoundRecord) => void,
  onMasked: (record: SoundRecord) => void,
) {
  const ctx = useRef<AudioContext | null>(null),
    timer = useRef<number | null>(null),
    lastPlay = useRef(new Map<string, number>()),
    lastMasked = useRef(new Map<string, number>()),
    lastBoostAt = useRef<number | undefined>(undefined),
    voices = useRef(new Map<string, Voice>());
  // 用 ref 保存实时输入，避免挂载/房间变化导致定时器重启而打断正在衰减的尾音。
  const stateRef = useRef({ room, resonators, mounts, onSound, onMasked });
  stateRef.current = { room, resonators, mounts, onSound, onMasked };

  const stop = useCallback(() => {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
  }, []);

  const playPulse = useCallback(
    (source: SoundSource, time: number, boosted: boolean, gain: number, pan: number) => {
      const c = ctx.current;
      if (!c) return;
      const b = c.createBuffer(
        1,
        Math.max(1, Math.floor(source.duration * c.sampleRate)),
        c.sampleRate,
      );
      b.getChannelData(0).set(
        boosted
          ? toneForResonance(source, c.sampleRate)
          : toneForSource(source, c.sampleRate),
      );
      const src = c.createBufferSource(),
        g = c.createGain(),
        p = c.createStereoPanner();
      src.buffer = b;
      g.gain.value = gain;
      p.pan.value = pan;
      src.connect(g).connect(p).connect(c.destination);
      src.start();
      // 记录这条仍在响的尾音：拆下共鸣器时只把增益退回普通水平，尾音继续衰减。
      const voice: Voice = { gain: g, baseGain: boosted ? gain / 2.2 : gain };
      voices.current.set(source.id, voice);
      src.onended = () => {
        if (voices.current.get(source.id) === voice)
          voices.current.delete(source.id);
        src.disconnect();
        g.disconnect();
        p.disconnect();
      };
      lastPlay.current.set(source.id, time);
    },
    [],
  );

  const tick = useCallback((time: number) => {
    if (!ctx.current) return;
    const { room: r, resonators: rs, mounts: ms, onSound: sound, onMasked: masked } =
      stateRef.current;
    for (const s of r.sources) {
      if (s.found || !sourceIsAudible(s, time)) continue;
      const hearing = resonanceHearing(r, s, rs, ms),
        prior = lastPlay.current.get(s.id) ?? -10;
      if (!hearing.heard || time - prior < s.duration * 0.8) continue;

      if (hearing.boosted && hearing.resonator) {
        playPulse(s, time, true, hearing.gain, hearing.pan);
        lastBoostAt.current = time;
        sound({
          sourceId: s.id,
          occluded: hearing.occluded,
          boosted: true,
          resonatorId: hearing.resonator.id,
          mount: hearing.mount,
        });
        continue;
      }

      if (isSuppressed(hearing, lastBoostAt.current, time)) {
        const priorMask = lastMasked.current.get(s.id) ?? -10;
        if (time - priorMask >= s.interval * 0.5) {
          lastMasked.current.set(s.id, time);
          masked({
            sourceId: s.id,
            occluded: hearing.occluded,
            boosted: false,
          });
        }
        continue;
      }

      playPulse(s, time, false, hearing.gain, hearing.pan);
      sound({
        sourceId: s.id,
        occluded: hearing.occluded,
        boosted: false,
      });
    }
  }, [playPulse]);

  /**
   * 拆下共鸣器：受它放大的、仍在响的尾音不立即消失，
   * 而是平滑退回普通聆听的增益继续衰减；切换挂载不会触发新的命中。
   * 已经发出的放大脉冲所造成的抑制窗仍然有效，因为那记脉冲真实响过。
   */
  const detach = useCallback(() => {
    const now = ctx.current?.currentTime ?? 0;
    for (const voice of voices.current.values()) {
      const target = Math.min(voice.gain.gain.value, voice.baseGain);
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
      voice.gain.gain.linearRampToValueAtTime(Math.max(0.0001, target), now + 0.3);
    }
  }, []);

  const reset = useCallback(() => {
    lastPlay.current.clear();
    lastMasked.current.clear();
    lastBoostAt.current = undefined;
    voices.current.clear();
  }, []);

  useEffect(() => {
    if (!enabled) {
      stop();
      return;
    }
    ctx.current ??= new AudioContext();
    void ctx.current.resume();
    timer.current = window.setInterval(
      () => tick(performance.now() / 1000),
      70,
    );
    return stop;
  }, [enabled, tick, stop]);

  return {
    start: () => {
      ctx.current ??= new AudioContext();
      void ctx.current.resume();
    },
    stop,
    reset,
    detach,
  };
}
