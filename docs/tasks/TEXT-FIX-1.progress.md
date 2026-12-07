# TEXT-FIX-1 Progress

- [x] STEP A — Save prompt verbatim, initialize checklist, check CODEMAP
- [x] A1 — Replace "anh" / "bạn" / "you" addressing player across threat.ts, vi.ts, en.ts, engine & utils (use "chỉ huy" / "phe ta")
- [x] A2 — Hide dev codes in parentheses & "PHẦN 2" tags, standardize switch-off text to "Tính năng chưa mở"
- [x] A3 — Standardize naming ("Sự kiện kế tiếp", "Cứu viện khẩn cấp", "căn cứ phe ta", "Quỹ căn cứ", "Quyền quản lý")
- [x] TEST A — src/components/__tests__/textFix1.test.tsx (1 test) & run with --reporter=dot
- [ ] B1 — Sentence wording for Sổ cái quốc gia rows + worldNews.manager_salary + expandable salary list
- [ ] B2 — Optional NationLedgerEntry fields & battleFund base-part recording + backward-compatible fallback
- [ ] B3 — Read-only verification of ledger days (570/619/630) & no double payroll
- [ ] TEST B — Engine sanitize/round-trip test + render battle rows test (2 tests) & run with --reporter=dot
- [ ] C1 — Progressive WP shop refresh pricing (maxRefresh 30, freeRefresh 10, basePrice 10, stepPrice 5)
- [ ] C2 — Monthly reset on new world month, battle auto-refresh untouched, optional counter field
- [ ] C3 — ShopScreen WP refresh button wording (free / paid / exhausted) & disabled hint
- [ ] C4 — AdminSection "Làm mới Chợ WP" with 4 fields + live examples & old wpRefreshCostWp handling
- [ ] TEST C — Engine test for progressive pricing, cap 30/30, month reset, battle auto-refresh (1 test) & run
- [ ] FINAL — tsc --noEmit, append CODEMAP.md, write & print TEXT-FIX-1.report.md
