import {
  ADMIN_SECTION_META,
  type AdminThemeTabId,
} from '../components/admin/adminSectionMeta';
import type { TranslationKey } from '../i18n/en';

export interface AdminSearchResult {
  id: string;
  tab: AdminThemeTabId;
  title: string;
}

export type AdminSearchTranslateFn = (
  key: TranslationKey,
  params?: Record<string, string | number>
) => string;

export function normalizeVi(s: string): string {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchAdminSections(
  query: string,
  t: AdminSearchTranslateFn
): AdminSearchResult[] {
  const normQuery = normalizeVi(query);
  if (!normQuery) return [];

  const words = normQuery.split(' ').filter(Boolean);
  if (words.length === 0) return [];

  const ranked: Array<{ rank: number; order: number; item: AdminSearchResult }> =
    [];

  let order = 0;
  for (const [id, entry] of Object.entries(ADMIN_SECTION_META)) {
    const title = t(entry.titleKey);
    const desc = t(entry.descKey);
    const normTitle = normalizeVi(title);
    const normDesc = normalizeVi(desc);

    const allWordsMatch = words.every(
      (w) => normTitle.includes(w) || normDesc.includes(w)
    );
    if (!allWordsMatch) {
      order += 1;
      continue;
    }

    let rank = 3;
    if (normTitle.startsWith(normQuery)) {
      rank = 0;
    } else if (normTitle.includes(normQuery)) {
      rank = 1;
    } else if (normDesc.includes(normQuery)) {
      rank = 2;
    }

    ranked.push({
      rank,
      order,
      item: {
        id,
        tab: entry.tab,
        title,
      },
    });
    order += 1;
  }

  ranked.sort((a, b) => a.rank - b.rank || a.order - b.order);
  return ranked.slice(0, 8).map((r) => r.item);
}
