export { CluePanel } from "./ui/CluePanel";
export { useAudioEngine } from "./model/useAudioEngine";
export type { SoundRecord } from "./model/useAudioEngine";
export {
  sourceIsAudible,
  toneForSource,
  toneForResonance,
} from "./lib/oscillator";
export { clueLabel, clueObservation } from "./model/clueLabels";
export {
  MAX_BORROW,
  SUPPRESS_WINDOW,
  WEAK_GAIN,
  BOOST_FACTOR,
  isInBand,
  mountLabel,
  resonanceHearing,
  isSuppressed,
  confirmMountDraft,
  detachFromItem,
  mountsAt,
  lastBoostBefore,
} from "./model/resonance";
export type { ResonanceHearing } from "./model/resonance";
