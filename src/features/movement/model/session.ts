import type {
  Challenge,
  Point,
  ResonatorMount,
  Room,
  SearchEvent,
  SearchSession,
} from "../../../shared/types";
export function startSession(challenge: Challenge): SearchSession {
  return {
    id: crypto.randomUUID(),
    challengeId: challenge.id,
    startedAt: Date.now(),
    endedAt: null,
    events: [],
    foundIds: [],
    status: "active",
    mounts: {},
    borrowedIds: [],
  };
}
export function appendEvent(
  session: SearchSession,
  type: SearchEvent["type"],
  room: Room,
  detail: string,
  sourceId?: string,
  meta?: { resonatorId?: string; mount?: ResonatorMount | null },
): SearchSession {
  return {
    ...session,
    events: [
      ...session.events,
      {
        id: crypto.randomUUID(),
        type,
        time: (Date.now() - session.startedAt) / 1000,
        position: { ...room.listener },
        heading: room.heading,
        detail,
        sourceId,
        resonatorId: meta?.resonatorId,
        mount: meta?.mount,
      },
    ],
  };
}
export function headingVector(h: number): Point {
  return { x: Math.cos(h), y: Math.sin(h) };
}
