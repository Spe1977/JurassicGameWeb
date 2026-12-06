import { ArrowUpCircle, Check, Lock, X } from 'lucide-react';
import {
  getBossRequirementLabel,
  getLocalizedAbility,
  getLocalizedColorName,
  getLocalizedPattern,
  getLocalizedSpecies,
  getUiStrings,
  type Language,
} from '../game/i18n';
import {
  DINO_ABILITIES_LIST,
  DINO_COLORS_LIST,
  DINO_PATTERNS_LIST,
  DINO_SPECIES_LIST,
  LEVELS,
} from '../game/levels';
import {
  COLOR_UNLOCK_COSTS,
  MAX_ABILITY_LEVEL,
  SPECIES_UNLOCK_COSTS,
  canUnlockColor,
  canUnlockSpecies,
  getAbilityUpgradeCost,
  getEffectiveAbilityMeta,
} from '../game/rules';
import type {
  DinoAbilityId,
  DinoColorId,
  DinoConfig,
  DinoSpecies,
  SaveProgress,
} from '../game/types';
import { AbilityIcon, AmberGemIcon, GoldenEggIcon } from './JurassicIcons';

interface Props {
  language: Language;
  progress: SaveProgress;
  onChange: (next: DinoConfig) => void;
  onUnlockSpecies: (species: DinoSpecies) => void;
  onUnlockColor: (colorId: DinoColorId) => void;
  onUpgradeAbility: (abilityId: DinoAbilityId) => void;
  onClose: () => void;
  onPlay: () => void;
}

