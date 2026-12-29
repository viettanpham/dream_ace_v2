// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EVENT3_CHUC_MUNG_NAM_MOI_ID, EVENT3_THI_TRUONG_GEAR_ID } from '../../data/events';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { searchAdminSections } from '../../utils/adminSearch';
import { AdminPanel } from '../AdminPanel';
import { Event3CatalogAdminBlock } from '../admin/Event3CatalogAdminBlock';
import { EventSettingsAdminBlock } from '../admin/EventSettingsAdminBlock';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function mount(node: React.ReactElement) {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(node);
  });
}

function setInputValue(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    input instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('EVENT3-ALL PART D — Admin Events tab & search', () => {
  beforeEach(() => {
    useGameStore.getState().setLanguage('vi');
    const st = useGameStore.getState();
    basePilotSnapshot = clonePilot(st.pilot);
    baseAdminSnapshot = cloneAdmin(st.adminConfig);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: clonePilot(basePilotSnapshot),
        adminConfig: cloneAdmin(baseAdminSnapshot),
      });
    }
  });

  it('D1: Admin Sự kiện tab renders 3 collapsed layer sections (Thế giới / Quốc gia / Căn cứ) and expanding shows table with Sửa / Nhân bản / Xóa', () => {
    useGameStore.setState({ adminPanelOpen: true });
    mount(createElement(AdminPanel));

    const eventsTabBtn = container!.querySelector(
      '[data-testid="admin-tab-events"]'
    ) as HTMLButtonElement;
    expect(eventsTabBtn).toBeTruthy();
    expect(eventsTabBtn.textContent).toContain('Sự kiện');

    act(() => {
      eventsTabBtn.click();
    });

    const panel = container!.querySelector('[data-testid="admin-tab-panel-events"]');
    expect(panel).toBeTruthy();

    // 3 layer sections exist and start collapsed (aria-expanded="false")
    for (const id of ['events-world', 'events-nation', 'events-base']) {
      const toggle = container!.querySelector(
        `[data-testid="admin-section-toggle-${id}"]`
      ) as HTMLButtonElement;
      expect(toggle).toBeTruthy();
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
    }

    // Expand Nation section and check table columns & actions
    const nationToggle = container!.querySelector(
      '[data-testid="admin-section-toggle-events-nation"]'
    ) as HTMLButtonElement;
    act(() => {
      nationToggle.click();
    });

    const nationTable = container!.querySelector(
      '[data-testid="admin-event3-table-nation"]'
    );
    expect(nationTable).toBeTruthy();
    expect(nationTable!.textContent).toContain('Chúc mừng năm mới');
    expect(
      nationTable!.querySelector(`[data-testid="admin-event3-edit-${EVENT3_CHUC_MUNG_NAM_MOI_ID}"]`)
        ?.textContent
    ).toContain('Sửa');
    expect(
      nationTable!.querySelector(`[data-testid="admin-event3-dup-${EVENT3_CHUC_MUNG_NAM_MOI_ID}"]`)
        ?.textContent
    ).toContain('Nhân bản');
    expect(
      nationTable!.querySelector(`[data-testid="admin-event3-del-${EVENT3_CHUC_MUNG_NAM_MOI_ID}"]`)
        ?.textContent
    ).toContain('Xóa');
  });

  it('D2: Editing/duplicating/deleting events persists to adminConfig.events and live examples update when numbers change', () => {
    const Wrapper = () => {
      const adminConfig = useGameStore((s) => s.adminConfig);
      const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
      return createElement(
        'div',
        null,
        createElement(EventSettingsAdminBlock, {
          adminConfig,
          adminUpdateConfig,
        }),
        createElement(Event3CatalogAdminBlock, {
          layer: 'world',
          adminConfig,
          adminUpdateConfig,
        })
      );
    };

    mount(createElement(Wrapper));

    // Live example updates when changing baseEventChancePct (5% -> 25%) and festivalPeoplePerCr (100 -> 50)
    const chanceInput = container!.querySelector(
      '[data-testid="admin-event3-input-baseEventChancePct"]'
    ) as HTMLInputElement;
    const chanceEx = container!.querySelector(
      '[data-testid="admin-event3-example-baseEventChancePct"]'
    );
    expect(chanceEx!.textContent).toContain('1.0');
    act(() => {
      setInputValue(chanceInput, '25');
    });
    expect(
      container!.querySelector('[data-testid="admin-event3-example-baseEventChancePct"]')!
        .textContent
    ).toContain('5.0');

    const festInput = container!.querySelector(
      '[data-testid="admin-event3-input-festivalPeoplePerCr"]'
    ) as HTMLInputElement;
    act(() => {
      setInputValue(festInput, '50');
    });
    expect(
      container!.querySelector('[data-testid="admin-event3-example-festivalPeoplePerCr"]')!
        .textContent
    ).toContain('10.000');

    // Edit thi_truong_gear -> change nameVi & save
    const editBtn = container!.querySelector(
      `[data-testid="admin-event3-edit-${EVENT3_THI_TRUONG_GEAR_ID}"]`
    ) as HTMLButtonElement;
    act(() => {
      editBtn.click();
    });
    const nameInput = container!.querySelector(
      '[data-testid="admin-event3-edit-nameVi"]'
    ) as HTMLInputElement;
    act(() => {
      setInputValue(nameInput, 'Thị trường GEAR siêu sốt');
    });
    const saveBtn = container!.querySelector(
      '[data-testid="admin-event3-edit-save"]'
    ) as HTMLButtonElement;
    act(() => {
      saveBtn.click();
    });
    expect(
      useGameStore
        .getState()
        .adminConfig.events?.find((e) => e.id === EVENT3_THI_TRUONG_GEAR_ID)?.nameVi
    ).toBe('Thị trường GEAR siêu sốt');

    // Duplicate -> count increases by 1; then delete duplicate -> count restores
    const beforeCount = (useGameStore.getState().adminConfig.events ?? []).length;
    const dupBtn = container!.querySelector(
      `[data-testid="admin-event3-dup-${EVENT3_THI_TRUONG_GEAR_ID}"]`
    ) as HTMLButtonElement;
    act(() => {
      dupBtn.click();
    });
    const afterDup = useGameStore.getState().adminConfig.events ?? [];
    expect(afterDup.length).toBe(beforeCount + 1);
    const copyRow = afterDup.find((e) =>
      e.id.startsWith(`${EVENT3_THI_TRUONG_GEAR_ID}_copy`)
    );
    expect(copyRow).toBeTruthy();

    const delBtn = container!.querySelector(
      `[data-testid="admin-event3-del-${copyRow!.id}"]`
    ) as HTMLButtonElement;
    act(() => {
      delBtn.click();
    });
    expect((useGameStore.getState().adminConfig.events ?? []).length).toBe(beforeCount);
  });

  it('D3: Admin search finds Sự kiện tab sections for baseEventChancePct, Quỹ tổ chức sự kiện, Chúc mừng năm mới, and Dịch bệnh', () => {
    const tVi = (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
      translate('vi', key, params);

    const r1 = searchAdminSections('baseEventChancePct', tVi);
    expect(r1.some((r) => r.id === 'events-settings' && r.tab === 'events')).toBe(true);

    const r2 = searchAdminSections('Quỹ tổ chức sự kiện', tVi);
    expect(r2.some((r) => r.id === 'events-settings' && r.tab === 'events')).toBe(true);

    const r3 = searchAdminSections('Chúc mừng năm mới', tVi);
    expect(r3.some((r) => r.id === 'events-nation' && r.tab === 'events')).toBe(true);

    const r4 = searchAdminSections('Dịch bệnh', tVi);
    expect(r4.some((r) => r.id === 'events-base' && r.tab === 'events')).toBe(true);
  });
});
