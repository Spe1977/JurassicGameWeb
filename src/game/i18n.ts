import {
  BOSS_ENCOUNTER_TEMPLATES,
  DINO_ABILITIES_LIST,
  DINO_COLORS_LIST,
  DINO_PATTERNS_LIST,
  DINO_SPECIES_LIST,
  LEVELS,
} from './levels';
import type {
  BossId,
  DinoAbilityId,
  DinoColorId,
  DinoPatternId,
  DinoSpecies,
} from './types';

export type Language = 'it' | 'en';

export const LANGUAGE_STORAGE_KEY = 'giurassico3d_lang_v1';

export function sanitizeLanguage(raw: unknown): Language {
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase();
    if (normalized === 'en' || normalized.startsWith('en-')) {
      return 'en';
    }
    if (normalized === 'it' || normalized.startsWith('it-')) {
      return 'it';
    }
  }
  return 'it';
}

export function toggleLanguage(lang: Language): Language {
  return lang === 'it' ? 'en' : 'it';
}

export function loadSavedLanguage(): Language {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored) {
      return sanitizeLanguage(stored);
    }
  } catch {
    // Ignore storage read restrictions in private browsing
  }
  return 'it';
}

export function saveLanguageToStorage(lang: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage write restrictions in private browsing
  }
}

export interface UiStrings {
  documentTitle: string;
  emblemTitle: string;
  emblemSubtitle: string;
  emblemAriaLabel: string;
  switchToOtherLangAria: string;
  switchToOtherLangTitle: string;
  audioMuteAria: string;
  audioUnmuteAria: string;
  audioTitle: string;
  zoneWord: string;
  zonesWord: string;
  playZoneCta: string;
  customizeDinoBtn: string;
  desktopControlsHint: string;
  mobileControlsHint: string;

  // HUD
  healthAria: (hp: number, maxHp: number) => string;
  endlessShort: string;
  furyLabel: string;
  scoreLabel: string;
  goldenEggsAria: (collected: number, total: number) => string;
  comboLabel: string;
  restartLevelAria: string;
  restartTitle: string;
  pauseAria: string;
  pauseTitle: string;
  bossPhaseLabel: (phase: number, total: number) => string;
  alphaChaseTitle: string;
  alphaEscapeLabel: (pct: number) => string;
  powerupMagnetLabel: (sec: string) => string;
  powerupShieldLabel: (hits: number) => string;
  powerupSlowMoLabel: (sec: string) => string;
  jumpAria: string;
  jumpKeyHint: string;
  jumpLabel: string;
  slideAria: string;
  slideKeyHint: string;
  slideLabel: string;
  abilityAria: (abilityName: string) => string;
  abilityActiveBadge: string;
  abilityReadyBadge: string;

  // Zone Map Modal
  zoneMapTitle: (count: number) => string;
  zoneMapSubtitle: (count: number) => string;
  closeZoneMapAria: string;
  bossesDefeatedTitle: string;
  endlessTitle: string;
  endlessBadge: string;
  endlessDesc: string;
  recordDistanceLabel: (meters: number) => string;
  recordScoreLabel: (score: number) => string;
  startEndlessBtn: string;
  bossBadgePrefix: string;
  bossNamePrefix: string;
  challengeStarsTitle: (stars: number) => string;
  goldenEggsTitle: (eggs: number) => string;
  lockedLabel: string;
  playLabel: string;

  // Dino Customizer Modal
  customizerAria: string;
  customizerTitle: string;
  customizerSubtitle: string;
  closeCustomizerAria: string;
  amberLabel: string;
  totalEggsLabel: string;
  sectionSpecies: string;
  sectionColorPattern: string;
  sectionAbilityUpgrades: string;
  unlockPrefix: string;
  eggsWord: string;
  amberShort: string;
  eggsShort: string;
  maxBadge: string;
  upgradeToLevelBtn: (nextLv: number, cost: number) => string;
  saveAndBackBtn: string;
  runNowBtn: string;

