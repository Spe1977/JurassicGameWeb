#!/usr/bin/env bash
set -euo pipefail

URL="${E2E_URL:-http://localhost:3000}"
SESSION="e2e_jurassic_$$"
CAPTURE_SCREENSHOTS="${E2E_CAPTURE_SCREENSHOTS:-0}"

cleanup() {
  playwright-cli -s="$SESSION" close >/dev/null 2>&1 || true
}
trap cleanup EXIT

mkdir -p .playwright-cli

echo "[E2E] Opening $URL in headless Chromium..."
playwright-cli -s="$SESSION" open --browser=chromium "$URL" >/dev/null
playwright-cli -s="$SESSION" resize 1440 900 >/dev/null

echo "[E2E] Running Desktop Journeys (Title, Bilingual IT/EN persistence, 15-Zone Map, Customizer Shop & Boss Locks, Gameplay Pause/Resume/Menu)..."
playwright-cli -s="$SESSION" run-code 'async (page) => {
  const assert = (cond, msg) => {
    if (!cond) throw new Error("E2E Assertion Failed: " + msg);
  };

  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (!text.includes("favicon") && !text.includes("WebSocket")) {
        consoleErrors.push(text);
      }
    }
  });

  // Start from clean storage
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-start=\"true\"]", { timeout: 15000 });

  // 1. Default Italian Title Screen
  assert((await page.evaluate(() => document.documentElement.lang)) === "it", "Default html lang must be it");
  assert((await page.title()).includes("Giurassico 3D"), "Default document.title must be Italian");
  const startTextIt = (await page.locator("[data-start=\"true\"]").textContent()) || "";
  assert(startTextIt.includes("Gioca — Zona 1"), "Italian Start CTA expected, got: " + startTextIt);

  // 2. Toggle to English and verify localStorage persistence across reload
  await page.locator("[data-testid=\"language-switch-btn\"]").click();
  await page.waitForFunction(() => document.documentElement.lang === "en", null, { timeout: 5000 });
  assert((await page.title()).includes("Jurassic 3D"), "English document.title expected");
  assert(
    (await page.evaluate(() => localStorage.getItem("giurassico3d_lang_v1"))) === "en",
    "Language en must persist in localStorage"
  );
  const startTextEn = (await page.locator("[data-start=\"true\"]").textContent()) || "";
  assert(startTextEn.includes("Play — Zone 1"), "English Start CTA expected, got: " + startTextEn);

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-start=\"true\"]", { timeout: 15000 });
  assert((await page.evaluate(() => document.documentElement.lang)) === "en", "English must persist after reload");

  // Toggle back to Italian
  await page.locator("[data-testid=\"language-switch-btn\"]").click();
  await page.waitForFunction(() => document.documentElement.lang === "it", null, { timeout: 5000 });

  // 3. 15-Zone Map Modal & Boss Badges
  await page.getByRole("button", { name: /15 Zone/i }).click();
  await page.waitForSelector("[role=\"dialog\"]", { timeout: 5000 });
  assert((await page.locator("[data-testid=\"endless-mode-card\"]").count()) === 1, "Endless card must render");
  assert((await page.locator("[data-testid=\"zone-boss-card-5\"]").count()) === 1, "Boss Zone 5 card must render");
  assert((await page.locator("[data-testid=\"zone-boss-card-10\"]").count()) === 1, "Boss Zone 10 card must render");
  assert((await page.locator("[data-testid=\"zone-boss-card-15\"]").count()) === 1, "Boss Zone 15 card must render");
  assert(((await page.locator("[data-testid=\"zonemap-boss-badges\"]").textContent()) || "").includes("0/3"), "Boss badges should start at 0/3");
  assert(((await page.locator("[data-testid=\"zonemap-total-stars\"]").textContent()) || "").includes("0/45"), "Total stars should start at 0/45");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("[role=\"dialog\"]"), null, { timeout: 5000 });

  // 4. Customizer Shop Purchase, Upgrade Persistence & Boss-Lock Enforcement
  await page.evaluate(() => {
    localStorage.setItem(
      "giurassico3d_save_v1",
      JSON.stringify({
        highestUnlockedLevel: 0,
        amberWallet: 400,
        totalEggsCollected: 0,
        unlockedSpecies: ["raptor", "triceratops"],
        unlockedColors: ["emerald", "amber", "cobalt"],
        defeatedBosses: [],
      })
    );
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-start=\"true\"]", { timeout: 15000 });
  await page.getByRole("button", { name: /Personalizza Dinosauro/i }).click();
  await page.waitForSelector("[data-testid=\"customizer-wallet\"]", { timeout: 5000 });

  // Spinosaurus is Boss-locked and MUST be disabled even with 400 Amber
  const spinoBtn = page.getByRole("button", { name: /Spinosauro/i });
  assert((await spinoBtn.isDisabled()) === true, "Spinosaurus must remain disabled before defeating Zone 15 Boss");

  // Buy Stegosaurus (120 Amber) -> wallet drops from 400 to 280
  const stegoBtn = page.getByRole("button", { name: /Stegosauro/i });
  assert((await stegoBtn.isDisabled()) === false, "Stegosaurus should be affordable with 400 Amber");
  await stegoBtn.click();
  await page.waitForFunction(() => {
    const raw = localStorage.getItem("giurassico3d_save_v1");
    if (!raw) return false;
    const data = JSON.parse(raw);
    return data.amberWallet === 280 && Array.isArray(data.unlockedSpecies) && data.unlockedSpecies.includes("stegosaurus");
  }, null, { timeout: 5000 });

  // Upgrade first ability to Lv.2 (100 Amber) -> wallet drops from 280 to 180
  await page.getByRole("button", { name: /Potenzia Lv\.2/i }).first().click();
  await page.waitForFunction(() => {
    const raw = localStorage.getItem("giurassico3d_save_v1");
    if (!raw) return false;
    const data = JSON.parse(raw);
    return data.amberWallet === 180;
  }, null, { timeout: 5000 });

  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("[role=\"dialog\"]"), null, { timeout: 5000 });

  // 5. Gameplay Flow: Start -> Live Inputs (Steer/Jump/Slide/Ability/Mute) -> Live IT/EN Toggle -> Pause -> Resume -> Restart (R) -> Menu
  await page.locator("[data-start=\"true\"]").click();
  await page.waitForSelector("[aria-label^=\"Salta\"]", { timeout: 10000 });

  // Drive real keyboard controls & trigger special ability -> confirm distance advances and ability enters active/cooldown
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(160);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.press("Space");
  await page.waitForTimeout(120);
  await page.keyboard.press("ArrowDown");
  await page.locator("[data-testid=\"ability-button\"]").click();
  await page.waitForFunction(() => {
    const btn = document.querySelector("[data-testid=\"ability-button\"]");
    return Boolean(btn && btn.textContent && !btn.textContent.includes("PRONTO"));
  }, null, { timeout: 5000 });

  // Verify simulation distance advances in the HUD (> 0m)
  await page.waitForFunction(() => {
    const txt = document.body.textContent || "";
    const match = txt.match(/(\d+)m\s*\/\s*420m/);
    return Boolean(match && Number(match[1]) > 0);
  }, null, { timeout: 5000 });

  // Verify Audio Mute toggle flips aria-label cleanly inside HUD
  const muteBtn = page.locator("button[aria-label*=\"audio\" i]").first();
  const muteBefore = (await muteBtn.getAttribute("aria-label")) || "";
  await muteBtn.click();
  await page.waitForFunction((prev) => {
    const btn = document.querySelector("button[aria-label*=\"audio\" i]");
    return Boolean(btn && (btn.getAttribute("aria-label") || "") !== prev);
  }, muteBefore, { timeout: 5000 });
  await muteBtn.click(); // restore audio unmuted

  // Toggle language live in-run inside HUD
  await page.locator("[data-testid=\"language-switch-btn\"]").click();
  await page.waitForSelector("[aria-label^=\"Jump\"]", { timeout: 5000 });

  // Pause via Escape, toggle language inside Pause modal back to IT, then Resume
  await page.keyboard.press("Escape");
  await page.waitForSelector("[role=\"dialog\"]", { timeout: 5000 });
  const pauseTextEn = (await page.locator("[role=\"dialog\"]").textContent()) || "";
  assert(pauseTextEn.includes("Game Paused"), "Pause modal should display English heading");

  await page.locator("[role=\"dialog\"] [data-testid=\"language-switch-btn\"]").click();
  await page.waitForFunction(() => {
    const dlg = document.querySelector("[role=\"dialog\"]");
    return Boolean(dlg && dlg.textContent && dlg.textContent.includes("Gioco in Pausa"));
  }, null, { timeout: 5000 });

  await page.getByRole("button", { name: /Riprendi Corsa/i }).click();
  await page.waitForFunction(() => !document.querySelector("[role=\"dialog\"]"), null, { timeout: 5000 });
  await page.waitForSelector("[aria-label^=\"Salta\"]", { timeout: 5000 });

  // Quick Restart via R key keeps gameplay active cleanly
  await page.keyboard.press("r");
  await page.waitForSelector("[aria-label^=\"Salta\"]", { timeout: 5000 });

  // Pause via P key and return to Title Menu
  await page.keyboard.press("p");
  await page.waitForSelector("[role=\"dialog\"]", { timeout: 5000 });
  await page.getByRole("button", { name: /^Menu$/i }).click();
  await page.waitForSelector("[data-start=\"true\"]", { timeout: 5000 });

  // 6. Endless Mode Launch from 15-Zone Map -> Verify Endless HUD (Sector badge, no egg sockets) -> Menu
  await page.getByRole("button", { name: /15 Zone/i }).click();
  await page.waitForSelector("[data-testid=\"start-endless-btn\"]", { timeout: 5000 });
  await page.locator("[data-testid=\"start-endless-btn\"]").click();
  await page.waitForSelector("[data-testid=\"ability-button\"]", { timeout: 10000 });
  await page.waitForFunction(() => (document.body.textContent || "").includes("S1"), null, { timeout: 5000 });
  assert(
    (await page.locator("[aria-label*=\"Uova dorate\"]").count()) === 0,
    "Endless HUD must omit campaign 3-egg counter"
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector("[role=\"dialog\"]", { timeout: 5000 });
  await page.getByRole("button", { name: /^Menu$/i }).click();
  await page.waitForSelector("[data-start=\"true\"]", { timeout: 5000 });

  // 7. Boss-Unlocked Progression Sync (3/3 Bosses -> Spinosaurus unlocked -> Zone 15 Launch)
  await page.evaluate(() => {
    localStorage.setItem(
      "giurassico3d_save_v1",
      JSON.stringify({
        highestUnlockedLevel: 14,
        amberWallet: 500,
        totalEggsCollected: 15,
        unlockedSpecies: ["raptor", "triceratops", "stegosaurus", "trex", "spinosaurus"],
        unlockedColors: ["emerald", "amber", "cobalt", "bronzeArmor", "magmaCore", "starlight"],
        defeatedBosses: ["ankyloCanyon", "carnoMagma", "spinoMeteor"],
      })
    );
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-start=\"true\"]", { timeout: 15000 });

  // Verify Spinosaurus is now unlocked and selectable in Customizer
  await page.getByRole("button", { name: /Personalizza Dinosauro/i }).click();
  await page.waitForSelector("[data-testid=\"customizer-wallet\"]", { timeout: 5000 });
  const unlockedSpinoBtn = page.getByRole("button", { name: /Spinosauro/i });
  assert((await unlockedSpinoBtn.isDisabled()) === false, "Spinosaurus must unlock after defeating Zone 15 Boss");
  await unlockedSpinoBtn.click();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("[role=\"dialog\"]"), null, { timeout: 5000 });

  // Open 15-Zone Map, confirm 3/3 Boss Badges, and launch Zone 15 (Meteor Crater)
  await page.getByRole("button", { name: /15 Zone/i }).click();
  await page.waitForSelector("[data-testid=\"zonemap-boss-badges\"]", { timeout: 5000 });
  assert(
    ((await page.locator("[data-testid=\"zonemap-boss-badges\"]").textContent()) || "").includes("3/3"),
    "Boss badges should display 3/3 after defeating all bosses"
  );
  const z15PlayBtn = page.locator("[data-testid=\"zone-boss-card-15\"] button");
  assert((await z15PlayBtn.isDisabled()) === false, "Zone 15 must be playable when highestUnlockedLevel is 14");
  await z15PlayBtn.click();
  await page.waitForSelector("[data-testid=\"ability-button\"]", { timeout: 10000 });
  await page.waitForFunction(() => (document.body.textContent || "").includes("15/15"), null, { timeout: 5000 });

  // Return cleanly to Title Menu for Desktop screenshot & Mobile checks
  await page.keyboard.press("Escape");
  await page.waitForSelector("[role=\"dialog\"]", { timeout: 5000 });
  await page.getByRole("button", { name: /^Menu$/i }).click();
  await page.waitForSelector("[data-start=\"true\"]", { timeout: 5000 });

  assert(pageErrors.length === 0, "Uncaught page errors: " + pageErrors.join("; "));
  assert(consoleErrors.length === 0, "Console errors: " + consoleErrors.join("; "));
}'

