export type BiomeId =
  | 'dirtmouth'
  | 'crossroads'
  | 'city_of_tears'
  | 'greenpath'
  | 'fog_canyon'
  | 'crimson_tent'
  | 'godhome'
  | 'dream_realm';

export type BossId = 'false_knight' | 'hornet' | 'uumuu' | 'grimm' | 'sly' | 'markoth';

export type EnemyKind =
  | 'wandering_husk'
  | 'husk_guard'
  | 'vengefly'
  | 'primal_aspid'
  | 'moss_knight'
  | 'ooma'
  | 'soul_twister'
  | 'shade';

export type CharmId =
  | 'wayward_compass'
  | 'shaman_stone'
  | 'quick_slash'
  | 'mark_of_pride'
  | 'soul_catcher'
  | 'dashmaster'
  | 'unbreakable_strength'
  | 'grubsong';

export interface CharmDef {
  id: CharmId;
  name: string;
  notches: number;
  color: string;
  accent: string;
  description: string;
}

export type CameraMode = 'orbit3d' | 'classic25d';

export interface ActiveBossHud {
  id: BossId;
  name: string;
  subtitle: string;
  hp: number;
  maxHp: number;
  phase: number;
  themeColor: string;
}

export interface DialogueBoxData {
  speaker: string;
  title?: string;
  lines: string[];
  lineIndex: number;
  actionLabel?: string;
  actionType?: 'upgrade_nail' | 'rest_bench' | 'challenge_boss';
}

export interface BenchLocation {
  id: string;
  name: string;
  biome: BiomeId;
  x: number;
  y: number;
  z: number;
}

export interface MapMarker {
  id: string;
  label: string;
  type: 'bench' | 'boss' | 'npc' | 'grub' | 'shade';
  x: number;
  z: number;
  defeatedOrRescued?: boolean;
}