  // Status Modal
  pauseDialogAria: string;
  victoryDialogAria: string;
  gameoverDialogAria: string;
  endlessSectorHeader: (sector: number) => string;
  gamePausedHeading: string;
  endlessOverHeading: string;
  jurassicKingHeading: string;
  bossDefeatedHeading: string;
  zoneClearedHeading: string;
  fatalObstacleHeading: string;
  finalScoreLabel: string;
  recordPrefix: string;
  timeLabel: string;
  distanceLabel: string;
  flawlessLabel: string;
  hitsLabel: (count: number) => string;
  ofDistanceLabel: (length: number) => string;
  goldenEggsLabel: string;
  comboMaxSummary: (mult: number, count: number) => string;
  closeCallsSummary: (count: number) => string;
  furyCountSummary: (count: number) => string;
  threeStarChallengesTitle: string;
  bossBountyPrefix: string;
  unlockedPrefix: string;
  newZoneUnlockedBanner: (zoneNum: number) => string;
  resumeRunBtn: string;
  nextZoneBtn: (nextZone: number, totalZones: number) => string;
  replayEndlessBtn: string;
  replayZoneBtn: string;
  retryBtn: string;
  dinosaurBtn: string;
  menuBtn: string;

  // Dynamic Engine Banners & Warnings
  furyBanner: string;
  bossFuryHitBanner: string;
  elevatedShortcutBanner: string;
  abilityCounterBossBanner: string;
  shortcutBoostBanner: string;
  bouncePadBanner: string;
  warningGeyser: string;
  warningSnapPlant: string;
  warningEmberDrop: string;
  warningPterodactyl: string;
  closeCallBanner: (points: number) => string;
  alphaAlertBanner: string;
  alphaDeflectBanner: string;
  alphaEscapedBanner: string;
  bossIntroBanner: (bossName: string) => string;
  amberOrbLaunchedBanner: string;
  bossWaveDodgedBanner: string;
  bossPhaseBanner: (bossName: string, phase: number) => string;
  bossDefeatedBanner: (bossName: string) => string;
  sectorBanner: (sectorNum: number, biomeName: string) => string;
  rewardSkinPrefix: string;
  rewardSpeciesPrefix: string;
}

