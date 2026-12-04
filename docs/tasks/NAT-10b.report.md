NAT-10b — Admin tab "Quốc gia" (part 2)
Items done: ITEM 1 (Ngân khố & hộp thư: trợ cấp tự động, mức rủi ro 12 hành động, rút quỹ & sổ cái); ITEM 2 (Chính sách & hội đồng: slots, bảng chính sách + hiệu lực, chu kỳ/phiếu bầu/domainLikes); ITEM 3 (Phe địch: kho tên >=1, nhiệm kỳ, trọng số Lòng dân tổng 100%, học thuyết 4 lãnh đạo).
Files changed: src/components/admin/NationAdminBlocks.tsx, src/components/AdminPanel.tsx, src/components/admin/adminSectionMeta.ts, src/data/adminTheme.json, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/nat10b.test.tsx, docs/CODEMAP.md.
Tests & typecheck: nat10b.test.tsx (3/3 passed), npx tsc --noEmit (pass), lint_applet (pass).
Inbox auto, risk & withdraw rules: src/components/admin/NationAdminBlocks.tsx -> NationInboxAutoBlock, NationRiskBlock, NationWithdrawBlock (inbox.riskByAction, autoMaxPctOfFund, reservePct, withdraw.pctPerMonth/capPerMonth, ledgerSize).
Policies & council rules: src/components/admin/NationAdminBlocks.tsx -> NationPoliciesBlock, NationCouncilBlock, EffectRowsEditor (policies.slots/list, council.domainLikes).
Enemy pool, weights 100% guard & doctrines: src/components/admin/NationAdminBlocks.tsx -> NationEnemyBlock (weightsSum === 100 guard disabling Lưu, namePool min 1), NationEnemyDoctrinesBlock.
Theme, search meta & tab wiring: src/data/adminTheme.json + src/components/admin/adminSectionMeta.ts (ADMIN_GROUPS, ADMIN_SECTION_META) + src/components/AdminPanel.tsx (tab === 'nation') + src/i18n/{vi,en}.ts.
NOT checked in a real browser
