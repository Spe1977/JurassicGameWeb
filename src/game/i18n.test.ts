import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LANGUAGE_STORAGE_KEY,
  UI_STRINGS,
  getBossRequirementLabel,
  getLocalizedAbility,
  getLocalizedBoss,
  getLocalizedColorName,
  getLocalizedLevel,
  getLocalizedPattern,
  getLocalizedSpecies,
  getUiStrings,
  getZoneStarLabels,
  loadSavedLanguage,
  localizeBossRewardTag,
  sanitizeLanguage,
  saveLanguageToStorage,
  toggleLanguage,
  translateBossTelegraph,
  translatePowerupLabel,
} from './i18n';
import {
  BOSS_ENCOUNTER_TEMPLATES,
  DINO_ABILITIES_LIST,
  DINO_COLORS_LIST,
  DINO_PATTERNS_LIST,
  DINO_SPECIES_LIST,
  LEVELS,
} from './levels';
import { ZONE_STAR_LABELS, applyPowerupPickup, createInitialPlayerState } from './rules';
import type { BossId, PowerupKind } from './types';

test('i18n: sanitizeLanguage and toggleLanguage normalize locales safely and toggle symmetrically', () => {
  assert.equal(sanitizeLanguage('it'), 'it');
  assert.equal(sanitizeLanguage('en'), 'en');
  assert.equal(sanitizeLanguage('EN-US'), 'en');
  assert.equal(sanitizeLanguage('en-GB'), 'en');
  assert.equal(sanitizeLanguage('it-IT'), 'it');
  assert.equal(sanitizeLanguage('  en  '), 'en');

  // Unknown, empty, or malformed values default safely to Italian
  assert.equal(sanitizeLanguage('fr'), 'it');
  assert.equal(sanitizeLanguage(''), 'it');
  assert.equal(sanitizeLanguage(null), 'it');
  assert.equal(sanitizeLanguage(undefined), 'it');
  assert.equal(sanitizeLanguage(42), 'it');
  assert.equal(sanitizeLanguage({}), 'it');

  assert.equal(toggleLanguage('it'), 'en');
  assert.equal(toggleLanguage('en'), 'it');
  assert.equal(toggleLanguage(toggleLanguage('it')), 'it');
});

test('i18n: UI_STRINGS has exact key parity between IT and EN with non-empty values', () => {
  const itKeys = Object.keys(UI_STRINGS.it).sort();
  const enKeys = Object.keys(UI_STRINGS.en).sort();
  assert.deepEqual(enKeys, itKeys, 'EN and IT dictionaries must define identical keys');

  for (const key of itKeys) {
    const itVal = UI_STRINGS.it[key as keyof typeof UI_STRINGS.it];
    const enVal = UI_STRINGS.en[key as keyof typeof UI_STRINGS.en];
    assert.equal(typeof enVal, typeof itVal, `Type mismatch for key "${key}"`);
    if (typeof itVal === 'string' && typeof enVal === 'string') {
      assert.ok(itVal.trim().length > 0, `IT string "${key}" must not be empty`);
      assert.ok(enVal.trim().length > 0, `EN string "${key}" must not be empty`);
    }
  }

  // Spot-check parameterized formatters in both languages
  const it = getUiStrings('it');
  const en = getUiStrings('en');
  assert.equal(it.healthAria(2, 3), 'Salute: 2 su 3');
  assert.equal(en.healthAria(2, 3), 'Health: 2 of 3');
  assert.equal(it.bossPhaseLabel(2, 3), 'Fase 2/3');
  assert.equal(en.bossPhaseLabel(2, 3), 'Phase 2/3');
  assert.equal(it.hitsLabel(1), '1 urto');
  assert.equal(it.hitsLabel(3), '3 urti');
  assert.equal(en.hitsLabel(1), '1 hit');
  assert.equal(en.hitsLabel(3), '3 hits');
  assert.equal(en.zoneMapTitle(15), 'Map of the 15 Jurassic Zones');
  assert.equal(en.nextZoneBtn(6, 15), 'Next Zone (6/15)');
  assert.equal(en.upgradeToLevelBtn(2, 120), 'Upgrade Lv.2 · 120 Amber');
});