export const UI_STRINGS: Record<Language, UiStrings> = {
  it: {
    documentTitle: 'Giurassico 3D — Avventura nella Giungla',
    emblemTitle: 'GIURASSICO 3D',
    emblemSubtitle: 'AVVENTURA NELLA GIUNGLA',
    emblemAriaLabel: 'Giurassico 3D — Avventura nella Giungla',
    switchToOtherLangAria: 'Cambia lingua in Inglese (EN)',
    switchToOtherLangTitle: 'Passa a English (EN)',
    audioMuteAria: 'Silenzia audio (M)',
    audioUnmuteAria: 'Attiva audio (M)',
    audioTitle: 'Audio [M]',
    zoneWord: 'Zona',
    zonesWord: 'Zone',
    playZoneCta: 'Gioca — Zona',
    customizeDinoBtn: 'Personalizza Dinosauro',
    desktopControlsHint:
      '←/→ o Trascina Muovi · ↑ / W / Spazio Salta · ↓ / S Scivola · E / Doppio Clic Abilità · Esc Pausa',
    mobileControlsHint:
      'Trascina ←/→ Muovi · ↑ Salta · ↓ Scivola · Doppio Tocco Abilità',

    healthAria: (hp, maxHp) => `Salute: ${hp} su ${maxHp}`,
    endlessShort: 'Fuga Infinita',
    furyLabel: 'Furia',
    scoreLabel: 'Punti',
    goldenEggsAria: (collected, total) => `Uova dorate: ${collected} su ${total}`,
    comboLabel: 'Combo',
    restartLevelAria: 'Ricomincia livello (R)',
    restartTitle: 'Ricomincia [R]',
    pauseAria: 'Pausa (Esc o P)',
    pauseTitle: 'Pausa [Esc]',
    bossPhaseLabel: (phase, total) => `Fase ${phase}/${total}`,
    alphaChaseTitle: 'Inseguimento T-Rex Alfa',
    alphaEscapeLabel: (pct) => `Fuga ${pct}%`,
    powerupMagnetLabel: (sec) => `Calamita ${sec}s`,
    powerupShieldLabel: (hits) => `Scudo ×${hits}`,
    powerupSlowMoLabel: (sec) => `Slow-Mo ${sec}s`,
    jumpAria: 'Salta (Spazio, W o Freccia Su)',
    jumpKeyHint: '↑ / Spazio',
    jumpLabel: 'Salta',
    slideAria: 'Scivola (S o Freccia Giù)',
    slideKeyHint: '↓ / S',
    slideLabel: 'Scivola',
    abilityAria: (abilityName) => `Attiva ${abilityName} (E o Doppio Tocco)`,
    abilityActiveBadge: 'ATTIVA',
    abilityReadyBadge: 'PRONTO',

    zoneMapTitle: (count) => `Mappa delle ${count} Zone Giurassiche`,
    zoneMapSubtitle: (count) =>
      `Supera ${count} biomi unici e sconfiggi i 3 Boss alle Zone 5, 10 e 15`,
    closeZoneMapAria: 'Chiudi mappa livelli',
    bossesDefeatedTitle: 'Boss sconfitti',
    endlessTitle: 'Fuga Infinita (Endless)',
    endlessBadge: 'Biomi Procedurali',
    endlessDesc:
      'Corri senza fine tra settori sempre più veloci, Power-up Rari e inseguimenti del T-Rex Alfa.',
    recordDistanceLabel: (meters) => `Record Distanza: ${meters}m`,
    recordScoreLabel: (score) => `Record Punti: ${score}`,
    startEndlessBtn: 'Avvia Fuga Infinita',
    bossBadgePrefix: 'Stemma',
    bossNamePrefix: 'Boss',
    challengeStarsTitle: (stars) => `Stelle Sfida: ${stars}/3`,
    goldenEggsTitle: (eggs) => `Uova Dorate: ${eggs}/3`,
    lockedLabel: 'Bloccata',
    playLabel: 'Gioca',

    customizerAria: 'Personalizza il tuo Dinosauro',
    customizerTitle: 'Personalizza Dinosauro',
    customizerSubtitle: 'Sblocca specie, livree rare e potenzia le abilità',
    closeCustomizerAria: 'Chiudi personalizzazione',
    amberLabel: 'Ambra',
    totalEggsLabel: 'Uova Totali',
    sectionSpecies: '1. Specie Giurassica',
    sectionColorPattern: '2. Colorazione & Motivo',
    sectionAbilityUpgrades: '3. Abilità Speciale & Potenziamenti',
    unlockPrefix: 'Sblocca: ',
    eggsWord: 'Uova',
    amberShort: 'A',
    eggsShort: 'U',
    maxBadge: 'MAX',
    upgradeToLevelBtn: (nextLv, cost) => `Potenzia Lv.${nextLv} · ${cost} Ambra`,
    saveAndBackBtn: 'Salva & Torna',
    runNowBtn: 'Corri Ora!',

    pauseDialogAria: 'Gioco in Pausa',
    victoryDialogAria: 'Zona Completata',
    gameoverDialogAria: 'Corsa Terminata',
    endlessSectorHeader: (sector) => `Fuga Infinita · Settore ${sector}`,
    gamePausedHeading: 'Gioco in Pausa',
    endlessOverHeading: 'Fuga Infinita Terminata!',
    jurassicKingHeading: 'Re del Giurassico!',
    bossDefeatedHeading: 'Boss Sconfitto!',
    zoneClearedHeading: 'Zona Completata!',
    fatalObstacleHeading: 'Ostacolo Fatale!',
    finalScoreLabel: 'Punteggio',
    recordPrefix: 'Record',
    timeLabel: 'Tempo',
    distanceLabel: 'Distanza',
    flawlessLabel: 'Senza danni!',
    hitsLabel: (count) => (count === 1 ? '1 urto' : `${count} urti`),
    ofDistanceLabel: (length) => `su ${length}m`,
    goldenEggsLabel: 'Uova Dorate',
    comboMaxSummary: (mult, count) => `Combo Max ×${mult} (${count})`,
    closeCallsSummary: (count) => `Schivate ${count}`,
    furyCountSummary: (count) => `Furia ×${count}`,
    threeStarChallengesTitle: 'Sfide 3 Stelle',
    bossBountyPrefix: 'Taglia Boss',
    unlockedPrefix: 'Sbloccato',
    newZoneUnlockedBanner: (zoneNum) => `Nuova zona sbloccata: Zona ${zoneNum}!`,
    resumeRunBtn: 'Riprendi Corsa',
    nextZoneBtn: (nextZone, totalZones) => `Prossima Zona (${nextZone}/${totalZones})`,
    replayEndlessBtn: 'Rigioca Fuga Infinita',
    replayZoneBtn: 'Rigioca Zona',
    retryBtn: 'Riprova',
    dinosaurBtn: 'Dinosauro',
    menuBtn: 'Menu',

    furyBanner: 'FURIA GIURASSICA! ×2',
    bossFuryHitBanner: 'COLPO FURIA AL BOSS! -2 HP',
    elevatedShortcutBanner: 'Scorciatoia Sopraelevata!',
    abilityCounterBossBanner: 'Contrattacco Abilità al Boss!',
    shortcutBoostBanner: 'Turbo Scorciatoia! +40',
    bouncePadBanner: 'Balzo Elastico! +30',
    warningGeyser: 'Geyser in eruzione!',
    warningSnapPlant: 'Pianta carnivora!',
    warningEmberDrop: 'Lapilli in arrivo!',
    warningPterodactyl: 'Pterodattilo in picchiata! Scivola!',
    closeCallBanner: (points) => `Schivata al Millimetro! +${points}`,
    alphaAlertBanner: 'ALLERTA: T-Rex Alfa all’inseguimento!',
    alphaDeflectBanner: 'Morso Alfa Respinto!',
    alphaEscapedBanner: 'Fuga dal T-Rex Alfa! +250',
    bossIntroBanner: (bossName) => `BOSS: ${bossName}!`,
    amberOrbLaunchedBanner: 'Sfera d’Ambra Lanciata!',
    bossWaveDodgedBanner: 'Onda Boss Schivata! +35',
    bossPhaseBanner: (bossName, phase) => `${bossName} · FASE ${phase}!`,
    bossDefeatedBanner: (bossName) => `${bossName} SCONFITTO!`,
    sectorBanner: (sectorNum, biomeName) => `Settore ${sectorNum} · ${biomeName}`,
    rewardSkinPrefix: 'Livrea',
    rewardSpeciesPrefix: 'Nuova Specie',
  },
  en: {
    documentTitle: 'Jurassic 3D — Jungle Adventure',
    emblemTitle: 'JURASSIC 3D',
    emblemSubtitle: 'JUNGLE ADVENTURE',
    emblemAriaLabel: 'Jurassic 3D — Jungle Adventure',
    switchToOtherLangAria: 'Switch language to Italian (IT)',
    switchToOtherLangTitle: 'Switch to Italiano (IT)',
    audioMuteAria: 'Mute audio (M)',
    audioUnmuteAria: 'Unmute audio (M)',
    audioTitle: 'Audio [M]',
    zoneWord: 'Zone',
    zonesWord: 'Zones',
    playZoneCta: 'Play — Zone',
    customizeDinoBtn: 'Customize Dinosaur',
    desktopControlsHint:
      '←/→ or Drag Move · ↑ / W / Space Jump · ↓ / S Slide · E / Double Click Ability · Esc Pause',
    mobileControlsHint:
      'Drag ←/→ Move · ↑ Jump · ↓ Slide · Double Tap Ability',

    healthAria: (hp, maxHp) => `Health: ${hp} of ${maxHp}`,
    endlessShort: 'Endless Run',
    furyLabel: 'Fury',
    scoreLabel: 'Score',
    goldenEggsAria: (collected, total) => `Golden Eggs: ${collected} of ${total}`,
    comboLabel: 'Combo',
    restartLevelAria: 'Restart level (R)',
    restartTitle: 'Restart [R]',
    pauseAria: 'Pause (Esc or P)',
    pauseTitle: 'Pause [Esc]',
    bossPhaseLabel: (phase, total) => `Phase ${phase}/${total}`,
    alphaChaseTitle: 'Alpha T-Rex Chase',
    alphaEscapeLabel: (pct) => `Escape ${pct}%`,
    powerupMagnetLabel: (sec) => `Magnet ${sec}s`,
    powerupShieldLabel: (hits) => `Shield ×${hits}`,
    powerupSlowMoLabel: (sec) => `Slow-Mo ${sec}s`,
    jumpAria: 'Jump (Space, W or Up Arrow)',
    jumpKeyHint: '↑ / Space',
    jumpLabel: 'Jump',
    slideAria: 'Slide (S or Down Arrow)',
    slideKeyHint: '↓ / S',
    slideLabel: 'Slide',
    abilityAria: (abilityName) => `Activate ${abilityName} (E or Double Tap)`,
    abilityActiveBadge: 'ACTIVE',
    abilityReadyBadge: 'READY',

    zoneMapTitle: (count) => `Map of the ${count} Jurassic Zones`,
    zoneMapSubtitle: (count) =>
      `Conquer ${count} unique biomes and defeat the 3 Bosses at Zones 5, 10 & 15`,
    closeZoneMapAria: 'Close zone map',
    bossesDefeatedTitle: 'Bosses defeated',
    endlessTitle: 'Endless Escape',
    endlessBadge: 'Procedural Biomes',
    endlessDesc:
      'Run forever through faster sectors, Rare Power-ups, and Alpha T-Rex chases.',
    recordDistanceLabel: (meters) => `Best Distance: ${meters}m`,
    recordScoreLabel: (score) => `Best Score: ${score}`,
    startEndlessBtn: 'Start Endless Run',
    bossBadgePrefix: 'Crest',
    bossNamePrefix: 'Boss',
    challengeStarsTitle: (stars) => `Challenge Stars: ${stars}/3`,
    goldenEggsTitle: (eggs) => `Golden Eggs: ${eggs}/3`,
    lockedLabel: 'Locked',
    playLabel: 'Play',

    customizerAria: 'Customize your Dinosaur',
    customizerTitle: 'Customize Dinosaur',
    customizerSubtitle: 'Unlock species, rare skins, and upgrade abilities',
    closeCustomizerAria: 'Close customizer',
    amberLabel: 'Amber',
    totalEggsLabel: 'Total Eggs',
    sectionSpecies: '1. Jurassic Species',
    sectionColorPattern: '2. Color & Pattern',
    sectionAbilityUpgrades: '3. Special Ability & Upgrades',
    unlockPrefix: 'Unlock: ',
    eggsWord: 'Eggs',
    amberShort: 'A',
    eggsShort: 'E',
    maxBadge: 'MAX',
    upgradeToLevelBtn: (nextLv, cost) => `Upgrade Lv.${nextLv} · ${cost} Amber`,
    saveAndBackBtn: 'Save & Back',
    runNowBtn: 'Run Now!',

    pauseDialogAria: 'Game Paused',
    victoryDialogAria: 'Zone Completed',
    gameoverDialogAria: 'Run Ended',
    endlessSectorHeader: (sector) => `Endless Escape · Sector ${sector}`,
    gamePausedHeading: 'Game Paused',
    endlessOverHeading: 'Endless Run Over!',
    jurassicKingHeading: 'Jurassic King!',
    bossDefeatedHeading: 'Boss Defeated!',
    zoneClearedHeading: 'Zone Cleared!',
    fatalObstacleHeading: 'Fatal Obstacle!',
    finalScoreLabel: 'Score',
    recordPrefix: 'Best',
    timeLabel: 'Time',
    distanceLabel: 'Distance',
    flawlessLabel: 'No damage!',
    hitsLabel: (count) => (count === 1 ? '1 hit' : `${count} hits`),
    ofDistanceLabel: (length) => `of ${length}m`,
    goldenEggsLabel: 'Golden Eggs',
    comboMaxSummary: (mult, count) => `Max Combo ×${mult} (${count})`,
    closeCallsSummary: (count) => `Close Calls ${count}`,
    furyCountSummary: (count) => `Fury ×${count}`,
    threeStarChallengesTitle: '3-Star Challenges',
    bossBountyPrefix: 'Boss Bounty',
    unlockedPrefix: 'Unlocked',
    newZoneUnlockedBanner: (zoneNum) => `New zone unlocked: Zone ${zoneNum}!`,
    resumeRunBtn: 'Resume Run',
    nextZoneBtn: (nextZone, totalZones) => `Next Zone (${nextZone}/${totalZones})`,
    replayEndlessBtn: 'Replay Endless Run',
    replayZoneBtn: 'Replay Zone',
    retryBtn: 'Retry',
    dinosaurBtn: 'Dinosaur',
    menuBtn: 'Menu',

    furyBanner: 'JURASSIC FURY! ×2',
    bossFuryHitBanner: 'FURY STRIKE ON BOSS! -2 HP',
    elevatedShortcutBanner: 'Elevated Shortcut!',
    abilityCounterBossBanner: 'Ability Counter-Strike on Boss!',
    shortcutBoostBanner: 'Shortcut Turbo! +40',
    bouncePadBanner: 'Spring Bounce! +30',
    warningGeyser: 'Geyser erupting!',
    warningSnapPlant: 'Snap plant ahead!',
    warningEmberDrop: 'Falling embers!',
    warningPterodactyl: 'Swooping Pterodactyl! Slide!',
    closeCallBanner: (points) => `Close Call! +${points}`,
    alphaAlertBanner: 'ALERT: Alpha T-Rex in pursuit!',
    alphaDeflectBanner: 'Alpha Bite Deflected!',
    alphaEscapedBanner: 'Escaped the Alpha T-Rex! +250',
    bossIntroBanner: (bossName) => `BOSS: ${bossName}!`,
    amberOrbLaunchedBanner: 'Amber Orb Launched!',
    bossWaveDodgedBanner: 'Boss Wave Dodged! +35',
    bossPhaseBanner: (bossName, phase) => `${bossName} · PHASE ${phase}!`,
    bossDefeatedBanner: (bossName) => `${bossName} DEFEATED!`,
    sectorBanner: (sectorNum, biomeName) => `Sector ${sectorNum} · ${biomeName}`,
    rewardSkinPrefix: 'Skin',
    rewardSpeciesPrefix: 'New Species',
  },
};

