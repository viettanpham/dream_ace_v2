import rawRosterJson from './characterRoster.json';

export type RosterGroup = 'vss_manager' | 'enemy_leader' | 'enemy_manager' | 'admiral';

export type RosterDomain = 'military' | 'economy' | 'logistics' | 'civil' | 'intel';

export type RosterSex = 'M' | 'F';

export type RosterStatsTuple = readonly [number, number, number, number, number];

export interface RosterBaseCharacter {
  id: string;
  group: RosterGroup;
  code: string;
  name: string;
  sex: RosterSex;
  age: number;
  title: string;
  origin: string;
  personality: string;
  quote: string;
}

export interface RosterManagerBase extends RosterBaseCharacter {
  domain: RosterDomain;
  role: string;
  bestAt: string;
  buffs: readonly string[];
  weakness: string | null;
  stats: RosterStatsTuple;
  hire: number;
  salary: number;
}

export interface RosterVssManager extends RosterManagerBase {
  group: 'vss_manager';
}

export interface RosterEnemyManager extends RosterManagerBase {
  group: 'enemy_manager';
  mirrorOf: string;
}

export interface RosterEnemyLeader extends RosterBaseCharacter {
  group: 'enemy_leader';
  doctrine: string;
  doctrineEffect: string;
}

export interface RosterAdmiral extends RosterBaseCharacter {
  group: 'admiral';
  classId: string;
  classNameVi: string;
  avatarPlaceholder?: boolean;
}

export type RosterManagerCharacter = RosterVssManager | RosterEnemyManager;

export type RosterCharacter =
  | RosterVssManager
  | RosterEnemyManager
  | RosterEnemyLeader
  | RosterAdmiral;

export interface CharacterRosterData {
  version: number;
  statOrder: readonly [string, string, string, string, string];
  characters: readonly RosterCharacter[];
}

export const ROSTER = rawRosterJson as unknown as CharacterRosterData;

export const DOMAIN_LABEL: Record<RosterDomain, { vi: string; en: string }> = {
  military: { vi: 'Quân sự', en: 'Military' },
  economy: { vi: 'Kinh tế', en: 'Economy' },
  logistics: { vi: 'Hậu cần', en: 'Logistics' },
  civil: { vi: 'Dân sinh', en: 'Civil' },
  intel: { vi: 'An ninh & Tình báo', en: 'Security & Intel' },
};

export const DOMAIN_COLOR: Record<RosterDomain, string> = {
  military: '#F2705A',
  economy: '#FBBF24',
  logistics: '#2DD4BF',
  civil: '#34D399',
  intel: '#A78BFA',
};

export const GROUP_LABEL: Record<RosterGroup, string> = {
  vss_manager: 'Trưởng căn cứ VSS',
  enemy_leader: 'Lãnh đạo phe địch',
  enemy_manager: 'Trưởng căn cứ phe địch',
  admiral: 'Đô đốc hạm đội',
};

export const ENEMY_ACCENT = '#DC2626';

const rosterById = new Map<string, RosterCharacter>();
const mirrorByVssId = new Map<string, RosterEnemyManager>();

for (const character of ROSTER.characters) {
  rosterById.set(character.id, character);
  if (character.group === 'enemy_manager' && character.mirrorOf) {
    mirrorByVssId.set(character.mirrorOf, character);
  }
}

export function getRosterGroup(group: 'admiral'): RosterAdmiral[];
export function getRosterGroup(
  group: 'vss_manager' | 'enemy_leader' | 'enemy_manager'
): (RosterVssManager | RosterEnemyLeader | RosterEnemyManager)[];
export function getRosterGroup(group: RosterGroup): RosterCharacter[];
export function getRosterGroup(group: RosterGroup): RosterCharacter[] {
  return ROSTER.characters.filter((c) => c.group === group);
}

export function getRosterById(id: string): RosterCharacter | undefined {
  return rosterById.get(id);
}

export function getMirror(id: string): RosterCharacter | undefined {
  const char = rosterById.get(id);
  if (!char) return undefined;
  if (char.group === 'enemy_manager') {
    return rosterById.get(char.mirrorOf);
  }
  if (char.group === 'vss_manager') {
    return mirrorByVssId.get(char.id);
  }
  return undefined;
}
