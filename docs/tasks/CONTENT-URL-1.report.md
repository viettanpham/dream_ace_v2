# TASK CONTENT-URL-1 Report
- Items done: STEP A, ITEM 1 (Engine url mode), ITEM 2 (Admin url radio + UI), TESTS (3 new tests), CODEMAP & REPORT.
- Files changed: `src/engine/pilotLibrary.ts`, `src/components/admin/ContentSourceAdminBlock.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/contentSourceAdmin.test.tsx`.
- Tests: `pilotLibraryChar1.test.ts` + `contentSourceAdmin.test.tsx` -> 2 files, 11 passed / 0 failed; `npx tsc --noEmit` -> PASS (0 errors).
- `ContentSourceChoice` `url` mode & validation: `src/engine/pilotLibrary.ts` (`ContentSourceChoice`, `isValidHttpUrl`, `getContentSourceChoice`, `setContentSourceChoice`).
- `resolveRelease` folder base (`releaseTag: 'url'`, no channel fetch): `src/engine/pilotLibrary.ts` (`resolveRelease`, `extractUrlFolderBase`).
- Relative/absolute `cdnPath` & `?t=<time>` manifest fetch + snapshot fallback: `src/engine/pilotLibrary.ts` (`joinReleaseUrl`, `imageUrl`, `withCacheBuster`, `loadLibrary`, `loadPilotLibrary`).
- Admin 4th radio + input + live example + counts/error text: `src/components/admin/ContentSourceAdminBlock.tsx` (`ContentSourceAdminBlock`, `loadManifestUrlAndReport`), `src/i18n/{vi,en}.ts`.
- Save version stays `16`; `CONTENT_SOURCE_STORAGE_KEY` unchanged; `auto`/`preview`/`tag` untouched.
NOT checked in a real browser
