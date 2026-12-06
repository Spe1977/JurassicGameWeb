import { Crown, Infinity as InfinityIcon, Lock, Play, Skull, X } from 'lucide-react';
import {
  getLocalizedBoss,
  getLocalizedLevel,
  getUiStrings,
  type Language,
} from '../game/i18n';
import { BOSS_ENCOUNTER_TEMPLATES, LEVELS } from '../game/levels';
import { getTotalStars } from '../game/rules';
import type { SaveProgress } from '../game/types';
import { GoldenEggIcon, StarIcon } from './JurassicIcons';

interface Props {
  language: Language;
  selectedLevelIndex: number;
  progress: SaveProgress;
  onStartLevel: (index: number) => void;
  onStartEndless: () => void;
  onClose: () => void;
}

export function ZoneMapModal({
  language,
  selectedLevelIndex,
  progress,
  onStartLevel,
  onStartEndless,
  onClose,
}: Props) {
  const t = getUiStrings(language);
  const totalStars = getTotalStars(progress);
  const maxStars = LEVELS.length * 3;
  const defeatedBosses = progress.defeatedBosses ?? [];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#09120c]/75"
      role="dialog"
      aria-modal="true"
      aria-label={t.zoneMapTitle(LEVELS.length)}
    >
      <div className="w-full max-w-[860px] max-h-[92vh] flex flex-col rounded-2xl bg-[#132117] border-2 border-[#d99b38]/70 shadow-[0_24px_60px_rgba(0,0,0,0.82)] overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 sm:px-5 py-3 border-b border-[#d99b38]/30 bg-[#1a2e20]">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#fef3c7] leading-tight">
                {t.zoneMapTitle(LEVELS.length)}
              </h2>
              <p className="text-xs text-[#b7cfb8] mt-0.5">
                {t.zoneMapSubtitle(LEVELS.length)}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeZoneMapAria}
              className="sm:hidden w-9 h-9 shrink-0 rounded-lg bg-[#243d2c] hover:bg-[#31523c] text-[#fef3c7] flex items-center justify-center border border-[#d99b38]/35 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div
              data-testid="zonemap-boss-badges"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#1c1114] border border-[#f59e0b]/45"
              title={t.bossesDefeatedTitle}
            >
              <Crown className="w-4 h-4 text-[#f59e0b]" />
              <span className="font-display font-bold text-sm text-[#fde68a] tabular-nums">
                {defeatedBosses.length}/3
              </span>
            </div>
            <div
              data-testid="zonemap-total-stars"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#101c13] border border-[#d99b38]/45"
            >
              <StarIcon earned className="w-4 h-4" />
              <span className="font-display font-bold text-sm text-[#fde047] tabular-nums">
                {totalStars}/{maxStars}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeZoneMapAria}
              className="hidden sm:flex w-9 h-9 rounded-lg bg-[#243d2c] hover:bg-[#31523c] text-[#fef3c7] items-center justify-center border border-[#d99b38]/35 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-3.5 sm:p-4 overflow-y-auto jurassic-scroll grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Endless Mode Banner Card */}
          <div
            data-testid="endless-mode-card"
            className="sm:col-span-2 rounded-xl border-2 border-[#f5b82e]/80 bg-[#1e3120] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#d98a1c] text-[#141c12] flex items-center justify-center shrink-0 border border-[#fde68a]/80">
                <InfinityIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display text-base font-bold text-[#fef3c7]">
                    {t.endlessTitle}
                  </span>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#0e1912] text-[#fde047] border border-[#f5b82e]/45">
                    {t.endlessBadge}
                  </span>
                </div>
                <p className="text-[11px] text-[#bdd6bf] mt-0.5">
                  {t.endlessDesc}
                </p>
                <div className="mt-1 flex items-center gap-3 text-[11px] font-bold tabular-nums text-[#fbbf24]">
                  <span>{t.recordDistanceLabel(progress.endlessBestDistance)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t.recordScoreLabel(progress.endlessBestScore)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="start-endless-btn"
              onClick={onStartEndless}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#d98a1c] hover:bg-[#ec9d2c] text-[#141c12] font-display font-bold text-sm border border-[#fde68a]/75 shrink-0 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {t.startEndlessBtn}
            </button>
          </div>

          {LEVELS.map((lvl) => {
            const locLvl = getLocalizedLevel(lvl.index, language);
            const locked = lvl.index > progress.highestUnlockedLevel;
            const selected = lvl.index === selectedLevelIndex;
            const eggs = progress.bestEggs[lvl.index] ?? 0;
            const best = progress.bestScores[lvl.index] ?? 0;
            const stars = progress.bestStars[lvl.index] ?? 0;
            const bossMeta = lvl.bossId ? BOSS_ENCOUNTER_TEMPLATES[lvl.bossId] : null;
            const locBoss = lvl.bossId ? getLocalizedBoss(lvl.bossId, language) : null;
            const bossBeaten = Boolean(lvl.bossId && defeatedBosses.includes(lvl.bossId));

            return (
              <div
                key={lvl.index}
                data-testid={lvl.bossId ? `zone-boss-card-${lvl.number}` : undefined}
                className={`rounded-xl border-2 px-3 py-2.5 flex flex-col justify-between transition-colors ${
                  locked
                    ? 'bg-[#101a13] border-[#25362a] opacity-70'
                    : bossMeta
                      ? selected
                        ? 'bg-[#2c1c20] border-[#f59e0b]'
                        : 'bg-[#21171b] border-[#f43f5e]/55 hover:border-[#f59e0b]'
                      : selected
                        ? 'bg-[#223d2a] border-[#f5b82e]'
                        : 'bg-[#18291d] border-[#314f3a] hover:border-[#7ca181]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-6 h-6 rounded-md font-display font-bold text-xs flex items-center justify-center text-[#0e1710] border border-black/30 shrink-0"
                        style={{
                          backgroundColor: locked
                            ? '#334538'
                            : bossMeta
                              ? bossMeta.accentHex
                              : lvl.palette.accentEmissive,
                        }}
                      >
                        {locked ? <Lock className="w-3 h-3 text-[#9eb5a1]" /> : lvl.number}
                      </span>
                      <span className="font-display font-bold text-sm text-[#fef3c7] truncate">
                        {locLvl.name}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded border shrink-0 ${
                        bossMeta
                          ? 'bg-[#2d0f17] text-[#fda4af] border-[#f43f5e]/55'
                          : 'bg-[#0e1912] text-[#d9b25f] border-[#d99b38]/35'
                      }`}
                    >
                      {locLvl.difficultyLabel}
                    </span>
                  </div>

                  <p className="text-[11px] text-[#a9c4ab] mt-1 leading-snug line-clamp-1">
                    {locLvl.subtitle}
                  </p>

                  {bossMeta && locBoss && (
                    <div
                      className={`mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                        bossBeaten
                          ? 'bg-[#26210c] text-[#fde047] border-[#facc15]/60'
                          : 'bg-[#2a1116] text-[#fecdd3] border-[#f43f5e]/55'
                      }`}
                    >
                      {bossBeaten ? (
                        <Crown className="w-3 h-3 text-[#facc15] shrink-0" />
                      ) : (
                        <Skull className="w-3 h-3 shrink-0" style={{ color: bossMeta.accentHex }} />
                      )}
                      <span>
                        {bossBeaten
                          ? `${t.bossBadgePrefix}: ${locBoss.badgeLabel}`
                          : `${t.bossNamePrefix}: ${locBoss.name}`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-2 pt-2 border-t border-[#2d4735] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-0.5" title={t.challengeStarsTitle(stars)}>
                      {[0, 1, 2].map((i) => (
                        <StarIcon key={i} earned={i < stars} className="w-4 h-4" />
                      ))}
                    </div>
                    <div className="flex items-center gap-0.5" title={t.goldenEggsTitle(eggs)}>
                      {[0, 1, 2].map((i) => (
                        <GoldenEggIcon
                          key={i}
                          collected={i < eggs}
                          className="w-3.5 h-3.5"
                        />
                      ))}
                    </div>
                    {best > 0 && (
                      <span className="text-[11px] font-bold tabular-nums text-[#facc15]">
                        {best}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      onStartLevel(lvl.index);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors ${
                      locked
                        ? 'bg-[#1a261e] text-[#607565] cursor-not-allowed'
                        : 'bg-[#d98a1c] hover:bg-[#ec9d2c] text-[#141c12] cursor-pointer'
                    }`}
                  >
                    <Play className="w-3 h-3 fill-current" />
                    {locked ? t.lockedLabel : t.playLabel}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
