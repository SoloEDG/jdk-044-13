import type {
  Resonator,
  ResonatorMount,
  Room,
  SearchEvent,
  SearchSession,
  SoundSource,
} from "../../../shared/types";
import { listenAt } from "../../rooms";
import type { ListeningSample } from "../../rooms";

/** 一局最多允许同时借到两件。 */
export const MAX_BORROW = 2;
/** 放大脉冲之后，压住紧随弱线索的时间窗（秒）。 */
export const SUPPRESS_WINDOW = 1.4;
/** 低于该增益的普通脉冲算“弱线索”，才会被压住。 */
export const WEAK_GAIN = 0.12;
/** 共鸣带内脉冲的放大量。 */
export const BOOST_FACTOR = 2.2;

export function isInBand(resonator: Resonator, source: SoundSource) {
  return source.pitch >= resonator.bandLow && source.pitch <= resonator.bandHigh;
}

export function mountLabel(mount: ResonatorMount, room: Room): string {
  if (mount.kind === "player") return "玩家身上";
  const source = room.sources.find((s) => s.id === mount.sourceId);
  return source ? `装在「${source.name}」上` : "原物件已被拾取";
}

function resonatorFor(
  source: SoundSource,
  resonators: Resonator[],
  mounts: Record<string, ResonatorMount>,
): Resonator | undefined {
  return resonators.find((r) => isInBand(r, source) && mounts[r.id]);
}

export interface ResonanceHearing extends ListeningSample {
  /** 命中的共鸣器（没有则为 undefined，按普通聆听处理）。 */
  resonator?: Resonator;
  /** 该共鸣器此刻的挂载位置。 */
  mount?: ResonatorMount;
  /** 是否被共鸣放大。 */
  boosted: boolean;
  /** 放大前的原始增益。 */
  baseGain: number;
}

/**
 * 计算某声源在当前挂载方案下的实际听感：
 * 共鸣带内才放大，带外完全不受影响。
 */
export function resonanceHearing(
  room: Room,
  source: SoundSource,
  resonators: Resonator[],
  mounts: Record<string, ResonatorMount>,
): ResonanceHearing {
  const base = listenAt(room, source, room.listener, room.heading);
  const resonator = resonatorFor(source, resonators, mounts);
  if (!resonator) return { ...base, boosted: false, baseGain: base.gain };
  return {
    ...base,
    resonator,
    mount: mounts[resonator.id],
    boosted: true,
    baseGain: base.gain,
    gain: Math.min(0.95, base.gain * BOOST_FACTOR),
    heard: base.gain * BOOST_FACTOR > 0.025,
  };
}

/**
 * 弱线索是否被上一记放大脉冲压住：
 * 必须同时满足——发生在抑制窗内、自身是弱线索、且没有被自己的共鸣器放大。
 */
export function isSuppressed(
  hearing: ResonanceHearing,
  lastBoostAt: number | undefined,
  time: number,
): boolean {
  if (hearing.boosted || lastBoostAt === undefined) return false;
  if (time - lastBoostAt > SUPPRESS_WINDOW || time < lastBoostAt) return false;
  return hearing.baseGain < WEAK_GAIN;
}

export interface MountDraftResult {
  mounts: Record<string, ResonatorMount>;
  /** 本次确认里新借的共鸣器 id。 */
  newlyBorrowed: string[];
  error?: string;
}

/**
 * 由试搭草稿生成确认方案，并执行“一局两件”上限校验。
 * 已借过（含已拆下）的共鸣器不再计入新借名额。
 */
export function confirmMountDraft(
  current: Record<string, ResonatorMount>,
  draft: Record<string, ResonatorMount>,
  borrowedIds: string[],
  room: Room,
): MountDraftResult {
  const newlyBorrowed = Object.keys(draft).filter(
    (id) => !current[id] && !borrowedIds.includes(id),
  );
  const totalBorrow = new Set([...Object.keys(draft), ...borrowedIds]).size;
  if (totalBorrow > MAX_BORROW)
    return {
      mounts: current,
      newlyBorrowed: [],
      error: `一局最多只能借到 ${MAX_BORROW} 件共鸣器`,
    };
  const invalid = Object.values(draft).some(
    (m) =>
      m.kind === "item" && !room.sources.some((s) => s.id === m.sourceId),
  );
  if (invalid)
    return { mounts: current, newlyBorrowed: [], error: "挂载位置无效" };
  return { mounts: { ...draft }, newlyBorrowed };
}

/** 物件被拾取后，装在它身上的共鸣器自动拆下；拆下不归还名额。 */
export function detachFromItem(
  mounts: Record<string, ResonatorMount>,
  sourceId: string,
): string[] {
  return Object.entries(mounts)
    .filter(([, m]) => m.kind === "item" && m.sourceId === sourceId)
    .map(([id]) => id);
}

/** 回顾：把共鸣器事件按时间重放，得到 t 时刻的真实挂载（含拆下）。 */
export function mountsAt(
  session: SearchSession,
  t: number,
): Record<string, ResonatorMount> {
  const mounts: Record<string, ResonatorMount> = {};
  for (const e of session.events) {
    if (e.time > t) break;
    if (e.type !== "resonance" || !e.resonatorId || e.mount === undefined)
      continue;
    if (e.mount === null) delete mounts[e.resonatorId];
    else mounts[e.resonatorId] = e.mount;
  }
  return mounts;
}

/**
 * 回顾：t 时刻之前最后一记放大脉冲的时间。
 * 放大事件结构上必带 sourceId 与 resonatorId；挂载 / 拆下事件不带 sourceId。
 */
export function lastBoostBefore(events: SearchEvent[], t: number) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (
      e.time <= t &&
      e.type === "resonance" &&
      e.sourceId &&
      e.resonatorId
    )
      return e.time;
  }
  return undefined;
}
