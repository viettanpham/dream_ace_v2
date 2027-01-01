import { useEffect } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { AutoTacticsModal } from './components/AutoTacticsModal';
import { BaseScreen } from './components/base/BaseScreen';
import { BattleScreen } from './components/BattleScreen';
import {
  CloudConflictDialog,
  UnlockCloudPinDialog,
} from './components/CloudSaveDialogs';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CaptureBannerWatcher } from './components/CaptureBannerWatcher';
import { CampaignLoadingOverlay } from './components/CampaignLoadingOverlay';
import { EventMissionDialog } from './components/EventMissionDialog';
import { EventToastWatcher } from './components/EventToastWatcher';
import { WorldClockTicker } from './components/WorldClockTicker';
import { HangarScreen } from './components/HangarScreen';
import { TitleScreen } from './components/TitleScreen';
import { TopHud } from './components/TopHud';
import { RookieBoostUnlockWatcher } from './components/warehouse/RookieBoostDialog';
import {
  attachAccountListeners,
  isAccountGateActive,
  useAccountStore,
} from './store/useAccountStore';
import { attachCloudAutosaveListeners } from './store/useCloudSaveStore';
import { attachOnlineConfigListeners } from './store/useCloudConfigStore';
import { ENABLE_ADMIN_CP, useGameStore } from './store/useGameStore';
import { canAccessAdminCp, isPublicBuild } from './lib/firebase';
import { useI18n } from './i18n';
import { useBattleLayoutMode } from './utils/battleDisplay';
import { getBannerBackground } from './utils/bannerStyle';
import { installGlobalErrorCapture } from './utils/errorLog';
import { attachPerfDocumentListeners } from './utils/perfPrefs';