const LEVEL_TRANSLATIONS_EN: Record<
  number,
  { name: string; subtitle: string; difficultyLabel: string }
> = {
  0: {
    name: 'Fern Clearing',
    subtitle: 'Sunlit trail among giant ferns and mossy logs',
    difficultyLabel: 'Explorer',
  },
  1: {
    name: 'Ancient Logs Trail',
    subtitle: 'Towering redwoods and low vines to slide under swiftly',
    difficultyLabel: 'Easy',
  },
  2: {
    name: 'Emerald Waterfalls',
    subtitle: 'Misty gorge with muddy crossings and smooth river stones',
    difficultyLabel: 'Moderate',
  },
  3: {
    name: 'Geyser Marsh',
    subtitle: 'Steaming wetlands and rhythmic bursts of hot vapor',
    difficultyLabel: 'Adventure',
  },
  4: {
    name: 'Amber Canyon',
    subtitle: 'Ochre sunset cliffs and rolling boulders down the gorge',
    difficultyLabel: 'Challenge',
  },
  5: {
    name: 'Giant Plant Forest',
    subtitle: 'Bioluminescent undergrowth with snapping carnivorous plants',
    difficultyLabel: 'Tough',
  },
  6: {
    name: 'Suspended Vine Bridge',
    subtitle: 'Windy highlands between Jurassic peaks and sudden rockslides',
    difficultyLabel: 'Expert',
  },
  7: {
    name: 'Crystal Caverns',
    subtitle: 'Prehistoric quartz gorge and shimmering barriers to smash',
    difficultyLabel: 'Veteran',
  },
  8: {
    name: 'Valley of Ash',
    subtitle: 'Volcanic slopes with scorching geysers and falling embers',
    difficultyLabel: 'Master',
  },
  9: {
    name: 'Jurassic King Crater',
    subtitle: 'The legendary peak: every wild hazard before the Amber Sanctuary',
    difficultyLabel: 'Legend',
  },
  10: {
    name: 'Cretaceous Glaciers',
    subtitle: 'Polar highlands, razor ice stalagmites, and boreal blizzards',
    difficultyLabel: 'Glacial',
  },
  11: {
    name: 'Stormbound Cliffs',
    subtitle: 'Rain-lashed sea cliffs and crashing waves beneath lightning skies',
    difficultyLabel: 'Tempest',
  },
  12: {
    name: 'Amber Temple Ruins',
    subtitle: 'Millennial pillars, stone gates, and ancient jungle mechanisms',
    difficultyLabel: 'Ancient',
  },
  13: {
    name: 'Fossil Abyss',
    subtitle: 'Deep canyon among titanic ribs and glowing prehistoric spores',
    difficultyLabel: 'Abyssal',
  },
  14: {
    name: 'Meteor Crater',
    subtitle: 'The final cosmic impact: challenge the Meteor Sovereign!',
    difficultyLabel: 'Supreme',
  },
};

