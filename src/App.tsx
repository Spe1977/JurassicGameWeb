import { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Palette, Play, Volume2, VolumeX } from 'lucide-react';
import { DinoCustomizerModal } from './components/DinoCustomizerModal';
import { GameHud } from './components/GameHud';
import { AbilityIcon, JurassicTitleEmblem } from './components/JurassicIcons';
import { LanguageSwitchButton } from './components/LanguageSwitchButton';
import { StatusModal } from './components/StatusModal';
import { SwipeFeedbackOverlay } from './components/SwipeFeedbackOverlay';
import { ZoneMapModal } from './components/ZoneMapModal';
import { JurassicEngine } from './game/engine';
import {
  getLocalizedAbility,
  getLocalizedLevel,
  getLocalizedSpecies,
  getUiStrings,
  loadSavedLanguage,
  saveLanguageToStorage,
  toggleLanguage,
  type Language,
} from './game/i18n';
import { LEVELS } from './game/levels';
import {
  MAX_HP,
  mergeEndlessRun,
  mergeLevelCompletion,
  purchaseAbilityUpgrade,
  purchaseColorUnlock,
  purchaseSpeciesUnlock,
  sanitizeDinoConfig,
  sanitizeSaveProgress,
} from './game/rules';
import type {
  ActiveTouchDrag,
  DinoAbilityId,
  DinoColorId,
  DinoConfig,
  DinoSpecies,
  GameMode,
  GamePhase,
  HudSnapshot,
  RunSummary,
  SaveProgress,
  SwipeFeedbackEvent,
} from './game/types';

const STORAGE_KEY = 'giurassico3d_save_v1';

function loadSaveProgress(): SaveProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return sanitizeSaveProgress(null);
    }
    return sanitizeSaveProgress(JSON.parse(raw));
  } catch {
    return sanitizeSaveProgress(null);
  }
}

function saveProgressToStorage(progress: SaveProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore private browsing storage quota errors
  }
}

