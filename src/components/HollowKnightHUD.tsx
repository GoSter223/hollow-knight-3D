'use client';

import React, { useEffect, useState } from 'react';
import {
  Compass,
  HelpCircle,
  Map as MapIcon,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Eye,
} from 'lucide-react';
import { audioEngine } from '@/game/audio';
import {
  BENCHES,
  BIOME_INFO,
  CHARMS_CATALOG,
  NAIL_TIERS,
  useGameStore,
} from '@/game/store';
import { BossId } from '@/game/types';

/**
 * Custom SVG Ornamental Filigree Divider matching Team Cherry's Hollow Knight UI art
 */
function FiligreeDivider({ color = '#dce6f7', width = 340 }: { color?: string; width?: number }) {
  return (
    <svg width={width} height="24" viewBox="0 0 340 24" fill="none" className="mx-auto overflow-visible">
      <path
        d="M15 12 H125 Q145 12 156 4 Q170 18 170 20 Q170 18 184 4 Q195 12 215 12 H325"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.88"
      />
      <circle cx="170" cy="11" r="3.2" fill={color} />
      <path d="M136 12 Q145 20 156 15" stroke={color} strokeWidth="1.2" opacity="0.7" />
      <path d="M204 12 Q195 20 184 15" stroke={color} strokeWidth="1.2" opacity="0.7" />
      <circle cx="15" cy="12" r="2" fill={color} opacity="0.75" />
      <circle cx="325" cy="12" r="2" fill={color} opacity="0.75" />
    </svg>
  );
}

/**
 * Custom SVG Horned Vessel Mask Icon (Active / Empty / Focusing)
 */
function VesselMaskIcon({
  filled,
  focusing,
  focusProgress,
}: {
  filled: boolean;
  focusing?: boolean;
  focusProgress?: number;
}) {
  return (
    <div className={`relative w-8 h-10 transition-transform duration-200 ${filled ? 'hk-mask-active scale-100' : 'opacity-45 scale-90'}`}>
      <svg viewBox="0 0 40 50" className="w-full h-full overflow-visible">
        {/* Horned Vessel Silhouette */}
        <path
          d="M12 18 C7 12, 8 4, 15 2 C13 7, 13 12, 16 16 L24 16 C27 12, 27 7, 25 2 C32 4, 33 12, 28 18 C32 23, 32 36, 26 42 C22 46, 18 46, 14 42 C8 36, 8 23, 12 18 Z"
          fill={filled ? '#f4f7fc' : 'rgba(18, 24, 38, 0.85)'}
          stroke={filled ? '#ffffff' : '#6d7b96'}
          strokeWidth="1.8"
        />
        {/* Hollow Black Eyes */}
        <ellipse cx="15.5" cy="29" rx="3.1" ry="4.6" fill="#070910" />
        <ellipse cx="24.5" cy="29" rx="3.1" ry="4.6" fill="#070910" />
      </svg>
      {focusing && (focusProgress ?? 0) > 0.05 && (
        <div
          className="absolute inset-0 rounded-full bg-white/60 blur-sm pointer-events-none"
          style={{ opacity: focusProgress }}
        />
      )}
    </div>
  );
}

const BOSS_MAP_PINS: { id: BossId; label: string; x: number; z: number; color: string }[] = [
  { id: 'false_knight', label: 'False Knight', x: 0, z: -98, color: '#9ec2eb' },
  { id: 'hornet', label: 'Hornet (Greenpath)', x: -108, z: 0, color: '#ff4d6d' },
  { id: 'uumuu', label: 'Uumuu (Archives)', x: -98, z: 95, color: '#7bf0e3' },
  { id: 'grimm', label: 'Nightmare King Grimm', x: 108, z: 0, color: '#ff3355' },
  { id: 'sly', label: 'Great Nailsage Sly', x: 98, z: 98, color: '#f6d58e' },
  { id: 'markoth', label: 'Markoth (Dream Spire)', x: 0, z: 114, color: '#e5d8ff' },
];

