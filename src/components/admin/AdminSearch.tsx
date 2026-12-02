import { useMemo, useState, type CSSProperties } from 'react';
import { Search, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { searchAdminSections } from '../../utils/adminSearch';
import { useAdminSections } from './AdminSection';
import {
  getAdminSectionMeta,
  type AdminThemeTabId,
} from './adminSectionMeta';

export interface AdminSearchProps {
  onSelectTab: (tab: AdminThemeTabId) => void;
  tabLabels: Record<AdminThemeTabId, string>;
}

export function AdminSearch({ onSelectTab, tabLabels }: AdminSearchProps) {
  const { t } = useI18n();
  const sectionsCtx = useAdminSections();
  const [query, setQuery] = useState('');

  const trimmedQuery = query.trim();
  const results = useMemo(
    () => (trimmedQuery ? searchAdminSections(query, t) : []),
    [query, trimmedQuery, t]
  );

  const handleJump = (id: string, tab: AdminThemeTabId) => {
    onSelectTab(tab);
    sectionsCtx?.focusSection(id);
  };

  return (
    <div className="px-3 py-1 bg-[#0C1320] shrink-0 min-w-0">
      <div className="relative w-full sm:max-w-[420px] min-w-0">
        <Search
          className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="text"
          data-testid="admin-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              setQuery('');
              return;
            }
            if (e.key === 'Enter' && results.length > 0) {
              e.preventDefault();
              handleJump(results[0].id, results[0].tab);
            }
          }}
          placeholder={t('admin.search.placeholder')}
          aria-label={t('admin.search.placeholder')}
          className="w-full min-h-[36px] h-9 pl-8 pr-8 rounded-lg border border-slate-700/90 bg-slate-900/90 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/70"
        />
        {query.length > 0 && (
          <button
            type="button"
            data-testid="admin-search-clear"
            aria-label={t('admin.search.clear')}
            onClick={() => setQuery('')}
            className="w-7 h-7 flex items-center justify-center rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {trimmedQuery.length > 0 && (
        <div className="mt-1.5 min-w-0">
          {results.length === 0 ? (
            <p
              data-testid="admin-search-empty"
              className="text-xs text-slate-400 py-0.5"
            >
              {t('admin.search.empty')}
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 min-w-0">
              {results.map((r) => {
                const meta = getAdminSectionMeta(r.id);
                const Icon = meta.icon;
                return (
                  <button
                    key={r.id}
                    type="button"
                    data-testid={`admin-search-result-${r.id}`}
                    onClick={() => handleJump(r.id, r.tab)}
                    style={{ '--admin-accent': meta.color } as CSSProperties}
                    className="min-h-[28px] max-w-full px-2 py-1 rounded-md border border-[color-mix(in_srgb,var(--admin-accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--admin-accent)_12%,transparent)] hover:bg-[color-mix(in_srgb,var(--admin-accent)_22%,transparent)] text-[11px] font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer transition-colors min-w-0"
                  >
                    <Icon
                      className="w-3.5 h-3.5 shrink-0 text-[var(--admin-accent)]"
                      aria-hidden="true"
                    />
                    <span className="truncate text-[var(--admin-accent)] font-semibold">
                      {r.title}
                    </span>
                    <span className="text-slate-400 shrink-0">
                      · {tabLabels[r.tab]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
