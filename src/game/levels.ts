import type {
  BossEncounterConfig,
  BossId,
  DinoAbilityMeta,
  DinoColorMeta,
  DinoConfig,
  DinoPatternMeta,
  DinoSpeciesMeta,
  ElevatedPathInstance,
  FeaturePadInstance,
  LevelDefinition,
  LevelLayout,
  ObstacleInstance,
  ObstacleKind,
  PickupInstance,
  PowerupKind,
} from './types';

export const TRAIL_HALF_WIDTH = 8.2; // Expansive 16.4m wide 5-lane jungle trail!
export const SAFE_START_DISTANCE = 26; // Guarantees player survives initial seconds without input
export const ENDLESS_CHUNK_LENGTH = 180; // Seamless 180m escalating Endless Mode sectors!

const RARE_POWERUP_ROTATION: PowerupKind[] = [
  'powerupMagnet',
  'powerupShield',
  'powerupSlowMo',
  'powerupHeart',
];

export const DINO_SPECIES_LIST: DinoSpeciesMeta[] = [
  {
    id: 'raptor',
    name: 'Velociraptor',
    tagline: 'Agile & Scattante',
    speedBonus: 1.07,
    jumpBonus: 1.05,
    accentDesc: 'Cresta piumata e passo rapido',
  },
  {
    id: 'triceratops',
    name: 'Triceratopo',
    tagline: 'Robusto & Corazzato',
    speedBonus: 0.97,
    jumpBonus: 0.98,
    accentDesc: 'Collare osseo e tre corna d’avorio',
  },
  {
    id: 'stegosaurus',
    name: 'Stegosauro',
    tagline: 'Equilibrato & Spinoso',
    speedBonus: 1.0,
    jumpBonus: 1.02,
    accentDesc: 'Placche dorsali e coda chiodata',
  },
  {
    id: 'trex',
    name: 'Tirannosauro',
    tagline: 'Potente & Maestoso',
    speedBonus: 1.03,
    jumpBonus: 1.0,
    accentDesc: 'Fauci imponenti e falcata possente',
  },
  {
    id: 'spinosaurus',
    name: 'Spinosauro',
    tagline: 'Leggendario & Sovrano',
    speedBonus: 1.08,
    jumpBonus: 1.06,
    accentDesc: 'Vela dorsale cosmica e passo supremo',
  },
];

export const DINO_COLORS_LIST: DinoColorMeta[] = [
  {
    id: 'emerald',
    name: 'Smeraldo Giungla',
    primary: '#2d8a4e',
    secondary: '#1d5e35',
    belly: '#cde4a8',
    accent: '#f4b942',
  },
  {
    id: 'amber',
    name: 'Ambra Solare',
    primary: '#d97724',
    secondary: '#964711',
    belly: '#f7dfa8',
    accent: '#ffe066',
  },
  {
    id: 'cobalt',
    name: 'Cobalto Laguna',
    primary: '#247ba0',
    secondary: '#154d6b',
    belly: '#bae4ee',
    accent: '#5ce1e6',
  },
  {
    id: 'crimson',
    name: 'Scarlatto Vulcano',
    primary: '#c43b31',
    secondary: '#7d1f1a',
    belly: '#f4c7a9',
    accent: '#ff9f1c',
  },
  {
    id: 'obsidian',
    name: 'Ossidiana Dorata',
    primary: '#353d47',
    secondary: '#1e232a',
    belly: '#b5bdc7',
    accent: '#eab308',
  },
  {
    id: 'jade',
    name: 'Giada Muschio',
    primary: '#3f9b84',
    secondary: '#236657',
    belly: '#d9efe3',
    accent: '#a3e635',
  },
  {
    id: 'gold',
    name: 'Oro Fossile',
    primary: '#d4a017',
    secondary: '#8a5d0b',
    belly: '#fef3c7',
    accent: '#fde047',
  },
  {
    id: 'aurora',
    name: 'Aurora Giurassica',
    primary: '#14b8a6',
    secondary: '#4338ca',
    belly: '#ccfbf1',
    accent: '#f472b6',
  },
  {
    id: 'bronzeArmor',
    name: 'Bronzo Corazzato',
    primary: '#9a5b25',
    secondary: '#4a2810',
    belly: '#e7cba0',
    accent: '#fbbf24',
  },
  {
    id: 'magmaCore',
    name: 'Magma Primordiale',
    primary: '#261c1d',
    secondary: '#120d0e',
    belly: '#7f1d1d',
    accent: '#ff6b1a',
  },
  {
    id: 'starlight',
    name: 'Stella Primordiale',
    primary: '#312e81',
    secondary: '#17153b',
    belly: '#c4b5fd',
    accent: '#fde047',
  },
];

export const BOSS_ENCOUNTER_TEMPLATES: Record<BossId, Omit<BossEncounterConfig, 'startZ'>> = {
  ankyloCanyon: {
    bossId: 'ankyloCanyon',
    name: 'Ankylosauro Spaccapietra',
    title: 'Boss del Canyon · Atto I',
    maxHp: 4,
    phases: 2,
    rewardAmber: 180,
    rewardColorId: 'bronzeArmor',
    badgeLabel: 'Boss Canyon',
    accentHex: '#f59e0b',
  },
  carnoMagma: {
    bossId: 'carnoMagma',
    name: 'Carnotauro Furia Magmatica',
    title: 'Boss della Caldera · Atto II',
    maxHp: 6,
    phases: 2,
    rewardAmber: 320,
    rewardColorId: 'magmaCore',
    badgeLabel: 'Boss Caldera',
    accentHex: '#f97316',
  },
  spinoMeteor: {
    bossId: 'spinoMeteor',
    name: 'Spinosauro Sovrano della Meteora',
    title: 'Super Boss Finale · Atto III',
    maxHp: 9,
    phases: 3,
    rewardAmber: 600,
    rewardColorId: 'starlight',
    rewardSpeciesId: 'spinosaurus',
    badgeLabel: 'Super Boss',
    accentHex: '#a855f7',
  },
};

export const DINO_PATTERNS_LIST: DinoPatternMeta[] = [
  {
    id: 'stripes',
    name: 'Strisce Tigrate',
    desc: 'Bande mimetiche lungo dorso e coda',
  },
  {
    id: 'spots',
    name: 'Macchie Giurassiche',
    desc: 'Chiazze naturali da predatore della foresta',
  },
  {
    id: 'crest',
    name: 'Cresta Dorata',
    desc: 'Riflessi ambrati lungo spine e squame',
  },
];