test('i18n: all 15 Levels, 5 Species, 11 Colors, 3 Patterns, 4 Abilities, and 3 Bosses have complete EN translations', () => {
  assert.equal(LEVELS.length, 15);
  for (let i = 0; i < LEVELS.length; i++) {
    const itLvl = getLocalizedLevel(i, 'it');
    const enLvl = getLocalizedLevel(i, 'en');
    assert.equal(itLvl.name, LEVELS[i].name);
    assert.ok(enLvl.name.length > 0 && enLvl.name !== itLvl.name, `Level ${i + 1} name must be translated to EN`);
    assert.ok(enLvl.subtitle.length > 0 && enLvl.subtitle !== itLvl.subtitle, `Level ${i + 1} subtitle must be translated to EN`);
    assert.ok(enLvl.difficultyLabel.length > 0 && enLvl.difficultyLabel !== itLvl.difficultyLabel, `Level ${i + 1} difficulty must be translated to EN`);
  }
  // Out-of-bounds level indices clamp cleanly
  assert.equal(getLocalizedLevel(-5, 'en').name, getLocalizedLevel(0, 'en').name);
  assert.equal(getLocalizedLevel(99, 'en').name, getLocalizedLevel(LEVELS.length - 1, 'en').name);

  for (const sp of DINO_SPECIES_LIST) {
    const itSp = getLocalizedSpecies(sp.id, 'it');
    const enSp = getLocalizedSpecies(sp.id, 'en');
    assert.ok(enSp.name.length > 0);
    assert.ok(enSp.tagline.length > 0 && enSp.tagline !== itSp.tagline, `Species ${sp.id} tagline must be translated to EN`);
    assert.ok(enSp.accentDesc.length > 0 && enSp.accentDesc !== itSp.accentDesc, `Species ${sp.id} accentDesc must be translated to EN`);
  }

  for (const c of DINO_COLORS_LIST) {
    const itCol = getLocalizedColorName(c.id, 'it');
    const enCol = getLocalizedColorName(c.id, 'en');
    assert.ok(enCol.length > 0 && enCol !== itCol, `Color ${c.id} must be translated to EN`);
  }

  for (const p of DINO_PATTERNS_LIST) {
    const itPat = getLocalizedPattern(p.id, 'it');
    const enPat = getLocalizedPattern(p.id, 'en');
    assert.ok(enPat.name !== itPat.name && enPat.shortName !== itPat.shortName);
    assert.ok(enPat.desc !== itPat.desc);
  }

  for (const ab of DINO_ABILITIES_LIST) {
    const itAb = getLocalizedAbility(ab.id, 'it');
    const enAb = getLocalizedAbility(ab.id, 'en');
    assert.ok(enAb.name !== itAb.name);
    assert.ok(enAb.shortRole !== itAb.shortRole);
    assert.ok(enAb.description !== itAb.description);
  }

  const bossIds = Object.keys(BOSS_ENCOUNTER_TEMPLATES) as BossId[];
  assert.equal(bossIds.length, 3);
  for (const bossId of bossIds) {
    const itBoss = getLocalizedBoss(bossId, 'it');
    const enBoss = getLocalizedBoss(bossId, 'en');
    assert.ok(enBoss.name !== itBoss.name, `Boss ${bossId} name must be translated to EN`);
    assert.ok(enBoss.title !== itBoss.title, `Boss ${bossId} title must be translated to EN`);
    assert.ok(getBossRequirementLabel(bossId, 'en') !== getBossRequirementLabel(bossId, 'it'));
  }
});

