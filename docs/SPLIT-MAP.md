# SPLIT-MAP — Big-File Modularization Audit (`TASK REF-0`)

Scope: Read-only audit of the 10 largest source files under `src/`. Existing directories only (`src/components/`, `src/components/admin/`, `src/components/base/`, `src/engine/`, `src/store/`, `src/i18n/`, `src/utils/`). Every line number comes directly from `wc -l` / `grep -n` / `sed -n`.

---

## 1. `src/components/BattleScreen.tsx`

- **(a) Metrics**: `4230` lines · `38` importing files (`1` non-test, `37` test files).
- **(b) SECTIONS (blocks >= 80 lines)**:
  - `BattleScreen` (`174–4230`, `4057` lines) — single monolithic React component depending on ~55 `useGameStore` selectors, local UI state, `useI18n`, `useFxSettings`, and helper utilities (`battleDisplay`, `frameFx`, `cardPopupQueue`, `autoLoop`). Notable internal sub-blocks >= 80 lines:
    - Store bindings + prefs/effect setup (`174–554`, `381` lines): Zustand state/actions, layout mode (`phone-portrait` vs desktop), `statusDisplayPrefs` / `combatLogPrefs` persistence.
    - Log/FX/AI/keyboard effects & helpers (`629–1195`, `567` lines): combat log controls, AI/auto turn timer effects (`824–1070`), keyboard shortcut listener (`1071–1195`).
    - `renderLoopControl` + speed/loop popovers (`1351–1775`, `425` lines): depends on `autoRepeatSession`, `autoRepeatLimit`, `autoRepeatDefeatRule`, `loopPopoverOpen`, `battleSpeed`.
    - Card field & grid renderers (`1892–2400`, `509` lines): `renderCardUnitFrame`, `renderCardUnit`, `renderCardLaneCell`, `renderFieldContent` depending on `battle`, `frameFxPopupsMap`, `validBasicTargetIds`, `latestCardFx*`, `rowCollapsed`.
    - `renderSidebarSelectedUnit` (`2401–2661`, `261` lines): selected/inspected unit panel depending on `sidebarUnit`, `inspectedUnitId`, `validBasicTargetIds`.
    - `renderPlayerStatusBar` (`2662–2959`, `298` lines): HP/Shield/SP + `FixedStatusArea` depending on `playerUnit`, `adminConfig`, `compactOneRow`.
    - Phone portrait layout JSX (`2969–3347`, `379` lines): `TurnQueueBar`, phone controls, `ActionStage`, force ratio bar, `CombatLogList`, bottom dock.
    - Desktop/tablet 2-column JSX (`3348–3991`, `644` lines): top header controls, force ratio bar, `renderFieldContent`, action/skill bar, right sidebar (`TurnQueueBar`, `renderSidebarSelectedUnit`, `CombatLogList`).
    - Modals & bottom sheets JSX (`3992–4230`, `239` lines): More menu, Phone skills sheet, Flux picker, Auto-repeat summary, `PrestageDialog`, `BattleSummaryModal`, Phone unit detail sheet, Log/Supplies/Live-report sheets.
- **(c) SPLIT PLAN**:
  - `src/components/BattleLoopControl.tsx`: extract `REPEAT_OPTIONS` + loop/defeat-rule popover UI (`renderLoopControl` + popover state/callbacks via props).
  - `src/components/BattleCardField.tsx`: extract `ROWS_ORDER`, `getTeamAccentVar`, `renderCardUnitFrame`, `renderCardUnit`, `renderCardSideHeader`, `renderEmptyBothLaneLine`, `renderCardLaneCell`, and card grid view (`1892–2270`, `2271–2400` card branch).
  - `src/components/BattlePlayerStatusBar.tsx`: extract `renderPlayerStatusBar` (`2662–2959`).
  - `src/components/BattleSidebarUnitPanel.tsx`: extract `renderSidebarSelectedUnit` (`2401–2661`).
  - `src/components/BattleOverlays.tsx`: extract bottom modals/sheets (`3992–4230`).
  - `src/components/BattleScreen.tsx`: keeps `export function BattleScreen()` orchestrating hooks/AI turn effects + phone/desktop shells and re-exporting extracted types/helpers if needed.
- **(d) RISK**: **high** — dozens of closure-captured local states (`inspectedUnitId`, `selectedSkillId`, `popovers`, `latestCardHandlersRef`, `logExpandNonce`) and 38 test files assert exact `data-testid`, DOM sibling order, and focus/popover state.
- **(e) TESTS**: `batch9.test.tsx`, `battleCardG4a2c.test.tsx`, `battleFxFix.test.tsx`, `battleG3b.test.tsx`, `battleG3c.test.tsx`, `battleG3d.test.tsx`, `battleLayoutG4a2a.test.tsx`, `battleLayoutG4a2b.test.tsx`, `battleLayoutG4aL1.test.tsx`, `battlePhoneP1b.test.tsx`, `battlePolishRound2.test.tsx`, `battleRadarDeclutterG4a3a.test.tsx`, `battleRedesign.test.tsx`, `battleSidebarPanelSb2.test.tsx`, `battleSidebarStatusSb1.test.tsx`, `battleTurnQueueQ1.test.tsx`, `battleVfxG3a.test.tsx`, `cardFramesF2b2ea.test.tsx`, `cardPopStatusPop1.test.tsx`, `cardRowCollapseF2b2eb.test.tsx`, `combatLogG4a2d.test.tsx`, `eventShow1.test.tsx`, `f2aPlus.test.tsx`, `fluxTransferPickerB3.test.tsx`, `g4bSActionStage.test.tsx`, `loopDefeatSpeedLp2.test.tsx`, `loopDiagnosis.test.tsx`, `loopSiege.test.tsx`, `prestageDialog.test.tsx`, `st1Ui.test.tsx`, `statusBoardG4a3b.test.tsx`, `statusChipC2.test.tsx`, `statusChipG4aC1.test.tsx`, `statusChipsG4a1.test.tsx`, `turnStepLine.test.tsx`, `battleKindsK1.test.tsx`, `suppliesBattleCs2.test.tsx`, `vouchersB.test.tsx`.
- **(f) EXTRACTION ORDER**:
  1. `REF-BattleScreen-1`: Move `renderPlayerStatusBar` + `getTeamAccentVar` -> `src/components/BattlePlayerStatusBar.tsx` (pure props UI).
  2. `REF-BattleScreen-2`: Move `renderSidebarSelectedUnit` -> `src/components/BattleSidebarUnitPanel.tsx`.
  3. `REF-BattleScreen-3`: Move `renderCardUnitFrame`/`renderCardUnit`/`renderCardLaneCell` -> `src/components/BattleCardField.tsx`.
  4. `REF-BattleScreen-4`: Move `renderLoopControl` + `REPEAT_OPTIONS` -> `src/components/BattleLoopControl.tsx`.
  5. `REF-BattleScreen-5`: Move shared bottom modals/sheets JSX (`3992–4230`) -> `src/components/BattleOverlays.tsx`.

---

## 2. `src/components/BattleRadarView.tsx`

- **(a) Metrics**: `3703` lines · `23` importing files (`2` non-test likely, `21` test files).
- **(b) SECTIONS (blocks >= 80 lines)**:
  - `ClassCenterIcon` (`255–367`, `113` lines) — `memo` SVG icon component; depends only on props (`classId`, `isStructure`, `scale`, `facingAngle`) + `STAR_DOTS` / fill color.
  - `buildRowLanes` (`498–733`, `236` lines) — pure lane-layout geometry helper; depends on `TokenPos`/`RowLaneRect` types, `DESKTOP_RADAR_TOKEN_RADIUS`, `PHONE_EMPTY_LANE_HEIGHT_PX`, `battleSizeClass`.
  - `computeUnitPositions` (`734–862`, `129` lines) — pure unit coordinate distributor inside `RowLaneRect[]`; depends on `buildRowLanes` output + `computeLaneTokenRadius`.
  - `RadarUnitMarker` (`863–1596`, `734` lines) — `memo` SVG marker component (arcs, status rings, tooltips, hit/target highlights); depends on `ClassCenterIcon`, `getMarkerShape`, `getPolygonPoints`/`getDiamondPoints`/`getFortressPoints`, `getTeamHex`, and marker props.
  - `BattleRadarView` (`1597–3703`, `2107` lines) — root radar tactical view depending on props (`battle`, `vfx`, `layoutMode`, selection callbacks), internal `useMemo`/`useEffect` state (zoomed lane, popup flight queues, bubbles, lane layout, `RadarBlip`/`BattleUnitFrame` zoomed cards), and JSX SVG + legend/floating label overlays (`activeFloatingLabels` `2421–2631` = 211 lines; SVG lane bands `2818–3187` = 370 lines; collapsible legend `3378–3578` = 201 lines).
