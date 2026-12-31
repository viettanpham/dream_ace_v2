import type { ReactNode } from 'react';
import { useI18n } from '../i18n';
import {
  isBattleActive,
  useGameStore,
  type ShopSubTab,
} from '../store/useGameStore';
import { HubTabs, type HubTabItem, type HubTabsProps } from './HubTabs';

export interface AircraftHubTabsProps {
  help?: HubTabsProps['help'];
  rightSlot?: ReactNode;
}

export function AircraftHubTabs({ help, rightSlot }: AircraftHubTabsProps) {
  const { t } = useI18n();
  const activeTab = useGameStore((s) => s.activeTab);
  const pilot = useGameStore((s) => s.pilot);
  const setActiveTab = useGameStore((s) => s.setActiveTab);

  const activeGear = pilot.gears[pilot.activeGearId];
  const unspentPoints = activeGear?.unspentPoints ?? 0;

  const items: HubTabItem[] = [
    {
      id: 'gear',
      label: t('hub.tab.gear'),
      active: activeTab === 'gear',
      testId: 'hub-tab-gear',
      onClick: () => setActiveTab('gear'),
    },
    {
      id: 'garage',
      label: t('hub.tab.garage'),
      active: activeTab === 'garage',
      testId: 'hub-tab-garage',
      onClick: () => setActiveTab('garage'),
      badge:
        unspentPoints > 0 ? (
          <span className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-emerald-500 text-slate-950 font-mono-nums text-[10px] font-bold inline-flex items-center justify-center shrink-0">
            +{unspentPoints}
          </span>
        ) : undefined,
    },
    {
      id: 'skill',
      label: t('hub.tab.skill'),
      active: activeTab === 'skill',
      testId: 'hub-tab-skill',
      onClick: () => setActiveTab('skill'),
    },
  ];

  return (
    <HubTabs
      testId="hub-tabs-aircraft"
      ariaLabel={t('hub.aircraft')}
      items={items}
      help={help}
      rightSlot={rightSlot}
    />
  );
}

export interface LogisticsHubTabsProps {
  help?: HubTabsProps['help'];
  rightSlot?: ReactNode;
  buyCount?: number;
  sellCount?: number;
  wpCount?: number;
  onSelectShopTab?: (subTab: ShopSubTab) => void;
}

export function LogisticsHubTabs({
  help,
  rightSlot,
  buyCount,
  sellCount,
  wpCount,
  onSelectShopTab,
}: LogisticsHubTabsProps) {
  const { t } = useI18n();
  const activeTab = useGameStore((s) => s.activeTab);
  const shopSubTab = useGameStore((s) => s.shopSubTab);
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const autoRepeatActive = useGameStore((s) =>
    Boolean(s.autoRepeatSession?.active)
  );
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setShopSubTab = useGameStore((s) => s.setShopSubTab);

  const warehouseLocked =
    isBattleActive({ screen, battle }) || autoRepeatActive;
  const isShop = activeTab === 'shop';

  const selectShop = (subTab: ShopSubTab) => {
    setShopSubTab(subTab);
    if (onSelectShopTab) onSelectShopTab(subTab);
    if (!isShop) setActiveTab('shop');
  };

  const items: HubTabItem[] = [
    {
      id: 'buy',
      label:
        buyCount !== undefined
          ? t('shop.tabBuy', { count: buyCount })
          : t('shop.tabBuyShort'),
      mobileLabel: t('shop.tabShort.buy'),
      active: isShop && shopSubTab === 'buy',
      testId: 'shop-tab-buy',
      onClick: () => selectShop('buy'),
    },
    {
      id: 'sell',
      label:
        sellCount !== undefined
          ? t('shop.tabSell', { count: sellCount })
          : t('shop.tabSellShort'),
      mobileLabel: t('shop.tabShort.sell'),
      active: isShop && shopSubTab === 'sell',
      testId: 'shop-tab-sell',
      onClick: () => selectShop('sell'),
    },
    {
      id: 'warpoints',
      label:
        wpCount !== undefined
          ? t('shop.tabWpShort', { count: wpCount })
          : t('shop.tabWpOnly'),
      mobileLabel: t('shop.tabShort.wp'),
      active: isShop && shopSubTab === 'warpoints',
      testId: 'shop-tab-wp',
      onClick: () => selectShop('warpoints'),
    },
    {
      id: 'supply',
      label: t('shop.tabSupply'),
      mobileLabel: t('shop.tabShort.supply'),
      active: isShop && shopSubTab === 'supply',
      testId: 'shop-tab-supply',
      onClick: () => selectShop('supply'),
    },
    {
      id: 'warehouse',
      label: t('hub.tab.warehouse'),
      mobileLabel: t('shop.tabShort.warehouse'),
      active: activeTab === 'warehouse',
      disabled: warehouseLocked,
      title: warehouseLocked ? t('sidebar.warehouseBaseOnly') : undefined,
      testId: 'hub-tab-warehouse',
      onClick: () => setActiveTab('warehouse'),
    },
  ];

  return (
    <HubTabs
      testId="hub-tabs-logistics"
      ariaLabel={t('hub.logistics')}
      items={items}
      help={help}
      rightSlot={rightSlot}
    />
  );
}
