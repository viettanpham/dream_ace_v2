# TASK STUN-1 Progress
- [x] STEP 0: Read-only audit — (1) turn order: cd->SP/shield regen->DoT->tickStatusDurations(grants IMM_CONTROL)->charging->action; (2) BattleScreen isPlayerTurn + useGameStore performAiTurn (playerIsCharging pattern) & performAutoPlayerTurn; (3) SkillEditor getAllowedStatusesForTarget already includes CC02 (debuff); (4) resolveMultiStepTurn exits on !didCastSkill, supply cooldown ticks normally, voice hooks safe, skip NPC supply use if stunned.
- [x] ITEM 1: Stun rule in resolveUnitAction / combat.ts (stunnedAtTurnStart, skip action, log.stunnedSkip, popup/event 'stunned', normal end-of-turn)
- [x] ITEM 2: Player stunned turn auto-advance in store + BattleScreen action bar "Tê liệt — mất lượt" disabled
- [x] ITEM 3: adminConfig.stun config + sanitizer + boss resist buff "Kháng tê liệt" (init stacks, resist -1, cooldown, re-buff, IMM_CONTROL priority, enabled=false parity)
- [x] ITEM 4: Display — CC02 chip, IMM_CONTROL slashed chip + iconCatalog IMM01, Boss resist chip/cooldown chip, floating popups ("TÊ LIỆT", "KHÁNG", "MIỄN KHỐNG CHẾ")
- [x] ITEM 5: Data + Admin — int_ion_net -> CC02, SkillEditor CC02, AdminSection "Tê liệt (CC02)" + ADMIN_SECTION_META + vi/en i18n
- [x] TESTS & CHECKS & DOCS: 5 tests in stun1.test.ts + updated int_ion_net assertion in skillPackS1c3.test.ts:235-266 + vitest/tsc + CODEMAP + STUN-1.report.md