- **(c) SPLIT PLAN**:
  - `src/utils/radarLayout.ts`: extract pure geometry & formatting helpers (`TokenPos`, `RowLaneRect`, `RadarZoomedLaneKey`, `MarkerShapeKind`, `DESKTOP_RADAR_RING_DIAMETER_PX`, `DESKTOP_RADAR_TOKEN_RADIUS`, `PHONE_EMPTY_LANE_HEIGHT_PX`, `getMarkerShape`, `getPolygonPoints`, `getDiamondPoints`, `getFortressPoints`, `getRadarLaneBuffParts`, `formatRadarLaneBuffText`, `formatRadarLaneHeaderText`, `computeLaneTokenRadius`, `buildRowLanes`, `computeUnitPositions`).
  - `src/components/RadarUnitMarker.tsx`: extract `STAR_DOTS`, `getTeamHex`, `ClassCenterIcon`, and `RadarUnitMarker` (`255–367`, `863–1596`).
  - `src/components/RadarLegendOverlay.tsx`: extract collapsible tactical legend JSX (`3378–3578`) + floating popup/speech-bubble overlays (`3579–3703`).
  - `src/components/BattleRadarView.tsx`: keeps `BattleRadarView` container, hooks/effects, main SVG canvas, and re-exports all existing public symbols (`TokenPos`, `RowLaneRect`, `buildRowLanes`, `computeUnitPositions`, etc.).
- **(d) RISK**: **medium** — `buildRowLanes`/`computeUnitPositions`/`RadarUnitMarker` are already mostly pure and easy to move, while `BattleRadarView`'s floating popup queue, hover tooltip, and `foreignObject` zoom effects share tightly coupled refs/timers tested by 21 radar suites.
- **(e) TESTS**: `battleFxFix2.test.tsx`, `battleFxFix.test.tsx`, `battleG3b.test.tsx`, `battleG3c.test.tsx`, `battleG3d.test.tsx`, `battlePolishRound2.test.tsx`, `battleRadarDeclutterG4a3a.test.tsx`, `battleRadarTactical.test.tsx`, `battleRedesign.test.tsx`, `battleVfxG3a.test.tsx`, `fxLargeF2b2g.test.tsx`, `loopDefeatSpeedLp2.test.tsx`, `radarLargeF2b2c.test.tsx`, `radarMediumF2b2b.test.tsx`, `radarPopupFlight1.test.tsx`, `radarSizeLayoutF2b2a.test.tsx`, `radarZoomFramesF2b2d2.test.tsx`, `radarZoomStatusF2b2d.test.tsx`, `statusChipC2.test.tsx`, `statusChipG4aC1.test.tsx`, `statusChipsG4a1.test.tsx`.
- **(f) EXTRACTION ORDER**:
  1. `REF-BattleRadarView-1`: Move pure lane geometry & SVG shape helpers -> `src/utils/radarLayout.ts` (re-export from `BattleRadarView.tsx`).
  2. `REF-BattleRadarView-2`: Move `ClassCenterIcon` + `RadarUnitMarker` -> `src/components/RadarUnitMarker.tsx`.
  3. `REF-BattleRadarView-3`: Move collapsible legend + floating label/bubble overlays (`3378–3703`) -> `src/components/RadarLegendOverlay.tsx`.

---

## 3. `src/engine/combat.ts`

- **(a) Metrics**: `6403` lines · `86` importing files (`13` non-test, `73` test files).
- **(b) SECTIONS (blocks >= 80 lines)**:
  - Unit status/stat/skill loadout helpers (`177–457`, `281` lines) — `hasStatus`, `getStatus`, `isUnitStealthed`, `getEffectiveUnitSpeed`/`Defense`/`Dodge`, `getEffectiveAttackDamageMult`, `NPC_ROLE_SKILL_PRIORITY`, `buildNpcSkillLoadout`; depends on `statusEffects`, `skills`, `CombatUnit`.
  - `buildCombatUnit` (`458–650`, `193` lines) — builds `CombatUnit` from pilot/NPC stats & passives; depends on `stats`, `skills`, `buildNpcSkillLoadout`.
  - Turn order & queue snapshot helpers (`651–826`, `176` lines) — `getTeamColorRole`, `sortTurnOrder`, `createRoundHpSnapshot`, `reconcileRemainingTurnOrder`, `buildTurnQueue`.
  - `createInitialBattleState` (`854–1737`, `884` lines) — sector enemy/ally setup, threat/life modifiers, buff cards, NPC supplies, prestage; depends on `buildCombatUnit`, `events`, `threat`, `chiVien`, `npcSupply`.
  - Targeting & shield/damage helpers (`1738–2861`, `1124` lines) — includes `applyDamageToUnit` (`1950–2495`, `546` lines), `applyShieldCracked` (`2506–2600`, `95` lines), `resolveSpTransfer` (`2726–2861`, `136` lines), `getValidEnemyTargets`/`getValidAllyTargets`/`applyShieldThenHull`.
  - `resolveUnitAction` + `resolveUnitActionCore` (`2867–5539`, `2673` lines) — huge core turn engine (`resolveUnitActionCore` `2961–5539` = `2579` lines): start-of-turn HoT/DoT/status ticks (`3012–3304`), charged shot (`3305–3379`), defend (`3380–3453`), 38-skill switch (`3454–5276`), basic attack (`5277–5539`).
  - AI tactical & turn orchestrators + rewards (`5540–6403`, `864` lines) — `canSupportCastBuffSkill`, `pickFluxCount` (`5677–5824`, `148` lines), `chooseAiDecision` (`5825–6038`, `214` lines), `resolveMultiStepTurn` (`6055–6214`, `160` lines), `calculateSingleEnemyReward`/`calculateBattleRewards` (`6227–6403`, `177` lines).
- **(c) SPLIT PLAN**:
  - `src/engine/combatStats.ts`: extract `hasStatus`, `getStatus`, `isUnitStealthed`, `getEffectiveUnitSpeed`/`Defense`/`Dodge`, `getEffectiveAttackDamageMult`, `NPC_ROLE_SKILL_PRIORITY`, `buildNpcSkillLoadout`, `buildCombatUnit`, `getTeamColorRole`.
  - `src/engine/combatTargeting.ts`: extract `LONG_RANGE_SKILL_EFFECTS`, `isRangedUnit`, `isLongRangeAction`, `getValidEnemyTargets`, `getValidAllyTargets`, `getAdjacentUnits`, `hydrateFxUnits`, `applyShieldThenHull`, `applyShieldCracked`, `applyDamageToUnit`.
  - `src/engine/combatInit.ts`: extract `ARCHETYPE_ROSTER_BY_SIZE`, `getEnemyArchetypeRoster`, `createInitialBattleState`, `sortTurnOrder`, `createRoundHpSnapshot`, `reconcileRemainingTurnOrder`, `buildTurnQueue`.
  - `src/engine/combatAi.ts`: extract `SUPPORT_BUFF_SKILL_IDS`, `canSupportCastBuffSkill`, `computeFluxBattlePressure`, `pickFluxCount`, `chooseAiDecision`, `resolveMultiStepTurn`, `clearRevealedFlags`.
  - `src/engine/combatRewards.ts`: extract `calculateSingleEnemyReward`, `calculateBattleRewards`.
  - `src/engine/combatSkills.ts`: extract skill switch branches (`3454–5276`) & `resolveSpTransfer` (`2726–2861`) called by `resolveUnitActionCore`.
  - `src/engine/combat.ts`: keeps `resolveUnitAction` / `resolveUnitActionCore` skeleton (~600 lines) and re-exports every existing exported function/type/const so all 86 importers keep `from '../engine/combat'`.
