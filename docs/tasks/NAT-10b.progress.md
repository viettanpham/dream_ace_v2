# NAT-10b Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Group "Ngân khố & hộp thư": Trợ cấp tự động (`autoMaxPctOfFund`, `reservePct`, `deadlinesByKind`), Mức rủi ro (12 `riskByAction` keys x 3 buttons + rule line), Rút quỹ (`pctPerMonth`, `capPerMonth`, `ledgerSize`) + theme/meta/AdminPanel wiring
- [x] ITEM 2 — Group "Chính sách & hội đồng": Chính sách (`slots`, editable policies table w/ name vi/en + effect rows + add/remove) & Hội đồng (`proposeEveryMonths`, `voteDays`, 5 `domainLikes` x policy checkboxes) + theme/meta/AdminPanel wiring
- [x] ITEM 3 — Group "Phe địch": Tên & Nhiệm kỳ (`namePool` add/remove >=1, `voidNickname`, `termMonths`, `maxTerms`, `approvalThreshold`, `weights` sum 100 check + disabled save, `fundHealthyAmount`) & Học thuyết 4 lãnh đạo + theme/meta/AdminPanel wiring
- [x] TESTS & REPORT — Write `src/components/__tests__/nat10b.test.tsx` (3 tests), run targeted vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/NAT-10b.report.md`
