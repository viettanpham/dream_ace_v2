# TASK CMDR-1c2 Report
- Done: STEP 0 audit; ITEM 1 config replace (`upkeepNationPct: 30`, `nationMonthlyCapCr: 500000`, `councilProposalDays: 7`, `councilProposalFactorPct: 50`); ITEM 2 `pilot.cmdrNationSharePct` + `setCmdrNationSharePct` + `getEffectiveNationSharePct`; ITEM 3 `runMonthlyCommanderUpkeep` rewrite + `lastCmdrUpkeep` + `getCommanderUpkeepView`; ITEM 4 `'council_cmdr_share'` inbox proposal + auto-approve (`resolvedBy: 'system'`); 5 unit tests.
- Files: `src/types/game.ts`, `src/engine/fleets.ts`, `src/engine/commanderFleets.ts`, `src/engine/nationConfig.ts`, `src/engine/nationInbox.ts`, `src/engine/migration.ts`, `src/store/useGameStore.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/engine/__tests__/cmdr1a.test.ts`, `src/engine/__tests__/cmdr1c2.test.ts`, `docs/CODEMAP.md`.
- Tests: `vitest` 4/4 files (`cmdr1c2`, `cmdr1a`, `cmdr1b`, `cmdr1c`), 20/20 PASS; `npx tsc --noEmit` PASS (save version stays 16).
- Config & defaults: `src/engine/fleets.ts` (`DEFAULT_COMMANDER_FLEETS_CONFIG`, `sanitizeCommanderFleetsConfig`, `sanitizeCommanderUpkeepRecord`).
- Per-save share & action: `src/engine/fleets.ts` (`sanitizePilotCmdrNationSharePct`, `getEffectiveNationSharePct`), `src/engine/migration.ts`, `src/store/useGameStore.ts` (`setCmdrNationSharePct`).
- Monthly upkeep & view: `src/engine/commanderFleets.ts` (`runMonthlyCommanderUpkeep`, `getCommanderUpkeepView`).
- Council proposal & auto-approve: `src/engine/commanderFleets.ts` (`applyCouncilCmdrShareInboxHandler`), `src/engine/nationConfig.ts` (`deadlineDaysByKind.council_cmdr_share`), `src/engine/nationInbox.ts` (`VALID_INBOX_KINDS`, `expireInbox`).
- Note: `nat4.test.ts`/`nat5.test.ts` have pre-existing `SWITCHES-ON-1` failures unrelated to CMDR-1c2.
NOT checked in a real browser
