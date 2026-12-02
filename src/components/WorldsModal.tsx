import React from 'react';
import { X, Play, Trash2, Plus } from 'lucide-react';
import { WorldSave } from '../game/types';

interface WorldsModalProps {
  worlds: WorldSave[];
  activeWorldId: string;
  onSelectWorld: (world: WorldSave) => void;
  onDeleteWorld: (id: string) => void;
  onOpenCreate: () => void;
  onClose: () => void;
}

export const WorldsModal: React.FC<WorldsModalProps> = ({
  worlds,
  activeWorldId,
  onSelectWorld,
  onDeleteWorld,
  onOpenCreate,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="voxel-panel w-full max-w-2xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700/70">
          <h2 className="font-display text-lg font-bold text-white">Saved Worlds</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCreate}
              className="voxel-btn flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New World</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Worlds"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto voxel-scroll p-5 space-y-2.5">
          {worlds.map((w) => {
            const isActive = w.config.id === activeWorldId;
            return (
              <div
                key={w.config.id}
                className={`flex items-center justify-between gap-3 p-3.5 border-2 ${
                  isActive ? 'border-amber-400 bg-slate-800/80' : 'border-slate-800 bg-slate-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-white truncate">
                    {w.config.name}
                  </div>
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="capitalize text-amber-400 font-semibold">{w.config.mode}</span>
                    <span>·</span>
                    <span className="capitalize">{w.config.terrainPreset}</span>
                    <span>·</span>
                    <span className="font-mono-num">Seed: {w.config.seed}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectWorld(w)}
                    className="voxel-btn flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Load &amp; Play</span>
                  </button>
                  {worlds.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteWorld(w.config.id)}
                      aria-label={`Delete ${w.config.name}`}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
