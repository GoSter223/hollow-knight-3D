import { create } from 'zustand';
import {
  ActiveBossHud,
  BenchLocation,
  BiomeId,
  BossId,
  CameraMode,
  CharmDef,
  CharmId,
  DialogueBoxData,
} from './types';

export const CHARMS_CATALOG: CharmDef[] = [
  {
    id: 'wayward_compass',
    name: 'Wayward Compass',
    notches: 1,
    color: '#d9b96b',
    accent: '#fff1c2',
    description: 'Whispers its location to the bearer whenever the map is open, pinning The Knight across Hallownest.',
  },
  {
    id: 'soul_catcher',
    name: 'Soul Catcher',
    notches: 2,
    color: '#9db4d8',
    accent: '#eef6ff',
    description: 'Used by shamans to draw more SOUL from the world around them. Increases SOUL gained per Nail strike.',
  },
  {
    id: 'shaman_stone',
    name: 'Shaman Stone',
    notches: 3,
    color: '#4f8fba',
    accent: '#c7f2ff',
    description: 'Said to contain the knowledge of past generations of shaman. Increases the size and power of Spells by 50%.',
  },
  {
    id: 'quick_slash',
    name: 'Quick Slash',
    notches: 3,
    color: '#aeb8c9',
    accent: '#ffffff',
    description: 'Born from imperfect, discarded Nails that have fused together. Allows the bearer to slash much more rapidly.',
  },
  {
    id: 'mark_of_pride',
    name: 'Mark of Pride',
    notches: 3,
    color: '#c9975b',
    accent: '#ffe3bd',
    description: 'Freely given by the Mantis Tribe to those they respect. Greatly increases the range and arc of the bearer\'s Nail.',
  },
  {
    id: 'dashmaster',
    name: 'Dashmaster',
    notches: 2,
    color: '#5a6e8c',
    accent: '#d0e2ff',
    description: 'Bears the likeness of an eccentric bug known only as The Dashmaster. Dash more often and move more swiftly.',
  },
  {
    id: 'unbreakable_strength',
    name: 'Unbreakable Strength',
    notches: 3,
    color: '#d9534f',
    accent: '#ffd0cc',
    description: 'Strengthens the bearer, increasing the damage they deal to enemies with their Nail by 50%.',
  },
  {
    id: 'grubsong',
    name: 'Grubsong',
    notches: 1,
    color: '#6bbf73',
    accent: '#dcffdf',
    description: 'Contains the gratitude of freed grubs. Gain SOUL whenever taking damage.',
  },
];

export const NAIL_TIERS = [
  { level: 0, name: 'Old Nail', damage: 14, upgradeCost: 0, description: 'A traditional weapon of Hallownest. Its blade is blunt with age and wear.' },
  { level: 1, name: 'Sharpened Nail', damage: 21, upgradeCost: 120, description: 'A deadly weapon of Hallownest. The blade has been honed to a fine edge.' },
  { level: 2, name: 'Channelled Nail', damage: 29, upgradeCost: 260, description: 'A cleft weapon of Hallownest. The blade is exquisitely balanced and channels SOUL.' },
  { level: 3, name: 'Coiled Nail', damage: 38, upgradeCost: 450, description: 'A powerful weapon of Hallownest, etched with intricate spiral grooves beyond compare.' },
  { level: 4, name: 'Pure Nail', damage: 50, upgradeCost: 700, description: 'The ultimate weapon of Hallownest. Crafted to perfection, this ancient nail reveals its true form.' },
];

