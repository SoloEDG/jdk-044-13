export interface Point {
  x: number;
  y: number;
}
export type Material = "plaster" | "curtain" | "glass" | "wood";
export type ItemKind = "radio" | "clock" | "toy" | "jar";
/** 共鸣器的借出位置：挂在玩家身上，或装到一件已找到的物品上。 */
export type ResonatorMount = { kind: "player" } | { kind: "item"; sourceId: string };
/** 可拆借的共鸣器，只放大自身共鸣带（音高区间）内的脉冲。 */
export interface Resonator {
  id: string;
  name: string;
  color: string;
  /** 共鸣带下限 / 上限（Hz）。 */
  bandLow: number;
  bandHigh: number;
}
export interface Wall {
  id: string;
  a: Point;
  b: Point;
  material: Material;
  door: boolean;
  open: boolean;
}
export interface SoundSource {
  id: string;
  name: string;
  kind: ItemKind;
  position: Point;
  radius: number;
  interval: number;
  duration: number;
  phase: number;
  active: boolean;
  found: boolean;
  color: string;
  pitch: number;
  volume: number;
}
export interface Room {
  id: string;
  name: string;
  width: number;
  height: number;
  walls: Wall[];
  sources: SoundSource[];
  listener: Point;
  heading: number;
}
export interface Challenge {
  id: string;
  title: string;
  roomId: string;
  targetIds: string[];
  timeLimit: number;
  hintAfter: number;
  seed: number;
}
export interface SearchEvent {
  id: string;
  type:
    | "move"
    | "turn"
    | "sound"
    | "found"
    | "hint"
    | "resonance"
    | "masked";
  time: number;
  position: Point;
  heading: number;
  sourceId?: string;
  detail: string;
  /** 与共鸣器有关的事件（共鸣 / 被压住 / 挂载 / 拆下）记录的共鸣器。 */
  resonatorId?: string;
  /** 事件发生瞬间共鸣器实际挂在哪里（拆下记为 null）。 */
  mount?: ResonatorMount | null;
}
export interface SearchSession {
  id: string;
  challengeId: string;
  startedAt: number;
  endedAt: number | null;
  events: SearchEvent[];
  foundIds: string[];
  status: "active" | "won" | "timeout" | "abandoned";
  /** 本局已确认的挂载方案；拆下的共鸣器不在表内。 */
  mounts: Record<string, ResonatorMount>;
  /** 本局已经借出过的共鸣器（含已拆下），用于“一局两件”上限。 */
  borrowedIds: string[];
}
export interface GameDocument {
  version: 1;
  rooms: Room[];
  challenges: Challenge[];
}
