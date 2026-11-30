import type { WeaponId } from "./chapters";

export type QualityPreset = "low" | "medium" | "high" | "ultra";

export interface GraphicsSettings {
  quality: QualityPreset;
  fpsCap: 0 | 30 | 60;
  showFps: boolean;
  touchControls: "auto" | "on" | "off";
}

export interface ObjectiveState {
  id: string;
  label: string;
  how: string;
  icon: string;
  progress: number;
  target: number;
  done: boolean;
  active: boolean;
}

export interface Snapshot {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  battery: number;
  flashlight: boolean;
  stamina: number;
  weapon: WeaponId;
  unlocked: WeaponId[];
  chapter: number;
  objectives: ObjectiveState[];
  prompt: string | null;
  danger: number;
  boss: { name: string; hp: number; max: number } | null;
  kills: number;
  hitSeq: number;
  killSeq: number;
  hurtSeq: number;
  hurtAngle: number;
  lightningSeq: number;
  enemyCount: number;
  timer: { label: string; value: number; max: number } | null;
  cooldown: number;
  fps: number;
}

export interface LiveState {
  px: number;
  pz: number;
  yaw: number;
  targets: { x: number; z: number; label: string; color: string }[];
  enemies: { x: number; z: number; kind: string }[];
  time: number;
}

export interface Stats {
  kills: number;
  shots: number;
  hits: number;
  time: number;
  deaths: number;
}

export interface RadioMsg {
  speaker: string;
  text: string;
}

export interface ToastMsg {
  title: string;
  text?: string;
  kind: "info" | "good" | "bad" | "warn";
}

export interface Callbacks {
  onSnapshot: (s: Snapshot) => void;
  onRadio: (m: RadioMsg) => void;
  onToast: (t: ToastMsg) => void;
  onChapterComplete: (index: number, stats: Stats) => void;
  onDeath: (stats: Stats) => void;
  onVictory: (stats: Stats) => void;
  onPause: () => void;
  onResume: () => void;
}
