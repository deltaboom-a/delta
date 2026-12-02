import React, { useState } from 'react';
import {
  X,
  Cpu,
  Layers,
  Sun,
  Sparkles,
  Code2,
  Download,
  Copy,
  Check,
  Play,
  AlertTriangle,
} from 'lucide-react';
import {
  DEFAULT_BLOCK_SCRIPT,
  EXTERNAL_ENGINES,
  executeBlockScript,
} from '../game/engineTemplates';
import { getAllPlaceableBlocks } from '../game/blocks';
import {
  AIWorldBlueprint,
  BlockId,
  MiniGameId,
  PhysicsConfig,
  WeatherType,
} from '../game/types';
import { VoxelWorld } from '../game/worldGen';

interface GameEngineCenterProps {
  world: VoxelWorld;
  worldName: string;
  playerPos: [number, number, number];
  timeOfDay: number;
  weather: WeatherType;
  physicsConfig: PhysicsConfig;
  onSetTimeOfDay: (t: number) => void;
  onSetWeather: (w: WeatherType) => void;
  onUpdatePhysics: (next: PhysicsConfig) => void;
  onWorldModified: (cx: number, cz: number, radius?: number) => void;
  onTeleportPlayer: (x: number, y: number, z: number) => void;
  onApplyAIBlueprint: (bp: AIWorldBlueprint) => void;
  onLaunchMiniGame: (id: MiniGameId) => void;
  onClose: () => void;
}

type EngineTab = 'integrations' | 'editor' | 'lighting' | 'ai' | 'scripting';