export const DINO_ABILITIES_LIST: DinoAbilityMeta[] = [
  {
    id: 'doubleJump',
    name: 'Salto Piumato',
    shortRole: 'Doppio Salto + Planata',
    description: 'Premi Spazio o E in volo per un secondo balzo e una planata controllata.',
    cooldown: 3.5,
    duration: 1.4,
    accentHex: '#38bdf8',
  },
  {
    id: 'charge',
    name: 'Carica Corazzata',
    shortRole: 'Scatto & Sfondamento',
    description: 'Scatta in avanti frantumando tronchi, massi e barriere di cristallo.',
    cooldown: 5.5,
    duration: 1.6,
    accentHex: '#f59e0b',
  },
  {
    id: 'roar',
    name: 'Ruggito Sismico',
    shortRole: 'Onda d’Urto & Calamita',
    description: 'Frantuma gli ostacoli vicini, calma i geyser e attira le ambre.',
    cooldown: 6.5,
    duration: 2.2,
    accentHex: '#ef4444',
  },
  {
    id: 'shield',
    name: 'Scudo d’Ambra',
    shortRole: 'Barriera Protettiva',
    description: 'Avvolge il dinosauro in un guscio d’ambra che assorbe gli urti.',
    cooldown: 7.0,
    duration: 3.4,
    accentHex: '#eab308',
  },
];

export const DEFAULT_DINO_CONFIG: DinoConfig = {
  species: 'raptor',
  colorId: 'emerald',
  patternId: 'stripes',
  abilityId: 'doubleJump',
};