- **(d) RISK**: **high** — circular imports between `combatInit`/`combatSkills`/`combatAi`/`resolveMultiStepTurn`, deterministic seeded RNG call order in `createInitialBattleState` and `resolveUnitActionCore`, and 73 engine/UI test suites.
- **(e) TESTS** (73 files): `engine.test.ts`, `battleKindsK1.test.tsx`, `battleSizeF2b1.test.tsx`, `battleRewardsEconLossA.test.tsx`, `buffCards1.test.ts`, `buffSupplies1.test.ts`, `buffSuppliesCs5.test.tsx`, `cardTiers1.test.ts`, `enrageE2.test.ts`, `enrageE2b.test.tsx`, `eventNoCap1.test.ts`, `eventsE1a.test.tsx`, `fluxTransferB2a.test.ts`, `fluxTransferB2c.test.ts`, `formation.test.ts`, `formationLanes.test.ts`, `lidarAutoStA2.test.ts`, `lidarStealthStA1.test.ts`, `life4.test.ts`, `npcBuffCards2.test.ts`, `npcRoleSkillsNpcSk1.test.ts`, `npcSupplyCs6a.test.ts`, `npcSupplyUseCs6b.test.ts`, `passiveStatsS1c1.test.ts`, `prestage.test.ts`, `radarCombatRad1a2.test.ts`, `reinforcementsReinf1.test.ts`, `sh2bShieldMult.test.ts`, `shieldRegen.test.ts`, `skillConfigS1b.test.ts`, `skillModsA2a.test.ts`, `skillPackS1c3.test.ts`, `skillSpecsS1c2.test.ts`, `spEconomyB1.test.ts`, `statusRegistryS1a.test.ts`, `stealthLogMask1.test.ts`, `suppliesBattleCs2.test.tsx`, `suppliesCs1.test.ts`, `supplyAiCs4.test.ts`, `supplyScanStA3.test.ts`, `supportPackMg1a.test.ts`, `supportPackMg1b.test.ts`, `threat1b.test.ts`, `turnPhase.test.ts`, plus component battle tests.
- **(f) EXTRACTION ORDER**:
  1. `REF-combat-1`: Move `calculateSingleEnemyReward` + `calculateBattleRewards` (`6227–6403`) -> `src/engine/combatRewards.ts` (pure, leaf dependency).
  2. `REF-combat-2`: Move turn-order & queue helpers (`651–826`) -> `src/engine/combatTurnOrder.ts` or include in `src/engine/combatInit.ts` step 1.
  3. `REF-combat-3`: Move unit stat/status/loadout + `buildCombatUnit` (`177–650`) -> `src/engine/combatStats.ts`.
  4. `REF-combat-4`: Move targeting & `applyShieldThenHull`/`applyShieldCracked`/`applyDamageToUnit` (`1738–2672`) -> `src/engine/combatTargeting.ts`.
  5. `REF-combat-5`: Move `createInitialBattleState` (`827–1737`) -> `src/engine/combatInit.ts`.
  6. `REF-combat-6`: Move `chooseAiDecision` + `pickFluxCount` + `resolveMultiStepTurn` (`5540–6226`) -> `src/engine/combatAi.ts` (inject `resolveUnitAction` callback or import from `combat.ts` to avoid cycle).
  7. `REF-combat-7`: Move `resolveSpTransfer` + 38-skill switch body (`2685–2861`, `3454–5276`) -> `src/engine/combatSkills.ts`.

---

## 4. `src/engine/migration.ts`

- **(a) Metrics**: `3138` lines · `190` importing files (`29` non-test, `161` test files).
- **(b) SECTIONS (blocks >= 80 lines)**:
  - Re-exports & base/world-clock/UI/frameFx/threat config sanitizers (`440–939`, `500` lines) — `sanitizeWorldTimeConfig`, `sanitizeWorldClock`, `sanitizeFrameFxConfig`, `DEFAULT_THREAT_CONFIG`, `sanitizeThreatConfig`.
  - `createDefaultAdminConfig` (`940–1067`, `128` lines) — constructs default `AdminConfig` combining `DEFAULT_*` sub-configs (`threat`, `baseLife`, `nation`, `events`, `wpShop`, etc.).
  - One-time admin/pilot config migrations (`1068–1402`, `335` lines) — `applyDefaultSwitchesOn`, `applyEventsMonthV1Migration`, `applyWpWeekMonthsV1Migration`, `applyMerchantEventsV1Migration`, `applyBannerDefaultsV1Migration`, `applyIntelBagMigration`, `applyIntelDefaultsV2Migration`, `applyDefaultAutoSuppliesOnToPilot`.
  - `createFreshCampaignState` (`1435–1529`, `95` lines) — new-save initializer (`PilotAccount`, `shopStock`, `baseStates`, `wpMarketOffers`, etc.).
  - `sanitizeGearSkills` + `convertLegacyItemInstance` (`1530–1739`, `210` lines) — legacy skill-slot/item format normalizers.
  - `migrateV14ToV15` + `migrateV15ToV16` (`1740–1856`, `117` lines) — schema version steps (module bag + `vssRank`/`wpShop`).
  - `migrateSaveData` (`1857–3138`, `1282` lines) — master save loader/sanitizer: `rawAdmin` sanitization (`1867–2165`), pilot `gears`/`baseStates`/modules/consumables/nation sanitization (`2189–2805`), shop stock migration (`2806–2924`), and pre-v14 legacy fallback (`2925–3138`).
- **(c) SPLIT PLAN**:
  - `src/engine/adminConfigMigration.ts`: move `DEFAULT_WORLD_TIME_CONFIG`, `DEFAULT_FRAME_FX_CONFIG`, `DEFAULT_THREAT_CONFIG`, `createDefaultAdminConfig`, `cloneAdminConfig`, all `sanitize*Config` / `apply*Migration` helpers (`442–1434`).
  - `src/engine/legacyItemMigration.ts`: move `sanitizeGearSkills`, `convertLegacyItemInstance`, `migrateV14ToV15`, `migrateV15ToV16`, and the pre-v14 legacy fallback branch (`1530–1856`, `2925–3138`).
  - `src/engine/campaignInit.ts`: move `createFreshCampaignState` (`1435–1529`) and `PersistedCampaignState`.
  - `src/engine/migration.ts`: keeps `CURRENT_SAVE_VERSION`, `migrateSaveData` (with pilot/shop sanitization split into clean helpers), and re-exports every symbol so all 190 importers remain unchanged.
- **(d) RISK**: **medium** — `190` importers (`29` app files, `161` tests) rely on exact default values, one-time migration flags (`switchesOnV1`, `eventsMonthV1`, etc.), and seeded RNG parity in `createFreshCampaignState`/`migrateSaveData`.
- **(e) TESTS** (`161` files): `activeSlotsSkslotA.test.tsx`, `admTune1.test.ts`, `baseSiegeA.test.ts`, `batch3.test.ts`, `batch5a.test.ts`, `boxCapacity.test.ts`, `buffCards1.test.ts`, `cardTiers1.test.ts`, `cloudSave.test.tss`, `engine.test.ts`, `eventsE1a.test.tsx`, `eventsMonthA.test.tsx`, `inventoryShopAdmin.test.ts`, `life1a.test.ts`, `life2.test.ts`, `nat1a.test.ts`, `threat1a.test.ts`, `vouchersB.test.tsx`, `wpShop*.test.ts*`, plus all component tests importing `createDefaultAdminConfig`/`migrateSaveData`. (Actual file list via `grep -rlE "from '.*(/|\./)migration'" src/*/__tests__`.)
- **(f) EXTRACTION ORDER**:
  1. `REF-migration-1`: Move `createFreshCampaignState` + `PersistedCampaignState` (`643–668`, `1435–1529`) -> `src/engine/campaignInit.ts`.
  2. `REF-migration-2`: Move `DEFAULT_*_CONFIG`, `sanitize*`, `createDefaultAdminConfig`, `cloneAdminConfig`, `apply*Migration` (`456–1434`) -> `src/engine/adminConfigMigration.ts`.
  3. `REF-migration-3`: Move `sanitizeGearSkills`, `convertLegacyItemInstance`, `migrateV14ToV15`, `migrateV15ToV16`, pre-v14 block (`1530–1856`, `2925–3138`) -> `src/engine/legacyItemMigration.ts`.