export const BENCHES: BenchLocation[] = [
  { id: 'bench_dirtmouth', name: 'Dirtmouth — Fading Town', biome: 'dirtmouth', x: 0, y: 0, z: -6 },
  { id: 'bench_crossroads', name: 'Forgotten Crossroads — Ancestral Mound', biome: 'crossroads', x: -12, y: 0, z: -72 },
  { id: 'bench_city', name: 'City of Tears — Fountain Plaza', biome: 'city_of_tears', x: 54, y: 0, z: -56 },
  { id: 'bench_greenpath', name: 'Greenpath — Moss Sanctuary', biome: 'greenpath', x: -78, y: 0, z: -10 },
  { id: 'bench_archives', name: 'Fog Canyon — Teacher\'s Archives', biome: 'fog_canyon', x: -74, y: 0, z: 72 },
  { id: 'bench_grimm', name: 'Crimson Tent — Nightmare Entrance', biome: 'crimson_tent', x: 76, y: 0, z: -8 },
  { id: 'bench_godhome', name: 'Godhome — Hall of Gods', biome: 'godhome', x: 72, y: 0, z: 72 },
];

export const BIOME_INFO: Record<
  BiomeId,
  { title: string; subtitle: string; color: string; fogColor: string }
> = {
  dirtmouth: {
    title: 'DIRTMOUTH',
    subtitle: 'The Fading Town',
    color: '#cbd7eb',
    fogColor: '#0c101c',
  },
  crossroads: {
    title: 'FORGOTTEN CROSSROADS',
    subtitle: 'Highways of the Fallen Kingdom',
    color: '#9bb4d8',
    fogColor: '#0b1322',
  },
  city_of_tears: {
    title: 'CITY OF TEARS',
    subtitle: 'Hallownest\'s Eternal Capital',
    color: '#7ec8ff',
    fogColor: '#071529',
  },
  greenpath: {
    title: 'GREENPATH',
    subtitle: 'Lush Sanctuary of Unn',
    color: '#8ee6b0',
    fogColor: '#081e19',
  },
  fog_canyon: {
    title: 'TEACHER\'S ARCHIVES',
    subtitle: 'Fog Canyon Sanctum',
    color: '#7bf0e3',
    fogColor: '#082224',
  },
  crimson_tent: {
    title: 'THE GRIMM TROUPE',
    subtitle: 'Heart of the Nightmare Lantern',
    color: '#ff4d6a',
    fogColor: '#1f060d',
  },
  godhome: {
    title: 'GODHOME',
    subtitle: 'Pantheon of Hallownest',
    color: '#f6d98e',
    fogColor: '#1d170e',
  },
  dream_realm: {
    title: 'RADIANT DREAM REALM',
    subtitle: 'Sanctum of the Moth Tribe',
    color: '#e5d8ff',
    fogColor: '#161126',
  },
};

interface GameState {
  // Core Lifecycle
  gameStarted: boolean;
  paused: boolean;
  activeMenu: 'none' | 'map' | 'charms' | 'controls';
  muted: boolean;
  cameraMode: CameraMode;
  lockedOnName: string | null;

  // Player Vitals
  hp: number;
  maxHp: number;
  soul: number; // 0..100 (main orb), spells/heal cost 33
  maxSoul: number;
  vesselBroken: boolean;
  geo: number;
  shadeGeo: number;
  shadePos: { x: number; y: number; z: number } | null;

  // Abilities & Upgrades
  nailLevel: number; // 0..4
  shadeSpellsUnlocked: boolean; // Upgrades Vengeful Spirit -> Shade Soul, Dive -> Descending Dark, Wraiths -> Abyss Shriek
  shadeCloakReady: boolean;
  nailChargeRatio: number; // 0..1 when holding attack for Nail Art
  focusProgress: number; // 0..1 when holding Focus

  // Charms
  maxNotches: number;
  equippedCharms: CharmId[];

  // World & Exploration
  currentBiome: BiomeId;
  areaBanner: { title: string; subtitle: string; color: string; key: number } | null;
  bossBanner: { title: string; subtitle: string; color: string; key: number } | null;
  activeBoss: ActiveBossHud | null;
  defeatedBosses: BossId[];
  rescuedGrubs: string[];
  lastBenchId: string;
  playerPos: { x: number; y: number; z: number; yaw: number };