export const LEVELS: LevelDefinition[] = [
  {
    index: 0,
    number: 1,
    name: 'Radura delle Felci',
    subtitle: 'Sentiero soleggiato tra felci giganti e tronchi muschiosi',
    difficultyLabel: 'Esploratore',
    length: 420,
    baseSpeed: 13.8,
    obstacleSpacing: 19.5,
    allowedObstacles: ['log', 'boulder'],
    ambientProfile: 'sunlitJungle',
    landmarkStyle: 'totem',
    palette: {
      skyTop: '#4aa8d8',
      skyBottom: '#c9e8c5',
      fogColor: '#b7ddb6',
      fogNear: 28,
      fogFar: 112,
      groundColor: '#3f6e33',
      pathColor: '#9c7d54',
      cliffColor: '#5a6354',
      foliagePrimary: '#2f7a39',
      foliageSecondary: '#589c3b',
      sunColor: '#fff1c9',
      sunIntensity: 2.1,
      hemiSky: '#a8e0ff',
      hemiGround: '#4b5a34',
      hemiIntensity: 1.05,
      accentEmissive: '#f5b82e',
      waterColor: '#36a8b8',
    },
  },
  {
    index: 1,
    number: 2,
    name: 'Sentiero dei Tronchi Antichi',
    subtitle: 'Sequoie secolari e liane basse dove scivolare agili',
    difficultyLabel: 'Facile',
    length: 465,
    baseSpeed: 14.6,
    obstacleSpacing: 18.2,
    allowedObstacles: ['log', 'boulder', 'vineArch'],
    ambientProfile: 'deepForest',
    landmarkStyle: 'arch',
    palette: {
      skyTop: '#3f8c7a',
      skyBottom: '#c7dfac',
      fogColor: '#aec999',
      fogNear: 26,
      fogFar: 108,
      groundColor: '#355c2b',
      pathColor: '#876846',
      cliffColor: '#524b3f',
      foliagePrimary: '#245e31',
      foliageSecondary: '#4c8532',
      sunColor: '#ffe8b0',
      sunIntensity: 1.95,
      hemiSky: '#9fd8cc',
      hemiGround: '#3e4d29',
      hemiIntensity: 0.98,
      accentEmissive: '#e8b931',
      waterColor: '#2d8f9c',
    },
  },
  {
    index: 2,
    number: 3,
    name: 'Cascate di Smeraldo',
    subtitle: 'Gola nebbiosa con guadi fangosi e rocce levigate',
    difficultyLabel: 'Moderato',
    length: 510,
    baseSpeed: 15.4,
    obstacleSpacing: 17.2,
    allowedObstacles: ['log', 'boulder', 'vineArch', 'mudPool', 'pterodactyl'],
    ambientProfile: 'waterfallGorge',
    landmarkStyle: 'waterfall',
    palette: {
      skyTop: '#2e8eb8',
      skyBottom: '#b8e8df',
      fogColor: '#a6dcd5',
      fogNear: 25,
      fogFar: 105,
      groundColor: '#2e6b52',
      pathColor: '#7a755e',
      cliffColor: '#4d6166',
      foliagePrimary: '#1f7056',
      foliageSecondary: '#3b996d',
      sunColor: '#e8f9ff',
      sunIntensity: 1.95,
      hemiSky: '#a4e8f5',
      hemiGround: '#2f4e45',
      hemiIntensity: 1.1,
      accentEmissive: '#38d9c0',
      waterColor: '#26b6c9',
    },
  },
  {
    index: 3,
    number: 4,
    name: 'Palude dei Geyser',
    subtitle: 'Acquitrini fumanti e getti di vapore a ritmo scandito',
    difficultyLabel: 'Avventura',
    length: 555,
    baseSpeed: 16.1,
    obstacleSpacing: 16.4,
    allowedObstacles: ['log', 'mudPool', 'geyser', 'vineArch'],
    ambientProfile: 'swampGeysers',
    landmarkStyle: 'totem',
    palette: {
      skyTop: '#3b6b68',
      skyBottom: '#a7c9b6',
      fogColor: '#91b6a5',
      fogNear: 22,
      fogFar: 98,
      groundColor: '#36543d',
      pathColor: '#6b6550',
      cliffColor: '#48524a',
      foliagePrimary: '#2b593c',
      foliageSecondary: '#557d42',
      sunColor: '#d9f0d8',
      sunIntensity: 1.75,
      hemiSky: '#9bc4bc',
      hemiGround: '#323f2e',
      hemiIntensity: 0.95,
      accentEmissive: '#7ee8c8',
      waterColor: '#3c7a72',
    },
  },
  {
    index: 4,
    number: 5,
    name: 'Canyon d’Ambra',
    subtitle: 'Pareti ocra al tramonto e massi rotolanti lungo la gola',
    difficultyLabel: 'Sfida',
    length: 605,
    baseSpeed: 16.9,
    obstacleSpacing: 15.6,
    allowedObstacles: ['boulder', 'rollingBoulder', 'log', 'crystalBarrier', 'pterodactyl'],
    ambientProfile: 'sunsetCanyon',
    landmarkStyle: 'arch',
    bossId: 'ankyloCanyon',
    palette: {
      skyTop: '#c45b2c',
      skyBottom: '#f2c17d',
      fogColor: '#e3ad6d',
      fogNear: 26,
      fogFar: 108,
      groundColor: '#8f5a32',
      pathColor: '#ba844c',
      cliffColor: '#8c4427',
      foliagePrimary: '#6a782c',
      foliageSecondary: '#9c8b30',
      sunColor: '#ffd28a',
      sunIntensity: 2.25,
      hemiSky: '#f7c98f',
      hemiGround: '#5c3721',
      hemiIntensity: 1.0,
      accentEmissive: '#ffaa2b',
      waterColor: '#c97b38',
    },
  },
  {
    index: 5,
    number: 6,
    name: 'Foresta delle Piante Giganti',
    subtitle: 'Sottobosco bioluminescente con piante carnivore scattanti',
    difficultyLabel: 'Impegnativo',
    length: 650,
    baseSpeed: 17.6,
    obstacleSpacing: 14.9,
    allowedObstacles: ['snapPlant', 'vineArch', 'mudPool', 'log', 'geyser'],
    ambientProfile: 'glowingForest',
    landmarkStyle: 'totem',
    palette: {
      skyTop: '#1d3354',
      skyBottom: '#4b7b7d',
      fogColor: '#3a6269',
      fogNear: 22,
      fogFar: 96,
      groundColor: '#234a3f',
      pathColor: '#506154',
      cliffColor: '#2c3d4a',
      foliagePrimary: '#1a5c4f',
      foliageSecondary: '#2c9678',
      sunColor: '#a6e4ff',
      sunIntensity: 1.7,
      hemiSky: '#6ec9c2',
      hemiGround: '#1b302b',
      hemiIntensity: 1.05,
      accentEmissive: '#4df7b8',
      waterColor: '#22878c',
    },
  },
  {
    index: 6,
    number: 7,
    name: 'Ponte delle Liane Sospese',
    subtitle: 'Altipiani ventosi tra cime giurassiche e frane improvvise',
    difficultyLabel: 'Esperto',
    length: 700,
    baseSpeed: 18.3,
    obstacleSpacing: 14.3,
    allowedObstacles: ['vineArch', 'rollingBoulder', 'log', 'snapPlant', 'boulder', 'pterodactyl'],
    ambientProfile: 'canopyBridge',
    landmarkStyle: 'waterfall',
    palette: {
      skyTop: '#366f9e',
      skyBottom: '#d9e6c3',
      fogColor: '#c0d4b8',
      fogNear: 26,
      fogFar: 112,
      groundColor: '#456e3a',
      pathColor: '#8c6f48',
      cliffColor: '#5c6659',
      foliagePrimary: '#286b3a',
      foliageSecondary: '#659e40',
      sunColor: '#fff5d1',
      sunIntensity: 2.1,
      hemiSky: '#b0d9f0',
      hemiGround: '#3d4f32',
      hemiIntensity: 1.05,
      accentEmissive: '#f7d147',
      waterColor: '#419eb3',
    },
  },
  {
    index: 7,
    number: 8,
    name: 'Grotte dei Cristalli',
    subtitle: 'Gola di quarzi preistorici e barriere scintillanti da infrangere',
    difficultyLabel: 'Veterano',
    length: 745,
    baseSpeed: 19.0,
    obstacleSpacing: 13.8,
    allowedObstacles: ['crystalBarrier', 'geyser', 'rollingBoulder', 'vineArch', 'boulder'],
    ambientProfile: 'crystalCavern',
    landmarkStyle: 'crystals',
    palette: {
      skyTop: '#2a2252',
      skyBottom: '#65508f',
      fogColor: '#4e3f73',
      fogNear: 22,
      fogFar: 95,
      groundColor: '#373152',
      pathColor: '#675e80',
      cliffColor: '#3b3359',
      foliagePrimary: '#36647a',
      foliageSecondary: '#5493a8',
      sunColor: '#d9c9ff',
      sunIntensity: 1.85,
      hemiSky: '#9888e8',
      hemiGround: '#29223d',
      hemiIntensity: 1.05,
      accentEmissive: '#c084fc',
      waterColor: '#5a63c4',
    },
  },
  {
    index: 8,
    number: 9,
    name: 'Valle della Cenere',
    subtitle: 'Pendii vulcanici con geyser roventi e pioggia di lapilli',
    difficultyLabel: 'Maestro',
    length: 795,
    baseSpeed: 19.7,
    obstacleSpacing: 13.2,
    allowedObstacles: ['emberDrop', 'geyser', 'rollingBoulder', 'crystalBarrier', 'snapPlant', 'pterodactyl'],
    ambientProfile: 'volcanicAsh',
    landmarkStyle: 'volcano',
    palette: {
      skyTop: '#4a2323',
      skyBottom: '#b8532c',
      fogColor: '#914228',
      fogNear: 22,
      fogFar: 96,
      groundColor: '#473632',
      pathColor: '#694c42',
      cliffColor: '#3d2c29',
      foliagePrimary: '#5e4c2a',
      foliageSecondary: '#8a5926',
      sunColor: '#ffb570',
      sunIntensity: 2.15,
      hemiSky: '#e88b5a',
      hemiGround: '#331d19',
      hemiIntensity: 0.95,
      accentEmissive: '#ff5e1a',
      waterColor: '#d94814',
    },
  },
  {
    index: 9,
    number: 10,
    name: 'Cratere del Re Giurassico',
    subtitle: 'La vetta leggendaria: tutte le sfide naturali verso il Santuario d’Ambra',
    difficultyLabel: 'Leggenda',
    length: 840,
    baseSpeed: 20.5,
    obstacleSpacing: 12.6,
    allowedObstacles: [
      'rollingBoulder',
      'geyser',
      'emberDrop',
      'snapPlant',
      'crystalBarrier',
      'vineArch',
      'log',
      'pterodactyl',
    ],
    ambientProfile: 'calderaSummit',
    landmarkStyle: 'volcano',
    bossId: 'carnoMagma',
    palette: {
      skyTop: '#331522',
      skyBottom: '#d96926',
      fogColor: '#a84f24',
      fogNear: 24,
      fogFar: 102,
      groundColor: '#452f29',
      pathColor: '#7d5b42',
      cliffColor: '#362321',
      foliagePrimary: '#5c4b23',
      foliageSecondary: '#9e7224',
      sunColor: '#ffd080',
      sunIntensity: 2.35,
      hemiSky: '#ffa85c',
      hemiGround: '#381c18',
      hemiIntensity: 1.0,
      accentEmissive: '#ffaa00',
      waterColor: '#e85a17',
    },
  },
  {
    index: 10,
    number: 11,
    name: 'Ghiacciai del Cretaceo',
    subtitle: 'Altopiani polari, stalagmiti di ghiaccio e tormenta boreale',
    difficultyLabel: 'Glaciale',
    length: 870,
    baseSpeed: 21.0,
    obstacleSpacing: 12.4,
    allowedObstacles: [
      'crystalBarrier',
      'boulder',
      'rollingBoulder',
      'vineArch',
      'geyser',
      'pterodactyl',
    ],
    ambientProfile: 'glacierTundra',
    landmarkStyle: 'glacier',
    palette: {
      skyTop: '#1d4e89',
      skyBottom: '#b8e3ff',
      fogColor: '#9fd2f0',
      fogNear: 26,
      fogFar: 108,
      groundColor: '#a7cde2',
      pathColor: '#cfe8f7',
      cliffColor: '#5c82a3',
      foliagePrimary: '#2c6b78',
      foliageSecondary: '#5da6b5',
      sunColor: '#e0f7ff',
      sunIntensity: 2.2,
      hemiSky: '#c7ecff',
      hemiGround: '#4a6b82',
      hemiIntensity: 1.15,
      accentEmissive: '#38bdf8',
      waterColor: '#22a6d4',
    },
  },
  {
    index: 11,
    number: 12,
    name: 'Scogliera della Tempesta',
    subtitle: 'Falesie battute da pioggia e onde sotto il cielo dei fulmini',
    difficultyLabel: 'Tempesta',
    length: 905,
    baseSpeed: 21.4,
    obstacleSpacing: 12.1,
    allowedObstacles: [
      'log',
      'mudPool',
      'rollingBoulder',
      'geyser',
      'pterodactyl',
      'vineArch',
    ],
    ambientProfile: 'stormCoast',
    landmarkStyle: 'waterfall',
    palette: {
      skyTop: '#192a3e',
      skyBottom: '#53738f',
      fogColor: '#45637d',
      fogNear: 23,
      fogFar: 98,
      groundColor: '#2d4547',
      pathColor: '#5c696b',
      cliffColor: '#2f3d4a',
      foliagePrimary: '#1f5448',
      foliageSecondary: '#3b7a68',
      sunColor: '#cbd5e1',
      sunIntensity: 1.75,
      hemiSky: '#7da1bf',
      hemiGround: '#1e2e36',
      hemiIntensity: 1.0,
      accentEmissive: '#60a5fa',
      waterColor: '#1d6f8c',
    },
  },
  {
    index: 12,
    number: 13,
    name: 'Rovine del Tempio d’Ambra',
    subtitle: 'Colonne millenarie, portali di pietra e antichi meccanismi',
    difficultyLabel: 'Antico',
    length: 935,
    baseSpeed: 21.9,
    obstacleSpacing: 11.9,
    allowedObstacles: [
      'crystalBarrier',
      'snapPlant',
      'vineArch',
      'rollingBoulder',
      'boulder',
      'geyser',
    ],
    ambientProfile: 'ancientRuins',
    landmarkStyle: 'ruins',
    palette: {
      skyTop: '#2c5e52',
      skyBottom: '#e8c987',
      fogColor: '#c9b079',
      fogNear: 25,
      fogFar: 105,
      groundColor: '#4a5c3d',
      pathColor: '#a3895d',
      cliffColor: '#6b604b',
      foliagePrimary: '#2f6e44',
      foliageSecondary: '#659648',
      sunColor: '#ffe9ad',
      sunIntensity: 2.25,
      hemiSky: '#f5d99d',
      hemiGround: '#4a412d',
      hemiIntensity: 1.05,
      accentEmissive: '#fbbf24',
      waterColor: '#2f9e95',
    },
  },
  {
    index: 13,
    number: 14,
    name: 'Abisso dei Fossili',
    subtitle: 'Canyon profondo fra costole titaniche e spore bioluminescenti',
    difficultyLabel: 'Abissale',
    length: 965,
    baseSpeed: 22.4,
    obstacleSpacing: 11.6,
    allowedObstacles: [
      'snapPlant',
      'crystalBarrier',
      'emberDrop',
      'pterodactyl',
      'rollingBoulder',
      'geyser',
    ],
    ambientProfile: 'fossilAbyss',
    landmarkStyle: 'fossils',
    palette: {
      skyTop: '#111530',
      skyBottom: '#353e78',
      fogColor: '#262e5c',
      fogNear: 22,
      fogFar: 94,
      groundColor: '#23284a',
      pathColor: '#52587a',
      cliffColor: '#313659',
      foliagePrimary: '#235c75',
      foliageSecondary: '#3d8fa8',
      sunColor: '#a5b4fc',
      sunIntensity: 1.8,
      hemiSky: '#6366f1',
      hemiGround: '#1a1d38',
      hemiIntensity: 1.0,
      accentEmissive: '#38bdf8',
      waterColor: '#3730a3',
    },
  },
  {
    index: 14,
    number: 15,
    name: 'Cratere della Meteora',
    subtitle: 'L’impatto cosmico finale: sfida il Sovrano della Meteora!',
    difficultyLabel: 'Supremo',
    length: 1020,
    baseSpeed: 22.8,
    obstacleSpacing: 11.4,
    allowedObstacles: [
      'emberDrop',
      'crystalBarrier',
      'geyser',
      'rollingBoulder',
      'snapPlant',
      'pterodactyl',
      'vineArch',
    ],
    ambientProfile: 'meteorCrater',
    landmarkStyle: 'meteor',
    bossId: 'spinoMeteor',
    palette: {
      skyTop: '#1f0b2e',
      skyBottom: '#a82b4c',
      fogColor: '#6e1d3b',
      fogNear: 24,
      fogFar: 104,
      groundColor: '#2e1c2b',
      pathColor: '#5c3c4f',
      cliffColor: '#291726',
      foliagePrimary: '#522959',
      foliageSecondary: '#8c3d75',
      sunColor: '#fbcfe8',
      sunIntensity: 2.3,
      hemiSky: '#e879f9',
      hemiGround: '#241021',
      hemiIntensity: 1.05,
      accentEmissive: '#e879f9',
      waterColor: '#d946ef',
    },
  },
];