const SPECIES_TRANSLATIONS_EN: Record<
  DinoSpecies,
  { name: string; tagline: string; accentDesc: string }
> = {
  raptor: {
    name: 'Velociraptor',
    tagline: 'Agile & Swift',
    accentDesc: 'Feathered crest and lightning stride',
  },
  triceratops: {
    name: 'Triceratops',
    tagline: 'Sturdy & Armored',
    accentDesc: 'Bony frill and three ivory horns',
  },
  stegosaurus: {
    name: 'Stegosaurus',
    tagline: 'Balanced & Spiked',
    accentDesc: 'Dorsal plates and thagomizer tail',
  },
  trex: {
    name: 'Tyrannosaurus',
    tagline: 'Mighty & Majestic',
    accentDesc: 'Massive jaws and thunderous stride',
  },
  spinosaurus: {
    name: 'Spinosaurus',
    tagline: 'Legendary & Sovereign',
    accentDesc: 'Cosmic dorsal sail and supreme stride',
  },
};

const COLOR_TRANSLATIONS_EN: Record<DinoColorId, string> = {
  emerald: 'Jungle Emerald',
  amber: 'Solar Amber',
  cobalt: 'Lagoon Cobalt',
  crimson: 'Volcano Crimson',
  obsidian: 'Gilded Obsidian',
  jade: 'Moss Jade',
  gold: 'Fossil Gold',
  aurora: 'Jurassic Aurora',
  bronzeArmor: 'Armored Bronze',
  magmaCore: 'Primordial Magma',
  starlight: 'Primordial Starlight',
};