test('i18n: Boss telegraphs, Power-up labels, 3-Star labels, and Boss reward tags translate cleanly', () => {
  const starIt = getZoneStarLabels('it');
  const starEn = getZoneStarLabels('en');
  assert.deepEqual(starIt, ZONE_STAR_LABELS);
  assert.equal(starEn.length, 3);
  for (let i = 0; i < 3; i++) {
    assert.notEqual(starEn[i], starIt[i]);
  }

  // Every Boss telegraph translates cleanly in EN and passes through in IT
  const telegraphs = [
    'Onda Sismica · SALTA!',
    'Frana del Canyon · Schiva i massi!',
    'Onda di Brace · SALTA!',
    'Carica Cornuta · Spostati di lato!',
    'Solchi Magmatici · Corsie sicure!',
    'Urto Cosmico · SALTA!',
    'Spazzata della Vela · SCIVOLA!',
    'Pioggia di Meteore · Cerca la sfera!',
  ];
  for (const label of telegraphs) {
    assert.equal(translateBossTelegraph(label, 'it'), label);
    const enLabel = translateBossTelegraph(label, 'en');
    assert.ok(enLabel && enLabel !== label, `Telegraph "${label}" must translate to EN`);
  }
  assert.equal(translateBossTelegraph(null, 'en'), null);

  // Every Power-up pickup label emitted by rules.ts translates cleanly to EN
  const powerupKinds: PowerupKind[] = [
    'powerupMagnet',
    'powerupShield',
    'powerupSlowMo',
    'powerupHeart',
  ];
  for (const kind of powerupKinds) {
    const sim = createInitialPlayerState();
    sim.hp = 2; // test heart heal variant
    const fx = applyPowerupPickup(sim, kind);
    const enLabel = translatePowerupLabel(fx.label, 'en');
    assert.notEqual(enLabel, fx.label, `Power-up "${fx.label}" must translate to EN`);
  }
  // Full-HP heart bonus variant
  const simFull = createInitialPlayerState();
  const fullHeartFx = applyPowerupPickup(simFull, 'powerupHeart');
  assert.equal(translatePowerupLabel(fullHeartFx.label, 'en'), 'Amber Heart! +150');

  // Boss reward tags localize both skin and species rewards
  assert.equal(
    localizeBossRewardTag('Livrea: Bronzo Corazzato', 'en'),
    'Skin: Armored Bronze',
  );
  assert.equal(
    localizeBossRewardTag('Livrea: Stella Primordiale', 'en'),
    'Skin: Primordial Starlight',
  );
  assert.equal(
    localizeBossRewardTag('Nuova Specie: Spinosauro', 'en'),
    'New Species: Spinosaurus',
  );
  assert.equal(
    localizeBossRewardTag('Nuova Specie: Spinosauro', 'it'),
    'Nuova Specie: Spinosauro',
  );
});

test('i18n: loadSavedLanguage and saveLanguageToStorage persist safely and survive storage restrictions', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };

  try {
    // 1) Normal localStorage round-trip
    (globalThis as { window?: unknown }).window = { localStorage: mockStorage };
    assert.equal(loadSavedLanguage(), 'it', 'Empty storage must default to Italian');

    saveLanguageToStorage('en');
    assert.equal(store.get(LANGUAGE_STORAGE_KEY), 'en');
    assert.equal(loadSavedLanguage(), 'en');

    saveLanguageToStorage('it');
    assert.equal(loadSavedLanguage(), 'it');

    // 2) Corrupted or region-tagged values normalize cleanly
    store.set(LANGUAGE_STORAGE_KEY, 'EN-GB');
    assert.equal(loadSavedLanguage(), 'en');
    store.set(LANGUAGE_STORAGE_KEY, 'de-DE');
    assert.equal(loadSavedLanguage(), 'it');

    // 3) Private-browsing / SecurityError thrown by localStorage never crashes the app
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: () => {
          throw new Error('QuotaExceeded / SecurityError');
        },
        setItem: () => {
          throw new Error('QuotaExceeded / SecurityError');
        },
      },
    };
    assert.equal(loadSavedLanguage(), 'it');
    assert.doesNotThrow(() => saveLanguageToStorage('en'));
  } finally {
    if (typeof prevWindow === 'undefined') {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});
