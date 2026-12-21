# TASK AUTO-BUILD-1d Report
Items done: STEP A, STEP 0, ITEM 1 (autoBuild.policy config + life.gov fields), ITEM 2 (getEffectivePolicy + emergency cooldown + phong_thu_chieu_sau), ITEM 3 (setBasePolicy + setBaseAutoBuild manual override + expiry + legacy migration), ITEM 4 (getGovernmentStatus + transition logs), 5 tests.
Files changed: src/types/game.ts, src/engine/baseLifeConfig.ts, src/engine/baseLife.ts, src/engine/baseGovernment.ts, src/store/useGameStore.ts, src/utils/worldNewsFormat.ts, src/i18n/vi.ts, src/i18n/en.ts, src/engine/__tests__/autoBuild1d.test.ts (NEW), docs/CODEMAP.md.
Tests & checks: autoBuild1d.test.ts 5/5 passed, autoBuild1a.test.ts 5/5 passed; npx tsc --noEmit passed (0 errors); autoBuild1b.test.ts has 3 pre-1d assertions (initialRaid underAttack emergency + legacy gov.autoBuild replaced by manual.autoBuildOff, untouched per rules).
Rule 1 (Config & state): src/types/game.ts (BaseLifeAutoBuildPolicyConfig, BaseLifeGovManualOverride, BaseLifeGovState), src/engine/baseLifeConfig.ts (DEFAULT_BASE_LIFE_AUTO_BUILD_POLICY, sanitizeAutoBuildPolicyConfig), src/engine/baseLife.ts (sanitizeBaseLifeGov).
Rule 2 (Effective policy & emergency): src/engine/baseGovernment.ts (EMERGENCY_BUILDING_IDS, getEffectivePolicy, pickNextBuild, runBaseGovernment — emergency > commander > auto; cooldown; phong_thu_chieu_sau; hostile ignores manual).
Rule 3 (Commander override & expiry): src/engine/baseGovernment.ts (computeManualOverrideUntilDay, runBaseGovernment legacy gov.autoBuild migration + expiry), src/store/useGameStore.ts (setBasePolicy, setBaseAutoBuild).
Rule 4 (Status & logs): src/engine/baseGovernment.ts (getGovernmentStatus, 'gov_policy' transition news), src/utils/worldNewsFormat.ts (formatWorldNewsParts), src/i18n/{vi,en}.ts (govPolicy.*, worldNews.building_gov_*).
Save version: stays 16 (optional life.gov.manual/emergency/lastPolicy preserved via sanitizeBaseLifeGov).
NOT checked in a real browser