const PATTERN_TRANSLATIONS_EN: Record<
  DinoPatternId,
  { name: string; shortName: string; desc: string }
> = {
  stripes: {
    name: 'Tiger Stripes',
    shortName: 'Stripes',
    desc: 'Camouflage bands along back and tail',
  },
  spots: {
    name: 'Jurassic Spots',
    shortName: 'Spots',
    desc: 'Natural forest predator markings',
  },
  crest: {
    name: 'Golden Crest',
    shortName: 'Crest',
    desc: 'Amber highlights along spines and scales',
  },
};

const ABILITY_TRANSLATIONS_EN: Record<
  DinoAbilityId,
  { name: string; shortRole: string; description: string }
> = {
  doubleJump: {
    name: 'Feathered Leap',
    shortRole: 'Double Jump + Glide',
    description: 'Press Space or E in mid-air for a second leap and controlled glide.',
  },
  charge: {
    name: 'Armored Charge',
    shortRole: 'Dash & Smash',
    description: 'Surge forward smashing logs, boulders, and crystal barriers.',
  },
  roar: {
    name: 'Seismic Roar',
    shortRole: 'Shockwave & Magnet',
    description: 'Shatter nearby obstacles, calm geysers, and pull amber gems.',
  },
  shield: {
    name: 'Amber Shield',
    shortRole: 'Protective Barrier',
    description: 'Wraps your dinosaur in an amber shell that absorbs impacts.',
  },
};

