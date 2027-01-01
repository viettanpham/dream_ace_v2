import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react';
import {
  getAdminSectionMeta,
  sanitizeAdminThemeColor,
} from './adminSectionMeta';

export type AdminSectionsBatchAction = 'collapse' | 'expand' | null;

export interface AdminSectionFocusRequest {
  id: string;
  version: number;
}

interface AdminSectionsContextValue {
  action: AdminSectionsBatchAction;
  version: number;
  focus: AdminSectionFocusRequest | null;
  collapseAll: () => void;
  expandAll: () => void;
  focusSection: (id: string) => void;
  clearFocus: () => void;
}

const AdminSectionsContext = createContext<AdminSectionsContextValue | null>(null);

export function getAdminSectionStorageKey(id: string): string {
  return `admin.section.${id}`;
}

function readStoredOpenState(id: string): boolean | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(getAdminSectionStorageKey(id));
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // Ignore storage errors (e.g. private mode / disabled sessionStorage)
  }
  return null;
}

function writeStoredOpenState(id: string, open: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(getAdminSectionStorageKey(id), open ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function AdminSectionsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{
    action: AdminSectionsBatchAction;
    version: number;
  }>({
    action: null,
    version: 0,
  });
  const [focus, setFocus] = useState<AdminSectionFocusRequest | null>(null);

  const collapseAll = () => {
    setState((prev) => ({ action: 'collapse', version: prev.version + 1 }));
  };

  const expandAll = () => {
    setState((prev) => ({ action: 'expand', version: prev.version + 1 }));
  };

  const focusSection = (id: string) => {
    setFocus((prev) => ({ id, version: (prev?.version ?? 0) + 1 }));
  };

  const clearFocus = () => {
    setFocus(null);
  };

  return (
    <AdminSectionsContext.Provider
      value={{
        action: state.action,
        version: state.version,
        focus,
        collapseAll,
        expandAll,
        focusSection,
        clearFocus,
      }}
    >
      {children}
    </AdminSectionsContext.Provider>
  );
}

export function useAdminSections(): AdminSectionsContextValue | null {
  return useContext(AdminSectionsContext);
}

export interface AdminSectionsToolbarProps {
  collapseLabel: string;
  expandLabel: string;
}

export function AdminSectionsToolbar({
  collapseLabel,
  expandLabel,
}: AdminSectionsToolbarProps) {
  const ctx = useAdminSections();
  if (!ctx) return null;
  return (
    <div className="sticky -top-4 z-10 -mx-4 px-4 py-2 bg-[#0A101B]/95 backdrop-blur-xs border-b border-slate-800/80 flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        data-testid="admin-collapse-all"
        onClick={ctx.collapseAll}
        className="min-h-[32px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
      >
        {collapseLabel}
      </button>
      <button
        type="button"
        data-testid="admin-expand-all"
        onClick={ctx.expandAll}
        className="min-h-[32px] px-2.5 rounded border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold cursor-pointer"
      >
        {expandLabel}
      </button>
    </div>
  );
}

export interface AdminSectionProps {
  id: string;
  title: string;
  description?: string;
  defaultOpen?: boolean;
  icon?: LucideIcon;
  color?: string;
  children?: ReactNode;
}

export function AdminSection({
  id,
  title,
  description,
  defaultOpen = false,
  icon,
  color,
  children,
}: AdminSectionProps) {
  const ctx = useAdminSections();
  const meta = getAdminSectionMeta(id);
  const SectionIcon = icon ?? meta.icon;
  const accent = color
    ? sanitizeAdminThemeColor(color, meta.color)
    : meta.color;
  const accentStyle = { '--admin-accent': accent } as CSSProperties;
  const [open, setOpen] = useState<boolean>(() => {
    const stored = readStoredOpenState(id);
    return stored !== null ? stored : defaultOpen;
  });
  // Built on first open, then kept so half-typed values survive closing the section
  const [everOpened, setEverOpened] = useState(open);
  if (open && !everOpened) setEverOpened(true);
  const [highlighted, setHighlighted] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const seenVersionRef = useRef<number>(ctx?.version ?? 0);
  const seenFocusVersionRef = useRef<number>(0);
  const pendingScrollRef = useRef<boolean>(false);

  useEffect(() => {
    if (!ctx) return;
    if (ctx.version === seenVersionRef.current) return;
    seenVersionRef.current = ctx.version;
    if (ctx.action === 'collapse') {
      setOpen(false);
      writeStoredOpenState(id, false);
    } else if (ctx.action === 'expand') {
      setOpen(true);
      writeStoredOpenState(id, true);
    }
  }, [ctx, ctx?.version, ctx?.action, id]);

  useEffect(() => {
    const focusReq = ctx?.focus;
    if (!focusReq || focusReq.id !== id) return;
    if (focusReq.version === seenFocusVersionRef.current) return;
    seenFocusVersionRef.current = focusReq.version;
    pendingScrollRef.current = true;
    setOpen(true);
    writeStoredOpenState(id, true);
    setHighlighted(true);
  }, [ctx?.focus, id]);

  useEffect(() => {
    if (!open || !pendingScrollRef.current) return;
    pendingScrollRef.current = false;
    const el = sectionRef.current;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, [open, ctx?.focus]);

  useEffect(() => {
    if (!highlighted) return;
    const timer = window.setTimeout(() => {
      setHighlighted(false);
    }, 1500);
    return () => {
      window.clearTimeout(timer);
    };
  }, [highlighted]);

  const toggle = () => {
    setOpen((prev) => {
      const next = !prev;
      writeStoredOpenState(id, next);
      return next;
    });
  };

  const bodyId = `admin-section-body-${id}`;

  return (
    <section
      ref={sectionRef}
      data-testid={`admin-section-${id}`}
      data-focused={highlighted ? 'true' : undefined}
      style={accentStyle}
      className={`rounded-lg border border-slate-800 border-l-4 border-l-[var(--admin-accent)] bg-[#0D1422] [&:nth-of-type(even)]:bg-[#131D31] min-w-0 transition-shadow duration-300 ${
        highlighted
          ? 'ring-2 ring-[var(--admin-accent)] ring-offset-2 ring-offset-[#0A101B]'
          : ''
      }`}
    >
      <button
        type="button"
        data-testid={`admin-section-toggle-${id}`}
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ') {
            e.preventDefault();
          }
        }}
        className="w-full px-3.5 py-2 flex items-start gap-2.5 text-left cursor-pointer hover:bg-slate-800/40 rounded-lg transition-colors min-w-0"
      >
        <span className="h-7 flex items-center text-slate-400 shrink-0">
          {open ? (
            <ChevronDown className="w-4 h-4" />
          ) : (
            <ChevronRight className="w-4 h-4" />
          )}
        </span>
        <span
          data-testid={`admin-section-icon-${id}`}
          style={accentStyle}
          className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 bg-[color-mix(in_srgb,var(--admin-accent)_15%,transparent)] text-[var(--admin-accent)]"
        >
          <SectionIcon className="w-4 h-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs sm:text-sm font-bold text-[var(--admin-accent)] break-words">
            {title}
          </span>
          {description && (
            <span className="block text-[11px] text-slate-400 mt-0.5 leading-snug break-words">
              {description}
            </span>
          )}
        </span>
      </button>

      <div
        id={bodyId}
        data-testid={bodyId}
        hidden={!open}
        className={
          open
            ? 'px-3.5 pb-3.5 pt-2.5 border-t border-slate-800/80 min-w-0'
            : 'hidden'
        }
      >
        {everOpened && children}
      </div>
    </section>
  );
}
