import { ArrowRight, Check, Crown, Home, Palette, Play, RotateCcw } from 'lucide-react';
import {
  getLocalizedBoss,
  getLocalizedLevel,
  getUiStrings,
  getZoneStarLabels,
  localizeBossRewardTag,
  type Language,
} from '../game/i18n';
import { LEVELS } from '../game/levels';
import { getComboMultiplier } from '../game/rules';
import type { GameMode, GamePhase, RunSummary } from '../game/types';
import { AmberGemIcon, GoldenEggIcon, StarIcon } from './JurassicIcons';
import { LanguageSwitchButton } from './LanguageSwitchButton';

interface Props {
  language: Language;
  phase: GamePhase;
  mode: GameMode;
  endlessSector: number;
  summary: RunSummary | null;
  levelIndex: number;
  levelNumber: number;
  onToggleLanguage: () => void;
  onResume: () => void;
  onRestart: () => void;
  onNextLevel: () => void;
  onOpenCustomizer: () => void;
  onGoTitle: () => void;
}

export function StatusModal({
  language,
  phase,
  mode,
  endlessSector,
  summary,
  levelIndex,
  levelNumber,
  onToggleLanguage,
  onResume,
  onRestart,
  onNextLevel,
  onOpenCustomizer,
  onGoTitle,
}: Props) {
  if (phase !== 'paused' && phase !== 'victory' && phase !== 'gameover') {
    return null;
  }

  const t = getUiStrings(language);
  const starLabels = getZoneStarLabels(language);
  const isPaused = phase === 'paused';
  const isVictory = phase === 'victory';
  const isEndless = (summary?.mode ?? mode) === 'endless';
  const hasNextLevel = !isEndless && summary ? summary.levelIndex < LEVELS.length - 1 : false;

  const activeLevelIdx = summary ? summary.levelIndex : levelIndex;
  const activeLevelNum = summary ? summary.levelNumber : levelNumber;
  const localizedLevelName = getLocalizedLevel(activeLevelIdx, language).name;
  const localizedBossName = summary?.bossDefeatedId
    ? getLocalizedBoss(summary.bossDefeatedId, language).name
    : summary?.bossName;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#09120c]/75"
      role="dialog"
      aria-modal="true"
      aria-label={
        isPaused
          ? t.pauseDialogAria
          : isVictory
            ? t.victoryDialogAria
            : t.gameoverDialogAria
      }
    >
      <div className="w-full max-w-[440px] max-h-[92vh] overflow-y-auto jurassic-scroll rounded-2xl bg-[#132117] border-2 border-[#d99b38]/75 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        {/* Header banner */}
        <div
          className={`px-6 py-4 border-b border-[#d99b38]/35 text-center ${
            isVictory
              ? 'bg-[#1f3b26]'
              : isPaused
                ? 'bg-[#1a2c20]'
                : 'bg-[#361b18]'
          }`}
        >
          <div className="text-[11px] font-extrabold uppercase tracking-widest text-[#f5b82e]">
            {isEndless
              ? t.endlessSectorHeader(endlessSector)
              : `${t.zoneWord} ${activeLevelNum} · ${localizedLevelName}`}
          </div>
          <h2 className="font-display text-3xl font-bold text-[#fef3c7] mt-0.5">
            {isPaused
              ? t.gamePausedHeading
              : isEndless
                ? t.endlessOverHeading
                : isVictory
                  ? summary?.levelNumber === LEVELS.length
                    ? t.jurassicKingHeading
                    : summary?.bossDefeatedId
                      ? t.bossDefeatedHeading
                      : t.zoneClearedHeading
                  : t.fatalObstacleHeading}
          </h2>
          {isPaused && (
            <div className="mt-2.5 flex justify-center">
              <LanguageSwitchButton
                language={language}
                onToggle={onToggleLanguage}
                compact
              />
            </div>
          )}
        </div>

        {/* Stat tiles for Victory / Game Over */}
        {!isPaused && summary && (
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-[#1a2c20] border border-[#32523c] p-3 text-center">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9db99f]">
                  {t.finalScoreLabel}
                </div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#fef3c7] mt-0.5">
                  {summary.score}
                </div>
                <div className="text-[10px] font-bold tabular-nums text-[#f5b82e]">
                  {t.recordPrefix} {summary.bestScore}
                </div>
              </div>

              <div className="rounded-xl bg-[#1a2c20] border border-[#32523c] p-3 text-center">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9db99f]">
                  {isVictory ? t.timeLabel : t.distanceLabel}
                </div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#fef3c7] mt-0.5">
                  {isVictory
                    ? `${Math.round(summary.elapsedTime)}s`
                    : `${summary.distanceReached}m`}
                </div>
                <div className="text-[10px] font-bold tabular-nums text-[#9db99f]">
                  {isVictory
                    ? summary.damageTaken === 0
                      ? t.flawlessLabel
                      : t.hitsLabel(summary.damageTaken)
                    : isEndless
                      ? `${t.recordPrefix} ${summary.endlessBestDistance ?? summary.distanceReached}m`
                      : t.ofDistanceLabel(summary.levelLength)}
                </div>
              </div>

              <div className="rounded-xl bg-[#1a2c20] border border-[#32523c] p-3 text-center flex flex-col items-center justify-center">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9db99f]">
                  {isEndless ? t.amberLabel : t.goldenEggsLabel}
                </div>
                {isEndless ? (
                  <div className="flex items-center gap-1.5 mt-1.5 font-display text-2xl font-bold tabular-nums text-[#fbbf24]">
                    <AmberGemIcon className="w-5 h-5" />
                    {summary.amberCount}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-0.5 mt-1.5">
                      {[0, 1, 2].map((i) => (
                        <GoldenEggIcon
                          key={i}
                          collected={i < summary.eggsCollected}
                          className="w-5 h-5"
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] font-bold tabular-nums text-[#fbbf24] mt-1">
                      <AmberGemIcon className="w-3.5 h-3.5" />
                      {summary.amberCount}
                    </div>
                  </>
                )}
              </div>
            </div>

            {(summary.maxCombo > 0 || summary.closeCalls > 0 || summary.furyActivations > 0) && (
              <div className="flex items-center justify-center gap-3 text-xs font-bold text-[#c6dec8] tabular-nums">
                <span>
                  {t.comboMaxSummary(getComboMultiplier(summary.maxCombo), summary.maxCombo)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{t.closeCallsSummary(summary.closeCalls)}</span>
                {summary.furyActivations > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#fde047]">
                      {t.furyCountSummary(summary.furyActivations)}
                    </span>
                  </>
                )}
              </div>
            )}

            {isVictory && summary.starFlags && (
              <div className="rounded-xl bg-[#16261b] border border-[#d99b38]/40 px-3.5 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#f5b82e]">
                    {t.threeStarChallengesTitle}
                  </span>
                  <div className="flex items-center gap-1">
                    {summary.starFlags.map((earned, i) => (
                      <StarIcon key={i} earned={earned} className="w-4 h-4" />
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  {starLabels.map((label, i) => {
                    const ok = summary.starFlags![i];
                    return (
                      <div
                        key={label}
                        className={`flex items-center justify-between text-[11px] font-semibold ${
                          ok ? 'text-[#fef3c7]' : 'text-[#7f9c82]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <StarIcon earned={ok} className="w-3.5 h-3.5" />
                          {label}
                        </span>
                        {ok && <Check className="w-3.5 h-3.5 text-[#4ade80]" />}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {isVictory && summary.bossDefeatedId && (
              <div
                data-testid="boss-victory-rewards"
                className="rounded-xl bg-[#2a1d0d] border border-[#f59e0b]/70 px-3.5 py-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#fde047]">
                    <Crown className="w-4 h-4 text-[#f59e0b]" />
                    {t.bossBountyPrefix} · {localizedBossName}
                  </span>
                  {(summary.bossBonusAmber ?? 0) > 0 && (
                    <span className="text-xs font-extrabold tabular-nums text-[#fbbf24]">
                      +{summary.bossBonusAmber} {t.amberLabel}
                    </span>
                  )}
                </div>
                {summary.bossUnlockedRewards && summary.bossUnlockedRewards.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {summary.bossUnlockedRewards.map((reward) => (
                      <span
                        key={reward}
                        className="px-2 py-0.5 rounded-md bg-[#3d2b12] border border-[#facc15]/55 text-[11px] font-bold text-[#fef9c3]"
                      >
                        {t.unlockedPrefix}: {localizeBossRewardTag(reward, language)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {isVictory && summary.unlockedNext && (
              <div className="rounded-xl bg-[#22422b] border border-[#4ade80]/45 px-4 py-2 text-center text-xs font-bold text-[#dcfce7]">
                {t.newZoneUnlockedBanner(summary.levelNumber + 1)}
              </div>
            )}
          </div>
        )}

        {/* Action CTAs */}
        <div className="p-5 pt-2 flex flex-col gap-2.5">
          {isPaused && (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 rounded-xl bg-[#d98a1c] hover:bg-[#ec9d2c] text-[#141c12] font-display font-bold text-lg border-2 border-[#fde68a]/65 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              {t.resumeRunBtn}
            </button>
          )}

          {isVictory && hasNextLevel && (
            <button
              type="button"
              data-start="true"
              onClick={onNextLevel}
              className="w-full py-3 rounded-xl bg-[#d98a1c] hover:bg-[#ec9d2c] text-[#141c12] font-display font-bold text-lg border-2 border-[#fde68a]/65 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {t.nextZoneBtn(summary!.levelNumber + 1, LEVELS.length)}
              <ArrowRight className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            data-start={isPaused || (isVictory && hasNextLevel) ? undefined : 'true'}
            onClick={onRestart}
            className={`w-full py-2.5 rounded-xl font-display font-bold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              !isPaused && (!isVictory || !hasNextLevel)
                ? 'bg-[#d98a1c] hover:bg-[#ec9d2c] text-[#141c12] border-2 border-[#fde68a]/65'
                : 'bg-[#213828] hover:bg-[#2c4a35] text-[#fef3c7] border border-[#496e54]'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            {isEndless ? t.replayEndlessBtn : isVictory ? t.replayZoneBtn : t.retryBtn}
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenCustomizer}
              className="py-2.5 rounded-xl bg-[#1b2e21] hover:bg-[#26402e] text-[#e5efe5] font-bold text-sm border border-[#3a5c44] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Palette className="w-4 h-4 text-[#f5b82e]" />
              {t.dinosaurBtn}
            </button>
            <button
              type="button"
              onClick={onGoTitle}
              className="py-2.5 rounded-xl bg-[#1b2e21] hover:bg-[#26402e] text-[#e5efe5] font-bold text-sm border border-[#3a5c44] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4 text-[#f5b82e]" />
              {t.menuBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