if [ "$CAPTURE_SCREENSHOTS" = "1" ]; then
  playwright-cli -s="$SESSION" screenshot --filename=.playwright-cli/e2e-desktop-title.png >/dev/null
fi

echo "[E2E] Running Mobile Viewport (390x844) Responsiveness, Ability & Pause Checks (IT & EN)..."
playwright-cli -s="$SESSION" resize 390 844 >/dev/null
playwright-cli -s="$SESSION" run-code 'async (page) => {
  const assert = (cond, msg) => {
    if (!cond) throw new Error("Mobile E2E Assertion Failed: " + msg);
  };

  const checkNoHorizontalOverflow = async (label) => {
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    assert(
      metrics.scrollWidth <= metrics.innerWidth + 1,
      `${label} horizontal overflow: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
    );
  };

  // Mobile Title (IT + EN)
  await checkNoHorizontalOverflow("Mobile Title IT");
  await page.locator("[data-testid=\"language-switch-btn\"]").click();
  await page.waitForFunction(() => document.documentElement.lang === "en", null, { timeout: 5000 });
  await checkNoHorizontalOverflow("Mobile Title EN");

  // Mobile Zone Map
  await page.getByRole("button", { name: /15 Zones/i }).click();
  await page.waitForSelector("[role=\"dialog\"]", { timeout: 5000 });
  await checkNoHorizontalOverflow("Mobile Zone Map EN");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("[role=\"dialog\"]"), null, { timeout: 5000 });

  // Mobile Customizer
  await page.getByRole("button", { name: /Customize Dinosaur/i }).click();
  await page.waitForSelector("[data-testid=\"customizer-wallet\"]", { timeout: 5000 });
  await checkNoHorizontalOverflow("Mobile Customizer EN");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("[role=\"dialog\"]"), null, { timeout: 5000 });

  // Mobile Gameplay HUD (Jump/Slide buttons are gesture-first on mobile; verify ability button & localized Pause control)
  await page.locator("[data-start=\"true\"]").click();
  await page.waitForSelector("[data-testid=\"ability-button\"]", { timeout: 10000 });
  await page.waitForSelector("[aria-label^=\"Pause\"]", { timeout: 5000 });
  await checkNoHorizontalOverflow("Mobile Gameplay HUD EN");

  // Trigger Ability button on Mobile HUD & verify Pause modal has zero overflow
  await page.locator("[data-testid=\"ability-button\"]").click();
  await page.locator("[aria-label^=\"Pause\"]").click();
  await page.waitForSelector("[role=\"dialog\"]", { timeout: 5000 });
  await checkNoHorizontalOverflow("Mobile Pause Modal EN");
  await page.getByRole("button", { name: /Resume Run/i }).click();
  await page.waitForFunction(() => !document.querySelector("[role=\"dialog\"]"), null, { timeout: 5000 });

  // Switch back to IT on Mobile HUD and verify zero overflow
  await page.locator("[data-testid=\"language-switch-btn\"]").click();
  await page.waitForSelector("[aria-label^=\"Pausa\"]", { timeout: 5000 });
  await checkNoHorizontalOverflow("Mobile Gameplay HUD IT");
}'

if [ "$CAPTURE_SCREENSHOTS" = "1" ]; then
  playwright-cli -s="$SESSION" screenshot --filename=.playwright-cli/e2e-mobile-hud.png >/dev/null
fi

echo "[E2E] ALL DESKTOP & MOBILE E2E CHECKS PASSED!"