  // Interaction Prompts & Dialogue
  interactPrompt: string | null;
  dialogue: DialogueBoxData | null;
  restingAtBench: boolean;
  notification: { text: string; key: number } | null;

  // Engine bridge callbacks
  teleportRequest: { x: number; y: number; z: number; benchId?: string; key: number } | null;
  respawnBossRequest: { bossId: BossId; key: number } | null;

  // Actions
  startGame: () => void;
  setPaused: (paused: boolean) => void;
  toggleMenu: (menu: 'none' | 'map' | 'charms' | 'controls') => void;
  toggleMute: () => void;
  toggleCameraMode: () => void;
  setLockedOnName: (name: string | null) => void;

  setVitals: (partial: Partial<Pick<GameState, 'hp' | 'maxHp' | 'soul' | 'vesselBroken' | 'geo' | 'shadeCloakReady' | 'nailChargeRatio' | 'focusProgress'>>) => void;
  addGeo: (amount: number) => void;
  triggerDeathShade: (pos: { x: number; y: number; z: number }) => void;
  reclaimShade: () => void;

  toggleCharm: (charmId: CharmId) => void;
  upgradeNail: () => boolean;
  unlockShadeSpells: () => void;

  setBiome: (biome: BiomeId) => void;
  showBossBanner: (title: string, subtitle: string, color: string) => void;
  setActiveBoss: (boss: ActiveBossHud | null) => void;
  markBossDefeated: (bossId: BossId, rewardGeo: number) => void;
  markGrubRescued: (grubId: string) => void;
  setPlayerPos: (x: number, y: number, z: number, yaw: number) => void;

  setInteractPrompt: (prompt: string | null) => void;
  openDialogue: (data: Omit<DialogueBoxData, 'lineIndex'>) => void;
  advanceDialogue: () => 'closed' | 'advanced' | DialogueBoxData['actionType'];
  closeDialogue: () => void;
  restAtBench: (benchId: string) => void;
  leaveBench: () => void;
  pushNotification: (text: string) => void;

  requestTeleportToBench: (benchId: string) => void;
  clearTeleportRequest: () => void;
  requestRespawnBoss: (bossId: BossId) => void;
  clearRespawnBossRequest: () => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  gameStarted: false,
  paused: false,
  activeMenu: 'none',
  muted: false,
  cameraMode: 'orbit3d',
  lockedOnName: null,

  hp: 6,
  maxHp: 6,
  soul: 66,
  maxSoul: 100,
  vesselBroken: false,
  geo: 150,
  shadeGeo: 0,
  shadePos: null,

  nailLevel: 1, // Starts with honed Nail so combat feels crisp right away, upgradeable to Pure Nail!
  shadeSpellsUnlocked: true,
  shadeCloakReady: true,
  nailChargeRatio: 0,
  focusProgress: 0,

  maxNotches: 9,
  equippedCharms: ['wayward_compass', 'soul_catcher', 'mark_of_pride', 'dashmaster'],

  currentBiome: 'dirtmouth',
  areaBanner: null,
  bossBanner: null,
  activeBoss: null,
  defeatedBosses: [],
  rescuedGrubs: [],
  lastBenchId: 'bench_dirtmouth',
  playerPos: { x: 0, y: 0, z: -2, yaw: 0 },

  interactPrompt: null,
  dialogue: null,
  restingAtBench: false,
  notification: null,

  teleportRequest: null,
  respawnBossRequest: null,

  startGame: () =>
    set({
      gameStarted: true,
      paused: false,
      activeMenu: 'none',
      areaBanner: {
        title: BIOME_INFO.dirtmouth.title,
        subtitle: BIOME_INFO.dirtmouth.subtitle,
        color: BIOME_INFO.dirtmouth.color,
        key: Date.now(),
      },
    }),

  setPaused: (paused) => set({ paused, activeMenu: paused ? get().activeMenu : 'none' }),