---

## 5. `src/store/useGameStore.ts`

- **(a) Metrics**: `9595` lines · `311` importing files (`88` non-test, `223` test files).
- **(b) SECTIONS (blocks >= 80 lines & feature-slice grouping)**:
  - `GameStoreState` type definitions (`651–1171`, `521` lines) — public Zustand store contract.
  - `finalizeBattleOutcome` (`1258–2100`, `843` lines) — pure-ish helper taking `(set, get, battle, outcome, nowMs)` for rewards, EXP/buff cards, pirate/siege/garrison/mission/world-clock catches, auto-repeat & summary; depends on ~15 engines (`combat`, `frontline`, `events`, `baseLife`, `chiVien`, `baseMissions`, `skills`).
  - `launchBattleForSector` (`2105–2304`, `200` lines) — builds battle state + enemy modifiers + pirate intercept; depends on `createInitialBattleState`, `consumeAutoVoucher`, `frontline`.
  - `runMonthTick` (`2322–2433`, `112` lines) — shared month advance helper (`applyQueuedMonthTicks` `2434–2468`) used by `advanceMonth` & `tickWorldClock`.
  - **Slice: UI / Campaign / Hangar / Tactics / Auto-Repeat** (`2519–3471`, `953` lines) — includes `startAutoRepeat` (`3271–3425`, `155` lines).
  - **Slice: Map / World Clock / Base Life** (`3472–3653`, `3924–4260`, `519` lines) — includes `tickWorldClock` (`4022–4147`, `126` lines), `repairBaseHp`/`Shield`, `recruitGarrison`, `hireSupport`, `buyBaseSupply`, `startBuild`/`cancelBuild`, `doScoutMission`.
  - **Slice: Nation** (`3654–3923`, `270` lines) — `hireManager`, `assignManager`, `recallManager`, `dismissManager`, `setManagerLock`, `setManagersAuto`, `resolveInboxItem`, `withdrawNationToCommander`, `exchangeNationWp`, `buyIntelItem`, `summonIntelMerchant`, `transferNationToBase`, `setPolicySlot`, `setPolicySlotAuto`.
  - **Slice: Inventory / Shop / Vouchers / Cards / Buffs** (`4261–6037`, `1777` lines) — includes `redeemVouchers` (`5156–5277`, `122` lines), `redeemCard` (`5278–5402`, `125` lines), `useConsumable` (`5707–5906`, `200` lines).
  - **Slice: Battle** (`6038–7397`, `1360` lines) — includes `useBattleSupply` (`6156–6255`, `100` lines), `performPlayerAction` (`6256–6518`, `263` lines), `performAutoPlayerTurn` (`6519–6963`, `445` lines), `performAiTurn` (`6964–7246`, `283` lines).
  - **Slice: Admin & Cheats** (`7398–8923`, `1526` lines) — includes `applyMapPack` (`8089–8178`, `90` lines), `applyWorldAndResetProgress` (`8179–8298`, `120` lines), `adminGiveSupply` (`8336–8425`, `90` lines), `adminUpdateConfig` (`8442–8923`, `482` lines).
  - **Slice: Save / Import / Persist / Rehydrate** (`8924–9595`, `672` lines) — includes `exportSaveStateSnapshot`/`importSaveFromEnvelope`/`undoSaveImport`, `partialize`, `onRehydrateStorage` (`9159–9595`, `437` lines).
- **(c) SPLIT PLAN** (keeping `useGameStore` ONE Zustand object via slice creators `(set, get) => ({ ... })`):
  - `src/store/nationSlice.ts`: **SAFE** — move Nation actions (`3654–3923`) into `createNationSlice(set, get)`.
  - `src/store/baseLifeSlice.ts`: **SAFE** — move Base Life + World/Map actions (`3472–3653`, `3924–4260`) + `runMonthTick` / `applyQueuedMonthTicks` (`2305–2468`) into `createBaseLifeWorldSlice(set, get)`.
  - `src/store/shopInventorySlice.ts`: **SAFE** — move Inventory + Shop + Vouchers/Cards/Consumables (`4261–6037`) into `createShopInventorySlice(set, get)`.
  - `src/store/adminSlice.ts`: **SAFE** — move Admin cheats + `adminUpdateConfig` (`7398–8923`) into `createAdminSlice(set, get)`.
  - `src/store/battleOutcome.ts` + `src/store/battleSlice.ts`: **SAFE WITH CARE** — extract `finalizeBattleOutcome` (`1258–2100`), `launchBattleForSector` (`2105–2304`), and Battle actions (`6038–7397`); keep `startAutoRepeat` invoking `launchBattleForSector` cleanly.
  - `src/store/saveSlice.ts`: **KEEP IN `useGameStore.ts` (DO NOT SPLIT `persist` CONFIG)** — `persist(...)` middleware (`partialize`, `migrate`, `onRehydrateStorage` `9131–9595`) + `subscribe` / provider registrations (`9560–9595`) + `exportSaveStateSnapshot`/`importSaveFromEnvelope` touch every slice atomically and carry `localStorage` device-pref ordering constraints; only `buildSaveSnapshotFromState` (`622–650`) and import/export helpers (`8924–9130`) may move if kept sync with `partialize`.
  - `src/store/useGameStore.ts`: composes slices inside `create<GameStoreState>()(persist((set, get) => ({ ... }), ...))` and re-exports `MonthTickStateSlice`, `runMonthTick`, `isBattleActive`, `SaveSnapshotPayload`, `ShopSubTab`, `GameStoreState`, `ENABLE_ADMIN_CP`, `ADMIN_UNLOCK_STORAGE_KEY`.
- **(d) RISK**: **high** — `311` importers (`223` test files) rely on atomic `set()` state transitions across `finalizeBattleOutcome`, `tickWorldClock`, and `onRehydrateStorage` (e.g. `pendingDays`, `autoRepeatSession`, `setActiveMapPack`).
- **(e) TESTS** (`223` files): `cardTiers1.test.ts`, `batch3.test.ts`, `cratePrice1.test.tsx`, `mapFixesC3b.test.tsx`, `activeSlotsSkslotA.test.tsx`, `voiceChat1a.test.ts`, `pirates.test.ts`, `supplyAiCs4.test.ts`, `buffCards1.test.ts`, `enrageE2b.test.tsx`, `threat1b.test.ts`, `saveV10Migration.test.ts`, `supplyShopCs3a.test.ts`, `life2.test.ts`, `life3.test.ts`, `life4.test.ts`, `life5.test.ts`, `life6.test.ts`, `cmd*.test.ts*`, `nat*.test.ts*`, `wpShop*.test.ts*`, `battle*.test.tsx`, `cloudSave.test.ts` (full list via `grep -rlE "from '.*(/|\./)useGameStore'" src/*/__tests__`).
- **(f) EXTRACTION ORDER**:
  1. `REF-useGameStore-1`: Move Nation slice (`3654–3923`) -> `src/store/nationSlice.ts` (`createNationSlice`).
  2. `REF-useGameStore-2`: Move Base Life + World/Map slice (`2305–2468`, `3472–3653`, `3924–4260`) -> `src/store/baseLifeSlice.ts`.
  3. `REF-useGameStore-3`: Move Admin/Cheats/Config slice (`7398–8923`) -> `src/store/adminSlice.ts`.
  4. `REF-useGameStore-4`: Move Shop/Inventory/Vouchers/Cards slice (`4261–6037`) -> `src/store/shopInventorySlice.ts`.
  5. `REF-useGameStore-5`: Move `finalizeBattleOutcome` + `launchBattleForSector` (`1172–2304`) -> `src/store/battleOutcome.ts`.
  6. `REF-useGameStore-6`: Move Battle slice (`6038–7397`) -> `src/store/battleSlice.ts` (keep `persist` + `onRehydrateStorage` in `useGameStore.ts`).