const BOSS_TRANSLATIONS_EN: Record<
  BossId,
  { name: string; title: string; badgeLabel: string }
> = {
  ankyloCanyon: {
    name: 'Stonebreaker Ankylosaurus',
    title: 'Canyon Boss · Act I',
    badgeLabel: 'Canyon Boss',
  },
  carnoMagma: {
    name: 'Magma Fury Carnotaurus',
    title: 'Caldera Boss · Act II',
    badgeLabel: 'Caldera Boss',
  },
  spinoMeteor: {
    name: 'Meteor Sovereign Spinosaurus',
    title: 'Final Super Boss · Act III',
    badgeLabel: 'Super Boss',
  },
};

const BOSS_REQUIREMENT_LABELS_BY_LANG: Record<Language, Record<BossId, string>> = {
  it: {
    ankyloCanyon: 'Batti Boss Zona 5',
    carnoMagma: 'Batti Boss Zona 10',
    spinoMeteor: 'Batti Super Boss Z15',
  },
  en: {
    ankyloCanyon: 'Defeat Zone 5 Boss',
    carnoMagma: 'Defeat Zone 10 Boss',
    spinoMeteor: 'Defeat Z15 Super Boss',
  },
};

const ZONE_STAR_LABELS_BY_LANG: Record<Language, [string, string, string]> = {
  it: ['Zona Completata', '3/3 Uova Dorate', 'Senza Danni o Combo 10+'],
  en: ['Zone Cleared', '3/3 Golden Eggs', 'No Damage or 10+ Combo'],
};

const BOSS_TELEGRAPH_MAP_EN: Record<string, string> = {
  'Onda Sismica · SALTA!': 'Seismic Wave · JUMP!',
  'Frana del Canyon · Schiva i massi!': 'Canyon Rockslide · Dodge the boulders!',
  'Onda di Brace · SALTA!': 'Ember Wave · JUMP!',
  'Carica Cornuta · Spostati di lato!': 'Horned Charge · Dodge sideways!',
  'Solchi Magmatici · Corsie sicure!': 'Magma Fissures · Take safe lanes!',
  'Urto Cosmico · SALTA!': 'Cosmic Shockwave · JUMP!',
  'Spazzata della Vela · SCIVOLA!': 'Sail Sweep · SLIDE!',
  'Pioggia di Meteore · Cerca la sfera!': 'Meteor Rain · Grab the orb!',
};

const POWERUP_LABEL_MAP_EN: Record<string, string> = {
  'Calamita Ambra! 8s': 'Amber Magnet! 8s',
  'Scudo Cristallino!': 'Crystal Shield!',
  'Rallentatore Temporale!': 'Time Slow-Mo!',
  "Cuore d'Ambra! +1 ♥": 'Amber Heart! +1 ♥',
  "Cuore d'Ambra! +150": 'Amber Heart! +150',
};

export function getUiStrings(lang: Language): UiStrings {
  return UI_STRINGS[lang];
}