  toggleMenu: (menu) =>
    set((s) => {
      const next = s.activeMenu === menu ? 'none' : menu;
      return {
        activeMenu: next,
        paused: next !== 'none' && !s.restingAtBench,
      };
    }),

  toggleMute: () => set((s) => ({ muted: !s.muted })),

  toggleCameraMode: () =>
    set((s) => {
      const next: CameraMode = s.cameraMode === 'orbit3d' ? 'classic25d' : 'orbit3d';
      return {
        cameraMode: next,
        notification: {
          text: next === 'orbit3d' ? 'Camera: 3D Free Orbit Open World' : 'Camera: 2.5D Hallownest Side Framing',
          key: Date.now(),
        },
      };
    }),

  setLockedOnName: (name) => set({ lockedOnName: name }),

  setVitals: (partial) => set((s) => ({ ...s, ...partial })),

  addGeo: (amount) => set((s) => ({ geo: Math.max(0, s.geo + amount) })),

  triggerDeathShade: (pos) =>
    set((s) => ({
      shadeGeo: s.geo + s.shadeGeo,
      geo: 0,
      vesselBroken: true,
      shadePos: pos,
      hp: s.maxHp,
      soul: 0,
      activeBoss: null,
      notification: {
        text: 'Your Shade lingers in Hallownest... Defeat it to reclaim your Geo & Soul Vessel.',
        key: Date.now(),
      },
    })),

  reclaimShade: () =>
    set((s) => ({
      geo: s.geo + s.shadeGeo,
      shadeGeo: 0,
      vesselBroken: false,
      shadePos: null,
      soul: s.maxSoul,
      notification: {
        text: `Shade Vanquished! Reclaimed ${s.shadeGeo} Geo & Restored Soul Vessel`,
        key: Date.now(),
      },
    })),

  toggleCharm: (charmId) =>
    set((s) => {
      const exists = s.equippedCharms.includes(charmId);
      if (exists) {
        return { equippedCharms: s.equippedCharms.filter((c) => c !== charmId) };
      }
      const def = CHARMS_CATALOG.find((c) => c.id === charmId);
      if (!def) return s;
      const usedNotches = s.equippedCharms.reduce((acc, id) => {
        const d = CHARMS_CATALOG.find((c) => c.id === id);
        return acc + (d?.notches ?? 0);
      }, 0);
      if (usedNotches + def.notches > s.maxNotches) {
        return {
          notification: {
            text: `Not enough Charm Notches (${usedNotches}/${s.maxNotches} used)`,
            key: Date.now(),
          },
        };
      }
      return { equippedCharms: [...s.equippedCharms, charmId] };
    }),

  upgradeNail: () => {
    const s = get();
    const nextTier = NAIL_TIERS[s.nailLevel + 1];
    if (!nextTier) return false;
    if (s.geo < nextTier.upgradeCost) {
      set({
        notification: {
          text: `Requires ${nextTier.upgradeCost} Geo to forge ${nextTier.name}`,
          key: Date.now(),
        },
      });
      return false;
    }
    set({
      geo: s.geo - nextTier.upgradeCost,
      nailLevel: s.nailLevel + 1,
      notification: {
        text: `Nailsmith forged the ${nextTier.name}! (Damage: ${nextTier.damage})`,
        key: Date.now(),
      },
    });
    return true;
  },

  unlockShadeSpells: () =>
    set({
      shadeSpellsUnlocked: true,
      notification: {
        text: 'Void Heart Resonates: Shade Soul, Descending Dark & Abyss Shriek Awakened!',
        key: Date.now(),
      },
    }),

  setBiome: (biome) =>
    set((s) => {
      if (s.currentBiome === biome) return s;
      const info = BIOME_INFO[biome];
      return {
        currentBiome: biome,
        areaBanner: {
          title: info.title,
          subtitle: info.subtitle,
          color: info.color,
          key: Date.now(),
        },
      };
    }),