---

## 6. `src/components/AdminPanel.tsx`

- **(a) Metrics**: `6981` lines · `45` importing files (`1` non-test, `44` test files).
- **(b) SECTIONS (blocks >= 80 lines)**:
  - Top-level helpers & draft inputs (`274–564`, `291` lines): `AdminTabBar` (`274–321`), `CardPopupZoneDraftInput` (`322–387`), `LogExpandedRoundsDraftInput` (`388–466`), `CardFramesPerRowDraftInput` (`467–564`, `98` lines).
  - `AdminPanel` (`565–6981`, `6417` lines) — root modal depending on `useGameStore` selectors, local form state for cheats/generators/drafts, `AdminSectionsProvider`, and 13 tab panels (>= 80 lines each):
    - State/selectors & shell (`565–874`, `310` lines)
    - `pilot` tab (`875–1300`, `426` lines)
    - `items` tab (`1301–1677`, `377` lines)
    - `starter` tab (`1678–2066`, `389` lines)
    - `shop` tab (`2067–2745`, `679` lines)
    - `skills` tab (`2746–3258`, `513` lines)
    - `battle` tab (`3259–4513`, `1255` lines)
    - `display` tab (`4514–5678`, `1165` lines)
    - `campaign` tab (`5679–5948`, `270` lines)
    - `baselife` tab (`5949–6060`, `112` lines)
    - `nation` tab (`6061–6197`, `137` lines)
    - `formation` tab (`6198–6645`, `448` lines)
    - `system` tab (`6646–6981`, `336` lines)
- **(c) SPLIT PLAN** (into existing `src/components/admin/` folder, matching `BaseLifeAdminBlocks`/`NationAdminBlocks`):
  - `src/components/admin/AdminPilotItemsStarterTabs.tsx` (or separate `AdminPilotTab.tsx`, `AdminItemsTab.tsx`, `AdminStarterTab.tsx`): extract `pilot`, `items`, `starter` tabs (`875–2066`).
  - `src/components/admin/AdminShopTab.tsx`: extract `shop` tab (`2067–2745`).
  - `src/components/admin/AdminSkillsTab.tsx`: extract `skills` tab (`2746–3258`).
  - `src/components/admin/AdminBattleTab.tsx`: extract `battle` tab (`3259–4513`).
  - `src/components/admin/AdminDisplayTab.tsx`: extract `LogExpandedRoundsDraftInput`, `CardFramesPerRowDraftInput`, `CardPopupZoneDraftInput` + `display` tab (`322–564`, `4514–5678`).
  - `src/components/admin/AdminFormationSystemTabs.tsx`: extract `formation` + `system` tabs (`6198–6981`).
  - `src/components/AdminPanel.tsx`: keeps `<AdminPanel />` shell, `<AdminTabBar />`, `<AdminSearch />`, and lightweight wrapper tabs (`campaign`, `baselife`, `nation`), re-exporting `AdminPanel`.
- **(d) RISK**: **low** — AdminPanel tabs are cleanly isolated behind `{tab === '...' && (...)}` inside `AdminSectionsProvider` and share only `adminConfig`, `adminUpdateConfig`, and tab-local form state.
- **(e) TESTS** (`44` files): `admUi1.test.tsx`, `admUi2.test.tsx`, `adminUx1.test.tsx`, `adminUx3a.test.tsx`, `adminUx3b.test.tsx`, `adminUx4.test.tsx`, `adminUx5.test.tsx`, `adminCapacityAdmCap.test.tsx`, `adminMaxLevel.test.tsx`, `admindesc3a..8.test.tsx`, `batch4.test.tsx`, `bfundd.test.tsx`, `cardFramesF2b2ea.test.tsx`, `e1bEventsUi.test.tsx`, `eventsMonthC.test.tsx`, `frameFxPop1.test.tsx`, `life10a.test.tsx`, `life10b.test.tsx`, `logRounds.test.tsx`, `nat10a.test.tsx`, `nat10b.test.tsx`, `noticeBannerU2b.test.tsx`, `popupScale.test.tsx`, `prep3.test.tsx`, `st1Ui.test.tsx`, `statusChipsG4a1.test.tsx`, `supplyShopUiCs3b.test.tsx`, `threat1c.test.tsx`, `mapPackAdminC2a.test.tsx`, `battlePenaltyEconLossB.test.tsx`, `battleRewardsEconLossA.test.tsx`, `frontline.test.ts`.
- **(f) EXTRACTION ORDER**:
  1. `REF-AdminPanel-1`: Move `display` tab + draft inputs (`322–564`, `4514–5678`) -> `src/components/admin/AdminDisplayTab.tsx`.
  2. `REF-AdminPanel-2`: Move `battle` tab (`3259–4513`) -> `src/components/admin/AdminBattleTab.tsx`.
  3. `REF-AdminPanel-3`: Move `shop` + `skills` tabs (`2067–3258`) -> `src/components/admin/AdminShopTab.tsx` + `src/components/admin/AdminSkillsTab.tsx`.
  4. `REF-AdminPanel-4`: Move `pilot` + `items` + `starter` tabs (`875–2066`) -> `src/components/admin/AdminPilotTab.tsx` / `AdminItemsTab.tsx` / `AdminStarterTab.tsx`.
  5. `REF-AdminPanel-5`: Move `formation` + `system` tabs (`6198–6981`) -> `src/components/admin/AdminFormationTab.tsx` + `src/components/admin/AdminSystemTab.tsx`.

---

## 7. `src/components/admin/NationAdminBlocks.tsx`

- **(a) Metrics**: `3171` lines · `2` direct importing files (`1` non-test: `AdminPanel.tsx`, `1` test file: `admindesc1.test.tsx`).
- **(b) SECTIONS (blocks >= 80 lines)**:
  - Shared helpers & hooks (`78–239`, `162` lines): `formatNum`, `buildEffectLiveExample`, `LiveNumberInput` (`136–199`), `ResetSectionButton`, `useNationConfigEditor`.
  - `NationHrBlock` (`317–611`, `295` lines) — HR hiring/dismissal/weights/cost config; depends on `useNationConfigEditor`, `LiveNumberInput`.
  - `NationManagerEffectsBlock` (`612–839`, `228` lines) — manager effect rows editor; depends on `useNationConfigEditor`, `EffectRowsEditor`.
  - `EffectRowsEditor` (`852–967`, `116` lines) — reusable key/value effect table; depends on `EFFECT_KEYS`, `buildEffectLiveExample`.
  - `NationInboxAutoBlock` (`968–1122`, `155` lines) — inbox & auto-assign config.
  - `NationRiskBlock` (`1123–1247`, `125` lines) — treason/embezzlement risk config.
  - `NationWithdrawBlock` (`1248–1359`, `112` lines) — treasury withdrawal rules.
  - `NationPoliciesBlock` (`1360–1569`, `210` lines) — policy catalog & slots editor; uses `EffectRowsEditor`.
  - `NationCouncilBlock` (`1570–1726`, `157` lines) — leader term & approval config.
  - `NationEnemyBlock` (`1727–2123`, `397` lines) — enemy faction names/terms/roster config.
  - `NationEnemyDoctrinesBlock` (`2124–2227`, `104` lines) — enemy doctrine catalog editor.
  - `NationEnemyIntelBlock` (`2228–2439`, `212` lines) — merchant & intel fog config.
  - `NationBattleFundBlock` (`2449–2835`, `387` lines) — battle CR/WP fund split & tax (`calcSampleSplit`).
  - `NationWpExchangeBlock` (`2842–3095`, `254` lines) — WP exchange rate config.
  - *(Note: `NationSwitchesBlock` `240–316` = 77 lines and `NationBaseAidBlock` `3096–3171` = 76 lines are < 80 lines.)*
