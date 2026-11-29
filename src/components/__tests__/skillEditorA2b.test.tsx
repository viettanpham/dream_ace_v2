// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSkillsForClass } from '../../engine/skills';
import { createDefaultAdminConfig, createFreshCampaignState } from '../../engine/migration';
import { SKILLS_CATALOG } from '../../data/skills';
import { getStatusEntry } from '../../data/statusEffects';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import { SkillEditorAdminBlock } from '../admin/SkillEditorAdminBlock';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function setControlValue(
  el: HTMLInputElement | HTMLSelectElement,
  value: string
) {
  const proto =
    el instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function setupFreshStore() {
  const campaign = createFreshCampaignState('Pilot', 'striker', makeSeededRng(7));
  const adminConfig = { ...createDefaultAdminConfig(), skillMods: [] };
  useGameStore.setState({
    pilot: campaign.pilot,
    adminConfig,
    screen: 'HANGAR',
    battle: null,
    autoRepeatSession: null,
  });
  return campaign;
}

describe('TASK A2b — Admin Skill Editor Block', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  const renderBlock = () => {
    if (!container) {
      container = document.createElement('div');
      document.body.appendChild(container);
      root = createRoot(container);
    }
    act(() => {
      root!.render(createElement(SkillEditorAdminBlock, { onFlash: vi.fn() }));
    });
    return container;
  };

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
    vi.restoreAllMocks();
  });

  it('1) creates active spec heal mod and passive mod, both appearing for the right class with live preview', () => {
    setupFreshStore();
    const el = renderBlock();

    // Create active spec heal mod for Support
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-new"]')!.click();
    });
    act(() => {
      setControlValue(el.querySelector<HTMLInputElement>('[data-testid="admin-skill-editor-id"]')!, 'mod_test_heal');
      setControlValue(el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-class"]')!, 'support');
      setControlValue(el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-target-type"]')!, 'single_ally');
      setControlValue(el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-effect-kind-0"]')!, 'heal_hp_pct');
    });
    act(() => {
      setControlValue(el.querySelector<HTMLInputElement>('[data-testid="admin-skill-editor-effect-pct-0"]')!, '15');
    });

    const healEx = el.querySelector('[data-testid="admin-skill-editor-effect-pct-ex-0"]')?.textContent ?? '';
    expect(healEx).toContain('150');
    expect(healEx).toContain('210');
    expect(el.querySelector('[data-testid="admin-skill-editor-preview-lv1"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="admin-skill-editor-preview-lv5"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="admin-skill-editor-preview-lvmax"]')).not.toBeNull();

    const saveBtn = el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-save"]')!;
    expect(saveBtn.disabled).toBe(false);
    act(() => {
      saveBtn.click();
    });

    // Create passive mod for Siege
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-new"]')!.click();
    });
    act(() => {
      setControlValue(el.querySelector<HTMLInputElement>('[data-testid="admin-skill-editor-id"]')!, 'mod_siege_armor');
      setControlValue(el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-class"]')!, 'siege');
      setControlValue(el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-category"]')!, 'passive');
    });
    act(() => {
      setControlValue(el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-passive-key-0"]')!, 'defPct');
      setControlValue(el.querySelector<HTMLInputElement>('[data-testid="admin-skill-editor-passive-val-0"]')!, '4');
    });
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-save"]')!.click();
    });

    const cfg = useGameStore.getState().adminConfig;
    expect(cfg.skillMods).toHaveLength(2);
    expect(getSkillsForClass('support', cfg).some((s) => s.id === 'mod_test_heal')).toBe(true);
    expect(getSkillsForClass('striker', cfg).some((s) => s.id === 'mod_test_heal')).toBe(false);
    expect(getSkillsForClass('siege', cfg).some((s) => s.id === 'mod_siege_armor')).toBe(true);
    expect(getSkillsForClass('support', cfg).some((s) => s.id === 'mod_siege_armor')).toBe(false);
  });

  it('2) invalid numbers from validateSkillSpec or sanitizer limits block Save with inline errors', () => {
    setupFreshStore();
    const el = renderBlock();

    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-new"]')!.click();
    });

    // Out-of-range damage powerMultiplier (10 > 5)
    act(() => {
      setControlValue(el.querySelector<HTMLInputElement>('[data-testid="admin-skill-editor-effect-power-0"]')!, '10');
    });
    expect(el.querySelector('[data-testid="admin-skill-editor-errors"]')).not.toBeNull();
    expect(el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-save"]')!.disabled).toBe(true);

    // Fix powerMultiplier -> valid, then break unlockLevel (> 100)
    act(() => {
      setControlValue(el.querySelector<HTMLInputElement>('[data-testid="admin-skill-editor-effect-power-0"]')!, '1.5');
    });
    expect(el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-save"]')!.disabled).toBe(false);

    act(() => {
      setControlValue(el.querySelector<HTMLInputElement>('[data-testid="admin-skill-editor-unlock-level"]')!, '150');
    });
    expect(el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-save"]')!.disabled).toBe(true);
    expect(useGameStore.getState().adminConfig.skillMods ?? []).toHaveLength(0);
  });

  it('3) apply_status status select filters by target polarity (debuff/neutral for enemy, buff/neutral for ally)', () => {
    setupFreshStore();
    const el = renderBlock();

    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-new"]')!.click();
    });
    act(() => {
      setControlValue(el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-target-type"]')!, 'single_enemy');
      setControlValue(el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-effect-kind-0"]')!, 'apply_status');
    });

    const enemySelect = el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-effect-status-0"]')!;
    const enemyPolarities = Array.from(enemySelect.options).map(
      (o) => getStatusEntry(o.value)?.polarity
    );
    expect(enemyPolarities.length).toBeGreaterThan(0);
    expect(enemyPolarities.every((p) => p === 'debuff' || p === 'neutral')).toBe(true);

    // Switch skill target to ally -> only buff / neutral statuses remain
    act(() => {
      setControlValue(el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-target-type"]')!, 'single_ally');
    });
    const allySelect = el.querySelector<HTMLSelectElement>('[data-testid="admin-skill-editor-effect-status-0"]')!;
    const allyPolarities = Array.from(allySelect.options).map(
      (o) => getStatusEntry(o.value)?.polarity
    );
    expect(allyPolarities.length).toBeGreaterThan(0);
    expect(allyPolarities.every((p) => p === 'buff' || p === 'neutral')).toBe(true);
  });

  it('4) clones system skill into mod_<slug>, keeps system skill untouched, and blocks delete when learned by a gear', () => {
    const campaign = setupFreshStore();
    const el = renderBlock();

    const sysBefore = { ...SKILLS_CATALOG.str_hotload_shells };
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-sys-clone-str_hotload_shells"]')!.click();
    });

    const idInput = el.querySelector<HTMLInputElement>('[data-testid="admin-skill-editor-id"]')!;
    expect(idInput.value).toBe('mod_str_hotload_shells');

    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-save"]')!.click();
    });

    expect(useGameStore.getState().adminConfig.skillMods?.some((m) => m.id === 'mod_str_hotload_shells')).toBe(true);
    expect(SKILLS_CATALOG.str_hotload_shells).toEqual(sysBefore);

    // Mark mod learned on striker gear -> Delete button is disabled with reason
    act(() => {
      useGameStore.setState({
        pilot: {
          ...campaign.pilot,
          gears: {
            ...campaign.pilot.gears,
            striker: {
              ...campaign.pilot.gears.striker,
              skillLevels: {
                ...campaign.pilot.gears.striker.skillLevels,
                mod_str_hotload_shells: 1,
              },
            },
          },
        },
      });
    });

    const deleteBtnBlocked = el.querySelector<HTMLButtonElement>(
      '[data-testid="admin-skill-mod-delete-mod_str_hotload_shells"]'
    )!;
    expect(deleteBtnBlocked.disabled).toBe(true);
    expect(
      el.querySelector('[data-testid="admin-skill-mod-learned-note-mod_str_hotload_shells"]')?.textContent
    ).toBeTruthy();

    // Unlearn -> delete succeeds
    act(() => {
      useGameStore.setState({ pilot: campaign.pilot });
    });
    const deleteBtnOpen = el.querySelector<HTMLButtonElement>(
      '[data-testid="admin-skill-mod-delete-mod_str_hotload_shells"]'
    )!;
    expect(deleteBtnOpen.disabled).toBe(false);
    act(() => {
      deleteBtnOpen.click();
    });
    expect(useGameStore.getState().adminConfig.skillMods).toHaveLength(0);
  });

  it('5) JSON export/import roundtrips valid mods, skips malformed rows with summary, asks before overwriting, and keeps vi/en parity', async () => {
    setupFreshStore();
    const el = renderBlock();

    // Create 1 mod and export JSON
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-new"]')!.click();
    });
    act(() => {
      setControlValue(el.querySelector<HTMLInputElement>('[data-testid="admin-skill-editor-id"]')!, 'mod_export_one');
    });
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-save"]')!.click();
    });

    let exportedText = '';
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
      const b = blob as Blob;
      void b.text?.().then((txt) => {
        exportedText = txt;
      });
      return 'blob:mock';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-export"]')!.click();
    });
    await new Promise((r) => setTimeout(r, 0));

    const parsedExport = JSON.parse(exportedText) as { skillMods: unknown[] };
    expect(parsedExport.skillMods).toHaveLength(1);

    // Import 1 new valid mod + 1 bad row (invalid id) -> adds 1, skips 1
    const secondValid = {
      ...(parsedExport.skillMods[0] as Record<string, unknown>),
      id: 'mod_import_two',
      nameVi: 'Mod nhập 2',
      nameEn: 'Imported Mod 2',
    };
    const badRow = { id: 'not_prefixed_bad', category: 'normal', effectKind: 'spec' };
    const importPayload = JSON.stringify({ skillMods: [secondValid, badRow] });
    const file1 = { text: async () => importPayload } as unknown as File;
    const inputEl = el.querySelector<HTMLInputElement>('[data-testid="admin-skill-editor-import-input"]')!;
    Object.defineProperty(inputEl, 'files', { configurable: true, value: [file1] });

    await act(async () => {
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(useGameStore.getState().adminConfig.skillMods).toHaveLength(2);
    const statusText = el.querySelector('[data-testid="admin-skill-editor-import-status"]')?.textContent ?? '';
    expect(statusText).toContain('1');

    // Re-importing colliding ID asks before overwriting
    const collideFile = { text: async () => exportedText } as unknown as File;
    Object.defineProperty(inputEl, 'files', { configurable: true, value: [collideFile] });
    await act(async () => {
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(el.querySelector('[data-testid="admin-skill-editor-import-confirm"]')).not.toBeNull();
    act(() => {
      el.querySelector<HTMLButtonElement>('[data-testid="admin-skill-editor-import-overwrite"]')!.click();
    });
    expect(el.querySelector('[data-testid="admin-skill-editor-import-confirm"]')).toBeNull();

    // VI / EN key parity
    expect(Object.keys(VI_TRANSLATIONS).sort()).toEqual(Object.keys(EN_TRANSLATIONS).sort());
  });
});