export function DinoCustomizerModal({
  language,
  progress,
  onChange,
  onUnlockSpecies,
  onUnlockColor,
  onUpgradeAbility,
  onClose,
  onPlay,
}: Props) {
  const t = getUiStrings(language);
  const config = progress.dinoConfig;

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-none flex items-center justify-start p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t.customizerAria}
    >
      {/* Left-docked opaque Jurassic panel leaves the right 60% clear to admire the live rotating 3D dinosaur! */}
      <div className="pointer-events-auto w-full max-w-[455px] max-h-[92vh] flex flex-col rounded-2xl bg-[#132117]/95 border-2 border-[#d99b38]/65 shadow-[0_22px_54px_rgba(0,0,0,0.75)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d99b38]/30 bg-[#1a2e20]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#fef3c7] tracking-wide">
              {t.customizerTitle}
            </h2>
            <p className="text-xs text-[#b7cfb8]">
              {t.customizerSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeCustomizerAria}
            className="w-9 h-9 rounded-lg bg-[#243d2c] hover:bg-[#30503a] text-[#fef3c7] flex items-center justify-center border border-[#d99b38]/35 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Spendable Amber Wallet & Total Golden Eggs Bar */}
        <div
          data-testid="customizer-wallet"
          className="px-5 py-2.5 bg-[#101c13] border-b border-[#d99b38]/25 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AmberGemIcon className="w-5 h-5" />
            <span className="text-xs uppercase tracking-wider font-bold text-[#a8c4ab]">
              {t.amberLabel}
            </span>
            <span className="font-display font-bold text-base text-[#fbbf24] tabular-nums">
              {progress.amberWallet}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <GoldenEggIcon className="w-5 h-5" />
            <span className="text-xs uppercase tracking-wider font-bold text-[#a8c4ab]">
              {t.totalEggsLabel}
            </span>
            <span className="font-display font-bold text-base text-[#fde047] tabular-nums">
              {progress.totalEggsCollected}/{LEVELS.length * 3}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto jurassic-scroll space-y-5">
          {/* 1. Species selector */}
          <section>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#f5b82e] mb-2">
              {t.sectionSpecies}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {DINO_SPECIES_LIST.map((sp) => {
                const locSp = getLocalizedSpecies(sp.id, language);
                const unlocked = progress.unlockedSpecies.includes(sp.id);
                const affordable = !unlocked && canUnlockSpecies(progress, sp.id);
                const cost = SPECIES_UNLOCK_COSTS[sp.id];
                const active = unlocked && config.species === sp.id;

                return (
                  <button
                    key={sp.id}
                    type="button"
                    disabled={!unlocked && !affordable}
                    onClick={() => {
                      if (unlocked) onChange({ ...config, species: sp.id });
                      else if (affordable) onUnlockSpecies(sp.id);
                    }}
                    className={`text-left p-2.5 rounded-xl border transition-colors ${
                      active
                        ? 'bg-[#2a4a33] border-[#f5b82e] text-[#fef3c7] cursor-pointer'
                        : unlocked
                          ? 'bg-[#192b1e] border-[#314f3a] text-[#cde0ce] hover:border-[#7ca181] cursor-pointer'
                          : affordable
                            ? 'bg-[#2b2a14] border-[#f59e0b] text-[#fef3c7] hover:bg-[#3a3619] cursor-pointer'
                            : 'bg-[#131f17] border-[#26382b] text-[#7a947d] opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display font-bold text-sm truncate">{locSp.name}</span>
                      {active ? (
                        <Check className="w-4 h-4 text-[#f5b82e] shrink-0" />
                      ) : !unlocked ? (
                        <Lock className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
                      ) : null}
                    </div>
                    {unlocked ? (
                      <div className="text-[11px] text-[#9ebda0] mt-0.5">{locSp.tagline}</div>
                    ) : (
                      <div className="text-[10px] font-extrabold mt-1 text-[#fbbf24]">
                        {cost.bossRequired ? (
                          getBossRequirementLabel(cost.bossRequired, language)
                        ) : (
                          <>
                            {affordable ? t.unlockPrefix : ''}
                            {cost.amber} {t.amberLabel}
                            {cost.eggs > 0 ? ` · ${cost.eggs} ${t.eggsWord}` : ''}
                          </>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Color Palette & Pattern */}
          <section>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#f5b82e] mb-2">
              {t.sectionColorPattern}
            </h3>
            <div className="grid grid-cols-2 gap-2 mb-3">
              {DINO_COLORS_LIST.map((c) => {
                const colorName = getLocalizedColorName(c.id, language);
                const unlocked = progress.unlockedColors.includes(c.id);
                const affordable = !unlocked && canUnlockColor(progress, c.id);
                const cost = COLOR_UNLOCK_COSTS[c.id];
                const active = unlocked && config.colorId === c.id;

                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!unlocked && !affordable}
                    onClick={() => {
                      if (unlocked) onChange({ ...config, colorId: c.id });
                      else if (affordable) onUnlockColor(c.id);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-[#2a4a33] border-[#f5b82e] text-[#fef3c7] cursor-pointer'
                        : unlocked
                          ? 'bg-[#192b1e] border-[#314f3a] text-[#cde0ce] hover:border-[#7ca181] cursor-pointer'
                          : affordable
                            ? 'bg-[#2b2a14] border-[#f59e0b] text-[#fef3c7] hover:bg-[#3a3619] cursor-pointer'
                            : 'bg-[#131f17] border-[#26382b] text-[#7a947d] opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full shrink-0 border-2 border-[#0e1912]"
                      style={{
                        background:
                          c.id === 'aurora' || c.id === 'starlight' || c.id === 'magmaCore'
                            ? `linear-gradient(135deg, ${c.primary}, ${c.secondary}, ${c.accent})`
                            : c.primary,
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold leading-tight truncate">
                          {colorName}
                        </span>
                        {!unlocked && <Lock className="w-3 h-3 text-[#f59e0b] shrink-0" />}
                      </div>
                      {!unlocked && (
                        <div className="text-[10px] font-bold text-[#fbbf24] leading-tight">
                          {cost.bossRequired
                            ? getBossRequirementLabel(cost.bossRequired, language)
                            : `${cost.amber}${t.amberShort}${cost.eggs > 0 ? ` · ${cost.eggs}${t.eggsShort}` : ''}`}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {DINO_PATTERNS_LIST.map((pat) => {
                const locPat = getLocalizedPattern(pat.id, language);
                const active = config.patternId === pat.id;
                return (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() => onChange({ ...config, patternId: pat.id })}
                    className={`px-2.5 py-2 rounded-xl border text-center text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2a4a33] border-[#f5b82e] text-[#fef3c7]'
                        : 'bg-[#192b1e] border-[#314f3a] text-[#cde0ce] hover:border-[#7ca181]'
                    }`}
                  >
                    {locPat.shortName}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Special Ability + Lv.1–3 Upgrades */}
          <section>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#f5b82e] mb-2">
              {t.sectionAbilityUpgrades}
            </h3>
            <div className="space-y-2">
              {DINO_ABILITIES_LIST.map((ab) => {
                const locAb = getLocalizedAbility(ab.id, language);
                const active = config.abilityId === ab.id;
                const lv = progress.abilityLevels[ab.id] ?? 1;
                const eff = getEffectiveAbilityMeta(ab.id, lv);
                const upgradeCost = getAbilityUpgradeCost(lv);
                const canUpgrade = upgradeCost !== null && progress.amberWallet >= upgradeCost;

                return (
                  <div
                    key={ab.id}
                    className={`rounded-xl border transition-colors ${
                      active
                        ? 'bg-[#2a4a33] border-[#f5b82e] text-[#fef3c7]'
                        : 'bg-[#192b1e] border-[#314f3a] text-[#cde0ce] hover:border-[#7ca181]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onChange({ ...config, abilityId: ab.id })}
                      className="w-full text-left p-2.5 flex items-start gap-3 cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-lg bg-[#101c13] border border-[#3a5c44] flex items-center justify-center shrink-0 mt-0.5">
                        <AbilityIcon id={ab.id} className="w-6 h-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm">
                            {locAb.name}{' '}
                            <span className="text-[#f5b82e] text-xs">
                              Lv.{lv}
                              {lv >= MAX_ABILITY_LEVEL ? ` ${t.maxBadge}` : ''}
                            </span>
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#b7d6ba] tabular-nums">
                            {eff.cooldown.toFixed(1)}s CD · {eff.duration.toFixed(1)}s
                          </span>
                        </div>
                        <p className="text-[11px] text-[#a9c4ab] mt-0.5 leading-snug">
                          {locAb.description}
                        </p>
                      </div>
                    </button>

                    {upgradeCost !== null && (
                      <div className="px-2.5 pb-2.5 flex justify-end">
                        <button
                          type="button"
                          disabled={!canUpgrade}
                          onClick={() => onUpgradeAbility(ab.id)}
                          className={`px-3 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 border transition-colors ${
                            canUpgrade
                              ? 'bg-[#d98a1c] hover:bg-[#eb9c28] text-[#141c12] border-[#fde68a]/70 cursor-pointer'
                              : 'bg-[#132117] text-[#7a947d] border-[#2d4433] cursor-not-allowed'
                          }`}
                        >
                          <ArrowUpCircle className="w-3.5 h-3.5" />
                          {t.upgradeToLevelBtn(lv + 1, upgradeCost)}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="px-5 py-3.5 border-t border-[#d99b38]/30 bg-[#1a2e20] flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-[#243d2c] hover:bg-[#31523c] text-[#e8f0e8] font-bold text-sm border border-[#4a6f55] transition-colors cursor-pointer"
          >
            {t.saveAndBackBtn}
          </button>
          <button
            type="button"
            onClick={onPlay}
            className="flex-1 py-2.5 rounded-xl bg-[#d98a1c] hover:bg-[#eb9c28] text-[#141c12] font-display font-bold text-base border-2 border-[#fde68a]/65 transition-colors cursor-pointer"
          >
            {t.runNowBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
