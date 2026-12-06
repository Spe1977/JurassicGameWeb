import { useRef } from 'react';
import { Pause, RotateCcw, Skull, Volume2, VolumeX } from 'lucide-react';
import {
  getLocalizedAbility,
  getUiStrings,
  type Language,
} from '../game/i18n';
import { LEVELS } from '../game/levels';
import { getAbilityMeta } from '../game/rules';
import type { HudSnapshot } from '../game/types';
import {
  AbilityIcon,
  AmberGemIcon,
  GoldenEggIcon,
  HeartSocketIcon,
} from './JurassicIcons';
import { LanguageSwitchButton } from './LanguageSwitchButton';

interface Props {
  language: Language;
  hud: HudSnapshot;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onTriggerJump: () => void;
  onTriggerSlide: () => void;
  onTriggerAbility: () => void;
}

export function GameHud({
  language,
  hud,
  onToggleLanguage,
  onToggleMute,
  onTogglePause,
  onRestart,
  onTriggerJump,
  onTriggerSlide,
  onTriggerAbility,
}: Props) {
  const t = getUiStrings(language);
  const lastTouchAbilityMsRef = useRef(0);
  const ability = getAbilityMeta(hud.abilityId);
  const locAbility = getLocalizedAbility(hud.abilityId, language);
  const isEndless = hud.mode === 'endless';
  const progressPct = isEndless
    ? Math.min(100, Math.round(((hud.distance % Math.max(1, hud.levelLength)) / Math.max(1, hud.levelLength)) * 100))
    : Math.min(100, Math.round((hud.distance / Math.max(1, hud.levelLength)) * 100));
  const abilityReady = hud.abilityCooldownRatio >= 0.999;
  const hasPowerupActive =
    hud.magnetTimer > 0 || hud.crystalShieldHits > 0 || hud.slowMoTimer > 0;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Subtle critical low-HP or active Jurassic Fury peripheral edge tint (no backdrop-filter) */}
      {hud.hp === 1 && !hud.furyActive && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 85px 18px rgba(220, 38, 38, 0.38)',
          }}
        />
      )}
      {hud.furyActive && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px 20px rgba(245, 158, 11, 0.42)',
          }}
        />
      )}
      {(hud.speedBoosted || hud.furyActive) && (
        <div
          className="fixed inset-0 pointer-events-none opacity-45"
          style={{
            backgroundImage: hud.furyActive
              ? 'repeating-conic-gradient(from 0deg at 50% 50%, rgba(254, 240, 138, 0.28) 0deg 2deg, transparent 2deg 14deg)'
              : 'repeating-conic-gradient(from 0deg at 50% 50%, rgba(186, 230, 253, 0.26) 0deg 1.8deg, transparent 1.8deg 15deg)',
            WebkitMaskImage:
              'radial-gradient(circle at 50% 50%, transparent 56%, rgba(0,0,0,0.85) 95%)',
            maskImage:
              'radial-gradient(circle at 50% 50%, transparent 56%, rgba(0,0,0,0.85) 95%)',
          }}
        />
      )}

      {/* TOP BAR: Compact perimeter corner clusters leaving >85% viewport clear */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Vitality Hearts + Zone & Distance Progress */}
        <div className="bg-[#121f16]/88 border-2 border-[#d99b38]/55 rounded-xl px-2 py-2 sm:px-3.5 sm:py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.5)] min-w-0 flex-1 max-w-[196px] sm:max-w-none sm:flex-none sm:min-w-[248px] overflow-hidden">
          <div className="flex items-center justify-between gap-1 sm:gap-3 min-w-0">
            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 scale-90 origin-left sm:scale-100" aria-label={t.healthAria(hud.hp, hud.maxHp)}>
              {Array.from({ length: hud.maxHp }).map((_, i) => (
                <HeartSocketIcon key={i} filled={i < hud.hp} />
              ))}
            </div>
            <span className="text-[9.5px] sm:text-[11px] font-extrabold uppercase tracking-normal sm:tracking-wider text-[#f5b82e] whitespace-nowrap truncate">
              {isEndless
                ? `${t.endlessShort} · S${hud.endlessSector}`
                : `${t.zoneWord} ${hud.levelNumber}/${LEVELS.length}`}
            </span>
          </div>

          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-display text-xs sm:text-sm font-bold text-[#fef3c7] truncate">
              {hud.levelName}
            </span>
            <span className="text-[11px] sm:text-xs font-bold tabular-nums text-[#b8d4ba] whitespace-nowrap shrink-0">
              {isEndless ? `${hud.distance}m` : `${hud.distance}m / ${hud.levelLength}m`}
            </span>
          </div>

          <div className="mt-1.5 h-2 rounded-full bg-[#0a120d] border border-[#2f4b37] overflow-hidden">
            <div
              className="h-full bg-[#f5b82e] transition-transform duration-100 origin-left"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>

          {/* Integrated Jurassic Fury Gauge */}
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className={`text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap ${
                hud.furyActive ? 'text-[#fde047]' : 'text-[#9ebda0]'
              }`}
            >
              {hud.furyActive
                ? `${t.furyLabel} ${hud.furyTimeRemaining.toFixed(1)}s`
                : t.furyLabel}
            </span>
            <div className="flex-1 h-1.5 rounded-full bg-[#0a120d] border border-[#2f4b37] overflow-hidden">
              <div
                className="h-full origin-left transition-transform duration-100"
                style={{
                  backgroundColor: hud.furyActive ? '#fde047' : '#f97316',
                  transform: `scaleX(${Math.max(0, Math.min(1, hud.furyGauge / 100))})`,
                }}
              />
            </div>
            <span className="text-[9px] sm:text-[10px] font-extrabold tabular-nums text-[#fbbf24] w-7 text-right">
              {hud.furyGauge}%
            </span>
          </div>
        </div>

        {/* Top-Right: Amber Score, Golden Eggs, and Utility Icon Buttons (stacks cleanly on narrow mobile) */}
        <div className="flex flex-col items-end sm:flex-row sm:items-start gap-1.5 sm:gap-2 shrink-0">
          <div className="bg-[#121f16]/88 border-2 border-[#d99b38]/55 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex items-center gap-2.5 sm:gap-4">
            <div className="flex items-center gap-1.5">
              <AmberGemIcon className="w-5 h-5 sm:w-6 sm:h-6" />
              <div className="leading-none">
                <div className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#b7cfb8]">
                  {t.scoreLabel}
                </div>
                <div
                  className="font-display text-lg sm:text-xl font-bold tabular-nums text-[#fef3c7] hud-text-shadow"
                  data-testid="hud-score"
                >
                  {hud.score}
                </div>
              </div>
            </div>

            {!isEndless && (
              <>
                <div className="h-6 sm:h-7 w-[1px] bg-[#36543f]" />

                <div
                  className="flex items-center gap-0.5 sm:gap-1"
                  aria-label={t.goldenEggsAria(hud.eggsCollected, hud.totalEggs)}
                >
                  {[0, 1, 2].map((i) => (
                    <GoldenEggIcon
                      key={i}
                      collected={i < hud.eggsCollected}
                      className="w-4 h-4 sm:w-5 sm:h-5"
                    />
                  ))}
                </div>
              </>
            )}

            {(hud.comboCount >= 2 || hud.furyActive) && (
              <>
                <div className="h-6 sm:h-7 w-[1px] bg-[#36543f]" />
                <div className="min-w-[46px] text-right leading-none" data-testid="hud-combo">
                  <div className="font-display text-base sm:text-lg font-bold tabular-nums text-[#fde047] hud-text-shadow">
                    ×{hud.furyActive ? hud.comboMultiplier * 2 : hud.comboMultiplier}
                  </div>
                  <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#f5b82e]">
                    {t.comboLabel} {hud.comboCount}
                  </div>
                  <div className="mt-0.5 h-1 rounded-full bg-[#0a120d] overflow-hidden">
                    <div
                      className="h-full bg-[#38bdf8] origin-left transition-transform duration-100"
                      style={{ transform: `scaleX(${hud.comboTimerRatio})` }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Square utility icon buttons + quick IT/EN switcher */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <LanguageSwitchButton
              language={language}
              onToggle={onToggleLanguage}
              compact
              tabIndex={-1}
            />

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? t.audioUnmuteAria : t.audioMuteAria}
              title={t.audioTitle}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#121f16]/90 hover:bg-[#1e3525] border-2 border-[#d99b38]/55 text-[#fef3c7] flex items-center justify-center transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-[#f87171]" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label={t.restartLevelAria}
              title={t.restartTitle}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#121f16]/90 hover:bg-[#1e3525] border-2 border-[#d99b38]/55 text-[#fef3c7] flex items-center justify-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              aria-label={t.pauseAria}
              title={t.pauseTitle}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#121f16]/90 hover:bg-[#1e3525] border-2 border-[#d99b38]/55 text-[#fef3c7] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Top-Center Contextual Cue: Positioned below top HUD cards on mobile/laptop to prevent overlapping PUNTI/COMBO, and top-center on ultra-wide */}
      <div className="fixed top-[118px] sm:top-[84px] 2xl:top-5 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center gap-1.5 max-w-[92vw]">
        {hud.bossActive && hud.bossMaxHp > 0 && (
          <div
            data-testid="hud-boss-bar"
            className="w-[296px] sm:w-[392px] 2xl:w-[432px] px-3.5 py-2 rounded-xl bg-[#190e12]/94 border-2 shadow-[0_10px_28px_rgba(0,0,0,0.65)]"
            style={{ borderColor: hud.bossAccentHex }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Skull
                  className="w-4 h-4 shrink-0"
                  style={{ color: hud.bossAccentHex }}
                />
                <span className="font-display text-xs sm:text-sm font-bold text-[#fef3c7] truncate">
                  {hud.bossName}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#0c0709] border"
                  style={{
                    color: hud.bossAccentHex,
                    borderColor: `${hud.bossAccentHex}66`,
                  }}
                >
                  {t.bossPhaseLabel(hud.bossPhase, hud.bossTotalPhases)}
                </span>
                <span className="text-[10px] sm:text-[11px] font-extrabold tabular-nums text-[#fef3c7]">
                  {hud.bossHp}/{hud.bossMaxHp}
                </span>
              </div>
            </div>

            <div className="mt-1.5 flex items-center gap-1">
              {Array.from({ length: hud.bossMaxHp }).map((_, i) => {
                const filled = i < hud.bossHp;
                return (
                  <div
                    key={i}
                    className="h-2.5 flex-1 rounded-sm border border-black/50 transition-colors duration-150"
                    style={{
                      backgroundColor: filled ? hud.bossAccentHex : '#261419',
                      opacity: filled ? 1 : 0.45,
                    }}
                  />
                );
              })}
            </div>

            {hud.bossTelegraph && (
              <div className="mt-1.5 text-center text-[11px] sm:text-xs font-extrabold tracking-wide text-[#fef08a] hud-text-shadow">
                {hud.bossTelegraph}
              </div>
            )}
          </div>
        )}
        {hud.alphaChaseActive && (
          <div
            data-testid="hud-alpha-chase"
            className="w-[240px] sm:w-[290px] px-3 py-1.5 rounded-xl bg-[#3d1111]/92 border-2 border-[#ef4444]/85 shadow-lg"
          >
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#fecaca]">
              <span>{t.alphaChaseTitle}</span>
              <span className="tabular-nums text-[#fde047]">
                {t.alphaEscapeLabel(Math.round(hud.alphaProgressRatio * 100))}
              </span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-[#1a0909] border border-[#7f1d1d] overflow-hidden">
              <div
                className="h-full origin-left transition-transform duration-100"
                style={{
                  backgroundColor: hud.alphaThreatRatio > 0.7 ? '#ef4444' : '#f97316',
                  transform: `scaleX(${Math.max(0.08, hud.alphaThreatRatio)})`,
                }}
              />
            </div>
          </div>
        )}
        {hud.routeBanner && (
          <div className="px-4 py-1 rounded-lg bg-[#1d4d32]/92 border-2 border-[#fde047]/80 text-[#fef9c3] font-display text-sm font-bold tracking-wide shadow-lg">
            {hud.routeBanner}
          </div>
        )}
        {hud.closeCallBanner && (
          <div className="px-3.5 py-0.5 rounded-lg bg-[#0f3448]/92 border border-[#38bdf8]/80 text-[#e0f2fe] font-display text-xs sm:text-sm font-bold tracking-wide shadow-lg">
            {hud.closeCallBanner}
          </div>
        )}
        {hasPowerupActive && (
          <div
            data-testid="hud-powerups"
            className="flex flex-wrap items-center justify-center gap-1.5"
          >
            {hud.magnetTimer > 0 && (
              <span className="px-2.5 py-0.5 rounded-lg bg-[#2e1065]/92 border border-[#c084fc]/80 text-[#f3e8ff] text-[11px] font-extrabold tabular-nums shadow-md">
                {t.powerupMagnetLabel(hud.magnetTimer.toFixed(1))}
              </span>
            )}
            {hud.crystalShieldHits > 0 && (
              <span className="px-2.5 py-0.5 rounded-lg bg-[#083344]/92 border border-[#22d3ee]/85 text-[#cffafe] text-[11px] font-extrabold tabular-nums shadow-md">
                {t.powerupShieldLabel(hud.crystalShieldHits)}
              </span>
            )}
            {hud.slowMoTimer > 0 && (
              <span className="px-2.5 py-0.5 rounded-lg bg-[#1e1b4b]/92 border border-[#818cf8]/85 text-[#e0e7ff] text-[11px] font-extrabold tabular-nums shadow-md">
                {t.powerupSlowMoLabel(hud.slowMoTimer.toFixed(1))}
              </span>
            )}
          </div>
        )}
        {hud.telegraphWarning && (
          <div className="px-3.5 py-1 rounded-lg bg-[#7c1d12]/92 border border-[#fca5a5]/70 text-[#fef2f2] font-display text-sm font-bold tracking-wide shadow-lg">
            {hud.telegraphWarning}
          </div>
        )}
      </div>

      {/* BOTTOM CLUSTER: Clean Gesture-First Mobile Dock + Compact Desktop Action Strip */}
      <div className="flex flex-col items-center gap-2 pb-1">
        {/* Brief non-intrusive mobile gesture cue during first 3.5 seconds of run */}
        {hud.elapsedTime < 3.5 && (
          <p className="sm:hidden text-[11px] font-bold tracking-wide text-[#fef3c7]/90 hud-text-shadow text-center px-3">
            {t.mobileControlsHint}
          </p>
        )}

        <div className="pointer-events-auto flex items-center justify-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerJump();
            }}
            aria-label={t.jumpAria}
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#121f16]/88 hover:bg-[#1e3525] border-2 border-[#d99b38]/45 text-[#fef3c7] text-xs font-bold shadow-md transition-colors cursor-pointer"
          >
            <span className="px-1.5 py-0.5 rounded bg-[#233a2a] text-[#fde68a] font-extrabold text-[11px]">
              {t.jumpKeyHint}
            </span>
            <span>{t.jumpLabel}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerSlide();
            }}
            aria-label={t.slideAria}
            className={`hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 text-xs font-bold shadow-md transition-colors cursor-pointer ${
              hud.sliding
                ? 'bg-[#2a452e] border-[#fde047] text-[#fef9c3]'
                : 'bg-[#121f16]/88 hover:bg-[#1e3525] border-[#d99b38]/45 text-[#fef3c7]'
            }`}
          >
            <span className="px-1.5 py-0.5 rounded bg-[#233a2a] text-[#fde68a] font-extrabold text-[11px]">
              {t.slideKeyHint}
            </span>
            <span>{t.slideLabel}</span>
          </button>

          {/* Dedicated Special Ability Button (always accessible with one thumb on mobile + click/E on desktop) */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="ability-button"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.pointerType === 'touch') {
                lastTouchAbilityMsRef.current = performance.now();
                onTriggerAbility();
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              // Ignore synthetic click immediately following touch pointerDown
              if (performance.now() - lastTouchAbilityMsRef.current < 450) {
                return;
              }
              onTriggerAbility();
            }}
            aria-label={t.abilityAria(locAbility.name)}
            className={`touch-manipulation min-h-[52px] sm:min-h-[46px] flex items-center gap-2.5 px-4 sm:px-3.5 py-2 sm:py-1.5 rounded-2xl sm:rounded-xl border-2 shadow-[0_8px_24px_rgba(0,0,0,0.55)] active:scale-95 transition-all cursor-pointer ${
              hud.abilityActive
                ? 'bg-[#2a452e] border-[#fde047]'
                : abilityReady
                  ? 'bg-[#121f16]/94 border-[#f5b82e] hover:bg-[#1c3022]'
                  : 'bg-[#121f16]/85 border-[#385240]'
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-[#0c150f] border border-[#3a5943] flex items-center justify-center shrink-0">
              <AbilityIcon id={hud.abilityId} className="w-5 h-5" />
            </div>

            <div className="text-left min-w-[138px] sm:min-w-[125px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-[#fef3c7]">
                  {locAbility.name}
                </span>
                <span className="text-[11px] font-extrabold tabular-nums text-[#f5b82e]">
                  {hud.abilityActive
                    ? t.abilityActiveBadge
                    : abilityReady
                      ? t.abilityReadyBadge
                      : `${hud.abilityCooldownRemaining.toFixed(1)}s`}
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-[#09110c] overflow-hidden">
                <div
                  className="h-full origin-left transition-transform duration-100"
                  style={{
                    backgroundColor: ability.accentHex,
                    transform: `scaleX(${hud.abilityCooldownRatio})`,
                  }}
                />
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