/** Deterministic mulberry32 PRNG so each level has consistent, fair obstacle placement */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LANES = [-6.0, -3.0, 0, 3.0, 6.0] as const;

function makeObstacle(
  id: number,
  kind: ObstacleKind,
  x: number,
  z: number,
  rng: () => number,
  levelIndex: number
): ObstacleInstance {
  const speedScale = 1 + levelIndex * 0.06;
  switch (kind) {
    case 'log':
      return {
        id,
        kind,
        x,
        z,
        width: 3.1,
        height: 1.05,
        depth: 1.15,
        smashable: true,
        destroyed: false,
        phaseOffset: 0,
        cycleDuration: 0,
        baseX: x,
        baseZ: z,
        moveRange: 0,
        moveSpeed: 0,
        currentPhase: 'active',
        activeProgress: 1,
        triggeredHit: false,
        calmedTimer: 0,
      };
    case 'boulder':
      return {
        id,
        kind,
        x,
        z,
        width: 2.3,
        height: 1.95,
        depth: 2.0,
        smashable: true,
        destroyed: false,
        phaseOffset: 0,
        cycleDuration: 0,
        baseX: x,
        baseZ: z,
        moveRange: 0,
        moveSpeed: 0,
        currentPhase: 'active',
        activeProgress: 1,
        triggeredHit: false,
        calmedTimer: 0,
      };
    case 'rollingBoulder':
      return {
        id,
        kind,
        x,
        z,
        width: 2.1,
        height: 1.95,
        depth: 2.0,
        smashable: true,
        destroyed: false,
        phaseOffset: rng() * Math.PI * 2,
        cycleDuration: 3.4,
        baseX: 0,
        baseZ: z,
        moveRange: 5.8,
        moveSpeed: (1.45 + rng() * 0.45) * speedScale,
        currentPhase: 'active',
        activeProgress: 1,
        triggeredHit: false,
        calmedTimer: 0,
      };
    case 'vineArch':
      return {
        id,
        kind,
        x,
        z,
        width: 4.8,
        height: 2.4,
        depth: 1.25,
        smashable: true,
        destroyed: false,
        phaseOffset: 0,
        cycleDuration: 0,
        baseX: x,
        baseZ: z,
        moveRange: 0,
        moveSpeed: 0,
        currentPhase: 'active',
        activeProgress: 1,
        triggeredHit: false,
        calmedTimer: 0,
      };
    case 'geyser':
      return {
        id,
        kind,
        x,
        z,
        width: 2.2,
        height: 3.4,
        depth: 2.2,
        smashable: false,
        destroyed: false,
        phaseOffset: rng() * 3.8,
        cycleDuration: Math.max(2.6, 3.8 - levelIndex * 0.09),
        baseX: x,
        baseZ: z,
        moveRange: 0,
        moveSpeed: 0,
        currentPhase: 'idle',
        activeProgress: 0,
        triggeredHit: false,
        calmedTimer: 0,
      };
    case 'mudPool':
      return {
        id,
        kind,
        x,
        z,
        width: 3.6,
        height: 0.25,
        depth: 4.0,
        smashable: false,
        destroyed: false,
        phaseOffset: 0,
        cycleDuration: 0,
        baseX: x,
        baseZ: z,
        moveRange: 0,
        moveSpeed: 0,
        currentPhase: 'active',
        activeProgress: 1,
        triggeredHit: false,
        calmedTimer: 0,
      };
    case 'snapPlant':
      return {
        id,
        kind,
        x,
        z,
        width: 2.35,
        height: 2.1,
        depth: 2.25,
        smashable: true,
        destroyed: false,
        phaseOffset: rng() * 3.2,
        cycleDuration: Math.max(2.4, 3.3 - levelIndex * 0.08),
        baseX: x,
        baseZ: z,
        moveRange: 0,
        moveSpeed: 0,
        currentPhase: 'idle',
        activeProgress: 0,
        triggeredHit: false,
        calmedTimer: 0,
      };
    case 'crystalBarrier':
      return {
        id,
        kind,
        x,
        z,
        width: 2.9,
        height: 2.55,
        depth: 1.45,
        smashable: true,
        destroyed: false,
        phaseOffset: 0,
        cycleDuration: 0,
        baseX: x,
        baseZ: z,
        moveRange: 0,
        moveSpeed: 0,
        currentPhase: 'active',
        activeProgress: 1,
        triggeredHit: false,
        calmedTimer: 0,
      };
    case 'emberDrop':
      return {
        id,
        kind,
        x,
        z,
        width: 2.3,
        height: 2.2,
        depth: 2.3,
        smashable: false,
        destroyed: false,
        phaseOffset: rng() * 3.0,
        cycleDuration: Math.max(2.3, 3.1 - levelIndex * 0.07),
        baseX: x,
        baseZ: z,
        moveRange: 0,
        moveSpeed: 0,
        currentPhase: 'idle',
        activeProgress: 0,
        triggeredHit: false,
        calmedTimer: 0,
      };
    case 'pterodactyl':
      return {
        id,
        kind,
        x,
        z,
        width: 2.9,
        height: 2.55,
        depth: 2.3,
        smashable: false,
        destroyed: false,
        phaseOffset: rng() * 3.2,
        cycleDuration: Math.max(2.5, 3.4 - levelIndex * 0.06),
        baseX: x,
        baseZ: z,
        moveRange: 0,
        moveSpeed: 0,
        currentPhase: 'idle',
        activeProgress: 0,
        triggeredHit: false,
        calmedTimer: 0,
      };
  }
}

