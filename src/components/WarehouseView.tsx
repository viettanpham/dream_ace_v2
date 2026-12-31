import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeftRight,
  Check,
  CheckSquare,
  Lock,
  PackageOpen,
  Star,
  X,
} from 'lucide-react';
import { STAT_KEYS } from '../data/classes';
import { ITEM_SLOTS, RARITY_META } from '../data/items';
import {
  getEffectiveItemStats,
  getGearEquippedInstances,
  getItemEquippedByGear,
  getSellPrice,
  validateEquipOnGear,
} from '../engine/equipment';
import {
  getBoxCapacity,
  sanitizeWarehouseCapacity,
} from '../engine/migration';
import type { WarehouseTransferResult } from '../engine/warehouse';
import {
  formatEquipValidationReason,
  formatItemTraitsList,
  formatNumber,
  getClassName,
  getItemInstanceDesc,
  getItemInstanceName,
  getRarityLabel,
  getSlotLabel,
  getSlotShort,
  getStatShort,
  useI18n,
} from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { isBattleActive, useGameStore } from '../store/useGameStore';
import type { ItemInstance, MechClassId } from '../types/game';
import { BottomSheet } from './BottomSheet';
import { ClassIcon, SlotIcon } from './GameIcons';
import { LogisticsHubTabs } from './HubTabBars';
import { CardVoucherPanel } from './warehouse/CardVoucherPanel';

type WarehouseContainer = 'box' | 'warehouse';
type SlotFilter = 'all' | (typeof ITEM_SLOTS)[number];

interface SelectedWarehouseItem {
  container: WarehouseContainer;
  item: ItemInstance;
}

export function formatWarehouseTransferToast(
  result: WarehouseTransferResult,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
): string {
  if (result.reason === 'locked') {
    return t('warehouse.toastLocked');
  }
  const parts: string[] = [
    t('warehouse.toastMoved', { count: result.moved }),
  ];
  if (result.skippedEquipped > 0) {
    parts.push(
      t('warehouse.toastSkippedEquipped', { count: result.skippedEquipped })
    );
  }
  if (result.skippedProtected > 0) {
    parts.push(
      t('warehouse.toastSkippedProtected', { count: result.skippedProtected })
    );
  }
  if (result.skippedFull > 0) {
    parts.push(
      t('warehouse.toastSkippedFull', { count: result.skippedFull })
    );
  }
  return parts.join(' · ');
}

interface WarehouseItemCellProps {
  item: ItemInstance;
  container: WarehouseContainer;
  equippedBy: MechClassId | null;
  activeGearId: MechClassId;
  selectionMode: boolean;
  isSelected: boolean;
  onSelect: (container: WarehouseContainer, item: ItemInstance) => void;
  onToggleTick: (itemId: string) => void;
  onBlockedEquippedTap: (gearId: MechClassId) => void;
}

