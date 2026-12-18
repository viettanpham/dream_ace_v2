export type PersonaRoleCategory = 'attack' | 'defense' | 'support' | 'special' | 'all';

export type PersonaTraitIcon = 'agility' | 'firepower' | 'tactical' | 'shield' | 'medic';

export type PersonaTraitTuple = readonly [
  name: string,
  type: string,
  description: string,
  icon: PersonaTraitIcon | string,
];

/** Stats order: [atk, def, agi, ene, shd, luk]. Old v1 persona sheet, NOT used in battle. */
export interface PilotPersona {
  code: string;
  role: PersonaRoleCategory;
  callsign: string;
  title: string;
  stats: readonly [number, number, number, number, number, number];
  traits: readonly PersonaTraitTuple[];
}

export const PERSONA_STAT_ORDER = ['atk', 'def', 'agi', 'ene', 'shd', 'luk'] as const;

export const ROLE_CATEGORY_LABEL: Record<PersonaRoleCategory, { vi: string; en: string }> = {
  attack: { vi: 'Tấn công', en: 'Attack' },
  defense: { vi: 'Phòng thủ', en: 'Defense' },
  support: { vi: 'Hỗ trợ', en: 'Support' },
  special: { vi: 'Đặc biệt', en: 'Special' },
  all: { vi: 'Toàn diện', en: 'All-round' },
};

export const ROLE_CATEGORY_COLOR: Record<PersonaRoleCategory, string> = {
  attack: '#F2705A',
  defense: '#5AA9F2',
  support: '#2DD4BF',
  special: '#A78BFA',
  all: '#FBBF24',
};

export const PILOT_PERSONAS: Record<string, PilotPersona> = {
  alviss: {
    code: 'C01',
    role: 'attack',
    callsign: 'Sky Strider',
    title: 'Tiên Phong Tốc Độ',
    stats: [6, 2, 6, 2, 2, 2],
    traits: [
      ['Lướt Siêu Âm', 'Passive', '+20% tốc độ hành trình và khả năng chuyển hướng cơ động đột ngột.', 'agility'],
      ['Bản Năng Bầu Trời', 'Passive', '+15% tỷ lệ tấn công chí mạng khi di chuyển ở tốc độ cao.', 'firepower'],
    ],
  },
  eric: {
    code: 'C02',
    role: 'attack',
    callsign: 'Thunder Cannon',
    title: 'Hỏa Lực Tuyệt Đối',
    stats: [7, 3, 3, 3, 2, 2],
    traits: [
      ['Công Thành Pháo', 'Passive', '+25% sát thương lên giáp năng lượng và kiến trúc cố định.', 'firepower'],
    ],
  },
  marcus: {
    code: 'C03',
    role: 'all',
    callsign: 'Aegis Commander',
    title: 'Chỉ Huy Tác Chiến',
    stats: [6, 6, 2, 2, 2, 2],
    traits: [
      ['Lãnh Đạo Tác Chiến', 'Passive', '+15% sức mạnh toàn diện cho bản thân và phân đội đồng hành.', 'tactical'],
    ],
  },
  victor: {
    code: 'C04',
    role: 'defense',
    callsign: 'Iron Bastion',
    title: 'Tường Thành Vững Chắc',
    stats: [2, 6, 2, 2, 6, 2],
    traits: [
      ['Pháo Đài Bất Khả Xâm Phạm', 'Passive', 'Giảm 30% sát thương đạn đạo trực diện lên giáp chính.', 'shield'],
    ],
  },
  kaelen: {
    code: 'C05',
    role: 'special',
    callsign: 'Shadow Veil',
    title: 'Bóng Đêm Thầm Lặng',
    stats: [2, 2, 6, 3, 2, 5],
    traits: [
      ['Quét Bức Xạ Ẩn', 'Passive', 'Tăng 25% tỷ lệ né tránh và phát hiện điểm yếu mục tiêu.', 'tactical'],
    ],
  },
  lyra: {
    code: 'C06',
    role: 'special',
    callsign: 'Valkyrie Wind',
    title: 'Cánh Nhạn Tinh Vân',
    stats: [3, 2, 7, 3, 2, 3],
    traits: [
      ['Phản Xạ Cực Độ', 'Passive', '+30% tỷ lệ né tránh hoàn toàn phát bắn đầu tiên mỗi lượt tác chiến.', 'agility'],
    ],
  },
  selena: {
    code: 'C07',
    role: 'attack',
    callsign: 'Plasma Nova',
    title: 'Pháp Sư Năng Lượng',
    stats: [6, 2, 2, 6, 2, 2],
    traits: [
      ['Quá Tải Plasma', 'Passive', '+20% sát thương nguyên tố năng lượng và giảm 15% thời gian nạp tụ năng.', 'firepower'],
    ],
  },
  valentine: {
    code: 'C08',
    role: 'support',
    callsign: 'Mercy Wing',
    title: 'Ánh Sáng Cuối Cùng',
    stats: [2, 2, 2, 6, 6, 2],
    traits: [
      ['Bàn Tay Cứu Hộ', 'Passive', '+30% hiệu quả hồi phục Medic khi kích hoạt kỹ năng hỗ trợ đồng đội.', 'medic'],
      ['Mái Khiên Nhân Ái', 'Passive', '+30% Shield Recovery từ kỹ năng hỗ trợ, tái tạo trường lực tức thì.', 'shield'],
    ],
  },
  fortuna: {
    code: 'C09',
    role: 'special',
    callsign: 'Lady Luck',
    title: 'Nữ Hoàng Cơ Hội',
    stats: [3, 2, 4, 3, 2, 6],
    traits: [
      ['Thời Cơ Vàng', 'Passive', '+30% cơ hội nhân đôi hiệu ứng đòn đánh hoặc nhận thêm tài nguyên chiến dịch.', 'tactical'],
    ],
  },
  aria: {
    code: 'C10',
    role: 'support',
    callsign: 'Sky Harmonizer',
    title: 'Điều Phối Tác Chiến',
    stats: [2, 2, 5, 6, 3, 2],
    traits: [
      ['Đồng Bộ Radar', 'Passive', '+20% độ chính xác cho toàn bộ đồng minh trong bán kính hỗ trợ tác chiến.', 'tactical'],
    ],
  },
  rhea: {
    code: 'C11',
    role: 'defense',
    callsign: 'Vanguard Sentinel',
    title: 'Hộ Vệ Tiên Phong',
    stats: [2, 6, 5, 2, 3, 2],
    traits: [
      ['Can Thiệp Tốc Độ', 'Passive', 'Lập tức dịch chuyển che chắn đòn chí mạng cho mục tiêu yếu máu trong tầm mắt.', 'shield'],
    ],
  },
  nova: {
    code: 'C12',
    role: 'attack',
    callsign: 'Solar Comet',
    title: 'Đột Kích Thử Nghiệm',
    stats: [6, 2, 3, 2, 2, 5],
    traits: [
      ['Xung Nhịp Quá Tải', 'Passive', '+25% tỷ lệ bạo kích khi điều khiển vũ khí nguyên mẫu ở mức năng lượng tới hạn.', 'firepower'],
    ],
  },
};