function resolveBridgeStyle(
  landmarkStyle: LevelDefinition['landmarkStyle']
): ElevatedPathInstance['style'] {
  if (
    landmarkStyle === 'crystals' ||
    landmarkStyle === 'glacier' ||
    landmarkStyle === 'meteor'
  ) {
    return 'crystalWalk';
  }
  if (
    landmarkStyle === 'volcano' ||
    landmarkStyle === 'arch' ||
    landmarkStyle === 'ruins' ||
    landmarkStyle === 'fossils'
  ) {
    return 'stoneRidge';
  }
  return 'woodBridge';
}

export function getBridgeStyleForLandmark(
  landmarkStyle: LevelDefinition['landmarkStyle']
): ElevatedPathInstance['style'] {
  return resolveBridgeStyle(landmarkStyle);
}

export function generateLevelLayout(levelIndex: number): LevelLayout {
  const clamped = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  const level = LEVELS[clamped];
  const rng = createSeededRng(7319 + clamped * 1009);

  const obstacles: ObstacleInstance[] = [];
  const pickups: PickupInstance[] = [];
  const elevatedPaths: ElevatedPathInstance[] = [];
  const featurePads: FeaturePadInstance[] = [];

  let obstacleId = 1;
  let pickupId = 1;
  let elevatedId = 1;
  let padId = 1;

  // Boss encounter starts at 64% of Boss zones (Levels 5, 10, 15) with a clean combat corridor after startZ!
  const bossEncounter: BossEncounterConfig | null = level.bossId
    ? {
        ...BOSS_ENCOUNTER_TEMPLATES[level.bossId],
        startZ: -Math.round(level.length * 0.64),
      }
    : null;
  const courseSpan = bossEncounter
    ? Math.max(160, Math.abs(bossEncounter.startZ) - 18)
    : level.length;

  // Determine elevated shortcut bridge style from biome
  const bridgeStyle: ElevatedPathInstance['style'] = resolveBridgeStyle(level.landmarkStyle);

  // Welcome trail of 5 amber gems in the safe opening runway (survivable with zero input!)
  for (let i = 0; i < 5; i++) {
    pickups.push({
      id: pickupId++,
      kind: 'amber',
      x: 0,
      y: 0.9,
      z: -(7 + i * 3.6),
      collected: false,
    });
  }

  // 1. Place 3–4 Elevated Shortcut Bridges / High Ridges along the wider flanks!
  // Each elevated path provides a thrilling alternative upper route above ground obstacles with bonus amber & turbo pads.
  const bridgeCount = bossEncounter ? 3 : clamped >= 5 ? 4 : 3;
  for (let b = 0; b < bridgeCount; b++) {
    const frac = (b + 0.68) / (bridgeCount + 0.62);
    const zStart = -Math.round(SAFE_START_DISTANCE + (courseSpan - 78) * frac);
    const deckLen = 30 + (b % 2) * 10;
    const zEnd = zStart - deckLen;
    const side = (b + clamped) % 2 === 0 ? -1 : 1;
    const bridgeX = side * 4.8;
    const height = 2.25;

    elevatedPaths.push({
      id: elevatedId++,
      x: bridgeX,
      width: 3.9,
      zStart,
      zEnd,
      rampLength: 8.0,
      height,
      style: bridgeStyle,
    });

    // Optional spring mushroom just before alternate bridges so players can ALSO vault up mid-flight!
    if (b % 2 === 1) {
      featurePads.push({
        id: padId++,
        kind: 'bouncePad',
        x: bridgeX,
        y: 0,
        z: zStart + 4.5,
        radius: 1.55,
        triggered: false,
      });
    }

    // Turbo boost pad near the middle of the elevated shortcut!
    featurePads.push({
      id: padId++,
      kind: 'boostPad',
      x: bridgeX,
      y: height,
      z: zStart - deckLen * 0.45,
      radius: 1.75,
      triggered: false,
    });

    // Generous ribbon of 5 amber gems crowning the elevated shortcut
    for (let a = 0; a < 5; a++) {
      pickups.push({
        id: pickupId++,
        kind: 'amber',
        x: bridgeX,
        y: height + 0.9,
        z: zStart - 8 - a * ((deckLen - 12) / 4),
        collected: false,
      });
    }
  }

  // 2. Place Ground-Level Alternative Shortcut Boost Pads & Giant Bounce Mushrooms along outer lanes
  const groundPadCount = bossEncounter ? 4 : 4 + Math.floor(clamped / 3);
  for (let p = 0; p < groundPadCount; p++) {
    const frac = (p + 0.45) / (groundPadCount + 0.35);
    const zPad = -Math.round(SAFE_START_DISTANCE + 16 + (courseSpan - 68) * frac);
    // Avoid overlapping an elevated ramp entrance
    const conflictsBridge = elevatedPaths.some(
      (ep) => zPad <= ep.zStart + 5 && zPad >= ep.zEnd - 5 && Math.abs(ep.x) > 2
    );
    const side = (p + clamped + 1) % 2 === 0 ? -1 : 1;
    const padX = conflictsBridge ? -side * 5.6 : side * 5.6;
    const kind: FeaturePadInstance['kind'] = p % 3 === 1 ? 'bouncePad' : 'boostPad';

    featurePads.push({
      id: padId++,
      kind,
      x: padX,
      y: 0,
      z: zPad,
      radius: 1.65,
      triggered: false,
    });

    // Rewarding amber arc after bounce pad or speed trail after boost pad
    for (let k = 1; k <= 3; k++) {
      pickups.push({
        id: pickupId++,
        kind: 'amber',
        x: padX,
        y: kind === 'bouncePad' ? 2.2 + (k === 2 ? 0.9 : 0) : 0.9,
        z: zPad - k * 4.2,
        collected: false,
      });
    }
  }

  // 3. Populate varied multi-lane obstacle sections (5 lanes + Canyon Forks!)
  const endZ = bossEncounter ? Math.max(SAFE_START_DISTANCE + 20, courseSpan - 12) : level.length - 22;
  let cursor = SAFE_START_DISTANCE;
  let rowIndex = 0;

  while (cursor < endZ) {
    const z = -cursor;
    const kinds = level.allowedObstacles;
    const mainKind = kinds[Math.floor(rng() * kinds.length)];

    // Check if an elevated ramp entry sits right here — keep its entry lane clear!
    const rampHere = elevatedPaths.find(
      (ep) => z <= ep.zStart + 5 && z >= ep.zStart - 9
    );

    // Every 4th row: create a dramatic Canyon Fork (central rock cluster splitting the 5-lane trail into Left & Right alternative routes!)
    const isForkRow = rowIndex > 0 && rowIndex % 4 === 2 && !rampHere;

    if (isForkRow) {
      // Central rocky divider forcing a fun choice: Left vs Right path!
      obstacles.push(makeObstacle(obstacleId++, 'boulder', 0, z, rng, clamped));
      obstacles.push(makeObstacle(obstacleId++, 'boulder', 0, z - 2.4, rng, clamped));

      // One flank is a "bold shortcut" with a smashable barrier or vine arch + extra amber
      const boldSide = rowIndex % 8 === 2 ? -1 : 1;
      const boldKind: ObstacleKind = kinds.includes('vineArch')
        ? 'vineArch'
        : kinds.includes('crystalBarrier')
          ? 'crystalBarrier'
          : 'log';
      obstacles.push(
        makeObstacle(obstacleId++, boldKind, boldSide * 4.5, z - 1.2, rng, clamped)
      );
      pickups.push({
        id: pickupId++,
        kind: 'amber',
        x: boldSide * 4.5,
        y: boldKind === 'vineArch' ? 0.65 : 2.1,
        z: z - 1.2,
        collected: false,
      });
      // Safe opposite flank has a clean open amber guide
      pickups.push({
        id: pickupId++,
        kind: 'amber',
        x: -boldSide * 4.5,
        y: 0.9,
        z: z - 1.2,
        collected: false,
      });
    } else if (mainKind === 'rollingBoulder') {
      obstacles.push(makeObstacle(obstacleId++, mainKind, 0, z, rng, clamped));
      const guideLane = LANES[Math.floor(rng() * LANES.length)];
      pickups.push({
        id: pickupId++,
        kind: 'amber',
        x: guideLane,
        y: 0.9,
        z: z - 5,
        collected: false,
      });
    } else if (mainKind === 'vineArch') {
      const archLaneIdx = 1 + Math.floor(rng() * 3); // Center 3 lanes
      const archX = LANES[archLaneIdx];
      obstacles.push(makeObstacle(obstacleId++, mainKind, archX, z, rng, clamped));
      pickups.push({
        id: pickupId++,
        kind: 'amber',
        x: archX,
        y: 0.62,
        z,
        collected: false,
      });
      // Add a flanking side obstacle on one outer lane for richness
      const outerSide = rowIndex % 2 === 0 ? -6.0 : 6.0;
      if (!rampHere || Math.abs(outerSide - rampHere.x) > 3.2) {
        obstacles.push(makeObstacle(obstacleId++, 'log', outerSide, z, rng, clamped));
      }
    } else {
      // 5-lane varied row: occupy 2 or 3 lanes, ALWAYS keeping >= 2 open lanes + any ramp entrance clear!
      const openLaneA = Math.floor(rng() * 5);
      const openLaneB = (openLaneA + 2) % 5;
      const targetCount = Math.min(3, 2 + (rng() < 0.25 + clamped * 0.05 ? 1 : 0));
      let placed = 0;

      for (let lane = 0; lane < 5 && placed < targetCount; lane++) {
        if (lane === openLaneA || lane === openLaneB) continue;
        const lx = LANES[lane];
        if (rampHere && Math.abs(lx - rampHere.x) < 3.0) continue;

        const chosenKind =
          placed === 0
            ? mainKind
            : kinds[Math.floor(rng() * kinds.length)];
        const safeKind =
          chosenKind === 'rollingBoulder' || chosenKind === 'vineArch'
            ? 'boulder'
            : chosenKind;
        obstacles.push(makeObstacle(obstacleId++, safeKind, lx, z, rng, clamped));
        placed++;
      }

      // Place amber reward in open lane or high arc above a log
      if (mainKind === 'log' && rng() < 0.5 && obstacles.length > 0) {
        const lastObs = obstacles[obstacles.length - 1];
        pickups.push({
          id: pickupId++,
          kind: 'amber',
          x: lastObs.x,
          y: 2.25,
          z,
          collected: false,
        });
      } else {
        pickups.push({
          id: pickupId++,
          kind: 'amber',
          x: LANES[openLaneA],
          y: 0.9,
          z: z - 1.5,
          collected: false,
        });
      }
    }

    const jitter = (rng() - 0.5) * 3.0;
    cursor += Math.max(10.8, level.obstacleSpacing + jitter);
    rowIndex++;
  }

  // 4. Place exactly 3 Golden Eggs per level — rewarding exploration of elevated shortcuts & alternative paths!
  for (let i = 0; i < 3; i++) {
    const ep = elevatedPaths[i % elevatedPaths.length];
    if (i === 0 && ep) {
      // Egg 1 crowns the first elevated shortcut bridge!
      pickups.push({
        id: pickupId++,
        kind: 'egg',
        x: ep.x,
        y: ep.height + 1.25,
        z: (ep.zStart + ep.zEnd) * 0.5,
        collected: false,
      });
    } else if (i === 1) {
      // Egg 2 sits along an exciting high jump arc near the middle of the course
      const eggZ = -(courseSpan * 0.56);
      const eggLane = LANES[(clamped + 1) % 5];
      pickups.push({
        id: pickupId++,
        kind: 'egg',
        x: eggLane,
        y: 2.45,
        z: eggZ,
        collected: false,
      });
    } else {
      // Egg 3 crowns the final elevated shortcut ridge!
      const lastEp = elevatedPaths[elevatedPaths.length - 1];
      pickups.push({
        id: pickupId++,
        kind: 'egg',
        x: lastEp ? lastEp.x : LANES[2],
        y: lastEp ? lastEp.height + 1.25 : 1.35,
        z: lastEp ? (lastEp.zStart + lastEp.zEnd) * 0.5 : -(courseSpan * 0.85),
        collected: false,
      });
    }
  }

  // 4b. Place 2-3 rare in-run Power-ups (Magnet, Crystal Shield, Slow-Mo, Amber Heart)
  const powerupFractions = courseSpan >= 520 ? [0.3, 0.62, 0.88] : [0.34, 0.78];
  for (let i = 0; i < powerupFractions.length; i++) {
    const kind =
      bossEncounter && i === powerupFractions.length - 1
        ? 'powerupHeart'
        : RARE_POWERUP_ROTATION[(clamped + i) % RARE_POWERUP_ROTATION.length];
    const laneIdx = (clamped * 2 + i * 2 + 1) % 5;
    pickups.push({
      id: pickupId++,
      kind,
      x: LANES[laneIdx],
      y: 1.25,
      z: -Math.round(courseSpan * powerupFractions[i]),
      collected: false,
    });
  }

  // 5. Boss Chase Segment: Alpha T-Rex emerges on Zones 3, 6, 9, 12, and 14 (never on frontal Boss Duel zones 5, 10, 15!)
  const hasAlphaBoss =
    !bossEncounter &&
    (clamped === 2 || clamped === 5 || clamped === 8 || clamped === 11 || clamped === 13);
  const alphaChase = hasAlphaBoss
    ? {
        startZ: -Math.round(level.length * 0.44),
        endZ: -Math.round(level.length * 0.74),
      }
    : null;

  return {
    level,
    obstacles,
    pickups,
    elevatedPaths,
    featurePads,
    alphaChase,
    bossEncounter,
  };
}

