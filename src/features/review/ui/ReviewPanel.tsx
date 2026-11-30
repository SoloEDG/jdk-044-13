import type { Resonator, Room, SearchSession } from "../../../shared/types";
import { measureRoute } from "../lib/routeMetrics";
import { mountLabel } from "../../clues";

interface Props {
  session: SearchSession | null;
  onReplay: () => void;
  room: Room;
  resonators: Resonator[];
}

function badge(type: string): string {
  switch (type) {
    case "sound":
      return "听见";
    case "resonance":
      return "共鸣";
    case "masked":
      return "压住";
    case "found":
      return "拾取";
    case "move":
      return "移动";
    case "turn":
      return "转向";
    case "hint":
      return "提示";
    default:
      return type;
  }
}

export function ReviewPanel({ session, onReplay, room, resonators }: Props) {
  if (!session)
    return (
      <section className="card review-card empty-review">
        <div className="eyebrow">回顾 / REVIEW</div>
        <h2>
          搜索结束后
          <br />
          回看声迹。
        </h2>
        <p>
          路线会标出移动、线索出现与找到目标的位置；共鸣器的放大、压住与挂载也会逐条留痕。
        </p>
      </section>
    );
  const sounds = session.events.filter((e) => e.type === "sound");
  const masked = session.events.filter((e) => e.type === "masked");
  const metrics = measureRoute(session);
  const timeline = session.events
    .filter((e) =>
      ["sound", "resonance", "masked", "found"].includes(e.type),
    )
    .slice(-10);

  return (
    <section className="card review-card">
      <div className="card-heading">
        <div>
          <div className="eyebrow">
            搜索回顾 / {session.status === "won" ? "完成" : "结束"}
          </div>
          <h2>声迹档案</h2>
        </div>
        <button onClick={onReplay}>▷ 回放</button>
      </div>
      <div className="review-stats">
        <span>
          <b>{metrics.distance}</b>
          <small>空间单位</small>
        </span>
        <span>
          <b>{sounds.length}</b>
          <small>真实听见</small>
        </span>
        <span>
          <b>{masked.length}</b>
          <small>被压住</small>
        </span>
      </div>

      {masked.length > 0 && (
        <div className="mask-summary">
          <div className="eyebrow">共鸣取舍 · 谁被遮住</div>
          {masked.map((e) => {
            const source = room.sources.find((s) => s.id === e.sourceId);
            return (
              <p key={e.id}>
                <span className="mono">{e.time.toFixed(1)}s</span>
                {source ? `「${source.name}」的弱线索` : "一条弱线索"}
                被上一记共鸣脉冲压住，没有进入听觉。
              </p>
            );
          })}
        </div>
      )}

      <div className="sound-events resonance-timeline">
        {timeline.map((e) => {
          const resonator = e.resonatorId
            ? resonators.find((r) => r.id === e.resonatorId)
            : undefined;
          const source = e.sourceId
            ? room.sources.find((s) => s.id === e.sourceId)
            : undefined;
          return (
            <div key={e.id} className={`timeline-item t-${e.type}`}>
              <span className="mono">{e.time.toFixed(1)}s</span>
              <i />
              <div>
                <b>
                  <em className="event-badge">{badge(e.type)}</em>
                  {source ? `「${source.name}」` : ""}
                  {resonator ? ` · ${resonator.name}` : ""}
                </b>
                <small>
                  {e.detail}
                  {e.mount !== undefined &&
                    (e.mount === null
                      ? "（共鸣器已拆下，尾音继续衰减）"
                      : `（当时挂在：${mountLabel(e.mount, room)}）`)}
                </small>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
