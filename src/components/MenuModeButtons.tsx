import { EyeOff, Maximize2, Minimize2, PanelLeftOpen, PanelTopOpen } from 'lucide-react';
import { useI18n } from '../i18n';
import { setMenuMode, useMenuMode, type MenuId, type MenuMode } from '../utils/menuPrefs';

const ICON = { full: Maximize2, mini: Minimize2, hidden: EyeOff };

/** Next mode on a phone, where there is room for one button only. */
const NEXT: Record<MenuMode, MenuMode> = { full: 'mini', mini: 'hidden', hidden: 'full' };

/** Switches a menu to one of the two modes it is not in now. */
export function MenuModeButtons({
  menu,
  className = '',
  phone = false,
}: {
  menu: MenuId;
  className?: string;
  phone?: boolean;
}) {
  const { t } = useI18n();
  const mode = useMenuMode(menu);
  return (
    <div className={`flex items-center justify-center gap-1 shrink-0 ${className}`}>
      {(['full', 'mini', 'hidden'] as const)
        .filter((m) => (phone ? m === NEXT[mode] : m !== mode))
        .map((m) => {
          const Icon = ICON[m];
          return (
            <button
              key={m}
              type="button"
              data-testid={`menu-${menu}-${m}`}
              aria-label={t(`menuMode.${menu}.${m}`)}
              title={t(`menuMode.${menu}.${m}`)}
              onClick={() => setMenuMode(menu, m)}
              className={`${
                phone ? 'w-8 min-h-[44px]' : 'w-8 h-8'
              } rounded border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 inline-flex items-center justify-center cursor-pointer shrink-0`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          );
        })}
    </div>
  );
}

/** Thin strip (top) or edge tab (left) that brings a hidden menu back. */
export function MenuReopenTab({ menu }: { menu: MenuId }) {
  const { t } = useI18n();
  const Icon = menu === 'side' ? PanelLeftOpen : PanelTopOpen;
  return (
    <button
      type="button"
      data-testid={`menu-${menu}-reopen`}
      aria-label={t(`menuMode.${menu}.full`)}
      title={t(`menuMode.${menu}.full`)}
      onClick={() => setMenuMode(menu, 'full')}
      className={`border-slate-700 bg-slate-900/95 hover:bg-slate-800 text-slate-300 items-center justify-center cursor-pointer shrink-0 ${
        menu === 'side'
          ? 'hidden md:flex fixed z-40 left-0 bottom-24 w-7 h-12 border rounded-r-lg shadow-lg'
          : 'flex w-full h-6 border-b pt-safe box-content'
      }`}
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}