export default function App() {
  const [language, setLanguage] = useState<Language>(() => loadSavedLanguage());
  const [progress, setProgress] = useState<SaveProgress>(() => loadSaveProgress());
  const [selectedLevelIndex, setSelectedLevelIndex] = useState<number>(0);
  const [phase, setPhase] = useState<GamePhase>('title');
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [showZoneMap, setShowZoneMap] = useState(false);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [swipeFeedbacks, setSwipeFeedbacks] = useState<SwipeFeedbackEvent[]>([]);
  const [activeTouchDrag, setActiveTouchDrag] = useState<ActiveTouchDrag | null>(null);
  const feedbackTimersRef = useRef<number[]>([]);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    phase: 'title',
    levelIndex: 0,
    levelNumber: 1,
    levelName: getLocalizedLevel(0, language).name,
    hp: MAX_HP,
    maxHp: MAX_HP,
    score: 0,
    amberCount: 0,
    eggsCollected: 0,
    totalEggs: 3,
    distance: 0,
    levelLength: LEVELS[0].length,
    abilityId: progress.dinoConfig.abilityId,
    abilityCooldownRatio: 1,
    abilityCooldownRemaining: 0,
    abilityActive: false,
    speedBoosted: false,
    sliding: false,
    onShortcut: false,
    muted: false,
    elapsedTime: 0,
    telegraphWarning: null,
    routeBanner: null,
    closeCallBanner: null,
    comboCount: 0,
    comboMultiplier: 1,
    comboTimerRatio: 0,
    furyGauge: 0,
    furyActive: false,
    furyTimeRemaining: 0,
    alphaChaseActive: false,
    alphaThreatRatio: 0,
    alphaProgressRatio: 0,
    bossActive: false,
    bossName: '',
    bossTitle: '',
    bossHp: 0,
    bossMaxHp: 0,
    bossPhase: 1,
    bossTotalPhases: 1,
    bossTelegraph: null,
    bossDefeated: false,
    bossAccentHex: '#f59e0b',
    mode: 'campaign',
    endlessSector: 1,
    magnetTimer: 0,
    crystalShieldHits: 0,
    slowMoTimer: 0,
  }));

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<JurassicEngine | null>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const selectedLevelRef = useRef(selectedLevelIndex);
  selectedLevelRef.current = selectedLevelIndex;
  const languageRef = useRef(language);
  languageRef.current = language;
  const activeModeRef = useRef<GameMode>('campaign');

  // Sync HTML lang attribute, browser tab title, storage, and 3D engine whenever language toggles
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = getUiStrings(language).documentTitle;
    saveLanguageToStorage(language);
    engineRef.current?.setLanguage(language);
  }, [language]);

  const handleToggleLanguage = useCallback(() => {
    setLanguage((prev) => toggleLanguage(prev));
  }, []);

  // Mount Three.js engine once in dedicated isolated ref container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new JurassicEngine(
      container,
      progressRef.current.dinoConfig,
      selectedLevelRef.current,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onPhaseChange: (nextPhase) => {
          setPhase(nextPhase);
        },
        onGestureFeedback: (event) => {
          setSwipeFeedbacks((prev) => [...prev.slice(-5), event]);
          const timerId = window.setTimeout(() => {
            setSwipeFeedbacks((prev) => prev.filter((item) => item.id !== event.id));
            feedbackTimersRef.current = feedbackTimersRef.current.filter((id) => id !== timerId);
          }, 380);
          feedbackTimersRef.current.push(timerId);
        },
        onTouchDragChange: (drag) => {
          setActiveTouchDrag(drag);
        },
        onRunEnd: (rawSummary) => {
          if (rawSummary.mode === 'endless') {
            const { next } = mergeEndlessRun(
              progressRef.current,
              rawSummary.score,
              rawSummary.distanceReached,
              rawSummary.amberCount
            );
            progressRef.current = next;
            setProgress(next);
            saveProgressToStorage(next);

            setRunSummary({
              ...rawSummary,
              bestScore: next.endlessBestScore,
              endlessBestDistance: next.endlessBestDistance,
              unlockedNext: false,
            });
            return;
          }

          const {
            next,
            unlockedNext,
            starsEarned,
            starFlags,
            bossFirstKill,
            bossBonusAmber,
            bossUnlockedRewards,
          } = mergeLevelCompletion(
            progressRef.current,
            rawSummary.levelIndex,
            rawSummary.score,
            rawSummary.eggsCollected,
            rawSummary.victory,
            rawSummary.amberCount,
            rawSummary.damageTaken,
            rawSummary.maxCombo,
            rawSummary.bossDefeatedId
          );
          progressRef.current = next;
          setProgress(next);
          saveProgressToStorage(next);

          setRunSummary({
            ...rawSummary,
            bestScore: next.bestScores[rawSummary.levelIndex] ?? rawSummary.score,
            unlockedNext,
            starsEarned,
            starFlags,
            bossFirstKill,
            bossBonusAmber,
            bossUnlockedRewards,
          });
        },
      }
    );

    engine.setLanguage(languageRef.current);
    engine.updateAbilityLevels(progressRef.current.abilityLevels);
    engineRef.current = engine;

    // Support ?autostart=1 (and optional &zone=N&alphaChase=1 or &bossDuel=1) to jump directly into active gameplay
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const zoneParam = Number(params.get('zone') ?? '0');
      const safeZone = Number.isFinite(zoneParam)
        ? Math.max(0, Math.min(LEVELS.length - 1, Math.floor(zoneParam)))
        : 0;
      const startAtAlphaChase = params.get('alphaChase') === '1';
      const startAtBossDuel = params.get('bossDuel') === '1';
      selectedLevelRef.current = safeZone;
      setSelectedLevelIndex(safeZone);
      engine.startRun(safeZone, { startAtAlphaChase, startAtBossDuel });
    }

    return () => {
      for (const timerId of feedbackTimersRef.current) {
        window.clearTimeout(timerId);
      }
      feedbackTimersRef.current = [];
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartGame = useCallback((lvlIdx?: number) => {
    const target = typeof lvlIdx === 'number' ? lvlIdx : selectedLevelRef.current;
    activeModeRef.current = 'campaign';
    setSelectedLevelIndex(target);
    setShowCustomizer(false);
    setShowZoneMap(false);
    setRunSummary(null);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    engineRef.current?.startRun(target);
  }, []);

  const handleStartEndless = useCallback(() => {
    activeModeRef.current = 'endless';
    setShowCustomizer(false);
    setShowZoneMap(false);
    setRunSummary(null);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    engineRef.current?.startEndlessRun();
  }, []);

  const handleRestartActive = useCallback(() => {
    if (activeModeRef.current === 'endless') {
      handleStartEndless();
    } else {
      handleStartGame(selectedLevelRef.current);
    }
  }, [handleStartEndless, handleStartGame]);

  // Bind Enter / Space on Title screen to trigger Start handshake immediately
  useEffect(() => {
    const onTitleKey = (e: KeyboardEvent) => {
      if (phase !== 'title' || showCustomizer || showZoneMap) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        handleStartGame();
      }
    };
    window.addEventListener('keydown', onTitleKey);
    return () => window.removeEventListener('keydown', onTitleKey);
  }, [phase, showCustomizer, showZoneMap, handleStartGame]);

  const handleUpdateDino = useCallback((nextConfig: DinoConfig) => {
    const prev = progressRef.current;
    const clean = sanitizeDinoConfig(nextConfig);
    const validated: DinoConfig = {
      ...clean,
      species: prev.unlockedSpecies.includes(clean.species)
        ? clean.species
        : prev.dinoConfig.species,
      colorId: prev.unlockedColors.includes(clean.colorId)
        ? clean.colorId
        : prev.dinoConfig.colorId,
    };
    const updated: SaveProgress = { ...prev, dinoConfig: validated };
    progressRef.current = updated;
    setProgress(updated);
    saveProgressToStorage(updated);
    engineRef.current?.updateDinoConfig(validated, updated.abilityLevels);
  }, []);

  const handleUnlockSpecies = useCallback((species: DinoSpecies) => {
    const prev = progressRef.current;
    const { next, purchased } = purchaseSpeciesUnlock(prev, species);
    if (!purchased) return;
    progressRef.current = next;
    setProgress(next);
    saveProgressToStorage(next);
    engineRef.current?.updateDinoConfig(next.dinoConfig, next.abilityLevels);
  }, []);

  const handleUnlockColor = useCallback((colorId: DinoColorId) => {
    const prev = progressRef.current;
    const { next, purchased } = purchaseColorUnlock(prev, colorId);
    if (!purchased) return;
    progressRef.current = next;
    setProgress(next);
    saveProgressToStorage(next);
    engineRef.current?.updateDinoConfig(next.dinoConfig, next.abilityLevels);
  }, []);

  const handleUpgradeAbility = useCallback((abilityId: DinoAbilityId) => {
    const prev = progressRef.current;
    const { next, upgraded } = purchaseAbilityUpgrade(prev, abilityId);
    if (!upgraded) return;
    progressRef.current = next;
    setProgress(next);
    saveProgressToStorage(next);
    engineRef.current?.updateAbilityLevels(next.abilityLevels);
  }, []);

  const openCustomizer = useCallback(() => {
    activeModeRef.current = 'campaign';
    setRunSummary(null);
    setShowZoneMap(false);
    if (phase !== 'title') {
      engineRef.current?.setPhase('title');
    }
    setShowCustomizer(true);
    engineRef.current?.setCustomizerFocus(true);
  }, [phase]);

  const closeCustomizer = useCallback(() => {
    setShowCustomizer(false);
    engineRef.current?.setCustomizerFocus(false);
  }, []);

  // Close open title modals cleanly on Escape
  useEffect(() => {
    if (!showCustomizer && !showZoneMap) return;
    const onModalKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (showCustomizer) closeCustomizer();
        if (showZoneMap) setShowZoneMap(false);
      }
    };
    window.addEventListener('keydown', onModalKey);
    return () => window.removeEventListener('keydown', onModalKey);
  }, [showCustomizer, showZoneMap, closeCustomizer]);

  const t = getUiStrings(language);
  const currentLevel = LEVELS[selectedLevelIndex] ?? LEVELS[0];
  const locLevel = getLocalizedLevel(selectedLevelIndex, language);
  const locSpecies = getLocalizedSpecies(progress.dinoConfig.species, language);
  const locAbility = getLocalizedAbility(progress.dinoConfig.abilityId, language);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0e1912]">
      {/* Isolated WebGL Canvas Container — never re-renders on React HUD changes */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 w-full h-full touch-none select-none"
      />

      {/* Luminous Continuous Touch Drag Guide, Swipe Trails & Double-Tap Ability Ripple */}
      <SwipeFeedbackOverlay events={swipeFeedbacks} activeDrag={activeTouchDrag} />

      {/* TITLE SCREEN OVERLAY (left third calm negative space; right 60% showcases live 3D dinosaur & jungle) */}
      {phase === 'title' && !showCustomizer && !showZoneMap && (
        <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8 lg:p-10">
          {/* Top-right compact IT/EN Language switcher + Audio toggle */}
          <div className="flex justify-end items-center gap-2">
            <LanguageSwitchButton
              language={language}
              onToggle={handleToggleLanguage}
            />
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? t.audioUnmuteAria : t.audioMuteAria}
              className="pointer-events-auto w-11 h-11 rounded-xl bg-[#121f16]/90 hover:bg-[#1f3626] border-2 border-[#d99b38]/60 text-[#fef3c7] flex items-center justify-center shadow-lg transition-colors cursor-pointer"
            >
              {hud.muted ? (
                <VolumeX className="w-5 h-5 text-[#f87171]" />
              ) : (
                <Volume2 className="w-5 h-5" />
              )}
            </button>
          </div>

          {/* Left-aligned bespoke SVG Title Lockup + Primary CTA + 2 Secondary Actions */}
          <div className="max-w-[440px] flex flex-col items-start gap-4 my-auto">
            <JurassicTitleEmblem language={language} />

            {/* Compact active dinosaur + zone summary line */}
            <div className="inline-flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#121f16]/88 border border-[#d99b38]/45 text-xs text-[#e5efe5]">
              <AbilityIcon id={progress.dinoConfig.abilityId} className="w-5 h-5 shrink-0" />
              <span>
                <strong className="text-[#fef3c7]">{locSpecies.name}</strong> ·{' '}
                <span className="text-[#f5b82e] font-bold">{locAbility.name}</span> · {t.zoneWord}{' '}
                {currentLevel.number}: {locLevel.name}
              </span>
            </div>

            {/* Primary Start CTA */}
            <button
              type="button"
              data-start="true"
              onClick={() => handleStartGame(selectedLevelIndex)}
              className="pointer-events-auto w-full sm:w-auto min-w-[290px] px-7 py-3.5 rounded-2xl bg-[#d98a1c] hover:bg-[#eb9d2b] active:translate-y-0.5 text-[#141c12] font-display font-bold text-xl tracking-wide border-2 border-[#fde68a]/80 shadow-[0_12px_28px_rgba(0,0,0,0.55)] flex items-center justify-center gap-3 transition-colors cursor-pointer"
            >
              <Play className="w-6 h-6 fill-current" />
              {t.playZoneCta} {currentLevel.number}
            </button>

            {/* Two clean secondary menu actions (<= 3 menu actions total) */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openCustomizer}
                className="px-4 py-2.5 rounded-xl bg-[#142419]/92 hover:bg-[#203828] text-[#fef3c7] font-bold text-sm border-2 border-[#d99b38]/55 flex items-center gap-2 shadow-md transition-colors cursor-pointer"
              >
                <Palette className="w-4 h-4 text-[#f5b82e]" />
                {t.customizeDinoBtn}
              </button>

              <button
                type="button"
                onClick={() => setShowZoneMap(true)}
                className="px-4 py-2.5 rounded-xl bg-[#142419]/92 hover:bg-[#203828] text-[#fef3c7] font-bold text-sm border-2 border-[#d99b38]/55 flex items-center gap-2 shadow-md transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#f5b82e]" />
                {LEVELS.length} {t.zonesWord} ({progress.highestUnlockedLevel + 1}/{LEVELS.length})
              </button>
            </div>
          </div>

          {/* Single flat borderless control-hint line in bottom safe margin */}
          <p className="hidden sm:block text-xs sm:text-sm font-semibold text-[#f5f3e7]/95 hud-text-shadow tracking-wide">
            {t.desktopControlsHint}
          </p>
          <p className="sm:hidden text-xs font-semibold text-[#f5f3e7]/95 hud-text-shadow tracking-wide">
            {t.mobileControlsHint}
          </p>
        </div>
      )}

      {/* LIVE 3D DINOSAUR CUSTOMIZER */}
      {showCustomizer && (
        <DinoCustomizerModal
          language={language}
          progress={progress}
          onChange={handleUpdateDino}
          onUnlockSpecies={handleUnlockSpecies}
          onUnlockColor={handleUnlockColor}
          onUpgradeAbility={handleUpgradeAbility}
          onClose={closeCustomizer}
          onPlay={() => handleStartGame(selectedLevelIndex)}
        />
      )}

      {/* 15-ZONE MAP MODAL */}
      {showZoneMap && (
        <ZoneMapModal
          language={language}
          selectedLevelIndex={selectedLevelIndex}
          progress={progress}
          onStartLevel={(idx) => handleStartGame(idx)}
          onStartEndless={handleStartEndless}
          onClose={() => setShowZoneMap(false)}
        />
      )}

      {/* PLAYING HUD */}
      {phase === 'playing' && (
        <GameHud
          language={language}
          hud={hud}
          onToggleLanguage={handleToggleLanguage}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onTogglePause={() => engineRef.current?.togglePause()}
          onRestart={handleRestartActive}
          onTriggerJump={() => engineRef.current?.triggerJump()}
          onTriggerSlide={() => engineRef.current?.triggerSlide()}
          onTriggerAbility={() => engineRef.current?.triggerAbility()}
        />
      )}

      {/* PAUSE / VICTORY / GAME OVER MODAL */}
      <StatusModal
        language={language}
        phase={phase}
        mode={hud.mode}
        endlessSector={hud.endlessSector}
        summary={runSummary}
        levelIndex={selectedLevelIndex}
        levelNumber={currentLevel.number}
        onToggleLanguage={handleToggleLanguage}
        onResume={() => engineRef.current?.togglePause()}
        onRestart={handleRestartActive}
        onNextLevel={() => {
          const baseIdx = runSummary?.levelIndex ?? selectedLevelIndex;
          const nextIdx = Math.min(LEVELS.length - 1, baseIdx + 1);
          handleStartGame(nextIdx);
        }}
        onOpenCustomizer={openCustomizer}
        onGoTitle={() => {
          activeModeRef.current = 'campaign';
          setRunSummary(null);
          engineRef.current?.setPhase('title');
        }}
      />
    </main>
  );
}