- **(c) SPLIT PLAN** (into existing `src/components/admin/` folder):
  - `src/components/admin/nationAdminShared.tsx`: extract shared UI/hook primitives (`MAX_*`, `NationBlockProps`, `formatNum`, `buildEffectLiveExample`, `LiveNumberInput`, `ResetSectionButton`, `useNationConfigEditor`, `EffectRowsEditor`).
  - `src/components/admin/NationHrAdminBlocks.tsx`: extract `NationSwitchesBlock`, `NationHrBlock`, `NationManagerEffectsBlock`, `NationInboxAutoBlock`, `NationRiskBlock` (`240–1122`).
  - `src/components/admin/NationGovernanceAdminBlocks.tsx`: extract `NationWithdrawBlock`, `NationPoliciesBlock`, `NationCouncilBlock` (`1248–1726`).
  - `src/components/admin/NationEnemyAdminBlocks.tsx`: extract `NationEnemyBlock`, `NationEnemyDoctrinesBlock`, `NationEnemyIntelBlock` (`1727–2439`).
  - `src/components/admin/NationFundAdminBlocks.tsx`: extract `NationBattleFundBlock`, `NationWpExchangeBlock`, `NationBaseAidBlock` (`2440–3171`).
  - `src/components/admin/NationAdminBlocks.tsx`: becomes thin barrel re-exporting all 13 `Nation*Block` components so `AdminPanel.tsx` imports stay identical.
- **(d) RISK**: **low** — each exported block is stateless except local `AdminSections` / `useNationConfigEditor()` (`adminConfig.nation` + `adminUpdateConfig`), with zero circular dependencies.
- **(e) TESTS**: `admindesc1.test.tsx` (direct), plus indirect via `AdminPanel.tsx`: `nat10a.test.tsx`, `nat10b.test.tsx`, `admindesc3a..8.test.tsx`, `adminUx1.test.tsx`, `adminUx3b.test.tsx`, `adminUx5.test.tsx`, `bfundd.test.tsx`.
- **(f) EXTRACTION ORDER**:
  1. `REF-NationAdminBlocks-1`: Move shared hook/inputs (`78–239`, `840–967`) -> `src/components/admin/nationAdminShared.tsx`.
  2. `REF-NationAdminBlocks-2`: Move `NationBattleFundBlock` + `NationWpExchangeBlock` + `NationBaseAidBlock` (`2440–3171`) -> `src/components/admin/NationFundAdminBlocks.tsx`.
  3. `REF-NationAdminBlocks-3`: Move `NationEnemyBlock` + `NationEnemyDoctrinesBlock` + `NationEnemyIntelBlock` (`1727–2439`) -> `src/components/admin/NationEnemyAdminBlocks.tsx`.
  4. `REF-NationAdminBlocks-4`: Move `NationWithdrawBlock` + `NationPoliciesBlock` + `NationCouncilBlock` (`1248–1726`) -> `src/components/admin/NationGovernanceAdminBlocks.tsx`.
  5. `REF-NationAdminBlocks-5`: Move `NationSwitchesBlock` + `NationHrBlock` + `NationManagerEffectsBlock` + `NationInboxAutoBlock` + `NationRiskBlock` -> `src/components/admin/NationHrAdminBlocks.tsx`.

---

## 8. `src/components/MapView.tsx`

- **(a) Metrics**: `3895` lines · `22` importing files (`2` non-test, `20` test files).
- **(b) SECTIONS (blocks >= 80 lines)**:
  - Pure map geometry, view-clamp & visual helpers (`131–427`, `297` lines) — `MAP_*` constants, `registerBaseScreen`/`isBaseScreenRegistered`, `getMapNodeVisualState`/`getMapLaneVisualKind`, `clampMapZoom`/`clampMapPan`, `computeInitialPhoneMapView`, `computeInitialGeneratedMapView`, `BaseTypeGlyph`.
  - `MapView` (`428–3895`, `3468` lines) — campaign sector map component depending on `useGameStore`, `baseLifeMapMemo` (`581–691`, `111` lines), pan/zoom/pinch refs & effects, and sub-blocks >= 80 lines:
    - Hooks, `baseLifeMapMemo`, pan/zoom handlers (`428–1037`, `610` lines)
    - `renderNpcRow` (`1038–1192`, `155` lines)
    - `renderBriefingBody` (`1193–2257`, `1065` lines) — deploy, siege bars, garrison, income, NPCs, telemetry, battle options
    - Header & active buffs/events strip (`2258–2439`, `182` lines)
    - Interactive Star Chart SVG + nodes + legend (`2440–3152`, `713` lines) — lanes `2551–2654`, base nodes `2655–3082`
    - Base List + Desktop Briefing Wrapper + Phone Sticky Bar + BottomSheets + Monthly Report Modal (`3153–3895`, `743` lines).
- **(c) SPLIT PLAN**:
  - `src/utils/mapViewport.ts`: extract pure zoom/pan/state math (`131–355`: `MAP_*`, `getMapNodeVisualState`, `getMapLaneVisualKind`, `getMaxMapZoom`, `clampMapZoom`, `clampMapPan`, `computeInitialPhoneMapView`, `computeInitialGeneratedMapView`).
  - `src/components/MapBriefingPanel.tsx`: extract `renderNpcRow` + `renderBriefingBody` (`1038–2257`).
  - `src/components/MapStarChartSvg.tsx`: extract `BaseTypeGlyph` (`356–427`) + interactive SVG star chart & legend (`2440–3152`).
  - `src/components/MapBaseListAndModals.tsx`: extract base list grid (`3153–3648`), mobile sticky action bar + info/briefing `BottomSheet`s + monthly report modal (`3661–3895`).
  - `src/components/MapView.tsx`: keeps `MapView`, state/pan/zoom effects, `baseLifeMapMemo`, `registerBaseScreen` re-exports, and all extracted pure symbol re-exports (`MAP_*`, `clampMapZoom`, `computeInitialGeneratedMapView`, etc.).
- **(d) RISK**: **medium** — `MapView` coordinates pan/zoom gesture refs (`containerSize`, `viewBox`, pointer pinch) with test-inspected SVG coordinates and `baseLifeMapMemo` security rings.
- **(e) TESTS**: `baseSiegeUiB.test.tsx`, `batch4.test.tsx`, `battleRedesign.test.tsx`, `foe2.test.tsx`, `frontlineIntegrationF1b.test.tsx`, `life7a.test.tsx`, `life8b.test.tsx`, `life9.test.tsx`, `mapFrontlineF2.test.tsx`, `mapM1.test.tsx`, `mapPreviewBrief1.test.tsx`, `mapUx1a.test.tsx`, `mapUx1b.test.tsx`, `mapUx2.test.tsx`, `pirateMapAdmin1b.test.tsx`, `staffUi1.test.tsx`, `worldClockH1a2.test.tsx`, `worldClockUi2.test.tsx`, `mapFixesC3b.test.tsx`, `mapGeneratorC3.test.tsx`.
- **(f) EXTRACTION ORDER**:
  1. `REF-MapView-1`: Move pure viewport/visual math (`131–355`) -> `src/utils/mapViewport.ts` (re-export from `MapView.tsx`).
  2. `REF-MapView-2`: Move `renderNpcRow` + `renderBriefingBody` (`1038–2257`) -> `src/components/MapBriefingPanel.tsx`.
  3. `REF-MapView-3`: Move `BaseTypeGlyph` + star chart SVG + legend (`356–427`, `2440–3152`) -> `src/components/MapStarChartSvg.tsx`.
  4. `REF-MapView-4`: Move base list + mobile sheets + monthly report modal (`3153–3895`) -> `src/components/MapBaseListAndModals.tsx`.