function AppShell() {
  const { t } = useI18n();
  const screen = useGameStore((s) => s.screen);
  const activeTab = useGameStore((s) => s.activeTab);
  const libraryWideView = useGameStore((s) => s.libraryWideView);
  const adminPanelOpen = useGameStore((s) => s.adminPanelOpen);
  const tacticsModalOpen = useGameStore((s) => s.tacticsModalOpen);
  const openBaseScreenId = useGameStore((s) => s.openBaseScreenId);
  const toggleAdminPanel = useGameStore((s) => s.toggleAdminPanel);
  const unlockAdminMode = useGameStore((s) => s.unlockAdminMode);
  const setAdminPanelOpen = useGameStore((s) => s.setAdminPanelOpen);
  const setTacticsModalOpen = useGameStore((s) => s.setTacticsModalOpen);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);
  const reloadBattle = useGameStore((s) => s.reloadBattle);
  const battleSectorId = useGameStore((s) => s.battle?.sectorId);
  const battleLaunchToast = useGameStore((s) => s.battleLaunchToast);
  const bannerOpacityPct = useGameStore(
    (s) => s.adminConfig?.ui?.bannerOpacityPct
  );
  const clearBattleLaunchToast = useGameStore(
    (s) => s.clearBattleLaunchToast
  );
  const layoutMode = useBattleLayoutMode();
  const accountGate = isAccountGateActive();
  // Signed out, locked or a save choice in the middle of a session: back to the home page
  const accountBlocked = useAccountStore(
    (s) =>
      accountGate &&
      (s.phase === 'signed_out' || s.phase === 'locked' || s.phase === 'no_access' ||
        s.saveStatus === 'choose' ||
        s.saveStatus === 'foreign')
  );
  const isPhoneBattle = screen === 'BATTLE' && layoutMode === 'phone-portrait';

  // Global error ring buffer + Admin CP activation: Ctrl+Shift+A or ?admin=1 (persisted)
  useEffect(() => {
    installGlobalErrorCapture();

    if (ENABLE_ADMIN_CP && !isPublicBuild()) {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin') === '1') {
        unlockAdminMode(true);
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ENABLE_ADMIN_CP &&
        canAccessAdminCp() &&
        e.ctrlKey &&
        e.shiftKey &&
        e.key.toLowerCase() === 'a'
      ) {
        e.preventDefault();
        toggleAdminPanel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [unlockAdminMode, toggleAdminPanel]);

  // Online config bootstrap (localStorage cache + 4s background fetch + deferred apply + Google auth sync)
  useEffect(() => {
    return attachOnlineConfigListeners();
  }, []);

  // Cloud save autosave (after every battle + when repeat loop ends, max 1/30s, auto-retry on online)
  useEffect(() => {
    return attachCloudAutosaveListeners();
  }, []);

  // Beta account session (public web build only)
  useEffect(() => {
    return attachAccountListeners();
  }, []);

  // Performance mode + hidden/unfocused animation pause attribute sync on <html>
  useEffect(() => {
    return attachPerfDocumentListeners();
  }, []);

  if (screen === 'TITLE' || accountBlocked) {
    return (
      <div className="h-[100dvh] w-full overflow-hidden">
        <TitleScreen />
        <ErrorBoundary
          variant="panel"
          title="Admin Panel"
          resetKey={adminPanelOpen}
          onClose={() => setAdminPanelOpen(false)}
        >
          <AdminPanel />
        </ErrorBoundary>
        <ErrorBoundary
          variant="panel"
          title="Base Screen"
          resetKey={openBaseScreenId ?? undefined}
          onClose={() => openBaseScreen(null)}
        >
          <BaseScreen />
        </ErrorBoundary>
        <CloudConflictDialog />
        {!accountGate && <UnlockCloudPinDialog />}
      </div>
    );
  }

  const hideTopHud =
    libraryWideView && screen === 'HANGAR' && activeTab === 'library';

  return (
    <div
      data-phone-battle={isPhoneBattle ? 'true' : undefined}
      className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[#080C12] text-slate-100"
    >
      {!hideTopHud && <TopHud />}
      {(screen === 'HANGAR' || screen === 'SHOP') && <HangarScreen />}
      {screen === 'BATTLE' && (
        <ErrorBoundary
          variant="global"
          onReloadBattle={() => reloadBattle(battleSectorId)}
        >
          <BattleScreen />
        </ErrorBoundary>
      )}

      <ErrorBoundary
        variant="panel"
        title="Auto Tactics"
        resetKey={tacticsModalOpen}
        onClose={() => setTacticsModalOpen(false)}
        onReloadBattle={
          screen === 'BATTLE' ? () => reloadBattle(battleSectorId) : undefined
        }
      >
        <AutoTacticsModal />
      </ErrorBoundary>

      <ErrorBoundary
        variant="panel"
        title="Admin Panel"
        resetKey={adminPanelOpen}
        onClose={() => setAdminPanelOpen(false)}
        onReloadBattle={
          screen === 'BATTLE' ? () => reloadBattle(battleSectorId) : undefined
        }
      >
        <AdminPanel />
      </ErrorBoundary>

      <ErrorBoundary
        variant="panel"
        title="Base Screen"
        resetKey={openBaseScreenId ?? undefined}
        onClose={() => openBaseScreen(null)}
        onReloadBattle={
          screen === 'BATTLE' ? () => reloadBattle(battleSectorId) : undefined
        }
      >
        <BaseScreen />
      </ErrorBoundary>

      <CloudConflictDialog />
      {!accountGate && <UnlockCloudPinDialog />}
      <RookieBoostUnlockWatcher />
      {battleLaunchToast && (
        <div
          role="status"
          data-testid="battle-launch-toast"
          style={{
            backgroundColor: getBannerBackground(bannerOpacityPct, '15, 23, 42'),
          }}
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 left-1/2 -translate-x-1/2 md:left-auto md:right-4 md:translate-x-0 z-50 w-max max-w-[min(92vw,24rem)] rounded-lg border border-amber-500/60 px-3.5 py-2 text-xs text-amber-200 shadow-lg flex items-center gap-2.5"
        >
          <span className="min-w-0 flex-1 break-words leading-snug line-clamp-2 md:line-clamp-none">
            {t(battleLaunchToast.reasonKey)}
          </span>
          <button
            type="button"
            onClick={clearBattleLaunchToast}
            aria-label="Close"
            className="text-slate-400 hover:text-slate-100 px-1 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
      <EventToastWatcher />
      <CaptureBannerWatcher />
      <EventMissionDialog />
      <WorldClockTicker />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary variant="global">
      <AppShell />
      <CampaignLoadingOverlay />
    </ErrorBoundary>
  );
}
