import { useEffect, useMemo, useState } from "react";
import type {
  Resonator,
  ResonatorMount,
  Room,
  SearchSession,
} from "../../../shared/types";
import {
  MAX_BORROW,
  confirmMountDraft,
  isInBand,
  mountLabel,
  resonanceHearing,
} from "../model/resonance";
import { clueObservation, resonanceObservation } from "../model/clueLabels";

interface Props {
  room: Room;
  enabled: boolean;
  onEnable: () => void;
  resonators: Resonator[];
  mounts: Record<string, ResonatorMount>;
  session: SearchSession | null;
  onConfirm: (
    mounts: Record<string, ResonatorMount>,
    newlyBorrowed: string[],
  ) => string | null;
  onDetach: (resonatorId: string) => void;
  /** 上一记放大脉冲后，当前是否处于压住弱线索的窗口。 */
  suppressing: boolean;
  /** 非对局状态锁定拆借：只能查看库存与试搭预览，不能真正挂载。 */
  locked?: boolean;
}

type MountChoice = "player" | "item" | "off";

export function CluePanel({
  room,
  enabled,
  onEnable,
  resonators,
  mounts,
  session,
  onConfirm,
  onDetach,
  suppressing,
  locked = false,
}: Props) {
  const borrowedIds = session?.borrowedIds ?? [];
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState<Record<string, ResonatorMount>>({});
  const [feedback, setFeedback] = useState("");

  // 每次进入试搭，都以当前真实挂载为起点；挂载在外部变化时同步草稿。
  useEffect(() => {
    if (drafting) setDraft(structuredClone(mounts));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drafting]);

  const effectiveMounts = drafting ? draft : mounts;
  const foundSources = useMemo(
    () => room.sources.filter((s) => s.found),
    [room.sources],
  );

  function choiceFor(id: string): MountChoice {
    const m = draft[id];
    if (!m) return "off";
    return m.kind === "player" ? "player" : "item";
  }
  function change(id: string, choice: MountChoice) {
    setFeedback("");
    setDraft((prev) => {
      const next = { ...prev };
      if (choice === "off") delete next[id];
      else if (choice === "player") next[id] = { kind: "player" };
      else {
        const target = foundSources[0];
        if (target) next[id] = { kind: "item", sourceId: target.id };
      }
      return next;
    });
  }
  function changeItem(id: string, sourceId: string) {
    setDraft((prev) => ({ ...prev, [id]: { kind: "item", sourceId } }));
  }
  function confirm() {
    if (locked) {
      setFeedback("开始挑战后才能确认挂载");
      return;
    }
    const result = confirmMountDraft(mounts, draft, borrowedIds, room);
    if (result.error) {
      setFeedback(result.error);
      return;
    }
    const error = onConfirm(result.mounts, result.newlyBorrowed);
    if (error) {
      setFeedback(error);
      return;
    }
    setFeedback("已确认挂载，可在场景里听出取舍");
    setDrafting(false);
  }
  function cancel() {
    setDrafting(false);
    setFeedback("");
  }

  const quotaUsed = new Set([...Object.keys(mounts), ...borrowedIds]).size;

  return (
    <section className="card clue-card">
      <div className="card-heading">
        <div>
          <div className="eyebrow">耳机 / 双声道</div>
          <h2>听觉线索</h2>
        </div>
        <button
          className={enabled ? "sound-toggle enabled" : "sound-toggle"}
          onClick={onEnable}
        >
          {enabled ? "♫ 正在监听" : "♫ 开启声音"}
        </button>
      </div>
      <div className="listen-meter">
        <span>左耳</span>
        <div className="meter-bars left">
          {Array.from({ length: 21 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <span className="mono">L</span>
      </div>
      <div className="listen-meter">
        <span>右耳</span>
        <div className="meter-bars right">
          {Array.from({ length: 21 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <span className="mono">R</span>
      </div>
      <div className="clue-list">
        {room.sources
          .filter((s) => !s.found)
          .map((s) => {
            const hearing = resonanceHearing(room, s, resonators, effectiveMounts);
            return (
              <div className="clue-row" key={s.id}>
                <i style={{ background: s.color }} />
                <div className="clue-name">
                  <b>
                    线索 {String(room.sources.indexOf(s) + 1).padStart(2, "0")}
                    {hearing.boosted && (
                      <em className="boost-tag">共鸣 ×2.2</em>
                    )}
                    {!hearing.boosted &&
                      suppressing &&
                      hearing.baseGain < 0.12 && (
                        <em className="masked-tag">被压住</em>
                      )}
                  </b>
                  <small>
                    {clueObservation(hearing.boosted ? hearing.gain : hearing.baseGain, hearing.occluded)}
                    {" · "}
                    {resonanceObservation(
                      hearing.boosted,
                      resonators.some((r) => isInBand(r, s)),
                    )}
                  </small>
                </div>
                <div className="signal-strength">
                  <i
                    style={{
                      width: `${Math.round(
                        (hearing.boosted ? hearing.gain : hearing.baseGain) * 100,
                      )}%`,
                      background: hearing.boosted
                        ? (hearing.resonator?.color ?? s.color)
                        : s.color,
                    }}
                  />
                </div>
              </div>
            );
          })}
      </div>

      <div className="resonator-dock">
        <div className="resonator-head">
          <div>
            <div className="eyebrow">可拆借共鸣器</div>
            <h3>共鸣带试搭</h3>
          </div>
          <span className="mono quota">
            名额 {quotaUsed}/{MAX_BORROW}
          </span>
        </div>
        <p className="caption resonator-rule">
          只放大共鸣带内的脉冲，并会压住紧随其后的弱线索；一局最多借两件。
        </p>
        {locked && (
          <p className="caption draft-error locked-note">
            未开始挑战：可先按库存试搭预览，开局后确认才会真正拆借。
          </p>
        )}
        {resonators.map((r) => {
          const mount = effectiveMounts[r.id];
          const borrowed = borrowedIds.includes(r.id);
          return (
            <div className={`resonator-row${mount ? " mounted" : ""}`} key={r.id}>
              <i style={{ background: r.color }} />
              <div className="resonator-meta">
                <b>{r.name}</b>
                <small>
                  {r.bandLow}–{r.bandHigh} Hz
                  {mount ? ` · ${mountLabel(mount, room)}` : borrowed ? " · 已拆下" : " · 库存中"}
                </small>
              </div>
              {drafting ? (
                <div className="resonator-edit">
                  <select
                    value={choiceFor(r.id)}
                    onChange={(e) => change(r.id, e.target.value as MountChoice)}
                  >
                    <option value="off">拆下</option>
                    <option value="player">挂玩家</option>
                    <option value="item" disabled={foundSources.length === 0}>
                      装物品
                    </option>
                  </select>
                  {choiceFor(r.id) === "item" && foundSources.length > 0 && (
                    (() => {
                      const itemMount = draft[r.id];
                      return (
                        <select
                          value={
                            itemMount?.kind === "item" ? itemMount.sourceId : ""
                          }
                          onChange={(e) => changeItem(r.id, e.target.value)}
                        >
                          {foundSources.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      );
                    })()
                  )}
                </div>
              ) : (
                <div className="resonator-actions">
                  {mount ? (
                    <button disabled={locked} onClick={() => onDetach(r.id)}>
                      拆下
                    </button>
                  ) : (
                    <button
                      disabled={locked || (!borrowed && quotaUsed >= MAX_BORROW)}
                      onClick={() => setDrafting(true)}
                    >
                      试搭
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {drafting && (
          <div className="draft-bar">
            <small className={feedback ? "draft-error" : "draft-hint"}>
              {feedback ||
                (locked
                  ? "试搭预览中：开局后确认才会真正拆借"
                  : "按库存试搭中，确认后才会在真实场景生效")}
            </small>
            <div>
              <button onClick={cancel}>取消</button>
              <button
                className="confirm-draft"
                disabled={locked}
                onClick={confirm}
              >
                确认挂载
              </button>
            </div>
          </div>
        )}
        {!drafting && feedback && (
          <small className="draft-hint">{feedback}</small>
        )}
      </div>

      <p className="caption">
        转身会改变左右耳方向；墙、门和布帘会改变声音的清晰度。
      </p>
    </section>
  );
}