---

## 9. `src/components/GearView.tsx`

- **(a) Metrics**: `3508` lines · `16` importing files (`1` non-test: `HangarScreen.tsx`, `15` test files).
- **(b) SECTIONS (blocks >= 80 lines)**:
  - `GearView` (`189–3508`, `3320` lines) — equipment/inventory/paper-doll/consumables screen depending on `useGameStore`, `computeGearStats`/`computeDerivedStats`, `inventory`/`autoEquip` helpers, and sub-blocks >= 80 lines:
    - Derived stats/filter memos & action handlers (`189–1027`, `839` lines) — `useMemo` stat comparisons (`327–501`), consumable/card counts (`502–564`), equip/sell/bulk-sell/consumable handlers (`613–1027`).
    - `renderDetailContent` (`1028–1531`, `504` lines) — item/extender/supply detail inspector + enchant/compare actions; depends on `inspectedItem`, `selectedSlot`, `compareDiff`.
    - Paper-doll & ship showcase + stats bar (`1610–2009`, `400` lines) — `renderPaperDollTile` (`1532–1597`), 12-slot desktop rails + phone 2-col grid, `SupplyLoadoutRow`, collapsible full stats legend.
    - Cargo grid header, notice banner, slot tabs, filter drawer, bulk bar (`2010–2873`, `864` lines) — `filterSlot`/`filterRarity`/`filterTier`/`qualityRange`/search/sort/quick-sell UI.
    - Consumables / Chests / Cards + virtualized item grid (`2874–3381`, `508` lines) — supplies/chests lists, `CardVoucherPanel`, virtualized item tile cards (`3230–3381`).
    - Inline detail panel + bottom sheet + Auto-Equip / Quick-Sell / Quick-Swap / Supply-Sell modals (`3382–3508`, `127` lines).
- **(c) SPLIT PLAN**:
  - `src/components/GearDetailInspector.tsx`: extract `renderDetailContent` (`1028–1531`) + `getUnusableReasonShort` (`161–181`) + desktop right-column wrapper (`3382–3402`) + mobile detail `BottomSheet` (`3403–3435`).
  - `src/components/GearPaperDollSection.tsx`: extract `renderPaperDollTile` (`1532–1597`) + desktop/mobile 12-slot paper-doll showcase, key stats, owned-gear selector, and desktop collapsible stats bar (`1610–2009`).
  - `src/components/GearCargoToolbar.tsx`: extract cargo header, notice banner, slot filter tabs, search/filter drawer, and multi-select bulk bar (`2010–2873`).
  - `src/components/GearBagContent.tsx`: extract supplies/chests/cards + virtualized item card grid (`2874–3381`, `CARD_HEIGHT`/`GRID_GAP`/`ROW_STRIDE`/`TIER_OPTIONS`).
  - `src/components/GearView.tsx`: keeps `GearView` state/memos/handlers (`189–1027`), bottom modals (`3436–3508`), and composes the 4 extracted sections while exporting `GearView`.
- **(d) RISK**: **low** — only 1 non-test importer (`HangarScreen.tsx`) and no complex module-level singletons; main constraint is keeping `data-testid` attributes and filter/selection callbacks aligned across the 15 UI tests.
- **(e) TESTS** (`15` files): `autoEquip.test.tsx`, `batch7.test.tsx`, `f2aPlus.test.tsx`, `gearBagPolish1.test.tsx`, `gearBagUi1.test.tsx`, `gearDesktopLayoutL1.test.tsx`, `gearDetailActionBarU2c2.test.tsx`, `gearPaperDollU2c1.test.tsx`, `gearRadarRad1b.test.tsx`, `gearSwapPickerL2.test.tsx`, `moduleSocketUiExt2c.test.tsx`, `noticeBannerU2b.test.tsx`, `st1Ui.test.tsx`, `cardChestCard3.test.tsx`, `supplyRewardsGenA.test.tsx`.
- **(f) EXTRACTION ORDER**:
  1. `REF-GearView-1`: Move `renderDetailContent` + `getUnusableReasonShort` + detail wrappers (`161–181`, `1028–1531`, `3382–3435`) -> `src/components/GearDetailInspector.tsx`.
  2. `REF-GearView-2`: Move `renderPaperDollTile` + paper-doll/stats showcase (`1532–2009`) -> `src/components/GearPaperDollSection.tsx`.
  3. `REF-GearView-3`: Move cargo filter/slot tabs/drawer/bulk bar (`2010–2873`) -> `src/components/GearCargoToolbar.tsx`.
  4. `REF-GearView-4`: Move supplies/chests/cards + virtualized item grid (`2874–3381`) -> `src/components/GearBagContent.tsx`.

---

## 10. `src/i18n/vi.ts` + `src/i18n/en.ts`

- **(a) Metrics**: `vi.ts` = `6312` lines, `en.ts` = `6318` lines · `246` files import `src/i18n` (`124` non-test, `122` test files).
- **(b) SECTIONS (blocks >= 80 lines & domain namespaces)**:
  - Keys were appended chronologically across feature batches, so namespaces span multiple contiguous blocks (`admin`: `1010–6305` vi / `1008–6309` en; `map`: `317–5099`; `battle`: `595–2825`; `shop`: `685–3466`; `summary`: `769–6271`; `warehouse`: `1777–3435`; `prestage`: `2561–4130`; `worldNews`: `4083–6311`). Major contiguous sections >= 80 lines:
    - Core UI, classes, stats & 38 skills (`4–593` vi / `2–591` en, `590` lines) — `app`, `common`, `nav`, `sidebar`, `title`, `garage`, `gear`, `trait`, `formation`, `skill` (`186–592`), `status`, `archetype`, `class`, `stat`, `derived`.
    - Battle, sectors, slots, shop, log, auto-tactics, stats (`594–1238` vi / `592–1236` en, `645` lines) — `sector`, `battle`, `summary`, `log`, `auto`, `queue`, `stats`.
    - Map expansions, Cargo UI (`inv`, `supply`, `qs`), WP Market (`1239–1665` vi / `1237–1663` en, `427` lines).
    - Admin CP v1 (`1666–1878` vi / `1664–1876` en, `213` lines).
    - Battle redesign, Radar, VFX, Log, Save/Cloud, Status Chips, Warehouse (`1879–2643` vi / `1877–2640` en, `765` lines) — `radar`, `fx`, `save` (`2119–2169`), `cloud` (`2273–2351`), `prestage`, `warehouse`.
    - Admin Battle/Economy/Vouchers/Supply/Buffs/Events (`2644–4046` vi / `2641–4044` en, `1403` lines) — `admin`, `voucher`, `buffCard`, `eventUi`, `worldClock`.
    - Library, BaseScreen, Command, WorldNews & Admin Nation/BaseLife/Desc (`4047–6312` vi / `4045–6318` en, `2266` lines) — `library` (`4131–4264` vi / `4129–4262` en), `baseScreen` (`4562–4902` vi / `4560–4901` en), `command` (`4778–5095` vi / `4777–5094` en), `worldNews`, `admin`.
