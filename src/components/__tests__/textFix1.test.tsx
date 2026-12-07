import { describe, expect, it } from 'vitest';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { buildAlertEvent } from '../../engine/threat';
import { buildStarterSupportEvent } from '../../engine/starterSupport';

describe('TASK TEXT-FIX-1 — PART A player-facing wording audit', () => {
  it('1) no player-facing command.*/battle.*/map.* vi key uses standalone "anh", no staff reason has "(", no command.* has "PHẦN 2"', () => {
    const standaloneAnh = /(?:^|[^\p{L}])anh(?:$|[^\p{L}])/iu;
    const compoundSafe = (s: string) =>
      s.replace(/tinh anh|anh hùng|tiếng anh/giu, '');
    const playerPrefixes = ['command.', 'battle.', 'map.'];

    for (const [key, value] of Object.entries(VI_TRANSLATIONS)) {
      if (playerPrefixes.some((p) => key.startsWith(p))) {
        expect(
          compoundSafe(value),
          `key "${key}" must not contain standalone "anh"`
        ).not.toMatch(standaloneAnh);
      }
      if (key.startsWith('command.staff.reason.')) {
        expect(value, `key "${key}" must not contain "("`).not.toContain('(');
      }
      if (key.startsWith('command.')) {
        expect(value, `key "${key}" must not contain "PHẦN 2"`).not.toContain('PHẦN 2');
      }
    }

    // Spot-check key PART A replacements & engine events
    expect(VI_TRANSLATIONS['command.events.nextLine']).toContain('Sự kiện kế tiếp');
    expect(VI_TRANSLATIONS['command.aidDialog.title']).toContain('Cứu viện khẩn cấp');
    expect(VI_TRANSLATIONS['command.fund.kind.aid_base']).toBe('Cứu viện khẩn cấp');
    expect(VI_TRANSLATIONS['command.bases.colFund']).toBe('Quỹ căn cứ');
    expect(VI_TRANSLATIONS['command.bases.deputy']).toBe('Quyền quản lý');
    expect(VI_TRANSLATIONS['command.staff.laterTag']).toBe('Chưa hoạt động');
    expect(VI_TRANSLATIONS['command.policy.laterTag']).toBe('Chưa hoạt động');
    expect(VI_TRANSLATIONS['command.policy.reason.switch_off']).toBe('Tính năng chưa mở');

    const alertEv = buildThreatAlertEvent(
      {
        enemyCountEnabled: true,
        enemyGearEnabled: true,
        alert: {
          enabled: true,
          tiers: [{ minBases: 3, shipPct: 10, gearPlus: 1 }],
          maxShipPct: 100,
          maxGearPlus: 10,
          minPlusOneShip: true,
          rewardSharePct: 50,
        },
      },
      {
        baseStates: {
          s_1: { faction: 'allied' },
          s_2: { faction: 'allied' },
          s_3: { faction: 'allied' },
        },
      }
    );
    expect(alertEv?.descriptionVi).toContain('phe ta đã chiếm');
    expect(alertEv?.descriptionVi).not.toMatch(standaloneAnh);

    const starterEv = buildStarterSupportEvent({ enabled: true, maxLevel: 15 }, 5);
    expect(starterEv?.descriptionVi).not.toMatch(/(?:^|[^\p{L}])bạn(?:$|[^\p{L}])/iu);
  });
});