export default function HollowKnightHUD() {
  const store = useGameStore();
  const [showAreaCard, setShowAreaCard] = useState(false);
  const [showBossCard, setShowBossCard] = useState(false);
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    if (!store.areaBanner) return;
    setShowAreaCard(true);
    const t = setTimeout(() => setShowAreaCard(false), 3200);
    return () => clearTimeout(t);
  }, [store.areaBanner?.key]);

  useEffect(() => {
    if (!store.bossBanner) return;
    setShowBossCard(true);
    const t = setTimeout(() => setShowBossCard(false), 3400);
    return () => clearTimeout(t);
  }, [store.bossBanner?.key]);

  useEffect(() => {
    if (!store.notification) return;
    setShowToast(true);
    const t = setTimeout(() => setShowToast(false), 3600);
    return () => clearTimeout(t);
  }, [store.notification?.key]);

  const usedNotches = store.equippedCharms.reduce((acc, id) => {
    const c = CHARMS_CATALOG.find((item) => item.id === id);
    return acc + (c?.notches ?? 0);
  }, 0);

  const currentNail = NAIL_TIERS[store.nailLevel] ?? NAIL_TIERS[0];
  const nextNail = NAIL_TIERS[store.nailLevel + 1];
  const soulReady = store.soul >= 33;

  // =========================================================================
  // 1. CINEMATIC TITLE SCREEN OVERLAY (LIVE 3D DIRTMOUTH BEHIND!)
  // =========================================================================
  if (!store.gameStarted) {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-between py-12 px-6 hk-vignette bg-black/35 backdrop-blur-[1px]">
        <div className="text-center mt-4">
          <div className="text-xs tracking-[0.45em] text-slate-300/80 uppercase font-sans mb-2">
            Hallownest Awakened • Full 3D Open World Edition
          </div>
          <FiligreeDivider color="#e8f1ff" width={380} />
          <h1 className="font-serif text-5xl md:text-7xl tracking-[0.22em] text-white font-semibold hk-title-glow mt-3">
            HOLLOW KNIGHT
          </h1>
          <div className="font-serif text-lg md:text-2xl tracking-[0.38em] text-slate-200/90 mt-1">
            — 3 D &nbsp; O P E N &nbsp; W O R L D —
          </div>
          <FiligreeDivider color="#e8f1ff" width={380} />
        </div>

        <div className="hk-panel rounded-xl max-w-2xl w-full p-6 md:p-8 text-center space-y-5">
          <p className="text-slate-200/90 text-lg leading-relaxed italic">
            &ldquo;In wilds beyond they speak your name with reverence and regret... Wield Nail and Void across a seamless 3D Hallownest.&rdquo;
          </p>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 text-xs font-sans text-slate-300 text-left">
            <div className="bg-white/5 border border-white/10 rounded-lg px-3 py-2">
              <span className="text-white font-semibold block">8 Seamless 3D Regions</span>
              Dirtmouth, Crossroads, City of Tears, Greenpath, Archives, Grimm &amp; Godhome
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg px-3 py-2">
              <span className="text-white font-semibold block">6 Iconic 3D Bosses</span>
              Hornet, Sly, Nightmare King Grimm, Markoth, Uumuu &amp; False Knight
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 col-span-2 md:col-span-1">
              <span className="text-white font-semibold block">Full Nail, Void &amp; Charms</span>
              4-Dir Slash, Pogo, Nail Arts, Shade Cloak, 3 Spells &amp; 8 Charms
            </div>
          </div>

          <button
            onClick={() => {
              audioEngine.resume();
              audioEngine.setMusicTheme('dirtmouth');
              audioEngine.playFocusHeal();
              store.startGame();
            }}
            className="group relative inline-flex items-center justify-center px-12 py-3.5 font-serif tracking-[0.28em] text-lg text-white border border-slate-200/60 rounded-full bg-white/10 hover:bg-white/20 hover:border-white transition-all shadow-[0_0_30px_rgba(220,238,255,0.28)] hover:shadow-[0_0_45px_rgba(255,255,255,0.55)]"
          >
            DESCEND INTO HALLOWNEST
          </button>

          <div className="text-xs font-sans text-slate-400 pt-1">
            WASD Move • Space Jump &amp; Monarch Wings • LMB/J Nail • X Pogo • Shift/K Shade Dash • Q/E/R Spells • Hold F Focus • RMB Drag Orbit
          </div>
        </div>

        <div className="text-xs tracking-[0.25em] text-slate-400/80 font-sans uppercase">
          Fan-Crafted 3D Web Tribute • Next.js + Three.js WebGL
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-20 pointer-events-none hk-vignette">
      {/* =====================================================================
          TOP-LEFT AUTHENTIC SOUL VESSEL, MASKS & GEO COUNTER
      ===================================================================== */}
      <div className="absolute top-5 left-5 flex items-start gap-3 pointer-events-auto">
        {/* Ornate Soul Vessel Orb */}
        <div className="relative w-20 h-20 flex-shrink-0">
          <div
            className={`relative w-full h-full rounded-full border-2 overflow-hidden transition-all ${
              soulReady
                ? 'border-white shadow-[0_0_24px_rgba(235,246,255,0.75)]'
                : 'border-slate-400/60 shadow-[0_0_12px_rgba(0,0,0,0.8)]'
            } bg-[#080b14]`}
          >
            {/* Liquid White SOUL Level */}
            <div
              className="absolute bottom-0 left-0 right-0 transition-all duration-150"
              style={{
                height: `${Math.min(100, (store.soul / store.maxSoul) * 100)}%`,
                background: soulReady
                  ? 'linear-gradient(180deg, #ffffff 0%, #dcebff 55%, #9ec0eb 100%)'
                  : 'linear-gradient(180deg, #b8c7de 0%, #6f82a3 100%)',
              }}
            />
            {/* Vessel Cracks if Shade is lingering */}
            {store.vesselBroken && (
              <svg viewBox="0 0 80 80" className="absolute inset-0 w-full h-full">
                <path
                  d="M42 4 L35 24 L48 39 L31 58 L40 76"
                  stroke="#05070e"
                  strokeWidth="3.5"
                  fill="none"
                />
              </svg>
            )}
            {/* Subtle Hollow Eyes etched on Soul Orb */}
            <div className="absolute inset-0 flex items-center justify-center gap-3 opacity-35 pointer-events-none">
              <div className="w-2.5 h-4 rounded-full bg-slate-950" />
              <div className="w-2.5 h-4 rounded-full bg-slate-950" />
            </div>
          </div>

          {/* Nail Art Charge Ring */}
          {store.nailChargeRatio > 0.08 && (
            <div
              className="absolute -inset-1.5 rounded-full border-2 border-cyan-200 animate-ping pointer-events-none"
              style={{ opacity: store.nailChargeRatio }}
            />
          )}
        </div>

        {/* Masks + Geo + Weapon Status */}
        <div className="flex flex-col gap-1.5 pt-1">
          {/* Vessel Health Masks Row */}
          <div className="flex items-center gap-1">
            {Array.from({ length: store.maxHp }).map((_, idx) => (
              <VesselMaskIcon
                key={idx}
                filled={idx < store.hp}
                focusing={idx === store.hp && store.focusProgress > 0}
                focusProgress={store.focusProgress}
              />
            ))}
          </div>

          {/* Geo Counter + Shade Cloak + Nail Badge */}
          <div className="flex flex-wrap items-center gap-3 pl-1 text-sm font-sans">
            <div className="flex items-center gap-1.5 bg-black/55 border border-slate-300/25 rounded-full px-3 py-0.5">
              <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-slate-400 via-slate-100 to-amber-200 inline-block shadow-[0_0_8px_rgba(255,255,255,0.6)]" />
              <span className="font-semibold tracking-wider text-slate-100">{store.geo}</span>
              {store.shadeGeo > 0 && (
                <span className="text-xs text-indigo-300 ml-1">(Shade: {store.shadeGeo})</span>
              )}
            </div>

            <div
              className={`text-xs px-2.5 py-0.5 rounded-full border transition-all ${
                store.shadeCloakReady
                  ? 'bg-slate-900/85 border-slate-200/50 text-slate-100 shadow-[0_0_12px_rgba(190,215,255,0.35)]'
                  : 'bg-slate-950/50 border-slate-700/40 text-slate-500'
              }`}
            >
              {store.shadeCloakReady ? '● Shade Cloak Ready' : '○ Cloak Recharging'}
            </div>

            <div className="text-xs px-2.5 py-0.5 rounded-full bg-black/45 border border-white/15 text-slate-300">
              {currentNail.name} ({currentNail.damage} DMG)
            </div>

            {store.lockedOnName && (
              <div className="text-xs px-2.5 py-0.5 rounded-full bg-rose-950/80 border border-rose-400/50 text-rose-200">
                ◎ Locked: {store.lockedOnName}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          TOP-RIGHT WAYWARD COMPASS RADAR & MENU BUTTONS
      ===================================================================== */}
      <div className="absolute top-5 right-5 flex flex-col items-end gap-2.5 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            onClick={() => store.toggleMenu('map')}
            className="hk-panel px-3 py-2 rounded-lg text-xs font-sans flex items-center gap-1.5 hover:border-white/70 transition"
            title="World Map & Stagways (M)"
          >
            <MapIcon className="w-4 h-4 text-sky-200" />
            <span className="hidden sm:inline">Map [M]</span>
          </button>

          <button
            onClick={() => store.toggleMenu('charms')}
            className="hk-panel px-3 py-2 rounded-lg text-xs font-sans flex items-center gap-1.5 hover:border-white/70 transition"
            title="Charms & Nail (I)"
          >
            <Sparkles className="w-4 h-4 text-amber-200" />
            <span className="hidden sm:inline">Charms [I]</span>
          </button>

          <button
            onClick={() => store.toggleCameraMode()}
            className="hk-panel px-3 py-2 rounded-lg text-xs font-sans flex items-center gap-1.5 hover:border-white/70 transition"
            title="Switch 3D Orbit / 2.5D Side View (V)"
          >
            <Eye className="w-4 h-4 text-emerald-200" />
            <span className="hidden md:inline">
              {store.cameraMode === 'orbit3d' ? '3D Orbit [V]' : '2.5D Side [V]'}
            </span>
          </button>

          <button
            onClick={() => store.toggleMute()}
            className="hk-panel p-2 rounded-lg hover:border-white/70 transition"
            title="Mute / Unmute Audio"
          >
            {store.muted ? (
              <VolumeX className="w-4 h-4 text-rose-300" />
            ) : (
              <Volume2 className="w-4 h-4 text-slate-200" />
            )}
          </button>

          <button
            onClick={() => store.toggleMenu('controls')}
            className="hk-panel p-2 rounded-lg hover:border-white/70 transition"
            title="Controls & Guide (Esc)"
          >
            <HelpCircle className="w-4 h-4 text-slate-200" />
          </button>
        </div>

        {/* Live Wayward Compass Mini-Radar */}
        {store.equippedCharms.includes('wayward_compass') && (
          <div className="hk-panel w-36 h-36 rounded-full relative overflow-hidden border border-slate-300/35 shadow-xl">
            <div className="absolute inset-0 flex items-center justify-center opacity-20">
              <div className="w-24 h-24 rounded-full border border-slate-300" />
              <div className="w-12 h-12 rounded-full border border-slate-300 absolute" />
            </div>

            {/* Boss Dots on Radar */}
            {BOSS_MAP_PINS.map((bp) => {
              const defeated = store.defeatedBosses.includes(bp.id);
              const rx = 50 + ((bp.x - store.playerPos.x) / 160) * 46;
              const rz = 50 + ((bp.z - store.playerPos.z) / 160) * 46;
              if (rx < 6 || rx > 94 || rz < 6 || rz > 94) return null;
              return (
                <div
                  key={bp.id}
                  className="absolute w-2.5 h-2.5 -ml-1 -mt-1 rounded-full"
                  style={{
                    left: `${rx}%`,
                    top: `${rz}%`,
                    backgroundColor: defeated ? '#64748b' : bp.color,
                    boxShadow: defeated ? 'none' : `0 0 8px ${bp.color}`,
                  }}
                />
              );
            })}

            {/* Bench Dots */}
            {BENCHES.map((b) => {
              const rx = 50 + ((b.x - store.playerPos.x) / 160) * 46;
              const rz = 50 + ((b.z - store.playerPos.z) / 160) * 46;
              if (rx < 8 || rx > 92 || rz < 8 || rz > 92) return null;
              return (
                <div
                  key={b.id}
                  className="absolute w-1.5 h-1.5 -ml-0.5 -mt-0.5 rounded-full bg-sky-200/80"
                  style={{ left: `${rx}%`, top: `${rz}%` }}
                />
              );
            })}

            {/* Center Knight Pin */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-[0_0_10px_#fff] border border-slate-900" />
            <div className="absolute bottom-1.5 inset-x-0 text-center text-[9px] font-sans tracking-widest uppercase text-slate-300/85">
              {BIOME_INFO[store.currentBiome].title.split(' ')[0]}
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          AREA ENTRY ORNAMENTAL TITLE BANNER
      ===================================================================== */}
      {showAreaCard && store.areaBanner && !showBossCard && (
        <div className="absolute top-24 inset-x-0 flex flex-col items-center pointer-events-none transition-opacity duration-700">
          <FiligreeDivider color={store.areaBanner.color} width={300} />
          <h2
            className="font-serif text-3xl md:text-4xl tracking-[0.28em] font-semibold hk-title-glow mt-1"
            style={{ color: store.areaBanner.color }}
          >
            {store.areaBanner.title}
          </h2>
          <div className="text-sm tracking-[0.22em] text-slate-300/90 italic mt-0.5">
            {store.areaBanner.subtitle}
          </div>
          <FiligreeDivider color={store.areaBanner.color} width={300} />
        </div>
      )}

      {/* =====================================================================
          DRAMATIC BOSS CALLIGRAPHY INTRO CARD & ACTIVE BOSS HEALTH BAR
      ===================================================================== */}
      {showBossCard && store.bossBanner && (
        <div className="absolute bottom-28 right-10 text-right pointer-events-none animate-pulse">
          <div className="text-xs font-sans uppercase tracking-[0.36em] text-slate-300 mb-1">
            {store.bossBanner.subtitle}
          </div>
          <div
            className="font-serif text-4xl md:text-6xl font-bold tracking-[0.18em] hk-title-glow"
            style={{ color: store.bossBanner.color }}
          >
            {store.bossBanner.title}
          </div>
          <div className="mt-1 flex justify-end">
            <FiligreeDivider color={store.bossBanner.color} width={280} />
          </div>
        </div>
      )}

      {store.activeBoss && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 w-[min(480px,52vw)] pointer-events-none">
          <div className="flex items-baseline justify-between mb-1 px-1">
            <span
              className="font-serif text-sm md:text-base tracking-[0.22em] font-semibold hk-title-glow"
              style={{ color: store.activeBoss.themeColor }}
            >
              {store.activeBoss.name}
              {store.activeBoss.phase > 1 ? ' • PHASE II' : ''}
            </span>
            <span className="text-xs font-sans text-slate-300/80">
              {store.activeBoss.hp} / {store.activeBoss.maxHp}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-black/75 border border-white/25 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${Math.max(0, (store.activeBoss.hp / store.activeBoss.maxHp) * 100)}%`,
                backgroundColor: store.activeBoss.themeColor,
                boxShadow: `0 0 14px ${store.activeBoss.themeColor}`,
              }}
            />
          </div>
        </div>
      )}

      {/* =====================================================================
          INTERACTION PROMPT, TOAST NOTIFICATIONS & BOTTOM SKILL BAR
      ===================================================================== */}
      {store.interactPrompt && !store.dialogue && !store.restingAtBench && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 hk-panel px-5 py-2 rounded-full text-sm font-serif tracking-[0.16em] text-white shadow-2xl border border-white/45 animate-bounce">
          {store.interactPrompt}
        </div>
      )}

      {showToast && store.notification && (
        <div className="absolute bottom-32 left-1/2 -translate-x-1/2 hk-panel px-5 py-2 rounded-lg text-xs md:text-sm font-sans text-slate-100 border border-sky-200/40 shadow-xl">
          {store.notification.text}
        </div>
      )}

      {/* Bottom Compact Skill & Combat Reference Strip */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 hidden md:flex items-center gap-3 px-4 py-1.5 rounded-full bg-black/60 border border-white/15 text-[11px] font-sans text-slate-300">
        <span><b className="text-white">LMB / J</b> Nail (Hold: Nail Art)</span>
        <span>•</span>
        <span><b className="text-white">X</b> Down-Pogo</span>
        <span>•</span>
        <span><b className="text-white">Shift / K</b> Shade Dash</span>
        <span>•</span>
        <span><b className="text-white">Space×2</b> Monarch Wings</span>
        <span>•</span>
        <span className={soulReady ? 'text-sky-200' : 'text-slate-500'}>
          <b>Hold F</b> Focus Heal
        </span>
        <span>•</span>
        <span className={soulReady ? 'text-sky-200' : 'text-slate-500'}>
          <b>Q / E / R</b> Spirit • Dive • Shriek
        </span>
        <span>•</span>
        <span><b className="text-white">Tab</b> Lock-On</span>
        <span>•</span>
        <span><b className="text-white">RMB Drag / L</b> 3D Camera</span>
      </div>

      {/* =====================================================================
          NPC DIALOGUE MODAL (ELDERBUG, QUIRREL, NAILSMITH, GODHOME SHRINE)
      ===================================================================== */}
      {store.dialogue && (
        <div className="fixed inset-0 z-40 flex items-end justify-center pb-16 px-4 pointer-events-auto bg-black/25">
          <div className="hk-panel max-w-2xl w-full rounded-xl p-6 space-y-3 border border-slate-200/45">
            <div className="flex items-baseline justify-between border-b border-white/15 pb-2">
              <div>
                <h3 className="font-serif text-2xl tracking-[0.18em] text-white">
                  {store.dialogue.speaker}
                </h3>
                {store.dialogue.title && (
                  <p className="text-xs font-sans text-slate-400 tracking-wider uppercase">
                    {store.dialogue.title}
                  </p>
                )}
              </div>
              <span className="text-xs font-sans text-slate-400">
                {store.dialogue.lineIndex + 1} / {store.dialogue.lines.length}
              </span>
            </div>

            <p className="text-lg md:text-xl text-slate-100 leading-relaxed py-2 italic">
              &ldquo;{store.dialogue.lines[store.dialogue.lineIndex]}&rdquo;
            </p>

            <div className="flex items-center justify-between pt-2">
              {store.dialogue.actionType === 'upgrade_nail' && nextNail ? (
                <div className="text-xs font-sans text-amber-200">
                  Next Forge: <b>{nextNail.name}</b> ({nextNail.damage} DMG) — Cost: <b>{nextNail.upgradeCost} Geo</b>
                </div>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => store.closeDialogue()}
                  className="px-4 py-1.5 rounded-lg text-xs font-sans border border-white/20 text-slate-300 hover:bg-white/10"
                >
                  Close [Esc]
                </button>
                <button
                  onClick={() => {
                    const res = store.advanceDialogue();
                    if (res === 'upgrade_nail') store.upgradeNail();
                    if (res === 'challenge_boss') store.requestRespawnBoss('grimm');
                  }}
                  className="px-5 py-1.5 rounded-lg text-xs font-sans font-semibold bg-white/15 border border-white/50 text-white hover:bg-white/25"
                >
                  {store.dialogue.lineIndex + 1 < store.dialogue.lines.length
                    ? 'Continue [G / Space]'
                    : store.dialogue.actionLabel ?? 'Farewell [G]'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          FULL HALLOWNEST INTERACTIVE WORLD MAP & STAGWAY FAST-TRAVEL [M]
      ===================================================================== */}
      {store.activeMenu === 'map' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm pointer-events-auto">
          <div className="hk-panel max-w-5xl w-full rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div>
                <h2 className="font-serif text-2xl md:text-3xl tracking-[0.24em] text-white">
                  MAP OF HALLOWNEST
                </h2>
                <p className="text-xs font-sans text-slate-400">
                  Bosses Vanquished: {store.defeatedBosses.length}/6 • Grubs Rescued: {store.rescuedGrubs.length}/8 • Click any Iron Bench to Fast-Travel via Stagway
                </p>
              </div>
              <button
                onClick={() => store.toggleMenu('none')}
                className="px-4 py-1.5 rounded-lg border border-white/25 text-xs font-sans hover:bg-white/10"
              >
                Close [M]
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Interactive 2D Cartographic Canvas */}
              <div className="lg:col-span-2 relative h-[410px] rounded-xl bg-[#070a12] border border-slate-300/20 overflow-hidden">
                {/* Region Colored Blobs */}
                {[
                  { label: 'DIRTMOUTH', x: 0, z: 0, col: '#64748b' },
                  { label: 'FORGOTTEN CROSSROADS', x: 0, z: -88, col: '#3b82f6' },
                  { label: 'CITY OF TEARS', x: 56, z: -64, col: '#38bdf8' },
                  { label: 'GREENPATH', x: -88, z: 0, col: '#22c55e' },
                  { label: "TEACHER'S ARCHIVES", x: -92, z: 88, col: '#14b8a6' },
                  { label: 'CRIMSON TENT', x: 96, z: 0, col: '#e11d48' },
                  { label: 'GODHOME', x: 92, z: 88, col: '#eab308' },
                  { label: 'DREAM PANTHEON', x: 0, z: 112, col: '#a855f7' },
                ].map((reg) => {
                  const left = 50 + (reg.x / 145) * 44;
                  const top = 50 + (reg.z / 145) * 44;
                  return (
                    <div
                      key={reg.label}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-32 h-24 rounded-full flex items-center justify-center text-center pointer-events-none"
                      style={{
                        left: `${left}%`,
                        top: `${top}%`,
                        background: `radial-gradient(circle, ${reg.col}33 0%, transparent 72%)`,
                        border: `1px dashed ${reg.col}55`,
                      }}
                    >
                      <span className="text-[10px] font-serif tracking-widest text-white/80 px-1">
                        {reg.label}
                      </span>
                    </div>
                  );
                })}

                {/* Clickable Bench Fast-Travel Markers */}
                {BENCHES.map((b) => {
                  const left = 50 + (b.x / 145) * 44;
                  const top = 50 + (b.z / 145) * 44;
                  return (
                    <button
                      key={b.id}
                      onClick={() => store.requestTeleportToBench(b.id)}
                      className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full bg-sky-950/90 border border-sky-300/70 text-[10px] font-sans text-sky-100 hover:scale-110 transition shadow-lg"
                      style={{ left: `${left}%`, top: `${top}%` }}
                      title={`Teleport to ${b.name}`}
                    >
                      🪑 Bench
                    </button>
                  );
                })}

                {/* Boss Skull Pins */}
                {BOSS_MAP_PINS.map((bp) => {
                  const left = 50 + (bp.x / 145) * 44;
                  const top = 50 + (bp.z / 145) * 44;
                  const defeated = store.defeatedBosses.includes(bp.id);
                  return (
                    <div
                      key={bp.id}
                      className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-black/85 border text-[10px] font-sans whitespace-nowrap"
                      style={{
                        left: `${left}%`,
                        top: `${top}%`,
                        borderColor: defeated ? '#475569' : bp.color,
                        color: defeated ? '#94a3b8' : bp.color,
                      }}
                    >
                      {defeated ? '✓ ' : '⚔ '}
                      {bp.label}
                    </div>
                  );
                })}

                {/* Shade Death Marker */}
                {store.shadePos && (
                  <div
                    className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full bg-slate-950 border border-indigo-400 text-[10px] font-sans text-indigo-200 animate-pulse"
                    style={{
                      left: `${50 + (store.shadePos.x / 145) * 44}%`,
                      top: `${50 + (store.shadePos.z / 145) * 44}%`,
                    }}
                  >
                    👻 Shade
                  </div>
                )}

                {/* Wayward Compass Live Player Pin */}
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-2 border-slate-950 shadow-[0_0_16px_#ffffff]"
                  style={{
                    left: `${50 + (store.playerPos.x / 145) * 44}%`,
                    top: `${50 + (store.playerPos.z / 145) * 44}%`,
                  }}
                  title="The Knight"
                />
              </div>

              {/* Stagway Bench Fast Travel List + Pantheon Boss Rematch */}
              <div className="flex flex-col justify-between space-y-4 font-sans">
                <div className="space-y-2">
                  <div className="text-xs uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-sky-300" /> Stagway Bench Fast-Travel
                  </div>
                  <div className="space-y-1.5">
                    {BENCHES.map((b) => (
                      <button
                        key={b.id}
                        onClick={() => store.requestTeleportToBench(b.id)}
                        className="w-full text-left px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 hover:border-white/40 text-xs text-slate-200 flex items-center justify-between transition"
                      >
                        <span>{b.name}</span>
                        <span className="text-sky-300">Travel →</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-300/30 space-y-2">
                  <div className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5" /> Hall of Gods Resonance
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Want to rematch defeated bosses anytime? Reawaken all 5 Hallownest Bosses across their arenas!
                  </p>
                  <button
                    onClick={() => store.requestRespawnBoss('sly')}
                    className="w-full py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/50 text-xs text-amber-100 font-semibold transition"
                  >
                    Reawaken All Bosses
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          CHARMS, BENCH ATTUNEMENT & NAIL INVENTORY MODAL [I]
      ===================================================================== */}
      {store.activeMenu === 'charms' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm pointer-events-auto">
          <div className="hk-panel max-w-4xl w-full rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div>
                <h2 className="font-serif text-2xl md:text-3xl tracking-[0.24em] text-white">
                  {store.restingAtBench ? 'RESTING AT IRON BENCH — CHARMS' : 'CHARMS & ARSENAL'}
                </h2>
                <p className="text-xs font-sans text-slate-400">
                  Charm Notches Used: {usedNotches} / {store.maxNotches} • Click any Charm Medallion to Equip or Unequip
                </p>
              </div>
              <button
                onClick={() => (store.restingAtBench ? store.leaveBench() : store.toggleMenu('none'))}
                className="px-4 py-1.5 rounded-lg border border-white/25 text-xs font-sans hover:bg-white/10"
              >
                {store.restingAtBench ? 'Rise from Bench [G]' : 'Close [I]'}
              </button>
            </div>

            {/* Notch Dots */}
            <div className="flex items-center gap-2 font-sans text-xs text-slate-300">
              <span className="uppercase tracking-wider text-slate-400 mr-2">Notches:</span>
              {Array.from({ length: store.maxNotches }).map((_, idx) => (
                <div
                  key={idx}
                  className={`w-4 h-4 rounded-full border ${
                    idx < usedNotches
                      ? 'bg-slate-100 border-white shadow-[0_0_8px_#fff]'
                      : 'bg-slate-900 border-slate-600'
                  }`}
                />
              ))}
            </div>

            {/* 8 Iconic Charms Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 font-sans">
              {CHARMS_CATALOG.map((charm) => {
                const equipped = store.equippedCharms.includes(charm.id);
                return (
                  <button
                    key={charm.id}
                    onClick={() => store.toggleCharm(charm.id)}
                    className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                      equipped
                        ? 'bg-white/15 border-white shadow-[0_0_20px_rgba(225,240,255,0.22)]'
                        : 'bg-white/5 border-white/10 hover:border-white/35'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center border-2"
                        style={{
                          backgroundColor: `${charm.color}33`,
                          borderColor: charm.accent,
                          boxShadow: equipped ? `0 0 12px ${charm.color}` : 'none',
                        }}
                      >
                        <Shield className="w-4 h-4" style={{ color: charm.accent }} />
                      </div>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/50 text-slate-300">
                        {'●'.repeat(charm.notches)} ({charm.notches})
                      </span>
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white flex items-center justify-between">
                        <span>{charm.name}</span>
                        {equipped && <span className="text-[10px] text-emerald-300">EQUIPPED</span>}
                      </div>
                      <p className="text-[11px] text-slate-300/85 mt-1 leading-snug">
                        {charm.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Nail & Void Spells Summary Footer */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-white/10 font-sans text-xs">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center gap-3">
                <Swords className="w-6 h-6 text-sky-200 flex-shrink-0" />
                <div>
                  <div className="text-white font-semibold">
                    {currentNail.name} — {currentNail.damage} Base Damage
                  </div>
                  <div className="text-slate-400">{currentNail.description}</div>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-white font-semibold mb-0.5">
                  Void Spells Awakened (33 SOUL each)
                </div>
                <div className="text-slate-300">
                  [Q] Shade Soul • [E] Descending Dark (i-frames) • [R] Abyss Shriek • [Hold F] Focus (+1 Mask)
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          CONTROLS & PAUSE GUIDE [ESC]
      ===================================================================== */}
      {store.activeMenu === 'controls' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm pointer-events-auto">
          <div className="hk-panel max-w-xl w-full rounded-2xl p-6 space-y-4 font-sans">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h2 className="font-serif text-2xl tracking-[0.22em] text-white">GAME PAUSED &amp; CONTROLS</h2>
              <button
                onClick={() => store.toggleMenu('none')}
                className="px-4 py-1 rounded-lg border border-white/25 text-xs hover:bg-white/10"
              >
                Resume [Esc]
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs text-slate-200">
              <div className="p-2.5 rounded bg-white/5"><b>W A S D / Arrows</b> — 3D Movement</div>
              <div className="p-2.5 rounded bg-white/5"><b>RMB Drag or [L]</b> — 3D Orbit Camera</div>
              <div className="p-2.5 rounded bg-white/5"><b>Space / Space×2</b> — Jump &amp; Monarch Wings</div>
              <div className="p-2.5 rounded bg-white/5"><b>Shift or [K]</b> — Mothwing / Shade Dash</div>
              <div className="p-2.5 rounded bg-white/5"><b>Left-Click / [J]</b> — Nail Combo Slash</div>
              <div className="p-2.5 rounded bg-white/5"><b>Hold [J] / LMB</b> — Great / Cyclone / Dash Art</div>
              <div className="p-2.5 rounded bg-white/5"><b>[X] or Ctrl+Click</b> — Down-Slash (Nail Pogo!)</div>
              <div className="p-2.5 rounded bg-white/5"><b>[U]</b> — Overhead Up-Slash</div>
              <div className="p-2.5 rounded bg-white/5"><b>Hold [F]</b> — Focus SOUL (+1 Mask)</div>
              <div className="p-2.5 rounded bg-white/5"><b>[Q] / [E] / [R]</b> — Spirit / Dive / Shriek</div>
              <div className="p-2.5 rounded bg-white/5"><b>[C]</b> — Crystal Heart Super-Dash</div>
              <div className="p-2.5 rounded bg-white/5"><b>[Tab] / [V]</b> — Lock-On Boss / Camera Mode</div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => store.requestTeleportToBench('bench_dirtmouth')}
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-slate-200"
              >
                Return to Dirtmouth Bench
              </button>
              <button
                onClick={() => store.toggleMenu('none')}
                className="px-6 py-2 rounded-lg bg-white/20 hover:bg-white/30 border border-white/50 text-xs font-semibold text-white"
              >
                Continue Exploring
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
