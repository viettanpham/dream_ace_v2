# STAFF-UI-1 Report
- STEP 0: read CommandStaffTab active/reserve & stationedAt, groupBasesByHops + frontline.neighbours + MapView homeIds, local zoom/pan.
- ITEM 1: grouped allied bases by BFS hop distance (capital -> others; Tuyến khác if unreachable), seats via getBaseManagerSeats, stationed active counts, 0-manager bases included, reserve separated.
- ITEM 2: "Đang bổ nhiệm (N / S vị trí)" header, hop groups ("Thủ đô - Liên Minh VSS", "{n} căn cứ cách thủ đô {k} tuyến"), base rows ("x/y vị trí - thiếu z vị trí" + thin bar), and "Dự bị (n)".
- ITEM 3: collapsible hop groups & base rows (chevron, aria-expanded, min-h-[44px]), top "Thu gọn tất cả / Mở rộng tất cả" button, local component state only.
- ITEM 4: visible base names in "Ở:" / "Đang tới" links switch to map, selectSector, and consume transient mapFocusRequest once to center + zoom in MapView (reserve/hidden stay plain text).
- ITEM 5: added 8 command.staff.* i18n keys in vi.ts + en.ts while preserving legacy keys.
- Files: src/components/command/CommandStaffTab.tsx, src/store/useGameStore.ts, src/components/MapView.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/staffUi1.test.tsx, src/components/__tests__/cmd1b.test.tsx.
- Tests: vitest staffUi1(4) + mapUx1a(4) + mapUx2(4) -> 3 files / 12 passed; npx tsc --noEmit -> 0 errors.
NOT checked in a real browser