function WarehouseItemCell({
  item,
  container,
  equippedBy,
  activeGearId,
  selectionMode,
  isSelected,
  onSelect,
  onToggleTick,
  onBlockedEquippedTap,
}: WarehouseItemCellProps) {
  const { lang, t } = useI18n();
  const displayName = getItemInstanceName(lang, item);
  const isEquippedSelected = equippedBy === activeGearId;
  const blockedInSelection = selectionMode && equippedBy !== null;

  const frameClasses = blockedInSelection
    ? 'border-slate-800 bg-slate-950/60 opacity-45 cursor-not-allowed'
    : selectionMode && isSelected
    ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/70'
    : equippedBy
    ? isEquippedSelected
      ? 'border-emerald-400/80 bg-[#0B111C] hover:bg-slate-900/90'
      : 'border-sky-400/75 bg-[#0B111C] hover:bg-slate-900/90'
    : `${RARITY_META[item.rarity].borderClass} ${
        RARITY_META[item.rarity].bgTintClass
      } hover:bg-slate-900/90`;

  const handleClick = () => {
    if (!selectionMode) {
      onSelect(container, item);
      return;
    }
    if (equippedBy !== null) {
      onBlockedEquippedTap(equippedBy);
      return;
    }
    onToggleTick(item.instanceId);
  };

  return (
    <button
      type="button"
      data-testid={`warehouse-cell-${container}-${item.instanceId}`}
      data-selected={selectionMode && isSelected ? 'true' : 'false'}
      data-selection-blocked={blockedInSelection ? 'true' : 'false'}
      aria-pressed={selectionMode && equippedBy === null ? isSelected : undefined}
      aria-disabled={blockedInSelection ? true : undefined}
      title={displayName}
      onClick={handleClick}
      className={`relative h-[72px] overflow-hidden px-2 py-1.5 rounded-lg lg:rounded border text-left transition-colors cursor-pointer flex flex-col justify-between gap-0.5 ${frameClasses}`}
    >
      {/* Top Metadata Row */}
      <div className="relative z-10 flex items-center justify-between gap-1 min-w-0">
        <span
          className={`inline-flex items-center gap-1 text-[11px] leading-none font-mono-nums min-w-0 ${
            RARITY_META[item.rarity].textClass
          }`}
        >
          <SlotIcon slot={item.slot} className="w-3 h-3 shrink-0" />
          <span className="shrink-0">T{item.tier}</span>
          <span className="text-[10px] text-slate-400 font-sans truncate">
            {getSlotShort(lang, item.slot)}
          </span>
        </span>

        <div className="flex items-center gap-1 font-mono-nums text-[10px] leading-none shrink-0">
          {item.locked && (
            <span title={t('inv.badgeLocked')}>
              <Lock className="w-2.5 h-2.5 text-amber-300 shrink-0" />
            </span>
          )}
          {item.favorited && (
            <span title={t('inv.badgeFavorited')}>
              <Star className="w-2.5 h-2.5 text-yellow-400 fill-yellow-400 shrink-0" />
            </span>
          )}
          {item.enchantLevel > 0 && (
            <span className="font-bold text-amber-400">
              +{item.enchantLevel}
            </span>
          )}
          {selectionMode && equippedBy === null && (
            <span
              data-testid={`warehouse-tick-${item.instanceId}`}
              aria-hidden="true"
              className={`w-3.5 h-3.5 rounded border flex items-center justify-center ${
                isSelected
                  ? 'bg-amber-400 border-amber-300 text-slate-950'
                  : 'bg-slate-950/90 border-slate-500 text-transparent'
              }`}
            >
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
          )}
        </div>
      </div>

      {/* Single-Line Item Name */}
      <div
        title={displayName}
        className={`relative z-10 text-xs font-semibold leading-tight truncate ${
          RARITY_META[item.rarity].textClass
        }`}
      >
        {displayName}
      </div>

      {/* Bottom Level, Quality & Inline Equipped Label */}
      <div className="relative z-10 text-[10px] leading-none font-mono-nums flex items-center justify-between gap-1 text-slate-400 min-w-0">
        <span className="truncate min-w-0">
          {t('common.levelShort')}
          {item.requiredLevel} · {item.rollQuality}%
        </span>
        {equippedBy ? (
          <span
            data-testid={`warehouse-equipped-badge-${item.instanceId}`}
            className={`px-1 py-0.5 rounded text-[9px] font-sans font-bold tracking-tight inline-flex items-center gap-0.5 shrink-0 max-w-[62%] ${
              isEquippedSelected
                ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200'
                : 'bg-sky-500/20 border border-sky-400/60 text-sky-200'
            }`}
          >
            <ClassIcon
              classId={equippedBy}
              colored={false}
              className="w-2.5 h-2.5 shrink-0"
            />
            <span className="truncate">
              {isEquippedSelected
                ? t('inv.ribbonEquipped')
                : t('inv.ribbonOnGear', {
                    gear: getClassName(lang, equippedBy),
                  })}
            </span>
          </span>
        ) : item.classRestriction ? (
          <span className="truncate shrink-0 max-w-[45%] font-sans text-slate-500">
            {getClassName(lang, item.classRestriction)}
          </span>
        ) : null}
      </div>
    </button>
  );
}

