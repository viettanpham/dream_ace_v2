TASK INBOX-FIX-1 — Report
Items done: STEP A, STEP 0, ITEM 1, ITEM 2, ITEM 3, TESTS & CHECKS, CODEMAP & REPORT.
Files changed: src/types/game.ts, src/engine/nationInbox.ts, src/components/command/CommandReadOnlyContext.tsx, src/components/command/CommandInboxTab.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/inboxFix1.test.tsx, docs/CODEMAP.md, docs/tasks/INBOX-FIX-1.{md,progress.md,report.md}.
Checks: npx tsc --noEmit 0 errors; 3/3 related test files (14/14 tests) passed (inboxFix1, battleRadioView1, policiesBr14).
ITEM 1 policy card: src/components/command/CommandInboxTab.tsx — parseCouncilPolicyItem + CommandInboxTab council_policy card & formatPolicyDeadline.
ITEM 2 subsidy payer: src/components/command/CommandInboxTab.tsx — CommandInboxTab viewerIsCommander + select[inbox-payer-select-*] + handleDecision; src/components/command/CommandReadOnlyContext.tsx — isCommander.
ITEM 3 clickable history: src/components/command/CommandInboxTab.tsx — CommandInboxTab expandedClosedId + closed list detail panels; src/engine/nationInbox.ts — resolveInboxItem, expireInbox, sanitizePilotNationInbox; src/types/game.ts — NationInboxItem.
Strings: src/i18n/vi.ts + src/i18n/en.ts — symmetric command.inbox.* keys (65 each).
NOT checked in a real browser
