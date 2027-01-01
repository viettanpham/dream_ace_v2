import { BtnIcon } from './BtnIcon';
import { useEffect, useRef, useState } from 'react';
import { CloudDownload, HardDrive, Shield, Sliders, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { MECH_CLASS_LIST } from '../data/classes';
import {
  formatNumber,
  getClassCode,
  getClassDesc,
  getClassName,
  getClassRole,
  useI18n,
} from '../i18n';
import { canAccessAdminCp, isPublicBuild } from '../lib/firebase';
import { isAccountGateActive, useAccountStore } from '../store/useAccountStore';
import { useCloudConfigStore } from '../store/useCloudConfigStore';
import { useCloudSaveStore } from '../store/useCloudSaveStore';
import { ENABLE_ADMIN_CP, useGameStore } from '../store/useGameStore';
import type { MechClassId } from '../types/game';
import { getNextPerfMode, usePerfMode, type PerfMode } from '../utils/perfPrefs';
import { getAuthErrorTranslationKey } from './admin/ConfigOnlineAdminBlock';
import { AccountTitlePanel } from './AccountPanel';
import { BetaAccountsAdminBlock } from './admin/BetaAccountsAdminBlock';
import { BottomSheet } from './BottomSheet';
import { OpenRemoteSaveDialog } from './CloudSaveDialogs';
import { CloudSaveSection } from './CloudSaveSection';
import { FighterSvg } from './FighterSvg';
import { LanguageToggle } from './LanguageToggle';
import { SaveTransferSection } from './SaveTransferSection';

function getPerfModeLabelKey(mode: PerfMode) {
  if (mode === 'low') return 'perf.modeLow' as const;
  if (mode === 'full') return 'perf.modeFull' as const;
  return 'perf.modeAuto' as const;
}

export function TitleScreen() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const hasSaveData = useGameStore((s) => s.hasSaveData);
  const muted = useGameStore((s) => s.muted);
  const adminUnlocked = useGameStore((s) => s.adminUnlocked);
  const enterCampaignWithLoading = useGameStore(
    (s) => s.enterCampaignWithLoading
  );
  const resetCampaign = useGameStore((s) => s.resetCampaign);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const unlockAdminMode = useGameStore((s) => s.unlockAdminMode);
  const toggleAdminPanel = useGameStore((s) => s.toggleAdminPanel);

  const [confirmReset, setConfirmReset] = useState(false);
  const [saveSheetOpen, setSaveSheetOpen] = useState(false);
  const [openRemoteModalOpen, setOpenRemoteModalOpen] = useState(false);
  const [perfMode, setPerfMode] = usePerfMode();
  const perfModeLabel = t(getPerfModeLabelKey(perfMode));
  const cloudConfigured = useCloudSaveStore((s) => s.isConfigured)();
  const [newPilotName, setNewPilotName] = useState(pilot.name || 'Kira');
  const [starterClass, setStarterClass] = useState<MechClassId>(
    pilot.activeGearId || 'striker'
  );
  const logoTapsRef = useRef(0);
  const lastLogoTapRef = useRef(0);

  const cloudAuthUser = useCloudConfigStore((s) => s.authUser);
  const cloudIsAdmin = useCloudConfigStore((s) => s.isAdmin);
  const cloudAuthBusy = useCloudConfigStore((s) => s.authBusy);
  const cloudAuthErrorCode = useCloudConfigStore((s) => s.authErrorCode);
  const signInAdmin = useCloudConfigStore((s) => s.signInAdmin);
  const signOutAdmin = useCloudConfigStore((s) => s.signOutAdmin);
  const [adminSignInNoticeOpen, setAdminSignInNoticeOpen] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const accountGate = isAccountGateActive();
  const accountPhase = useAccountStore((s) => s.phase);
  const accountSaveStatus = useAccountStore((s) => s.saveStatus);
  const isMod = useAccountStore(
    (s) => accountGate && s.phase === 'ready' && s.account?.isMod === true
  );
  const [modSheetOpen, setModSheetOpen] = useState(false);
  /** The campaign buttons wait until the account and its save are known. */
  const canPlay =
    !accountGate ||
    (accountPhase === 'ready' &&
      (accountSaveStatus === 'ready' || accountSaveStatus === 'waiting'));

  const publicBuild = isPublicBuild();
  const hasAdminUrlParam =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('admin') === '1';
  const showTopAdminBtn =
    ENABLE_ADMIN_CP && (publicBuild ? cloudIsAdmin : adminUnlocked);

  const handleTitleTap = () => {
    if (!ENABLE_ADMIN_CP || !canAccessAdminCp()) return;
    const now = Date.now();
    if (now - lastLogoTapRef.current > 2500) {
      logoTapsRef.current = 0;
    }
    lastLogoTapRef.current = now;
    logoTapsRef.current += 1;
    if (logoTapsRef.current >= 7) {
      logoTapsRef.current = 0;
      unlockAdminMode(true);
    }
  };

  const handlePublicAdminClick = async () => {
    if (cloudIsAdmin) {
      unlockAdminMode(true);
      return;
    }
    setAdminSignInNoticeOpen(true);
    const res = await signInAdmin();
    if (res.ok && res.isAdmin) {
      setAdminSignInNoticeOpen(false);
      unlockAdminMode(true);
    }
  };

  const handleCopyUid = async (uid: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(uid);
      }
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      setCopiedUid(false);
    }
  };

  const activeGear = pilot.gears[pilot.activeGearId];
  const ownedCount = MECH_CLASS_LIST.filter((c) => pilot.gears[c.id].owned).length;
  const totalWins = MECH_CLASS_LIST.reduce(
    (sum, c) => sum + pilot.gears[c.id].battlesWon,
    0
  );
  const heroClassId = hasSaveData && canPlay ? pilot.activeGearId : starterClass;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'm') {
        toggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleMute]);

  return (
    <div className="relative h-full w-full overflow-y-auto bg-tactical-grid flex flex-col justify-between">
      {/* Deep-Space Orbital Radar Static SVG Backdrop */}
      <svg
        viewBox="0 0 1200 720"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-35"
        aria-hidden="true"
      >
        <g transform="translate(860, 360)">
          <circle r="130" stroke="#334155" strokeWidth="1" fill="none" />
          <circle
            r="230"
            stroke="#334155"
            strokeWidth="1"
            strokeDasharray="6 6"
            fill="none"
          />
          <circle r="335" stroke="#1E293B" strokeWidth="1" fill="none" />
          <line x1="-380" y1="0" x2="380" y2="0" stroke="#1E293B" strokeWidth="1" />
          <line x1="0" y1="-380" x2="0" y2="380" stroke="#1E293B" strokeWidth="1" />
        </g>
      </svg>

      {/* CSS-only Orbital Radar Sweep (compositor layer, no SVG transform) */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden opacity-35"
        aria-hidden="true"
      >
        <div
          className="absolute left-[71.67%] top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(56vw,93dvh)] aspect-square rounded-full anim-radar"
          style={{
            willChange: 'transform',
            background:
              'conic-gradient(from 60deg, transparent 0deg, transparent 330deg, rgba(56, 189, 248, 0.18) 360deg)',
          }}
        />
      </div>

      {/* Top Controls */}
      <div
        data-testid="title-top-controls"
        className="relative z-10 flex items-center justify-end gap-1.5 sm:gap-2 px-3 sm:px-6 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-1"
      >
        {showTopAdminBtn && (
          <button
            type="button"
            onClick={toggleAdminPanel}
            aria-label={t('admin.btnLabel')}
            title={t('admin.btnLabel')}
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-9 px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-bold text-amber-300 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Sliders className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="hidden sm:inline">{t('admin.btnLabel')}</span>
          </button>
        )}
        {isMod && !cloudIsAdmin && (
          <button
            type="button"
            data-testid="title-mod-btn"
            onClick={() => setModSheetOpen(true)}
            aria-label={t('admin.accounts.modBtn')}
            title={t('admin.accounts.modBtn')}
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-9 px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-xs font-bold text-sky-200 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{t('admin.accounts.modBtn')}</span>
          </button>
        )}
        {(!accountGate || accountPhase === 'ready') && (
          <button
            type="button"
            data-testid="title-save-transfer-btn"
            onClick={() => setSaveSheetOpen(true)}
            aria-label={t('save.titleManageBtn')}
            title={t('save.titleManageBtn')}
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-9 px-2.5 sm:px-3 inline-flex items-center justify-center gap-2 rounded-lg sm:rounded border border-slate-800 bg-[#0E1520]/90 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <HardDrive className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="hidden sm:inline">{t('save.titleManageBtn')}</span>
          </button>
        )}
        <div className="shrink-0">
          <LanguageToggle />
        </div>
        <button
          type="button"
          data-testid="title-perf-mode-btn"
          onClick={() => setPerfMode(getNextPerfMode(perfMode))}
          title={t('perf.toggleTitle', { mode: perfModeLabel })}
          aria-label={t('perf.toggleTitle', { mode: perfModeLabel })}
          className="min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded border border-slate-800 bg-[#0E1520]/90 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>
            <span className="hidden sm:inline">{t('perf.label')}: </span>
            <strong className="text-slate-100">{perfModeLabel}</strong>
          </span>
        </button>
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? t('common.unmuteTitle') : t('common.muteTitle')}
          title={muted ? t('common.unmuteTitle') : t('common.muteTitle')}
          className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-9 px-2.5 sm:px-3.5 inline-flex items-center justify-center gap-2 rounded-lg sm:rounded border border-slate-800 bg-[#0E1520]/90 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 shrink-0" />
          ) : (
            <Volume2 className="w-4 h-4 shrink-0" />
          )}
          <span className="hidden sm:inline">
            {muted ? t('common.audioMuted') : t('common.audioOn')}
          </span>
        </button>
      </div>

      {isMod && (
        <BottomSheet
          open={modSheetOpen}
          onClose={() => setModSheetOpen(false)}
          title={t('admin.accounts.modBtn')}
          subtitle={t('admin.accounts.modDesc')}
        >
          <BetaAccountsAdminBlock modView />
        </BottomSheet>
      )}

      <BottomSheet
        open={saveSheetOpen}
        onClose={() => setSaveSheetOpen(false)}
        title={t('save.sectionTitle')}
        subtitle={accountGate ? undefined : t('app.saveHint')}
      >
        <div className="space-y-4">
          <CloudSaveSection />
          <SaveTransferSection />
        </div>
      </BottomSheet>

      <OpenRemoteSaveDialog
        open={openRemoteModalOpen}
        onClose={() => setOpenRemoteModalOpen(false)}
      />

      {/* Center Composition */}
      <main className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-10 py-5 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left: Title & Pilot Creation / Continue */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 text-xs font-medium tracking-[0.18em] text-amber-400 uppercase">
              <span>{t('app.subtitle')}</span>
            </div>
            <h1
              onClick={handleTitleTap}
              className="font-display text-5xl sm:text-7xl font-bold tracking-tight text-slate-50 leading-[0.94] select-none cursor-pointer"
            >
              {t('app.title')}
            </h1>
            <p className="max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
              {t('app.tagline')}
            </p>
          </div>

          {!canPlay ? (
            <AccountTitlePanel />
          ) : hasSaveData ? (
            <>
              <div className="flex flex-wrap items-center gap-2.5 text-sm text-slate-300 pt-1">
                <span className="text-slate-400">{t('title.savedPilot')}</span>
                <span className="font-semibold text-slate-100">
                  {pilot.name || 'Vance'}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-nums text-amber-400">
                  {getClassName(lang, activeGear.classId)}{' '}
                  {t('common.levelShort')}
                  {activeGear.level}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-nums">{ownedCount}/4 Gears</span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-nums">
                  {formatNumber(lang, pilot.credits)} CR
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-nums">
                  {t('title.winsCount', { count: totalWins })}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void enterCampaignWithLoading('continue')}
                  className="h-12 px-8 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-sm tracking-wide rounded transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t('title.continue')}
                </button>

                {!accountGate && (
                  <button data-tone="see"
                    type="button"
                    data-testid="title-open-remote-save-btn"
                    disabled={!cloudConfigured}
                    onClick={() => setOpenRemoteModalOpen(true)}
                    title={
                      cloudConfigured
                        ? t('cloud.openRemoteBtn')
                        : t('cloud.notConfigured')
                    }
                    className="h-12 px-5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed border border-sky-500/45 disabled:border-slate-800 text-sky-200 disabled:text-slate-500 font-medium text-sm rounded transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <CloudDownload className="w-4 h-4 shrink-0" />
                    <span>{t('cloud.openRemoteBtn')}</span>
                  </button>
                )}

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="h-12 px-5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-slate-100 font-medium text-sm rounded transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t('title.newCampaign')}
                  </button>
                ) : (
                  <div className="flex items-center gap-2 bg-slate-900 border border-red-500/40 rounded px-3 py-1.5">
                    <span className="text-xs text-red-300">
                      {t('title.erasePrompt')}
                    </span>
                    <button data-tone="stop"
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        resetCampaign();
                      }}
                      className="h-8 px-3 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded cursor-pointer whitespace-nowrap"
                    ><BtnIcon n="remove" gap />
                      {t('title.confirmReset')}
                    </button>
                    <button data-tone="quiet"
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="h-8 px-2.5 text-xs text-slate-400 hover:text-slate-200 cursor-pointer whitespace-nowrap"
                    ><BtnIcon n="cancel" gap />
                      {t('common.cancel')}
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Pilot Creation: Name + Choose 1 Starter Gear */
            <div className="rounded-lg border border-slate-800/90 bg-[#0C121D]/95 p-4 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-100">
                  {t('title.createHeading')}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {t('title.starterHint')}
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="starter-pilot-name"
                  className="block text-xs text-slate-400"
                >
                  {t('hangar.callsign')}
                </label>
                <input
                  id="starter-pilot-name"
                  type="text"
                  maxLength={18}
                  value={newPilotName}
                  onChange={(e) => setNewPilotName(e.target.value)}
                  placeholder={t('hangar.callsignPlaceholder')}
                  className="w-full sm:max-w-xs min-h-[44px] px-3 rounded border border-slate-700 bg-[#080C14] text-sm font-semibold text-slate-100 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {MECH_CLASS_LIST.map((cls) => {
                  const selected = starterClass === cls.id;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setStarterClass(cls.id)}
                      className={`min-h-[56px] p-2.5 rounded-lg border text-left transition-colors cursor-pointer space-y-1 ${
                        selected
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-slate-800 bg-[#080C14] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-sm font-bold text-slate-100">
                          {getClassName(lang, cls.id)}
                        </span>
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: cls.accentHex }}
                        />
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {getClassRole(lang, cls.id)}
                      </div>
                    </button>
                  );
                })}
              </div>

              <p className="text-sm sm:text-xs text-slate-400">
                {getClassDesc(lang, starterClass)}
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    void enterCampaignWithLoading('new', {
                      pilotName: newPilotName,
                      starterClassId: starterClass,
                    })
                  }
                  className="w-full sm:w-auto min-h-[48px] px-8 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-bold text-sm tracking-wide rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t('title.start')}
                </button>

                {!accountGate && (
                  <button data-tone="see"
                    type="button"
                    data-testid="title-open-remote-save-btn"
                    disabled={!cloudConfigured}
                    onClick={() => setOpenRemoteModalOpen(true)}
                    title={
                      cloudConfigured
                        ? t('cloud.openRemoteBtn')
                        : t('cloud.notConfigured')
                    }
                    className="w-full sm:w-auto min-h-[48px] px-5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed border border-sky-500/45 disabled:border-slate-800 text-sky-200 disabled:text-slate-500 font-semibold text-sm rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <CloudDownload className="w-4 h-4 shrink-0" />
                    <span>{t('cloud.openRemoteBtn')}</span>
                  </button>
                )}
              </div>
              {!cloudConfigured && (
                <p
                  data-testid="title-cloud-not-configured"
                  className="text-[11px] text-slate-500"
                >
                  {t('cloud.notConfigured')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right: Hovering Hero Fighter */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="relative flex flex-col items-center justify-center p-6">
            <div
              className="absolute inset-4 rounded-full pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle, rgba(56, 189, 248, 0.16) 0%, rgba(56, 189, 248, 0.05) 48%, transparent 74%)',
              }}
            />
            <FighterSvg
              classId={heroClassId}
              side="ally"
              facing="right"
              size="lg"
              heroHover
            />
            <div className="mt-3 text-center space-y-1">
              <div className="font-display text-xl font-semibold tracking-wide text-slate-100">
                {getClassCode(lang, heroClassId)}
              </div>
              <div className="text-xs text-slate-400">
                {t('title.classLine', {
                  className: getClassName(lang, heroClassId),
                  role: getClassRole(lang, heroClassId),
                })}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Public-build ?admin=1 sign-in feedback */}
      {publicBuild &&
        hasAdminUrlParam &&
        adminSignInNoticeOpen &&
        !cloudIsAdmin &&
        (cloudAuthUser || cloudAuthErrorCode) && (
          <div
            data-testid="title-public-admin-notice"
            className="relative z-10 mx-auto mb-2 w-full max-w-xl px-4"
          >
            <div className="p-3 rounded-lg border border-amber-500/45 bg-slate-950/95 text-xs space-y-2">
              {cloudAuthUser ? (
                <>
                  <div className="font-semibold text-amber-200">
                    {t('admin.configOnline.notAdminTitle')}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-slate-400">
                      {t('admin.configOnline.uidLabel')}:
                    </span>
                    <code className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[11px] font-mono text-slate-100 break-all">
                      {cloudAuthUser.uid}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyUid(cloudAuthUser.uid)}
                      className="h-7 px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-200 cursor-pointer"
                    >
                      {copiedUid
                        ? t('admin.configOnline.copiedUid')
                        : t('admin.configOnline.copyUidBtn')}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    {t('admin.configOnline.createAdminHint', {
                      uid: cloudAuthUser.uid,
                    })}
                  </p>
                  <div className="flex items-center gap-2">
                    <button data-tone="stop"
                      type="button"
                      onClick={() => void signOutAdmin()}
                      className="h-7 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300 cursor-pointer"
                    ><BtnIcon n="remove" gap />
                      {t('admin.configOnline.signOutBtn')}
                    </button>
                    <button data-tone="quiet"
                      type="button"
                      onClick={() => setAdminSignInNoticeOpen(false)}
                      className="h-7 px-2.5 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                    ><BtnIcon n="cancel" gap />
                      {t('common.cancel')}
                    </button>
                  </div>
                </>
              ) : (
                cloudAuthErrorCode && (
                  <div className="flex items-center justify-between gap-2 text-rose-200">
                    <span>{t(getAuthErrorTranslationKey(cloudAuthErrorCode))}</span>
                    <button
                      type="button"
                      onClick={() => setAdminSignInNoticeOpen(false)}
                      className="text-slate-400 hover:text-slate-100 px-1 cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
        )}

      {/* Bottom Controls Hint */}
      <footer className="relative z-10 px-4 sm:px-6 pb-5 pb-safe flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <span className="hidden sm:inline" data-testid="title-controls-hint">
          {publicBuild ? t('app.controlsHintPublic') : t('app.controlsHint')}
        </span>
        <div className="flex items-center gap-3">
          {ENABLE_ADMIN_CP && publicBuild && hasAdminUrlParam && (
            <button
              type="button"
              disabled={cloudAuthBusy}
              data-testid="title-public-admin-link"
              onClick={() => void handlePublicAdminClick()}
              className="text-[11px] text-slate-500 hover:text-amber-300 underline underline-offset-2 disabled:opacity-50 cursor-pointer"
            >
              {t('title.adminLink')}
            </button>
          )}
          {!accountGate && (
            <span className="text-slate-500">{t('app.saveHint')}</span>
          )}
        </div>
      </footer>
    </div>
  );
}