  showBossBanner: (title, subtitle, color) =>
    set({
      bossBanner: { title, subtitle, color, key: Date.now() },
    }),

  setActiveBoss: (boss) => set({ activeBoss: boss }),

  markBossDefeated: (bossId, rewardGeo) =>
    set((s) => {
      const already = s.defeatedBosses.includes(bossId);
      const nextDefeated = already ? s.defeatedBosses : [...s.defeatedBosses, bossId];
      const nextMaxHp = !already && s.maxHp < 9 ? s.maxHp + 1 : s.maxHp;
      const nextNotches = !already && s.maxNotches < 11 ? s.maxNotches + 1 : s.maxNotches;
      return {
        defeatedBosses: nextDefeated,
        activeBoss: null,
        geo: s.geo + rewardGeo,
        maxHp: nextMaxHp,
        hp: nextMaxHp,
        maxNotches: nextNotches,
        notification: {
          text: already
            ? `Boss Vanquished! +${rewardGeo} Geo`
            : `Boss Vanquished! +${rewardGeo} Geo • +1 Ancient Mask • +1 Charm Notch`,
          key: Date.now(),
        },
      };
    }),

  markGrubRescued: (grubId) =>
    set((s) => {
      if (s.rescuedGrubs.includes(grubId)) return s;
      const next = [...s.rescuedGrubs, grubId];
      return {
        rescuedGrubs: next,
        geo: s.geo + 65,
        soul: Math.min(s.maxSoul, s.soul + 50),
        notification: {
          text: `Grub Freed! (${next.length}/8 Rescued) • +65 Geo`,
          key: Date.now(),
        },
      };
    }),

  setPlayerPos: (x, y, z, yaw) => set({ playerPos: { x, y, z, yaw } }),

  setInteractPrompt: (prompt) => set({ interactPrompt: prompt }),

  openDialogue: (data) =>
    set({
      dialogue: { ...data, lineIndex: 0 },
    }),

  advanceDialogue: () => {
    const d = get().dialogue;
    if (!d) return 'closed';
    if (d.lineIndex + 1 < d.lines.length) {
      set({ dialogue: { ...d, lineIndex: d.lineIndex + 1 } });
      return 'advanced';
    }
    const act = d.actionType;
    set({ dialogue: null });
    return act ?? 'closed';
  },

  closeDialogue: () => set({ dialogue: null }),

  restAtBench: (benchId) =>
    set((s) => ({
      lastBenchId: benchId,
      hp: s.maxHp,
      soul: s.vesselBroken ? 66 : s.maxSoul,
      restingAtBench: true,
      activeMenu: 'charms',
      notification: {
        text: 'Rested at Iron Bench — Masks Restored & Progress Saved',
        key: Date.now(),
      },
    })),

  leaveBench: () =>
    set({
      restingAtBench: false,
      activeMenu: 'none',
      paused: false,
    }),

  pushNotification: (text) => set({ notification: { text, key: Date.now() } }),

  requestTeleportToBench: (benchId) => {
    const b = BENCHES.find((item) => item.id === benchId);
    if (!b) return;
    set({
      lastBenchId: benchId,
      restingAtBench: false,
      activeMenu: 'none',
      paused: false,
      activeBoss: null,
      teleportRequest: { x: b.x, y: b.y + 0.5, z: b.z + 2.2, benchId, key: Date.now() },
      notification: {
        text: `Stagway Travel → ${b.name}`,
        key: Date.now(),
      },
    });
  },

  clearTeleportRequest: () => set({ teleportRequest: null }),

  requestRespawnBoss: (bossId) =>
    set({
      respawnBossRequest: { bossId, key: Date.now() },
      activeMenu: 'none',
      paused: false,
      notification: {
        text: 'Hall of Gods Statue Activated — Boss Awakened!',
        key: Date.now(),
      },
    }),

  clearRespawnBossRequest: () => set({ respawnBossRequest: null }),
}));