export function getLocalizedLevel(
  levelIndex: number,
  lang: Language,
): { name: string; subtitle: string; difficultyLabel: string } {
  const safeIdx = Math.max(0, Math.min(LEVELS.length - 1, Math.floor(levelIndex)));
  const base = LEVELS[safeIdx] ?? LEVELS[0];
  if (lang === 'en') {
    return LEVEL_TRANSLATIONS_EN[safeIdx] ?? {
      name: base.name,
      subtitle: base.subtitle,
      difficultyLabel: base.difficultyLabel,
    };
  }
  return {
    name: base.name,
    subtitle: base.subtitle,
    difficultyLabel: base.difficultyLabel,
  };
}

export function getLocalizedSpecies(
  speciesId: DinoSpecies,
  lang: Language,
): { name: string; tagline: string; accentDesc: string } {
  const base = DINO_SPECIES_LIST.find((s) => s.id === speciesId) ?? DINO_SPECIES_LIST[0];
  if (lang === 'en') {
    return SPECIES_TRANSLATIONS_EN[speciesId] ?? {
      name: base.name,
      tagline: base.tagline,
      accentDesc: base.accentDesc,
    };
  }
  return {
    name: base.name,
    tagline: base.tagline,
    accentDesc: base.accentDesc,
  };
}

export function getLocalizedColorName(colorId: DinoColorId, lang: Language): string {
  const base = DINO_COLORS_LIST.find((c) => c.id === colorId) ?? DINO_COLORS_LIST[0];
  if (lang === 'en') {
    return COLOR_TRANSLATIONS_EN[colorId] ?? base.name;
  }
  return base.name;
}

export function getLocalizedPattern(
  patternId: DinoPatternId,
  lang: Language,
): { name: string; shortName: string; desc: string } {
  const base = DINO_PATTERNS_LIST.find((p) => p.id === patternId) ?? DINO_PATTERNS_LIST[0];
  if (lang === 'en') {
    return PATTERN_TRANSLATIONS_EN[patternId] ?? {
      name: base.name,
      shortName: base.name.split(' ')[0],
      desc: base.desc,
    };
  }
  return {
    name: base.name,
    shortName: base.name.split(' ')[0],
    desc: base.desc,
  };
}

export function getLocalizedAbility(
  abilityId: DinoAbilityId,
  lang: Language,
): { name: string; shortRole: string; description: string } {
  const base = DINO_ABILITIES_LIST.find((a) => a.id === abilityId) ?? DINO_ABILITIES_LIST[0];
  if (lang === 'en') {
    return ABILITY_TRANSLATIONS_EN[abilityId] ?? {
      name: base.name,
      shortRole: base.shortRole,
      description: base.description,
    };
  }
  return {
    name: base.name,
    shortRole: base.shortRole,
    description: base.description,
  };
}

export function getLocalizedBoss(
  bossId: BossId,
  lang: Language,
): { name: string; title: string; badgeLabel: string } {
  const base = BOSS_ENCOUNTER_TEMPLATES[bossId];
  if (lang === 'en') {
    return BOSS_TRANSLATIONS_EN[bossId] ?? {
      name: base.name,
      title: base.title,
      badgeLabel: base.badgeLabel,
    };
  }
  return {
    name: base.name,
    title: base.title,
    badgeLabel: base.badgeLabel,
  };
}

export function getBossRequirementLabel(bossId: BossId, lang: Language): string {
  return BOSS_REQUIREMENT_LABELS_BY_LANG[lang][bossId];
}

export function getZoneStarLabels(lang: Language): [string, string, string] {
  return ZONE_STAR_LABELS_BY_LANG[lang];
}

export function translateBossTelegraph(label: string | null, lang: Language): string | null {
  if (!label || lang === 'it') return label;
  return BOSS_TELEGRAPH_MAP_EN[label] ?? label;
}

export function translatePowerupLabel(label: string, lang: Language): string {
  if (lang === 'it') return label;
  return POWERUP_LABEL_MAP_EN[label] ?? label;
}

export function localizeBossRewardTag(rawTag: string, lang: Language): string {
  if (lang === 'it') return rawTag;
  if (rawTag.startsWith('Livrea: ')) {
    const itName = rawTag.slice('Livrea: '.length);
    const col = DINO_COLORS_LIST.find((c) => c.name === itName);
    const enName = col ? getLocalizedColorName(col.id, 'en') : itName;
    return `${UI_STRINGS.en.rewardSkinPrefix}: ${enName}`;
  }
  if (rawTag.startsWith('Nuova Specie: ')) {
    const itName = rawTag.slice('Nuova Specie: '.length);
    const sp = DINO_SPECIES_LIST.find((s) => s.name === itName);
    const enName = sp ? getLocalizedSpecies(sp.id, 'en').name : itName;
    return `${UI_STRINGS.en.rewardSpeciesPrefix}: ${enName}`;
  }
  return rawTag;
}