export const GameEngineCenter: React.FC<GameEngineCenterProps> = ({
  world,
  worldName,
  playerPos,
  timeOfDay,
  weather,
  physicsConfig,
  onSetTimeOfDay,
  onSetWeather,
  onUpdatePhysics,
  onWorldModified,
  onTeleportPlayer,
  onApplyAIBlueprint,
  onLaunchMiniGame,
  onClose,
}) => {
  const [tab, setTab] = useState<EngineTab>('integrations');
  const [selectedEngine, setSelectedEngine] = useState<'unity' | 'unreal' | 'godot'>('unity');
  const [copiedKey, setCopiedKey] = useState<string>('');

  // 3D & Terrain Editor state
  const [structureMat, setStructureMat] = useState<string>('cobblestone');
  const [brushAction, setBrushAction] = useState<'raise' | 'lower' | 'flatten' | 'paint'>('raise');
  const [brushRadius, setBrushRadius] = useState<number>(2);
  const [brushBlock, setBrushBlock] = useState<BlockId>(BlockId.GRASS);
  const [editorFeedback, setEditorFeedback] = useState<string>('');

  // AI World Creator state
  const [aiPrompt, setAiPrompt] = useState<string>(
    'Obsidian citadel with glowing amber towers and a stone bridge over snow peaks',
  );
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>('');
  const [aiResult, setAiResult] = useState<AIWorldBlueprint | null>(null);

  // Scripting state
  const [scriptText, setScriptText] = useState<string>(DEFAULT_BLOCK_SCRIPT);
  const [scriptLogs, setScriptLogs] = useState<string[]>([]);
  const [scriptError, setScriptError] = useState<string>('');

  const sceneSnapshot = world.exportSceneSnapshot(playerPos[0], playerPos[2], 10);
  const activeBridge = EXTERNAL_ENGINES.find((e) => e.id === selectedEngine)!;
  const generatedCode = activeBridge.generateScript(worldName, sceneSnapshot.voxels.length);

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(sceneSnapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${worldName.toLowerCase().replace(/\s+/g, '_')}_voxels.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePlaceObject = (
    type: 'tower' | 'cabin' | 'pyramid' | 'bridge' | 'arch' | 'fortress' | 'lamp_post',
  ) => {
    const tx = Math.round(playerPos[0]);
    const tz = Math.round(playerPos[2] - 7);
    const ty = world.findTopSolidY(tx, tz);
    world.placeStructure(type, tx, ty, tz, structureMat, 'oak_planks', true);
    onWorldModified(tx, tz, 10);
    setEditorFeedback(`Spawned ${type.replace('_', ' ')} at (${tx}, ${ty}, ${tz}).`);
  };

  const handleApplyBrush = () => {
    const tx = Math.round(playerPos[0]);
    const tz = Math.round(playerPos[2] - 4);
    world.applyTerrainBrush(tx, tz, brushRadius, brushAction, brushBlock);
    onWorldModified(tx, tz, brushRadius + 2);
    setEditorFeedback(`Applied terrain brush "${brushAction}" (r=${brushRadius}) at (${tx}, ${tz}).`);
  };

  const handleGenerateAIWorld = async () => {
    if (!aiPrompt.trim()) {
      setAiError('Please describe the world or architecture you want to generate.');
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const resp = await fetch('/api/ai-world', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || 'AI generation failed.');
        setAiLoading(false);
        return;
      }
      setAiResult(data.blueprint);
      onApplyAIBlueprint(data.blueprint);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Network error calling AI world generator.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRunScript = () => {
    setScriptError('');
    const res = executeBlockScript(scriptText, {
      world,
      playerX: playerPos[0],
      playerY: playerPos[1],
      playerZ: playerPos[2],
      setTimeOfDay: onSetTimeOfDay,
      setGravity: (g) => onUpdatePhysics({ ...physicsConfig, gravity: g }),
      setWeather: onSetWeather,
      teleportPlayer: onTeleportPlayer,
    });
    setScriptLogs(res.logs);
    if (!res.ok) {
      setScriptError(res.error || 'Script failed');
    } else {
      onWorldModified(playerPos[0], playerPos[2], 18);
    }
  };

  const tabs: { id: EngineTab; label: string; icon: React.ReactNode }[] = [
    { id: 'integrations', label: 'Engine Bridges', icon: <Cpu className="w-4 h-4" /> },
    { id: 'editor', label: '3D & Terrain', icon: <Layers className="w-4 h-4" /> },
    { id: 'lighting', label: 'Lighting & Physics', icon: <Sun className="w-4 h-4" /> },
    { id: 'ai', label: 'AI World Creator', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'scripting', label: 'Scripts & Mini-Games', icon: <Code2 className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-2 sm:p-5">
      <div className="voxel-panel w-full max-w-4xl h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-700/80 bg-slate-950/70">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-amber-400">
              DELTA?!BOOM! GAME ENGINE
            </h2>
            <p className="text-[11px] text-slate-400">
              In-Game Voxel Studio · External Engine Export Bridges · Live Mini-Game Runner
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Game Engine Center"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex overflow-x-auto gap-1.5 px-4 py-2.5 border-b border-slate-800 bg-slate-900/70 shrink-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto voxel-scroll p-4 sm:p-5 space-y-5">
          {tab === 'integrations' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {EXTERNAL_ENGINES.map((eng) => (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => setSelectedEngine(eng.id)}
                    className={`p-3 border-2 text-left cursor-pointer ${
                      selectedEngine === eng.id
                        ? 'border-amber-400 bg-slate-800 text-white'
                        : 'border-slate-800 bg-slate-900 text-slate-300'
                    }`}
                  >
                    <div className="font-display text-sm font-bold">{eng.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{eng.bridgeFormat}</div>
                  </button>
                ))}
              </div>

              {/* Honest SDK Status Notice */}
              <div className="flex items-start gap-3 p-3.5 border border-amber-500/40 bg-amber-950/25 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-amber-300">{activeBridge.sdkStatus}</div>
                  <p className="text-slate-300 mt-1">{activeBridge.description}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-300">
                  Live Snapshot Ready:{' '}
                  <span className="font-mono-num font-bold text-emerald-400">
                    {sceneSnapshot.voxels.length} exposed voxels
                  </span>{' '}
                  around ({Math.round(playerPos[0])}, {Math.round(playerPos[2])})
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('script', generatedCode)}
                    className="voxel-btn flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer"
                  >
                    {copiedKey === 'script' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === 'script' ? 'Copied Script' : 'Copy Bridge Script'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="voxel-btn flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Scene JSON</span>
                  </button>
                </div>
              </div>

              <pre className="p-3.5 bg-slate-950 border border-slate-800 text-[11px] font-mono-num text-slate-200 overflow-x-auto leading-relaxed">
                {generatedCode}
              </pre>
            </div>
          )}

          {tab === 'editor' && (
            <div className="space-y-5">
              {editorFeedback && (
                <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-300 font-semibold">
                  {editorFeedback}
                </div>
              )}

              {/* 3D Object Placement */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-white">
                    3D Prefab Object Placement (spawns ahead of player)
                  </h3>
                  <select
                    aria-label="Structure Material"
                    value={structureMat}
                    onChange={(e) => setStructureMat(e.target.value)}
                    className="px-2.5 py-1.5 bg-slate-900 border border-slate-700 text-xs text-white"
                  >
                    <option value="cobblestone">Cobblestone</option>
                    <option value="oak_planks">Oak Planks</option>
                    <option value="brick">Clay Brick</option>
                    <option value="obsidian">Obsidian</option>
                    <option value="sand">Sandstone / Sand</option>
                    <option value="snow">Snow Block</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['tower', 'Watchtower'],
                      ['cabin', 'Timber Cabin'],
                      ['fortress', 'Stone Bastion'],
                      ['pyramid', 'Beacon Pyramid'],
                      ['bridge', 'Span Bridge'],
                      ['arch', 'Redstone Gate'],
                      ['lamp_post', 'Glow Lamp Post'],
                    ] as const
                  ).map(([type, label]) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handlePlaceObject(type)}
                      className="voxel-btn py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer"
                    >
                      + {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Terrain Brush */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <h3 className="font-display text-sm font-bold text-white">
                  Live Terrain Sculpting Brush
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['raise', 'lower', 'flatten', 'paint'] as const).map((act) => (
                    <button
                      key={act}
                      type="button"
                      onClick={() => setBrushAction(act)}
                      className={`py-2 px-3 border text-xs font-bold capitalize cursor-pointer ${
                        brushAction === act
                          ? 'border-amber-400 bg-amber-500 text-slate-950'
                          : 'border-slate-700 bg-slate-900 text-slate-200'
                      }`}
                    >
                      {act}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">Brush Radius</span>
                      <span className="font-mono-num text-amber-400">{brushRadius} blocks</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={brushRadius}
                      onChange={(e) => setBrushRadius(Number(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                  </div>
                  <div>
                    <label htmlFor="brush-block" className="block text-xs text-slate-300 mb-1">
                      Paint / Fill Material
                    </label>
                    <select
                      id="brush-block"
                      value={brushBlock}
                      onChange={(e) => setBrushBlock(Number(e.target.value) as BlockId)}
                      className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 text-xs text-white"
                    >
                      {getAllPlaceableBlocks().map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleApplyBrush}
                  className="voxel-btn px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  Apply Terrain Brush Ahead
                </button>
              </div>
            </div>
          )}

          {tab === 'lighting' && (
            <div className="space-y-4">
              <div>
                <span className="block text-xs font-semibold text-slate-300 mb-2">
                  Time of Day Preset
                </span>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[
                    ['Dawn', 0.02],
                    ['Noon', 0.25],
                    ['Sunset', 0.49],
                    ['Midnight', 0.75],
                  ].map(([label, val]) => (
                    <button
                      key={String(label)}
                      type="button"
                      onClick={() => onSetTimeOfDay(Number(val))}
                      className="py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Sun Cycle</span>
                  <span className="font-mono-num text-amber-400">{(timeOfDay * 24).toFixed(1)}h</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={timeOfDay}
                  onChange={(e) => onSetTimeOfDay(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-300 mb-2">
                  Dynamic Weather
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['clear', 'rain', 'snow'] as WeatherType[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onSetWeather(w)}
                      className={`py-2 px-3 border capitalize text-xs font-bold cursor-pointer ${
                        weather === w
                          ? 'border-amber-400 bg-amber-500 text-slate-950'
                          : 'border-slate-700 bg-slate-900 text-slate-200'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Gravity</span>
                    <span className="font-mono-num text-amber-400">{physicsConfig.gravity.toFixed(1)} m/s²</span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={40}
                    step={0.5}
                    value={physicsConfig.gravity}
                    onChange={(e) =>
                      onUpdatePhysics({ ...physicsConfig, gravity: Number(e.target.value) })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Jump Force</span>
                    <span className="font-mono-num text-amber-400">{physicsConfig.jumpForce.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={16}
                    step={0.2}
                    value={physicsConfig.jumpForce}
                    onChange={(e) =>
                      onUpdatePhysics({ ...physicsConfig, jumpForce: Number(e.target.value) })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Walk Speed</span>
                    <span className="font-mono-num text-amber-400">{physicsConfig.walkSpeed.toFixed(1)} m/s</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={14}
                    step={0.2}
                    value={physicsConfig.walkSpeed}
                    onChange={(e) =>
                      onUpdatePhysics({ ...physicsConfig, walkSpeed: Number(e.target.value) })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Atmospheric Fog Density</span>
                    <span className="font-mono-num text-amber-400">{physicsConfig.fogDensity.toFixed(3)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.004}
                    max={0.04}
                    step={0.002}
                    value={physicsConfig.fogDensity}
                    onChange={(e) =>
                      onUpdatePhysics({ ...physicsConfig, fogDensity: Number(e.target.value) })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <div>
                <label htmlFor="ai-world-prompt" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Describe Your Voxel World or Architecture
                </label>
                <textarea
                  id="ai-world-prompt"
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  className="w-full p-3 bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  'Snowy alpine village with glowing watchtowers and timber bridges',
                  'Desert sandstone pyramids under golden sunset with redstone gates',
                  'Volcanic obsidian fortress in the rain with amber beacons',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAiPrompt(preset)}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={aiLoading}
                onClick={handleGenerateAIWorld}
                className="voxel-btn flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{aiLoading ? 'Generating Voxel Blueprint...' : 'Generate & Build in 3D World'}</span>
              </button>

              {aiError && (
                <div className="p-3 bg-rose-950/60 border border-rose-500/40 text-xs text-rose-300">
                  {aiError}
                </div>
              )}

              {aiResult && (
                <div className="p-4 border border-emerald-500/40 bg-emerald-950/30 space-y-2">
                  <div className="font-display text-base font-bold text-emerald-300">
                    Built: {aiResult.title}
                  </div>
                  <p className="text-xs text-slate-200">{aiResult.description}</p>
                  <div className="text-xs text-slate-400">
                    Biome: {aiResult.terrainPreset} · Weather: {aiResult.weather} ·{' '}
                    {aiResult.structures.length} structures placed
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'scripting' && (
            <div className="space-y-5">
              {/* Built-in Mini-Game Templates */}
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-amber-400">
                  Playable Mini-Game Templates (Build &amp; Test Live)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      [
                        'sky_parkour',
                        'Sky Parkour Challenge',
                        'Leap across floating obsidian pads to reach the Glowstone Summit.',
                      ],
                      [
                        'redstone_puzzle',
                        'Redstone Gate Puzzle',
                        'Energize the lever circuit to open the timber gate and reach the beacon.',
                      ],
                      [
                        'survival_arena',
                        'Voxel Sentinel Arena',
                        'Battle 5 rogue Sentinel Drones inside a fortified brick arena.',
                      ],
                    ] as const
                  ).map(([id, title, desc]) => (
                    <div
                      key={id}
                      className="p-3 border border-slate-700 bg-slate-900 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="font-display text-sm font-bold text-white">{title}</div>
                        <p className="text-[11px] text-slate-400 mt-1">{desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onLaunchMiniGame(id)}
                        className="voxel-btn flex items-center justify-center gap-1.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Test Mini-Game</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom BlockScript Interface */}
              <div className="space-y-2.5 pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <label htmlFor="block-script-editor" className="font-display text-sm font-bold text-white">
                    Custom BlockScript Interface
                  </label>
                  <button
                    type="button"
                    onClick={handleRunScript}
                    className="voxel-btn flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Run Script</span>
                  </button>
                </div>
                <textarea
                  id="block-script-editor"
                  rows={7}
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value)}
                  className="w-full p-3 bg-slate-950 border border-slate-700 text-xs font-mono-num text-emerald-300 focus:outline-none focus:border-amber-400"
                />
                {scriptError && (
                  <div className="p-2.5 bg-rose-950/60 border border-rose-500/40 text-xs text-rose-300">
                    {scriptError}
                  </div>
                )}
                {scriptLogs.length > 0 && (
                  <div className="p-2.5 bg-slate-900 border border-slate-800 text-[11px] font-mono-num text-slate-300 space-y-0.5 max-h-28 overflow-y-auto">
                    {scriptLogs.map((l, idx) => (
                      <div key={idx}>{l}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
