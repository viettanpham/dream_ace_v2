import {
  Children,
  Fragment,
  isValidElement,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useI18n } from '../../i18n';
import { AdminSection } from './AdminSection';
import {
  ADMIN_GROUPS,
  getAdminGroupColor,
  type AdminGroupId,
} from './adminSectionMeta';

export interface AdminGroupProps {
  id: AdminGroupId;
  children?: ReactNode;
}

function countAdminSections(node: ReactNode): number {
  let count = 0;
  Children.forEach(node, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === AdminSection) {
      count += 1;
      return;
    }
    if (child.type === Fragment) {
      count += countAdminSections(
        (child.props as { children?: ReactNode }).children
      );
    }
  });
  return count;
}

export function AdminGroup({ id, children }: AdminGroupProps) {
  const { t } = useI18n();
  const groupMeta = ADMIN_GROUPS[id];
  const GroupIcon = groupMeta.icon;
  const color = getAdminGroupColor(id);
  const accentStyle = { '--admin-accent': color } as CSSProperties;
  const sectionCount = countAdminSections(children);

  return (
    <section
      data-testid={`admin-group-${id}`}
      style={accentStyle}
      className="space-y-2.5 min-w-0"
    >
      <div className="min-h-[32px] flex items-center gap-2 min-w-0">
        <span
          style={accentStyle}
          className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 bg-[color-mix(in_srgb,var(--admin-accent)_15%,transparent)] text-[var(--admin-accent)]"
        >
          <GroupIcon className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--admin-accent)] shrink-0">
          {t(`admin.group.${id}`)}
        </span>
        <span
          data-testid={`admin-group-count-${id}`}
          className="text-[11px] font-medium text-slate-400 shrink-0"
        >
          · {t('admin.group.count', { count: sectionCount })}
        </span>
        <span
          aria-hidden="true"
          className="h-px flex-1 min-w-[12px] bg-[color-mix(in_srgb,var(--admin-accent)_40%,transparent)]"
        />
      </div>

      <div className="space-y-3 min-w-0">{children}</div>
    </section>
  );
}