export function WarehouseView() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const boxCapacityRaw = adminConfig.boxCapacity;
  const warehouseCapacityRaw = adminConfig.warehouseCapacity;
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const autoRepeatActive = useGameStore((s) =>
    Boolean(s.autoRepeatSession?.active)
  );
  const moveToWarehouse = useGameStore((s) => s.moveToWarehouse);
  const moveToBox = useGameStore((s) => s.moveToBox);
  const moveAllUnusedToWarehouse = useGameStore(
    (s) => s.moveAllUnusedToWarehouse
  );
  const equipItem = useGameStore((s) => s.equipItem);
  const sellItem = useGameStore((s) => s.sellItem);
  const toggleItemLock = useGameStore((s) => s.toggleItemLock);

  const [mobilePanel, setMobilePanel] = useState<WarehouseContainer>('box');
  const [slotFilter, setSlotFilter] = useState<SlotFilter>('all');
  const [selected, setSelected] = useState<SelectedWarehouseItem | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [selectionContainer, setSelectionContainer] =
    useState<WarehouseContainer | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const boxCap = getBoxCapacity({ boxCapacity: boxCapacityRaw });
  const warehouseCap = sanitizeWarehouseCapacity(warehouseCapacityRaw);
  const boxItems = pilot.inventory;
  const warehouseItems = Array.isArray(pilot.warehouse) ? pilot.warehouse : [];
  const isBoxOverCap = boxItems.length > boxCap;
  const transferLocked =
    isBattleActive({ screen, battle }) || autoRepeatActive;

  const filteredBoxItems = useMemo(
    () =>
      slotFilter === 'all'
        ? boxItems
        : boxItems.filter((it) => it.slot === slotFilter),
    [boxItems, slotFilter]
  );

  const filteredWarehouseItems = useMemo(
    () =>
      slotFilter === 'all'
        ? warehouseItems
        : warehouseItems.filter((it) => it.slot === slotFilter),
    [warehouseItems, slotFilter]
  );

  const liveSelectedItem = useMemo(() => {
    if (!selected) return null;
    const pool = selected.container === 'box' ? boxItems : warehouseItems;
    return (
      pool.find((it) => it.instanceId === selected.item.instanceId) ??
      selected.item
    );
  }, [selected, boxItems, warehouseItems]);

  const activeGear = pilot.gears[pilot.activeGearId];
  const activeGearName = getClassName(lang, pilot.activeGearId);
  const selectedEquippedBy = liveSelectedItem
    ? getItemEquippedByGear(pilot.gears, liveSelectedItem.instanceId)
    : null;
  const selectedEquipVal = useMemo(() => {
    if (!liveSelectedItem || selected?.container !== 'box') return null;
    return validateEquipOnGear(liveSelectedItem, activeGear, pilot.gears);
  }, [liveSelectedItem, selected?.container, activeGear, pilot.gears]);
  const selectedCompareMeta = useMemo(() => {
    if (!liveSelectedItem || selected?.container !== 'box') return null;
    if (liveSelectedItem.slot === 'module') return null;
    const equippedMap = getGearEquippedInstances(activeGear, pilot.inventory);
    const cur = equippedMap[liveSelectedItem.slot];
    if (!cur) {
      return { label: t('shop.cmpEmptySlot'), cls: 'text-emerald-400' };
    }
    const itemStats = getEffectiveItemStats(liveSelectedItem);
    const curStats = getEffectiveItemStats(cur);
    let up = 0;
    let down = 0;
    for (const k of STAT_KEYS) {
      const d = itemStats[k] - curStats[k];
      if (d > 0) up += 1;
      else if (d < 0) down += 1;
    }
    if (up > 0 && down === 0) return { label: t('shop.cmpBetter'), cls: 'text-emerald-400' };
    if (down > 0 && up === 0) return { label: t('shop.cmpWorse'), cls: 'text-red-400' };
    if (up > 0 && down > 0) return { label: t('shop.cmpMixed'), cls: 'text-amber-300' };
    return { label: t('shop.cmpSame'), cls: 'text-slate-400' };
  }, [liveSelectedItem, selected?.container, activeGear, pilot.inventory, t]);
  const selectedSellPrice = liveSelectedItem ? getSellPrice(liveSelectedItem) : 0;
  const selectedCanSell = Boolean(
    liveSelectedItem &&
      selected?.container === 'box' &&
      !selectedEquippedBy &&
      !liveSelectedItem.locked
  );

  const selectedStats = liveSelectedItem
    ? getEffectiveItemStats(liveSelectedItem)
    : null;
  const selectedTraits = liveSelectedItem
    ? formatItemTraitsList(lang, liveSelectedItem)
    : [];

  const handleBulkMoveUnused = () => {
    const res = moveAllUnusedToWarehouse();
    setToastText(formatWarehouseTransferToast(res, t));
  };

  const handleToggleSelectionMode = (container: WarehouseContainer) => {
    setSelectedIds([]);
    setSelectionContainer((prev) => (prev === container ? null : container));
  };

  const handleSlotFilterChange = (nextFilter: SlotFilter) => {
    setSlotFilter(nextFilter);
    setSelectedIds([]);
  };

  const handleMobilePanelChange = (nextPanel: WarehouseContainer) => {
    setMobilePanel(nextPanel);
    setSelectedIds([]);
    setSelectionContainer(null);
  };

  const handleToggleTick = (instanceId: string) => {
    setSelectedIds((prev) =>
      prev.includes(instanceId)
        ? prev.filter((id) => id !== instanceId)
        : [...prev, instanceId]
    );
  };

  const handleSelectAllFiltered = (items: ItemInstance[]) => {
    const eligibleIds = items
      .filter((it) => getItemEquippedByGear(pilot.gears, it.instanceId) === null)
      .map((it) => it.instanceId);
    setSelectedIds((prev) => {
      const seen = new Set(prev);
      const next = [...prev];
      for (const id of eligibleIds) {
        if (!seen.has(id)) {
          seen.add(id);
          next.push(id);
        }
      }
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const handleBlockedEquippedTap = (gearId: MechClassId) => {
    setToastText(
      t('warehouse.equippedCannotTick', { gear: getClassName(lang, gearId) })
    );
  };

  const handleBulkMoveSelected = (container: WarehouseContainer) => {
    if (selectedIds.length === 0) return;
    const res =
      container === 'box'
        ? moveToWarehouse(selectedIds)
        : moveToBox(selectedIds);
    setToastText(formatWarehouseTransferToast(res, t));
    setSelectedIds([]);
    setSelectionContainer(null);
  };

  const handleSingleMove = () => {
    if (!selected) return;
    if (selected.container === 'box') {
      const res = moveToWarehouse([selected.item.instanceId]);
      setToastText(formatWarehouseTransferToast(res, t));
      if (res.moved > 0 || res.reason === 'locked') {
        setSelected(null);
      }
      return;
    }
    const res = moveToBox([selected.item.instanceId]);
    setToastText(formatWarehouseTransferToast(res, t));
    if (res.moved > 0 || res.reason === 'locked') {
      setSelected(null);
    }
  };

  const renderSelectionBar = (
    container: WarehouseContainer,
    filteredItems: ItemInstance[]
  ) => {
    if (selectionContainer !== container) return null;
    const hasEligible = filteredItems.some(
      (it) => getItemEquippedByGear(pilot.gears, it.instanceId) === null
    );
    return (
      <div
        data-testid={`warehouse-selection-bar-${container}`}
        className="rounded border border-amber-500/40 bg-amber-950/20 p-2 flex flex-wrap items-center justify-between gap-2 min-w-0"
      >
        <span
          data-testid={`warehouse-selected-count-${container}`}
          className="text-xs font-bold text-amber-200 whitespace-nowrap"
        >
          {t('warehouse.selectedCount', { count: selectedIds.length })}
        </span>
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            data-testid={`warehouse-select-all-btn-${container}`}
            disabled={!hasEligible}
            onClick={() => handleSelectAllFiltered(filteredItems)}
            className="h-8 px-2.5 rounded border border-slate-700 bg-slate-900 hover:border-amber-400/60 disabled:opacity-45 text-[11px] font-medium text-slate-200 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            {t('warehouse.selectAllFilteredBtn')}
          </button>
          <button
            type="button"
            data-testid={`warehouse-clear-select-btn-${container}`}
            disabled={selectedIds.length === 0}
            onClick={handleClearSelection}
            className="h-8 px-2.5 rounded border border-slate-700 bg-slate-900 hover:border-slate-500 disabled:opacity-45 text-[11px] font-medium text-slate-300 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            {t('warehouse.clearSelectBtn')}
          </button>
          <button
            type="button"
            data-testid={`warehouse-bulk-move-btn-${container}`}
            disabled={selectedIds.length === 0 || transferLocked}
            onClick={() => handleBulkMoveSelected(container)}
            className="h-8 px-2.5 rounded bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3 h-3 shrink-0" />
            <span>
              {container === 'box'
                ? t('warehouse.moveToWarehouseBtn')
                : t('warehouse.moveToBoxBtn')}
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="warehouse-view"
      className="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <LogisticsHubTabs />
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-3 md:px-4 md:py-4">
      <div className="max-w-7xl mx-auto flex flex-col gap-3 min-w-0">
        {/* Top Controls (no empty wrapper box) */}
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 w-full min-w-0">
            {/* Slot Filter Select */}
            <select
              data-testid="warehouse-slot-filter"
              aria-label={t('warehouse.slotAll')}
              value={slotFilter}
              onChange={(e) =>
                handleSlotFilterChange(e.target.value as SlotFilter)
              }
              className="min-h-[44px] md:min-h-0 md:h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100 min-w-0 flex-1 sm:flex-none cursor-pointer"
            >
              <option value="all">{t('warehouse.slotAll')}</option>
              {ITEM_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {getSlotLabel(lang, slot)}
                </option>
              ))}
            </select>

            {/* Move All Unused Button */}
            <button
              type="button"
              data-testid="warehouse-move-all-btn"
              disabled={transferLocked}
              onClick={handleBulkMoveUnused}
              className={`min-h-[44px] md:min-h-0 md:h-9 px-3 rounded border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                transferLocked
                  ? 'border-slate-700 bg-slate-900 text-slate-500 cursor-not-allowed opacity-50'
                  : 'border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 cursor-pointer'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
              <span>{t('warehouse.moveAllUnusedBtn')}</span>
            </button>
          </div>

          {/* Result Toast */}
          {toastText && (
            <div
              role="status"
              data-testid="warehouse-toast"
              className="rounded border border-cyan-500/45 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-100 flex items-center justify-between gap-2"
            >
              <span className="min-w-0 break-words">{toastText}</span>
              <button
                type="button"
                onClick={() => setToastText(null)}
                aria-label={t('common.close')}
                className="p-1 text-cyan-300 hover:text-cyan-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Phone Segmented Switch (< 768px) */}
          <div
            data-testid="warehouse-mobile-switch"
            className="md:hidden grid grid-cols-2 gap-1.5 rounded-lg bg-slate-950/90 p-1 border border-slate-800"
          >
            <button
              type="button"
              data-testid="warehouse-switch-box"
              aria-pressed={mobilePanel === 'box'}
              onClick={() => handleMobilePanelChange('box')}
              className={`min-h-[44px] px-2 rounded text-xs font-semibold truncate transition-colors cursor-pointer ${
                isBoxOverCap
                  ? mobilePanel === 'box'
                    ? 'bg-rose-500/20 border border-rose-400/70 text-rose-300'
                    : 'border border-transparent text-rose-400'
                  : mobilePanel === 'box'
                  ? 'bg-amber-500/20 border border-amber-400/70 text-amber-200'
                  : 'border border-transparent text-slate-400'
              }`}
            >
              {t('warehouse.switchBox', {
                count: boxItems.length,
                max: boxCap,
              })}
            </button>
            <button
              type="button"
              data-testid="warehouse-switch-warehouse"
              aria-pressed={mobilePanel === 'warehouse'}
              onClick={() => handleMobilePanelChange('warehouse')}
              className={`min-h-[44px] px-2 rounded text-xs font-semibold truncate transition-colors cursor-pointer ${
                mobilePanel === 'warehouse'
                  ? 'bg-amber-500/20 border border-amber-400/70 text-amber-200'
                  : 'border border-transparent text-slate-400'
              }`}
            >
              {t('warehouse.switchStorage', {
                count: warehouseItems.length,
                max: warehouseCap,
              })}
            </button>
          </div>
        </div>

        {/* Side-by-side panels on tablet/desktop; single active panel on phone */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 min-w-0 items-start">
          {/* Left Panel: Cargo Box ("Hòm đồ") */}
          <section
            data-testid="warehouse-panel-box"
            data-mobile-active={mobilePanel === 'box' ? 'true' : 'false'}
            className={`rounded-lg border border-slate-800 bg-[#0B111C]/90 p-3 min-w-0 flex-col gap-2.5 ${
              mobilePanel === 'box' ? 'flex' : 'hidden md:flex'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800/80">
              <h3
                data-testid="warehouse-box-heading"
                data-over-cap={isBoxOverCap ? 'true' : 'false'}
                className={`text-xs md:text-sm font-bold inline-flex items-center gap-1.5 truncate ${
                  isBoxOverCap ? 'text-rose-400' : 'text-slate-100'
                }`}
              >
                <PackageOpen
                  className={`w-4 h-4 shrink-0 ${
                    isBoxOverCap ? 'text-rose-400' : 'text-sky-400'
                  }`}
                />
                <span className="truncate">
                  {t('warehouse.boxHeading', {
                    count: boxItems.length,
                    max: boxCap,
                  })}
                </span>
              </h3>
              <button
                type="button"
                data-testid="warehouse-multiselect-btn-box"
                aria-pressed={selectionContainer === 'box'}
                onClick={() => handleToggleSelectionMode('box')}
                className={`h-7 px-2 rounded border text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                  selectionContainer === 'box'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-300'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                <span>{t('warehouse.selectManyBtn')}</span>
              </button>
            </div>

            {renderSelectionBar('box', filteredBoxItems)}

            {filteredBoxItems.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                {t('warehouse.emptyBox')}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 xl:grid-cols-3 gap-2">
                {filteredBoxItems.map((item) => (
                  <WarehouseItemCell
                    key={item.instanceId}
                    item={item}
                    container="box"
                    equippedBy={getItemEquippedByGear(
                      pilot.gears,
                      item.instanceId
                    )}
                    activeGearId={pilot.activeGearId}
                    selectionMode={selectionContainer === 'box'}
                    isSelected={
                      selectionContainer === 'box' &&
                      selectedIds.includes(item.instanceId)
                    }
                    onSelect={(c, it) => setSelected({ container: c, item: it })}
                    onToggleTick={handleToggleTick}
                    onBlockedEquippedTap={handleBlockedEquippedTap}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Right Panel: Warehouse ("Kho đồ") */}
          <section
            data-testid="warehouse-panel-warehouse"
            data-mobile-active={mobilePanel === 'warehouse' ? 'true' : 'false'}
            className={`rounded-lg border border-slate-800 bg-[#0B111C]/90 p-3 min-w-0 flex-col gap-2.5 ${
              mobilePanel === 'warehouse' ? 'flex' : 'hidden md:flex'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800/80">
              <h3
                data-testid="warehouse-storage-heading"
                className="text-xs md:text-sm font-bold text-slate-100 inline-flex items-center gap-1.5 truncate"
              >
                <Archive className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">
                  {t('warehouse.storageHeading', {
                    count: warehouseItems.length,
                    max: warehouseCap,
                  })}
                </span>
              </h3>
              <button
                type="button"
                data-testid="warehouse-multiselect-btn-warehouse"
                aria-pressed={selectionContainer === 'warehouse'}
                onClick={() => handleToggleSelectionMode('warehouse')}
                className={`h-7 px-2 rounded border text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                  selectionContainer === 'warehouse'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-300'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                <span>{t('warehouse.selectManyBtn')}</span>
              </button>
            </div>

            {renderSelectionBar('warehouse', filteredWarehouseItems)}

            {filteredWarehouseItems.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                {t('warehouse.emptyStorage')}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 xl:grid-cols-3 gap-2">
                {filteredWarehouseItems.map((item) => (
                  <WarehouseItemCell
                    key={item.instanceId}
                    item={item}
                    container="warehouse"
                    equippedBy={getItemEquippedByGear(
                      pilot.gears,
                      item.instanceId
                    )}
                    activeGearId={pilot.activeGearId}
                    selectionMode={selectionContainer === 'warehouse'}
                    isSelected={
                      selectionContainer === 'warehouse' &&
                      selectedIds.includes(item.instanceId)
                    }
                    onSelect={(c, it) => setSelected({ container: c, item: it })}
                    onToggleTick={handleToggleTick}
                    onBlockedEquippedTap={handleBlockedEquippedTap}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Cards ("Thẻ") + Vouchers + Buff Cards ("Thẻ buff") + Medals ("Huân chương") */}
        <CardVoucherPanel />
      </div>

      {/* Item Info & Actions Sheet */}
      <BottomSheet
        open={selected !== null && liveSelectedItem !== null}
        onClose={() => setSelected(null)}
        title={
          liveSelectedItem ? (
            <span className={RARITY_META[liveSelectedItem.rarity].textClass}>
              {getItemInstanceName(lang, liveSelectedItem)}
              {liveSelectedItem.enchantLevel > 0
                ? ` +${liveSelectedItem.enchantLevel}`
                : ''}
            </span>
          ) : null
        }
        subtitle={
          liveSelectedItem
            ? `${getSlotLabel(lang, liveSelectedItem.slot)} · T${liveSelectedItem.tier} · ${getRarityLabel(
                lang,
                liveSelectedItem.rarity
              )} · ${t('common.levelShort')}${liveSelectedItem.requiredLevel} · ${
                liveSelectedItem.rollQuality
              }%`
            : undefined
        }
        footer={
          selected && liveSelectedItem ? (
            selected.container === 'box' ? (
              <div className="flex flex-col gap-2">
                {selectedEquipVal && !selectedEquipVal.canEquip && (
                  <div
                    data-testid="warehouse-sheet-equip-reason"
                    className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/40 rounded px-2.5 py-1.5"
                  >
                    {formatEquipValidationReason(lang, selectedEquipVal)}
                  </div>
                )}
                {selectedEquippedBy && (
                  <div
                    data-testid="warehouse-sheet-equipped-reason"
                    className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/40 rounded px-2.5 py-1.5"
                  >
                    {t('warehouse.equippedCannotMove', {
                      gear: getClassName(lang, selectedEquippedBy),
                    })}
                  </div>
                )}
                <button
                  type="button"
                  data-testid="warehouse-sheet-equip-btn"
                  disabled={!selectedEquipVal?.canEquip || selectedEquippedBy === pilot.activeGearId}
                  onClick={() => {
                    const res = equipItem(liveSelectedItem.instanceId);
                    if (res.canEquip) {
                      setToastText(
                        t('warehouse.equipForGear', { gear: activeGearName })
                      );
                      setSelected(null);
                    }
                  }}
                  className="min-h-[44px] w-full rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:border disabled:border-slate-700 disabled:cursor-not-allowed text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {t('warehouse.equipForGear', { gear: activeGearName })}
                </button>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="warehouse-sheet-sell-btn"
                    disabled={!selectedCanSell}
                    onClick={() => {
                      const res = sellItem(liveSelectedItem.instanceId);
                      if (res.ok) {
                        setToastText(
                          t('shop.soldMsg', {
                            item: getItemInstanceName(lang, liveSelectedItem),
                            price: formatNumber(lang, res.creditsEarned),
                          })
                        );
                        setSelected(null);
                      }
                    }}
                    className="min-h-[44px] px-2 rounded-lg border border-red-500/45 bg-red-500/15 hover:bg-red-500/25 disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-red-200 font-semibold text-xs flex flex-col items-center justify-center leading-tight cursor-pointer"
                  >
                    <span>{t('warehouse.sellBtn')}</span>
                    <span className="text-[10px] font-mono-nums opacity-85">
                      {liveSelectedItem.locked
                        ? t('warehouse.lockedCannotSell')
                        : selectedEquippedBy
                        ? t('warehouse.equippedCannotSell')
                        : `+${formatNumber(lang, selectedSellPrice)} CR`}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="warehouse-sheet-lock-btn"
                    onClick={() => toggleItemLock(liveSelectedItem.instanceId)}
                    className="min-h-[44px] px-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 font-semibold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {liveSelectedItem.locked
                        ? t('warehouse.unlockBtn')
                        : t('warehouse.lockBtn')}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="warehouse-sheet-move-btn"
                    disabled={Boolean(selectedEquippedBy) || transferLocked}
                    onClick={handleSingleMove}
                    className="min-h-[44px] px-2 rounded-lg border border-sky-500/45 bg-sky-500/15 hover:bg-sky-500/25 disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 disabled:cursor-not-allowed text-sky-100 font-semibold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('warehouse.moveToWarehouse')}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  data-testid="warehouse-sheet-move-btn"
                  disabled={transferLocked}
                  onClick={handleSingleMove}
                  className={`min-h-[44px] w-full rounded-lg font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors ${
                    transferLocked
                      ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  }`}
                >
                  <ArrowLeftRight className="w-4 h-4 shrink-0" />
                  <span>{t('warehouse.moveToBox')}</span>
                </button>
              </div>
            )
          ) : undefined
        }
      >
        {liveSelectedItem && (
          <div className="flex flex-col gap-3 text-xs text-slate-200">
            {selectedCompareMeta && (
              <div
                data-testid="warehouse-sheet-compare"
                className={`text-xs font-semibold ${selectedCompareMeta.cls}`}
              >
                {selectedCompareMeta.label}
              </div>
            )}

            {/* Status badges */}
            {(selectedEquippedBy ||
              liveSelectedItem.locked ||
              liveSelectedItem.favorited) && (
              <div className="flex flex-wrap gap-1.5">
                {selectedEquippedBy && (
                  <span
                    data-testid="warehouse-sheet-equipped-badge"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 font-semibold"
                  >
                    <ClassIcon
                      classId={selectedEquippedBy}
                      colored={false}
                      className="w-3 h-3"
                    />
                    {t('common.equippedOnGear', {
                      gear: getClassName(lang, selectedEquippedBy),
                    })}
                  </span>
                )}
                {liveSelectedItem.locked && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200">
                    <Lock className="w-3 h-3" />
                    {t('inv.badgeLocked')}
                  </span>
                )}
                {liveSelectedItem.favorited && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-yellow-500/15 border border-yellow-400/40 text-yellow-200">
                    <Star className="w-3 h-3 fill-yellow-400" />
                    {t('inv.badgeFavorited')}
                  </span>
                )}
              </div>
            )}

            {getItemInstanceDesc(lang, liveSelectedItem) && (
              <p className="text-slate-400 leading-relaxed">
                {getItemInstanceDesc(lang, liveSelectedItem)}
              </p>
            )}

            {selectedStats && (
              <div className="grid grid-cols-2 gap-1.5 rounded border border-slate-800 bg-slate-950/60 p-2.5 font-mono-nums">
                {STAT_KEYS.filter((k) => selectedStats[k] !== 0).map((k) => (
                  <div key={k} className="flex items-center justify-between">
                    <span className="text-slate-400 font-sans">
                      {getStatShort(lang, k)}
                    </span>
                    <span className="text-emerald-300 font-semibold">
                      +{selectedStats[k]}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {selectedTraits.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedTraits.map((tr) => (
                  <span
                    key={tr}
                    className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-slate-300"
                  >
                    {tr}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </BottomSheet>
      </div>
    </div>
  );
}
