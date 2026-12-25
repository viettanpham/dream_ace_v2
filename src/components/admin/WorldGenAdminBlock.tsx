import { useMemo, useState } from 'react';
import { AlertTriangle, Dices, Globe2 } from 'lucide-react';
import {
  clampGeneratedNodeCount,
  computeEffectiveGateCount,
  countStartLayers,
  createRandomSeedCode,
  DEFAULT_GENERATED_BASES,
  DEFAULT_MAP_NAME_SET_ID,
  DEFAULT_WORLD_GEN_GATE_COUNT,
  DEFAULT_WORLD_GEN_GATE_MAX_PCT,
  generateMapPack,
  getEnemyBaseNamePool,
  MAP_NAME_SETS,
  MAX_GENERATED_BASES,
  MIN_GENERATED_BASES,
  normalizeSeedText,
  sanitizeStartLayers,
} from '../../engine/mapGenerator';
import {
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../../engine/fleets';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { MapPackDefinition } from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

export const DEFAULT_WORLD_GEN_START_LAYERS = 2;

export interface WorldGenAdminBlockProps {
  onFlash?: (msg: string) => void;
}

interface PendingWorldConfirm {
  pack: MapPackDefinition;
  seed: string;
  count: number;
  resetProgress: boolean;
}

export function WorldGenAdminBlock({ onFlash }: WorldGenAdminBlockProps) {
  const { t, lang } = useI18n();
  const applyMapPack = useGameStore((s) => s.applyMapPack);
  const applyWorldAndResetProgress = useGameStore(
    (s) => s.applyWorldAndResetProgress
  );
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const rawNationConfig = useGameStore((s) => s.adminConfig?.nation);
  const rawBaseTypesConfig = useGameStore((s) => s.adminConfig?.baseTypes);
  const rawFleetsConfig = useGameStore((s) => s.adminConfig?.fleets);
  const safeFleetsConfig = useMemo(
    () => sanitizeFleetsConfig(rawFleetsConfig),
    [rawFleetsConfig]
  );
  const enemyNamePool = useMemo(
    () => sanitizeNationConfig(rawNationConfig).enemy.namePool,
    [rawNationConfig]
  );

  const [nodeCountInput, setNodeCountInput] = useState(
    String(DEFAULT_GENERATED_BASES)
  );
  const [startLayersInput, setStartLayersInput] = useState(
    String(DEFAULT_WORLD_GEN_START_LAYERS)
  );
  const [gateCountInput, setGateCountInput] = useState(
    String(DEFAULT_WORLD_GEN_GATE_COUNT)
  );
  const [gateMaxPctInput, setGateMaxPctInput] = useState(
    String(DEFAULT_WORLD_GEN_GATE_MAX_PCT)
  );
  const safeCmdrFleetsConfig = sanitizeCommanderFleetsConfig(
    safeFleetsConfig.commander
  );
  const [startFleetsInput, setStartFleetsInput] = useState(
    String(safeFleetsConfig.startFleets)
  );
  const [startGearPerFleetInput, setStartGearPerFleetInput] = useState(
    String(safeFleetsConfig.startGearPerFleet)
  );
  const [cmdrStartFleetsInput, setCmdrStartFleetsInput] = useState(
    String(safeCmdrFleetsConfig.startFleets)
  );
  const [cmdrStartGearPerFleetInput, setCmdrStartGearPerFleetInput] = useState(
    String(safeCmdrFleetsConfig.startGearPerFleet)
  );
  const [seedInput, setSeedInput] = useState('KESTREL');
  const [nameSetId, setNameSetId] = useState(DEFAULT_MAP_NAME_SET_ID);
  const [alliedCapitalInput, setAlliedCapitalInput] = useState('');
  const [enemyCapitalInput, setEnemyCapitalInput] = useState('');
  const [enemyFactionInput, setEnemyFactionInput] = useState('');
  const [resetProgress, setResetProgress] = useState(false);
  const [pending, setPending] = useState<PendingWorldConfirm | null>(null);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const parsedCount = Number(nodeCountInput);
  const effectiveCount = clampGeneratedNodeCount(
    nodeCountInput.trim() !== '' && Number.isFinite(parsedCount)
      ? parsedCount
      : DEFAULT_GENERATED_BASES
  );
  const parsedStartLayers = Number(startLayersInput);
  const effectiveStartLayers =
    startLayersInput.trim() !== '' && Number.isFinite(parsedStartLayers)
      ? sanitizeStartLayers(parsedStartLayers, DEFAULT_WORLD_GEN_START_LAYERS)
      : DEFAULT_WORLD_GEN_START_LAYERS;
  const parsedGateCount = Number(gateCountInput);
  const effectiveGateCount =
    gateCountInput.trim() !== '' && Number.isFinite(parsedGateCount)
      ? Math.max(0, Math.min(999_999_999, Math.floor(parsedGateCount)))
      : DEFAULT_WORLD_GEN_GATE_COUNT;
  const parsedGateMaxPct = Number(gateMaxPctInput);
  const effectiveGateMaxPct =
    gateMaxPctInput.trim() !== '' && Number.isFinite(parsedGateMaxPct)
      ? Math.max(0, Math.min(100, Math.round(parsedGateMaxPct)))
      : DEFAULT_WORLD_GEN_GATE_MAX_PCT;
  const parsedStartFleets = Number(startFleetsInput);
  const effectiveStartFleets =
    startFleetsInput.trim() !== '' && Number.isFinite(parsedStartFleets)
      ? Math.max(0, Math.min(999_999_999, Math.floor(parsedStartFleets)))
      : safeFleetsConfig.startFleets;
  const parsedStartGearPerFleet = Number(startGearPerFleetInput);
  const effectiveStartGearPerFleet =
    startGearPerFleetInput.trim() !== '' &&
    Number.isFinite(parsedStartGearPerFleet)
      ? Math.max(0, Math.min(999_999_999, Math.floor(parsedStartGearPerFleet)))
      : safeFleetsConfig.startGearPerFleet;
  const effectiveStartGearTotal =
    effectiveStartFleets * effectiveStartGearPerFleet;
  const parsedCmdrStartFleets = Number(cmdrStartFleetsInput);
  const effectiveCmdrStartFleets =
    cmdrStartFleetsInput.trim() !== '' &&
    Number.isFinite(parsedCmdrStartFleets)
      ? Math.max(0, Math.min(999_999_999, Math.floor(parsedCmdrStartFleets)))
      : safeCmdrFleetsConfig.startFleets;
  const parsedCmdrStartGearPerFleet = Number(cmdrStartGearPerFleetInput);
  const effectiveCmdrStartGearPerFleet =
    cmdrStartGearPerFleetInput.trim() !== '' &&
    Number.isFinite(parsedCmdrStartGearPerFleet)
      ? Math.max(
          0,
          Math.min(999_999_999, Math.floor(parsedCmdrStartGearPerFleet))
        )
      : safeCmdrFleetsConfig.startGearPerFleet;
  const effectiveCmdrStartGearTotal =
    effectiveCmdrStartFleets * effectiveCmdrStartGearPerFleet;
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const effectiveSeed = normalizeSeedText(seedInput);

  const gatePlan = useMemo(
    () =>
      computeEffectiveGateCount(
        effectiveCount,
        effectiveGateCount,
        effectiveGateMaxPct
      ),
    [effectiveCount, effectiveGateCount, effectiveGateMaxPct]
  );

  const previewPack = useMemo(
    () =>
      generateMapPack({
        nodeCount: effectiveCount,
        seed: effectiveSeed,
        lang,
        nameSetId,
        alliedCapitalName: alliedCapitalInput,
        enemyCapitalName: enemyCapitalInput,
        enemyFactionName: enemyFactionInput,
        enemyNamePool,
        startLayers: effectiveStartLayers,
        gateCount: effectiveGateCount,
        gateMaxPct: effectiveGateMaxPct,
        baseTypesCfg: rawBaseTypesConfig,
      }),
    [
      effectiveCount,
      effectiveStartLayers,
      effectiveGateCount,
      effectiveGateMaxPct,
      effectiveSeed,
      lang,
      nameSetId,
      alliedCapitalInput,
      enemyCapitalInput,
      enemyFactionInput,
      enemyNamePool,
      rawBaseTypesConfig,
    ]
  );

  const previewAlliedCapName = previewPack.nodes[0]?.name ?? '';
  const previewEnemyCapName =
    previewPack.nodes.find(
      (n) => n.id !== previewPack.nodes[0]?.id && n.baseType === 'capital'
    )?.name ?? '';
  const previewEnemyFactionName =
    previewPack.enemyFactionName ?? enemyNamePool[0] ?? '';

  const handleRollEnemyFactionName = () => {
    if (enemyNamePool.length === 0) return;
    const current = enemyFactionInput.trim();
    const candidates =
      enemyNamePool.length > 1
        ? enemyNamePool.filter((n) => n !== current)
        : enemyNamePool;
    const picked =
      candidates[Math.floor(Math.random() * candidates.length)] ??
      enemyNamePool[0];
    setEnemyFactionInput(picked);
  };

  const enemyBaseNamePool = useMemo(
    () => getEnemyBaseNamePool(nameSetId),
    [nameSetId]
  );

  const handleRollEnemyCapitalName = () => {
    if (enemyBaseNamePool.length === 0) return;
    const current = enemyCapitalInput.trim();
    const candidates =
      enemyBaseNamePool.length > 1
        ? enemyBaseNamePool.filter((n) => n !== current)
        : enemyBaseNamePool;
    const picked =
      candidates[Math.floor(Math.random() * candidates.length)] ??
      enemyBaseNamePool[0];
    setEnemyCapitalInput(picked);
  };

  const initialContestedCount = useMemo(() => {
    const alliedIds = new Set(
      previewPack.nodes
        .filter((n) => n.initialFaction === 'allied')
        .map((n) => n.id)
    );
    const adj = new Set<string>();
    for (const lane of previewPack.lanes) {
      if (alliedIds.has(lane.from) && !alliedIds.has(lane.to)) adj.add(lane.to);
      else if (alliedIds.has(lane.to) && !alliedIds.has(lane.from))
        adj.add(lane.from);
    }
    return previewPack.nodes.filter(
      (n) =>
        adj.has(n.id) &&
        (n.initialFaction === 'hostile' || n.initialFaction === 'neutral')
    ).length;
  }, [previewPack]);

  const startLayersSummary = useMemo(
    () => countStartLayers(previewPack),
    [previewPack]
  );
  const startLayersActual = Math.max(0, startLayersSummary.perLayer.length - 1);
  const startLayersBreakdown = startLayersSummary.perLayer
    .map((layerCount, idx) =>
      idx === 0
        ? t('admin.worldGen.startLayers.homePart', { count: layerCount })
        : t('admin.worldGen.startLayers.layerPart', {
            count: layerCount,
            layer: idx,
          })
    )
    .join(' + ');
  const startLayersLiveLine =
    t('admin.worldGen.startLayers.ex', {
      layers: startLayersActual,
      allied: startLayersSummary.allied,
      breakdown: startLayersBreakdown,
      total: startLayersSummary.total,
    }) +
    (startLayersSummary.clamped
      ? t('admin.worldGen.startLayers.clampedSuffix', {
          maxLayers: startLayersSummary.maxLayers,
        })
      : '');

  const handleOpenCreateDialog = () => {
    setErrorMsg(null);
    setResultMsg(null);
    setResetConfirmText('');
    const pack = generateMapPack({
      nodeCount: effectiveCount,
      seed: effectiveSeed,
      lang,
      nameSetId,
      alliedCapitalName: alliedCapitalInput,
      enemyCapitalName: enemyCapitalInput,
      enemyFactionName: enemyFactionInput,
      enemyNamePool,
      startLayers: effectiveStartLayers,
      gateCount: effectiveGateCount,
      gateMaxPct: effectiveGateMaxPct,
      baseTypesCfg: rawBaseTypesConfig,
    });
    setPending({
      pack,
      seed: effectiveSeed,
      count: effectiveCount,
      resetProgress,
    });
  };

  const handleConfirm = () => {
    if (!pending) return;
    if (pending.resetProgress && resetConfirmText.trim() !== 'RESET') {
      return;
    }

    adminUpdateConfig({
      fleets: sanitizeFleetsConfig({
        ...safeFleetsConfig,
        startFleets: effectiveStartFleets,
        startGearPerFleet: effectiveStartGearPerFleet,
        commander: sanitizeCommanderFleetsConfig({
          ...safeCmdrFleetsConfig,
          startFleets: effectiveCmdrStartFleets,
          startGearPerFleet: effectiveCmdrStartGearPerFleet,
        }),
      }),
    });

    const res = pending.resetProgress
      ? applyWorldAndResetProgress(pending.pack)
      : applyMapPack(pending.pack);

    const appliedSeed = pending.seed;
    const appliedCount = pending.count;
    setPending(null);
    setResetConfirmText('');

    if (!res.ok) {
      if (res.reason === 'in_battle') {
        setErrorMsg(t('admin.mapPack.errInBattle'));
      } else if (res.reason === 'auto_repeat_active') {
        setErrorMsg(t('admin.mapPack.errAutoRepeat'));
      } else {
        setErrorMsg(t('admin.mapPack.errInvalid'));
      }
      return;
    }

    const msg = t('admin.worldGen.createdMsg', {
      seed: appliedSeed,
      count: appliedCount,
    });
    setResultMsg(msg);
    onFlash?.(msg);
  };

  const confirmDisabled = Boolean(
    pending?.resetProgress && resetConfirmText.trim() !== 'RESET'
  );

  return (
    <div className="space-y-3 min-w-0" data-testid="world-gen-admin-block">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
        <div className="space-y-3 min-w-0">
          {/* Node count 12-50 */}
          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-xs font-semibold text-slate-200 block">
              {t('admin.worldGen.nodeCount.title')}
            </span>
            <span className="text-[11px] text-slate-400 leading-snug block">
              {t('admin.worldGen.nodeCount.desc')}
            </span>
            <input
              type="number"
              min={MIN_GENERATED_BASES}
              max={MAX_GENERATED_BASES}
              data-testid="world-gen-node-count"
              value={nodeCountInput}
              onChange={(e) => setNodeCountInput(e.target.value)}
              onBlur={() => setNodeCountInput(String(effectiveCount))}
              className="w-full h-9 px-2 mt-1 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <span
              data-testid="world-gen-node-count-example"
              className="text-[11px] font-mono-nums text-sky-300 leading-snug block pt-0.5 break-words"
            >
              {t('admin.worldGen.nodeCount.ex', {
                nodes: previewPack.nodes.length,
                lanes: previewPack.lanes.length,
                contested: initialContestedCount,
              })}
            </span>
          </label>

          {/* Allied starting defense layers (default 2, >= 0) */}
          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-xs font-semibold text-slate-200 block">
              {t('admin.worldGen.startLayers.title')}
            </span>
            <input
              type="number"
              min={0}
              step={1}
              data-testid="world-gen-start-layers"
              value={startLayersInput}
              onChange={(e) => setStartLayersInput(e.target.value)}
              onBlur={() => setStartLayersInput(String(effectiveStartLayers))}
              className="w-full h-9 px-2 mt-1 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              testId="world-gen-start-layers-hint"
              text={t('admin.worldGen.startLayers.desc')}
            />
            <span
              data-testid="world-gen-start-layers-example"
              className="text-[11px] font-mono-nums text-sky-300 leading-snug block pt-0.5 break-words"
            >
              {startLayersLiveLine}
            </span>
          </label>
        </div>

        {/* Gate count & max % */}
        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-3 p-2.5 rounded border border-slate-800 bg-slate-950/60 min-w-0">
          <label className="space-y-1 block min-w-0">
            <span className="text-xs font-semibold text-slate-200 block">
              {t('admin.worldGen.gateCount.title')}
            </span>
            <input
              type="number"
              min={0}
              max={999999999}
              step={1}
              data-testid="world-gen-gate-count"
              value={gateCountInput}
              onChange={(e) => setGateCountInput(e.target.value)}
              onBlur={() => setGateCountInput(String(effectiveGateCount))}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              testId="world-gen-gate-count-hint"
              text={t('admin.worldGen.gateCount.desc')}
            />
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-xs font-semibold text-slate-200 block">
              {t('admin.worldGen.gateMaxPct.title')}
            </span>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              data-testid="world-gen-gate-max-pct"
              value={gateMaxPctInput}
              onChange={(e) => setGateMaxPctInput(e.target.value)}
              onBlur={() => setGateMaxPctInput(String(effectiveGateMaxPct))}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              testId="world-gen-gate-max-pct-hint"
              text={t('admin.worldGen.gateMaxPct.desc')}
            />
          </label>

          <div className="md:col-span-2 space-y-0.5 min-w-0">
            <span
              data-testid="world-gen-gate-example"
              className="text-[11px] font-mono-nums text-sky-300 leading-snug block break-words"
            >
              {t('admin.worldGen.gate.ex', {
                total: previewPack.nodes.length,
                maxGates: gatePlan.maxByPct,
                pct: gatePlan.maxPct,
                gates: gatePlan.effective,
                others: Math.max(0, previewPack.nodes.length - 2 - gatePlan.effective),
              })}
            </span>
            {gatePlan.requested > gatePlan.effective && (
              <span
                data-testid="world-gen-gate-clamped"
                className="text-[11px] font-mono-nums text-amber-300 leading-snug block break-words"
              >
                {t('admin.worldGen.gate.clamped', {
                  requested: gatePlan.requested,
                  actual: gatePlan.effective,
                  pct: gatePlan.maxPct,
                })}
              </span>
            )}
          </div>
        </div>

        {/* FLEET-HIRE-1: Starting regular fleets & GEAR per fleet */}
        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-3 p-2.5 rounded border border-slate-800 bg-slate-950/60 min-w-0">
          <label className="space-y-1 block min-w-0">
            <span className="text-xs font-semibold text-slate-200 block">
              {t('admin.worldGen.startFleets.title')}
            </span>
            <input
              type="number"
              min={0}
              max={999999999}
              step={1}
              data-testid="world-gen-start-fleets"
              value={startFleetsInput}
              onChange={(e) => setStartFleetsInput(e.target.value)}
              onBlur={() => {
                setStartFleetsInput(String(effectiveStartFleets));
                adminUpdateConfig({
                  fleets: sanitizeFleetsConfig({
                    ...safeFleetsConfig,
                    startFleets: effectiveStartFleets,
                    startGearPerFleet: effectiveStartGearPerFleet,
                  }),
                });
              }}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <span
              data-testid="world-gen-start-fleets-example"
              className="text-[11px] font-mono-nums text-sky-300 leading-snug block break-words"
            >
              {t('admin.worldGen.startFleets.ex', {
                fleets: effectiveStartFleets.toLocaleString(locale),
                gear: effectiveStartGearPerFleet.toLocaleString(locale),
                total: effectiveStartGearTotal.toLocaleString(locale),
              })}
            </span>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-xs font-semibold text-slate-200 block">
              {t('admin.worldGen.startGearPerFleet.title')}
            </span>
            <input
              type="number"
              min={0}
              max={999999999}
              step={1}
              data-testid="world-gen-start-gear-per-fleet"
              value={startGearPerFleetInput}
              onChange={(e) => setStartGearPerFleetInput(e.target.value)}
              onBlur={() => {
                setStartGearPerFleetInput(String(effectiveStartGearPerFleet));
                adminUpdateConfig({
                  fleets: sanitizeFleetsConfig({
                    ...safeFleetsConfig,
                    startFleets: effectiveStartFleets,
                    startGearPerFleet: effectiveStartGearPerFleet,
                  }),
                });
              }}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <span
              data-testid="world-gen-start-gear-per-fleet-example"
              className="text-[11px] font-mono-nums text-sky-300 leading-snug block break-words"
            >
              {t('admin.worldGen.startFleets.ex', {
                fleets: effectiveStartFleets.toLocaleString(locale),
                gear: effectiveStartGearPerFleet.toLocaleString(locale),
                total: effectiveStartGearTotal.toLocaleString(locale),
              })}
            </span>
          </label>

          {/* CMDR-2a2: Starting Commander fleets & GEAR per Commander fleet */}
          <label className="space-y-1 block min-w-0">
            <span className="text-xs font-semibold text-amber-200 block">
              {t('admin.worldGen.cmdrStartFleets.title')}
            </span>
            <input
              type="number"
              min={0}
              max={999999999}
              step={1}
              data-testid="world-gen-cmdr-start-fleets"
              value={cmdrStartFleetsInput}
              onChange={(e) => setCmdrStartFleetsInput(e.target.value)}
              onBlur={() => {
                setCmdrStartFleetsInput(String(effectiveCmdrStartFleets));
                adminUpdateConfig({
                  fleets: sanitizeFleetsConfig({
                    ...safeFleetsConfig,
                    startFleets: effectiveStartFleets,
                    startGearPerFleet: effectiveStartGearPerFleet,
                    commander: sanitizeCommanderFleetsConfig({
                      ...safeCmdrFleetsConfig,
                      startFleets: effectiveCmdrStartFleets,
                      startGearPerFleet: effectiveCmdrStartGearPerFleet,
                    }),
                  }),
                });
              }}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <span
              data-testid="world-gen-cmdr-start-fleets-example"
              className="text-[11px] font-mono-nums text-sky-300 leading-snug block break-words"
            >
              {t('admin.worldGen.cmdrStartFleets.ex', {
                fleets: effectiveCmdrStartFleets.toLocaleString(locale),
                gear: effectiveCmdrStartGearPerFleet.toLocaleString(locale),
                total: effectiveCmdrStartGearTotal.toLocaleString(locale),
              })}
            </span>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-xs font-semibold text-amber-200 block">
              {t('admin.worldGen.cmdrStartGearPerFleet.title')}
            </span>
            <input
              type="number"
              min={0}
              max={999999999}
              step={1}
              data-testid="world-gen-cmdr-start-gear-per-fleet"
              value={cmdrStartGearPerFleetInput}
              onChange={(e) => setCmdrStartGearPerFleetInput(e.target.value)}
              onBlur={() => {
                setCmdrStartGearPerFleetInput(
                  String(effectiveCmdrStartGearPerFleet)
                );
                adminUpdateConfig({
                  fleets: sanitizeFleetsConfig({
                    ...safeFleetsConfig,
                    startFleets: effectiveStartFleets,
                    startGearPerFleet: effectiveStartGearPerFleet,
                    commander: sanitizeCommanderFleetsConfig({
                      ...safeCmdrFleetsConfig,
                      startFleets: effectiveCmdrStartFleets,
                      startGearPerFleet: effectiveCmdrStartGearPerFleet,
                    }),
                  }),
                });
              }}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <span
              data-testid="world-gen-cmdr-start-gear-per-fleet-example"
              className="text-[11px] font-mono-nums text-sky-300 leading-snug block break-words"
            >
              {t('admin.worldGen.cmdrStartFleets.ex', {
                fleets: effectiveCmdrStartFleets.toLocaleString(locale),
                gear: effectiveCmdrStartGearPerFleet.toLocaleString(locale),
                total: effectiveCmdrStartGearTotal.toLocaleString(locale),
              })}
            </span>
          </label>
        </div>

        {/* SEED text + Random button */}
        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0">
          <label
            htmlFor="world-gen-seed-input"
            className="text-xs font-semibold text-slate-200 block"
          >
            {t('admin.worldGen.seed.title')}
          </label>
          <span className="text-[11px] text-slate-400 leading-snug block">
            {t('admin.worldGen.seed.desc')}
          </span>
          <div className="flex flex-wrap items-center gap-2 pt-1 min-w-0">
            <input
              id="world-gen-seed-input"
              type="text"
              data-testid="world-gen-seed-input"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              className="flex-1 min-w-[110px] h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono text-slate-100"
            />
            <button
              type="button"
              data-testid="world-gen-seed-random"
              onClick={() => setSeedInput(createRandomSeedCode(6))}
              className="h-9 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Dices className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{t('admin.worldGen.seed.random')}</span>
            </button>
          </div>
        </div>

        {/* Name set dropdown */}
        <label className="md:col-span-2 p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-xs font-semibold text-slate-200 block">
            {t('admin.worldGen.nameSet.title')}
          </span>
          <span className="text-[11px] text-slate-400 leading-snug block">
            {t('admin.worldGen.nameSet.desc')}
          </span>
          <select
            data-testid="world-gen-name-set"
            value={nameSetId}
            onChange={(e) => setNameSetId(e.target.value)}
            className="w-full h-9 px-2 mt-1 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          >
            {MAP_NAME_SETS.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>

        {/* Allied capital name */}
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-xs font-semibold text-slate-200 block">
            {t('admin.worldGen.alliedCapital.title')}
          </span>
          <span className="text-[11px] text-slate-400 leading-snug block">
            {t('admin.worldGen.capitalName.desc')}
          </span>
          <input
            type="text"
            data-testid="world-gen-allied-capital-input"
            value={alliedCapitalInput}
            onChange={(e) => setAlliedCapitalInput(e.target.value)}
            className="w-full h-9 px-2 mt-1 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          />
          <span
            data-testid="world-gen-allied-capital-example"
            className="text-[11px] text-sky-300 leading-snug block pt-0.5 break-words"
          >
            {t('admin.worldGen.capitalName.ex', { name: previewAlliedCapName })}
          </span>
        </label>

        {/* Enemy capital name */}
        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0">
          <label
            htmlFor="world-gen-enemy-capital-input"
            className="text-xs font-semibold text-slate-200 block"
          >
            {t('admin.worldGen.enemyCapital.title')}
          </label>
          <span className="text-[11px] text-slate-400 leading-snug block">
            {t('admin.worldGen.capitalName.desc')}
          </span>
          <div className="flex flex-wrap items-center gap-2 pt-1 min-w-0">
            <input
              id="world-gen-enemy-capital-input"
              type="text"
              data-testid="world-gen-enemy-capital-input"
              value={enemyCapitalInput}
              onChange={(e) => setEnemyCapitalInput(e.target.value)}
              className="flex-1 min-w-[140px] h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
            />
            <button
              type="button"
              data-testid="world-gen-enemy-capital-random"
              aria-label={t('admin.worldGen.enemyCapital.random')}
              title={t('admin.worldGen.enemyCapital.random')}
              onClick={handleRollEnemyCapitalName}
              className="h-9 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              🎲
            </button>
          </div>
          <span
            data-testid="world-gen-enemy-capital-example"
            className="text-[11px] text-sky-300 leading-snug block pt-0.5 break-words"
          >
            {t('admin.worldGen.capitalName.ex', { name: previewEnemyCapName })}
          </span>
        </div>

        {/* Enemy faction name */}
        <div className="md:col-span-2 p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0">
          <label
            htmlFor="world-gen-enemy-faction-input"
            className="text-xs font-semibold text-slate-200 block"
          >
            {t('admin.worldGen.enemyFaction.title')}
          </label>
          <span className="text-[11px] text-slate-400 leading-snug block">
            {t('admin.worldGen.enemyFaction.desc')}
          </span>
          <div className="flex flex-wrap items-center gap-2 pt-1 min-w-0">
            <input
              id="world-gen-enemy-faction-input"
              type="text"
              data-testid="world-gen-enemy-faction-input"
              value={enemyFactionInput}
              onChange={(e) => setEnemyFactionInput(e.target.value)}
              className="flex-1 min-w-[140px] h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
            />
            <button
              type="button"
              data-testid="world-gen-enemy-faction-random"
              aria-label={t('admin.worldGen.enemyFaction.random')}
              title={t('admin.worldGen.enemyFaction.random')}
              onClick={handleRollEnemyFactionName}
              className="h-9 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              🎲
            </button>
          </div>
          <span
            data-testid="world-gen-enemy-faction-example"
            className="text-[11px] text-sky-300 leading-snug block pt-0.5 break-words"
          >
            {enemyFactionInput.trim().length > 0
              ? t('admin.worldGen.enemyFaction.exCustom', {
                  name: previewEnemyFactionName,
                })
              : t('admin.worldGen.enemyFaction.exEmpty', {
                  name: previewEnemyFactionName,
                })}
          </span>
        </div>
      </div>

      {/* Optional progress reset checkbox */}
      <label className="flex items-start gap-2.5 p-2.5 rounded border border-slate-800 bg-slate-950/60 cursor-pointer min-w-0">
        <input
          type="checkbox"
          data-testid="world-gen-reset-progress-checkbox"
          checked={resetProgress}
          onChange={(e) => setResetProgress(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-rose-500 cursor-pointer shrink-0"
        />
        <span className="text-xs text-slate-200 leading-snug break-words">
          {t('admin.worldGen.resetProgressLabel')}
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="world-gen-create-btn"
          onClick={handleOpenCreateDialog}
          className="min-h-[36px] px-3.5 rounded border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Globe2 className="w-3.5 h-3.5 shrink-0" />
          <span>{t('admin.worldGen.createBtn')}</span>
        </button>
      </div>

      {resultMsg && (
        <div
          data-testid="world-gen-result"
          className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded px-2.5 py-1.5 break-words"
        >
          {resultMsg}
        </div>
      )}

      {errorMsg && (
        <div
          data-testid="world-gen-error"
          role="alert"
          className="text-xs text-rose-200 bg-rose-950/40 border border-rose-500/40 rounded px-2.5 py-1.5 break-words"
        >
          {errorMsg}
        </div>
      )}

      {pending && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('admin.worldGen.confirmTitle')}
          data-testid="world-gen-confirm-dialog"
        >
          <div
            className={`w-full max-w-md rounded-xl border p-4 space-y-3 shadow-2xl ${
              pending.resetProgress
                ? 'border-rose-500/70 bg-[#1B0D12] text-rose-50'
                : 'border-amber-500/40 bg-[#0D1422] text-slate-100'
            }`}
          >
            <div
              className={`flex items-start gap-2 font-bold text-sm ${
                pending.resetProgress ? 'text-rose-300' : 'text-amber-300'
              }`}
            >
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{t('admin.worldGen.confirmTitle')}</span>
            </div>

            <p
              data-testid="world-gen-confirm-question"
              className="text-xs leading-relaxed break-words"
            >
              {t('admin.worldGen.confirmQuestion', {
                seed: pending.seed,
                count: pending.count,
              })}
            </p>

            {pending.resetProgress && (
              <div
                data-testid="world-gen-reset-warning-box"
                className="rounded-lg border border-rose-500/50 bg-rose-950/60 p-3 space-y-2"
              >
                <div
                  data-testid="world-gen-reset-warning"
                  className="text-xs font-bold text-rose-200"
                >
                  {t('admin.worldGen.resetWarning')}
                </div>
                <label className="block space-y-1">
                  <span className="text-[11px] text-rose-200/90 block">
                    {t('admin.worldGen.resetTypeHint')}
                  </span>
                  <input
                    type="text"
                    data-testid="world-gen-confirm-reset-input"
                    value={resetConfirmText}
                    onChange={(e) => setResetConfirmText(e.target.value)}
                    placeholder="RESET"
                    className="w-full h-9 px-2.5 rounded border border-rose-500/60 bg-slate-950 text-xs font-mono text-rose-100"
                  />
                </label>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                data-testid="world-gen-confirm-cancel"
                onClick={() => {
                  setPending(null);
                  setResetConfirmText('');
                }}
                className="min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                {t('admin.worldGen.cancelBtn')}
              </button>
              <button
                type="button"
                data-testid="world-gen-confirm-apply"
                disabled={confirmDisabled}
                onClick={handleConfirm}
                className={`min-h-[36px] px-3 rounded text-xs font-bold ${
                  confirmDisabled
                    ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                    : pending.resetProgress
                      ? 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                }`}
              >
                {t('admin.worldGen.confirmBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
