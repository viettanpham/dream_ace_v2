# TASK STEALTH-LOG-1 Progress

- [x] STEP A: Save prompt verbatim & create checklist
- [x] ITEM 1: Audit engine log entries carrying enemy unit names
  1. `src/engine/combat.ts:1025` (`log.npcBuffCards`)
  2. `src/engine/combat.ts:1706,1796,1865` (`log.invincibleBlock`, `log.counterAttack`, `log.evade`)
  3. `src/engine/combat.ts:2051,2103,5142,5167` (`log.damage`, `log.splashDamage`, `log.destroyed`)
  4. `src/engine/combat.ts:2212,2257,2326` (`log.shieldCrackNoShield`, `log.statusApplied` + `applyShieldCracked`/`tryInflictStatus` callers)
  5. `src/engine/combat.ts:2511,2741,2788,2837,2885,2906,2950` (`log.spTransfer`, regen/burn ticks, `log.destroyed`, `log.statusExpired`)
  6. `src/engine/combat.ts:3108-3768,4297-4938` (`log.defend`, `log.buffApplied`, `log.stanceToggle`, `log.unitMovesRow`, `log.charging`, heals/buffs/silence)
  7. `src/engine/combat.ts:4179` (`log.scanReveal` / `log.scanRevealNone`)
  8. `src/engine/skillSpecs.ts:584,672,705,728,747,766,784` (`log.shieldBreakBlocked`, `log.statusApplied`, `log.healSquad`/`Single`, `log.shieldSingle`, `log.energize`)
  9. `src/engine/statusEngine.ts:195,524,553,594,630,661,713,739` (`log.controlResisted`, `log.registryHotTick`, `log.registryDotTick`, `log.destroyed`)
  10. `src/engine/supplies.ts:1072` (`log.useSupply`, `log.supplyScanReveal`, `log.supplyScanNone`)
  11. `src/engine/npcSupply.ts:894` (`log.emergencyResupplyEnemy` `actorName`) & `src/engine/voice.ts:234` (`log.voice`)
  12. `src/store/useGameStore.ts:4989` (`log.invalidTarget` when clicking stealthed enemy)
- [x] ITEM 2: Mask stealthed enemy names at log creation + i18n keys (`vi.ts` / `en.ts`)
- [x] ITEM 3: List other screens showing stealthed enemy names (read-only)
- [x] TESTS: Add up to 4 tests covering stealth log masking rules
- [x] CHECKS & REPORT: Run related vitest files (`--reporter=dot`) + `npx tsc --noEmit`, write & print `docs/tasks/STEALTH-LOG-1.report.md`