/**
 * Deterministically generates an escalating 180m Endless Mode sector starting at `startZ` (<= 0),
 * cycling biome palettes and ramping speed/hazards cleanly with zero randomness drift.
 */
export function generateEndlessChunk(
  chunkIndex: number,
  startZ: number
): LevelLayout {
  const safeChunk = Math.max(0, Math.floor(chunkIndex));
  const baseDef = LEVELS[safeChunk % LEVELS.length];
  const rng = createSeededRng(77113 + safeChunk * 1997);

  const rampedSpeed = Number(Math.min(24.5, 14.8 + safeChunk * 0.85).toFixed(2));
  const rampedSpacing = Number(Math.max(10.8, 16.4 - safeChunk * 0.48).toFixed(2));
  const allowedPool: ObstacleKind[] =
    safeChunk === 0
      ? ['log', 'boulder', 'vineArch', 'mudPool']
      : safeChunk === 1
        ? ['log', 'boulder', 'vineArch', 'rollingBoulder', 'pterodactyl', 'mudPool']
        : [
            'log',
            'boulder',
            'vineArch',
            'rollingBoulder',
            'geyser',
            'snapPlant',
            'crystalBarrier',
            'emberDrop',
            'pterodactyl',
          ];

  const level: LevelDefinition = {
    ...baseDef,
    number: safeChunk + 1,
    name: `Settore ${safeChunk + 1} · ${baseDef.name}`,
    length: ENDLESS_CHUNK_LENGTH,
    baseSpeed: rampedSpeed,
    obstacleSpacing: rampedSpacing,
    allowedObstacles: allowedPool,
  };

  const baseIdOffset = safeChunk * 1000;
  let obstacleId = baseIdOffset + 1;
  let pickupId = baseIdOffset + 1;
  let pathId = baseIdOffset + 1;
  let padId = baseIdOffset + 1;

  const obstacles: ObstacleInstance[] = [];
  const pickups: PickupInstance[] = [];
  const elevatedPaths: ElevatedPathInstance[] = [];
  const featurePads: FeaturePadInstance[] = [];

  // 1. Two elevated shortcut bridges per 180m sector
  const bridgeStyle: ElevatedPathInstance['style'] = resolveBridgeStyle(baseDef.landmarkStyle);

  for (let b = 0; b < 2; b++) {
    const side = (safeChunk + b) % 2 === 0 ? -1 : 1;
    const x = side * 4.8;
    const zStart = startZ - (b === 0 ? 44 : 118);
    const zEnd = zStart - 34;
    const height = 2.25;
    elevatedPaths.push({
      id: pathId++,
      x,
      width: 3.9,
      zStart,
      zEnd,
      rampLength: 8.5,
      height,
      style: bridgeStyle,
    });
    for (let k = 0; k < 4; k++) {
      pickups.push({
        id: pickupId++,
        kind: 'amber',
        x,
        y: height + 0.9,
        z: zStart - 10 - k * 6.5,
        collected: false,
      });
    }
  }

  // 2. Three feature pads (boost & bounce) per sector
  for (let p = 0; p < 3; p++) {
    const kind: FeaturePadInstance['kind'] = p % 2 === 0 ? 'boostPad' : 'bouncePad';
    const laneX = LANES[(safeChunk + p * 2) % 5];
    const pz = startZ - (30 + p * 54);
    featurePads.push({
      id: padId++,
      kind,
      x: laneX,
      y: 0,
      z: pz,
      radius: 1.7,
      triggered: false,
    });
  }

  // 3. Escalating obstacle rows (respecting initial safe start on chunk 0)
  const firstCursor = safeChunk === 0 ? SAFE_START_DISTANCE : 14;
  const endCursor = ENDLESS_CHUNK_LENGTH - 12;
  let cursor = firstCursor;
  const diffScale = Math.min(9, safeChunk);

  while (cursor < endCursor) {
    const z = startZ - cursor;
    const rampHere = elevatedPaths.find((ep) => z <= ep.zStart + 5 && z >= ep.zStart - 9);
    const mainKind = allowedPool[Math.floor(rng() * allowedPool.length)];
    const openA = Math.floor(rng() * 5);
    const openB = (openA + 2) % 5;

    if (mainKind === 'rollingBoulder') {
      obstacles.push(makeObstacle(obstacleId++, mainKind, 0, z, rng, diffScale));
    } else if (mainKind === 'vineArch') {
      const archX = LANES[1 + Math.floor(rng() * 3)];
      obstacles.push(makeObstacle(obstacleId++, mainKind, archX, z, rng, diffScale));
      pickups.push({
        id: pickupId++,
        kind: 'amber',
        x: archX,
        y: 0.65,
        z,
        collected: false,
      });
    } else {
      const count = Math.min(3, 2 + (rng() < 0.3 + diffScale * 0.05 ? 1 : 0));
      let placed = 0;
      for (let lane = 0; lane < 5 && placed < count; lane++) {
        if (lane === openA || lane === openB) continue;
        const lx = LANES[lane];
        if (rampHere && Math.abs(lx - rampHere.x) < 3.0) continue;
        const k = placed === 0 ? mainKind : allowedPool[Math.floor(rng() * allowedPool.length)];
        const safeK = k === 'rollingBoulder' || k === 'vineArch' ? 'boulder' : k;
        obstacles.push(makeObstacle(obstacleId++, safeK, lx, z, rng, diffScale));
        placed++;
      }
      pickups.push({
        id: pickupId++,
        kind: 'amber',
        x: LANES[openA],
        y: 0.9,
        z: z - 1.5,
        collected: false,
      });
    }

    cursor += Math.max(10.2, rampedSpacing + (rng() - 0.5) * 2.4);
  }

  // 4. Two guaranteed rare Power-ups per sector
  for (let i = 0; i < 2; i++) {
    const kind = RARE_POWERUP_ROTATION[(safeChunk * 2 + i) % RARE_POWERUP_ROTATION.length];
    pickups.push({
      id: pickupId++,
      kind,
      x: LANES[(safeChunk + i * 3 + 1) % 5],
      y: 1.25,
      z: startZ - (i === 0 ? 62 : 142),
      collected: false,
    });
  }

  // 5. Periodic Alpha T-Rex chase every 2 sectors starting from sector 1!
  const alphaChase =
    safeChunk >= 1 && safeChunk % 2 === 1
      ? {
          startZ: startZ - 32,
          endZ: startZ - 148,
        }
      : null;

  return {
    level,
    obstacles,
    pickups,
    elevatedPaths,
    featurePads,
    alphaChase,
    bossEncounter: null,
  };
}