- **(c) SPLIT PLAN** (inside existing `src/i18n/` folder, merged in `vi.ts`/`en.ts` + `index.ts`):
  - `src/i18n/viAdmin.ts` + `src/i18n/enAdmin.ts`: all `admin.*` keys across Admin tabs/descriptions/examples.
  - `src/i18n/viWorldBaseCommand.ts` + `src/i18n/enWorldBaseCommand.ts`: `map.*`, `sector.*`, `worldClock.*`, `worldNews.*`, `baseScreen.*`, `command.*`, `library.*`, `eventUi.*`.
  - `src/i18n/viBattle.ts` + `src/i18n/enBattle.ts`: `battle.*`, `skill.*`, `status.*`, `statusUi.*`, `statusBoard.*`, `radar.*`, `fx.*`, `actionStage.*`, `prestage.*`, `popup.*`, `unitFrame.*`, `summary.*`, `log.*`, `auto.*`, `queue.*`, `enrage.*`, `stats.*`, `chat.*`, `archetype.*`, `perf.*`, `iconCatalog.*`.
  - `src/i18n/viInventoryShop.ts` + `src/i18n/enInventoryShop.ts`: `inv.*`, `bag.*`, `warehouse.*`, `qs.*`, `ae.*`, `shop.*`, `supply.*`, `consumable.*`, `extender.*`, `module.*`, `voucher.*`, `buffCard.*`, `equip.*`, `enchant.*`, `slot.*`, `slotShort.*`, `rarity.*`, `trait.*`.
  - `src/i18n/en.ts` & `src/i18n/vi.ts`: keep core keys (`app`, `common`, `nav`, `sidebar`, `title`, `garage`, `gear`, `formation`, `class`, `stat`, `derived`, `hangar`, `mobile`, `error`, `save`, `cloud`) and compose `export const EN_TRANSLATIONS = { ...core, ...enAdmin, ...enWorldBaseCommand, ...enBattle, ...enInventoryShop } as const;` with `export type TranslationKey = keyof typeof EN_TRANSLATIONS;` and `export const VI_TRANSLATIONS: Record<TranslationKey, string> = { ... }` so TypeScript + runtime key parity tests pass identically; `src/i18n/index.ts` stays unchanged.
- **(d) RISK**: **low** — `VI_TRANSLATIONS: Record<TranslationKey, string>` enforces compile-time 1:1 key parity via `tsc`, and no consumer imports individual sub-namespaces directly.
- **(e) TESTS** (`122` files): all i18n parity & copy suites (`admindesc1..8.test.tsx`, `batch6.test.tsx`, `batch8.test.tsx`, `battleG3d.test.tsx`, `textFix1.test.tsx`, `skillConfigS1b.test.ts`, `skillPackS1c3.test.ts`, `suppliesCs1.test.ts`, `eventsE1a.test.tsx`, `cmd1a..3.test.tsx`, `life7a..10b.test.tsx`, etc.).
- **(f) EXTRACTION ORDER**:
  1. `REF-i18n-1`: Move `admin.*` keys -> `src/i18n/viAdmin.ts` + `src/i18n/enAdmin.ts`.
  2. `REF-i18n-2`: Move `map`/`sector`/`worldClock`/`worldNews`/`baseScreen`/`command`/`library`/`eventUi` -> `src/i18n/viWorldBaseCommand.ts` + `src/i18n/enWorldBaseCommand.ts`.
  3. `REF-i18n-3`: Move `battle`/`skill`/`status`/`radar`/`fx`/`prestage`/`summary`/`log`/`auto`/`queue`/`stats` -> `src/i18n/viBattle.ts` + `src/i18n/enBattle.ts`.
  4. `REF-i18n-4`: Move `inv`/`warehouse`/`qs`/`ae`/`shop`/`supply`/`voucher`/`buffCard`/`equip`/`slot`/`rarity` -> `src/i18n/viInventoryShop.ts` + `src/i18n/enInventoryShop.ts`.

---

## RECOMMENDED ORDER

Ordered by upcoming work priority (**BattleScreen + BattleRadarView -> combat.ts + migration.ts -> useGameStore.ts -> AdminPanel + NationAdminBlocks -> MapView -> GearView -> i18n**), safest/smallest extractions first within each group:

1. `REF-BattleScreen-1` (`BattlePlayerStatusBar.tsx`)
2. `REF-BattleScreen-2` (`BattleSidebarUnitPanel.tsx`)
3. `REF-BattleScreen-3` (`BattleCardField.tsx`)
4. `REF-BattleScreen-4` (`BattleLoopControl.tsx`)
5. `REF-BattleScreen-5` (`BattleOverlays.tsx`)
6. `REF-BattleRadarView-1` (`src/utils/radarLayout.ts` — pure geometry/shapes)
7. `REF-BattleRadarView-2` (`RadarUnitMarker.tsx`)
8. `REF-BattleRadarView-3` (`RadarLegendOverlay.tsx`)
9. `REF-combat-1` (`src/engine/combatRewards.ts` — pure reward formulas)
10. `REF-combat-2` (`src/engine/combatTurnOrder.ts` — pure turn queue helpers)
11. `REF-combat-3` (`src/engine/combatStats.ts` — status/stats/buildCombatUnit)
12. `REF-combat-4` (`src/engine/combatTargeting.ts` — targeting & damage helpers)
13. `REF-combat-5` (`src/engine/combatInit.ts` — `createInitialBattleState`)
14. `REF-combat-6` (`src/engine/combatAi.ts` — AI decision & multi-step turn)
15. `REF-combat-7` (`src/engine/combatSkills.ts` — 38-skill switch & flux transfer)
16. `REF-migration-1` (`src/engine/campaignInit.ts` — `createFreshCampaignState`)
17. `REF-migration-2` (`src/engine/adminConfigMigration.ts` — `DEFAULT_*` & config sanitizers)
18. `REF-migration-3` (`src/engine/legacyItemMigration.ts` — v14/v15/pre-v14 legacy helpers)
19. `REF-useGameStore-1` (`src/store/nationSlice.ts`)
20. `REF-useGameStore-2` (`src/store/baseLifeSlice.ts`)
21. `REF-useGameStore-3` (`src/store/adminSlice.ts`)
22. `REF-useGameStore-4` (`src/store/shopInventorySlice.ts`)
23. `REF-useGameStore-5` (`src/store/battleOutcome.ts`)
24. `REF-useGameStore-6` (`src/store/battleSlice.ts`)
25. `REF-AdminPanel-1` (`src/components/admin/AdminDisplayTab.tsx`)
26. `REF-AdminPanel-2` (`src/components/admin/AdminBattleTab.tsx`)
27. `REF-AdminPanel-3` (`AdminShopTab.tsx` + `AdminSkillsTab.tsx`)
28. `REF-AdminPanel-4` (`AdminPilotTab.tsx` + `AdminItemsTab.tsx` + `AdminStarterTab.tsx`)
29. `REF-AdminPanel-5` (`AdminFormationTab.tsx` + `AdminSystemTab.tsx`)
30. `REF-NationAdminBlocks-1` (`src/components/admin/nationAdminShared.tsx`)
31. `REF-NationAdminBlocks-2` (`src/components/admin/NationFundAdminBlocks.tsx`)
32. `REF-NationAdminBlocks-3` (`src/components/admin/NationEnemyAdminBlocks.tsx`)
33. `REF-NationAdminBlocks-4` (`src/components/admin/NationGovernanceAdminBlocks.tsx`)
34. `REF-NationAdminBlocks-5` (`src/components/admin/NationHrAdminBlocks.tsx`)
35. `REF-MapView-1` (`src/utils/mapViewport.ts`)
36. `REF-MapView-2` (`src/components/MapBriefingPanel.tsx`)
37. `REF-MapView-3` (`src/components/MapStarChartSvg.tsx`)
38. `REF-MapView-4` (`src/components/MapBaseListAndModals.tsx`)
39. `REF-GearView-1` (`src/components/GearDetailInspector.tsx`)
40. `REF-GearView-2` (`src/components/GearPaperDollSection.tsx`)
41. `REF-GearView-3` (`src/components/GearCargoToolbar.tsx`)
42. `REF-GearView-4` (`src/components/GearBagContent.tsx`)
43. `REF-i18n-1` (`viAdmin.ts` / `enAdmin.ts`)
44. `REF-i18n-2` (`viWorldBaseCommand.ts` / `enWorldBaseCommand.ts`)
45. `REF-i18n-3` (`viBattle.ts` / `enBattle.ts`)
46. `REF-i18n-4` (`viInventoryShop.ts` / `enInventoryShop.ts`)
