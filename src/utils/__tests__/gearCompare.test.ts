import { describe, expect, it } from 'vitest';
import type { ItemInstance } from '../../types/game';
import { compareItemStats } from '../gearCompare';

function makeItem(
  rolledBaseStats: ItemInstance['rolledBaseStats'],
  affixes: ItemInstance['affixes'] = []
): ItemInstance {
  return {
    instanceId: 'itm_cmp',
    templateId: 'mw_1',
    slot: 'main_weapon',
    tier: 1,
    requiredLevel: 1,
    classRestriction: null,
    rarity: 'rare',
    rolledBaseStats,
    affixes,
    suffixId: null,
    rollQuality: 75,
    price: 100,
    enchantLevel: 0,
    locked: false,
    favorited: false,
    isNew: false,
    obtainedAt: 1700000000000,
  };
}

describe('TASK GEAR-UX-1 — compareItemStats helper', () => {
  it('(a) compares union of base+affix stats and sorts better/worse -> lost -> new -> same', () => {
    // a=attack, b=defense, c=fuel, d=spirit, e=shield, f=evasion
    const equipped = makeItem(
      { attack: 1, defense: 2, fuel: 3 },
      [
        { stat: 'spirit', value: 5, suffixId: 'spr' },
        { stat: 'shield', value: 6, suffixId: 'shd' },
      ]
    );
    const viewed = makeItem(
      { attack: 3, defense: 5 },
      [
        { stat: 'spirit', value: 1, suffixId: 'spr' },
        { stat: 'evasion', value: 1, suffixId: 'eva' },
      ]
    );

    const rows = compareItemStats(equipped, viewed, 'vi');

    expect(rows.map((r) => [r.key, r.kind, r.a, r.b, r.delta])).toEqual([
      ['attack', 'better', 1, 3, 2],
      ['defense', 'better', 2, 5, 3],
      ['spirit', 'worse', 5, 1, -4],
      ['fuel', 'lost', 3, null, -3],
      ['shield', 'lost', 6, null, -6],
      ['evasion', 'new', null, 1, 1],
    ]);
    expect(rows.map((r) => r.name)).toEqual([
      'Tấn công',
      'Phòng thủ',
      'Tinh thần',
      'Nhiên liệu',
      'Khiên',
      'Né tránh',
    ]);
  });
});
