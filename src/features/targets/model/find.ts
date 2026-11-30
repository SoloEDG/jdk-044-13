import type { Room, SearchSession } from "../../../shared/types";
import { distance } from "../../../shared/geometry";
import { appendEvent } from "../../movement";
import { detachFromItem } from "../../clues";

export function attemptFind(room: Room, session: SearchSession, id: string) {
  const target = room.sources.find((s) => s.id === id);
  if (!target || target.found) return { room, session, success: false };
  if (distance(room.listener, target.position) > 38)
    return {
      room,
      session: appendEvent(session, "hint", room, "离目标还有一段距离", id),
      success: false,
    };
  const nextRoom = {
    ...room,
    sources: room.sources.map((s) => (s.id === id ? { ...s, found: true } : s)),
  };
  let nextSession = {
    ...appendEvent(session, "found", nextRoom, `拾取「${target.name}」`, id),
    foundIds: [...session.foundIds, id],
  };
  // 装在被拾取物件上的共鸣器随之拆下：尾音继续衰减，名额不归还。
  for (const resonatorId of detachFromItem(session.mounts, id)) {
    nextSession = appendEvent(
      nextSession,
      "resonance",
      nextRoom,
      `物件被拾取，共鸣器自动拆下`,
      undefined,
      { resonatorId, mount: null },
    );
  }
  nextSession.mounts = Object.fromEntries(
    Object.entries(nextSession.mounts).filter(
      ([, m]) => !(m.kind === "item" && m.sourceId === id),
    ),
  );
  return { room: nextRoom, session: nextSession, success: true };
}
