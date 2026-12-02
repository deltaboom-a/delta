import React, { useState } from 'react';
import { X, Shuffle, Play } from 'lucide-react';
import { GameMode, TerrainPreset } from '../game/types';

interface CreateWorldModalProps {
  onCreateWorld: (params: {
    name: string;
    seed: string;
    mode: GameMode;
    terrainPreset: TerrainPreset;
  }) => void;
  onClose: () => void;
}

const MODES: { id: GameMode; label: string; desc: string }[] = [
  { id: 'survival', label: 'Survival', desc: 'Gather resources, craft tools, manage health.' },
  { id: 'creative', label: 'Creative', desc: 'Unlimited blocks, instant break, free flight.' },
  { id: 'adventure', label: 'Adventure', desc: 'Explore worlds and trigger Redstone mechanisms.' },
  { id: 'spectator', label: 'Spectator', desc: 'No-clip camera flight through terrain and caves.' },
];

const TERRAINS: { id: TerrainPreset; label: string }[] = [
  { id: 'balanced', label: 'Balanced Biomes' },
  { id: 'mountains', label: 'Alpine Peaks' },
  { id: 'desert', label: 'Desert Dunes' },
  { id: 'snowy', label: 'Snowy Tundra' },
  { id: 'archipelago', label: 'Ocean Archipelago' },
];

export const CreateWorldModal: React.FC<CreateWorldModalProps> = ({ onCreateWorld, onClose }) => {
  const [name, setName] = useState('New Frontier');
  const [seed, setSeed] = useState(() => `DB-${Math.floor(100000 + Math.random() * 900000)}`);
  const [mode, setMode] = useState<GameMode>('creative');
  const [terrainPreset, setTerrainPreset] = useState<TerrainPreset>('balanced');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a world name.');
      return;
    }
    onCreateWorld({ name: name.trim(), seed: seed.trim() || 'DELTA-BOOM', mode, terrainPreset });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <form onSubmit={handleSubmit} className="voxel-panel w-full max-w-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700/70">
          <h2 className="font-display text-lg font-bold text-white">Create New World</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Create New World"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto voxel-scroll p-5 space-y-4">
          <div>
            <label htmlFor="world-name" className="block text-xs font-semibold text-slate-300 mb-1.5">
              World Name
            </label>
            <input
              id="world-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g. Emerald Ridge"
              className="w-full px-3 py-2.5 bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
            />
            {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
          </div>

          <div>
            <label htmlFor="world-seed" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Procedural Seed
            </label>
            <div className="flex gap-2">
              <input
                id="world-seed"
                type="text"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                className="flex-1 px-3 py-2.5 bg-slate-900 border border-slate-700 text-white font-mono-num text-sm focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={() => setSeed(`DB-${Math.floor(100000 + Math.random() * 900000)}`)}
                aria-label="Randomize Seed"
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-amber-400 cursor-pointer"
              >
                <Shuffle className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-300 mb-2">Game Mode</span>
            <div className="grid grid-cols-2 gap-2">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`p-3 border-2 text-left cursor-pointer ${
                    mode === m.id
                      ? 'border-amber-400 bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="font-display text-sm font-bold">{m.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="terrain-preset" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Biome &amp; Terrain Generator
            </label>
            <select
              id="terrain-preset"
              value={terrainPreset}
              onChange={(e) => setTerrainPreset(e.target.value as TerrainPreset)}
              className="w-full px-3 py-2.5 bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
            >
              {TERRAINS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="voxel-btn flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Generate &amp; Play</span>
          </button>
        </div>
      </form>
    </div>
  );
};
