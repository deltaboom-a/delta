import React from 'react';
import { Play, PlusSquare, Globe, Settings, Cpu, ShoppingBag } from 'lucide-react';
import { WorldSave } from '../game/types';

interface TitleScreenProps {
  activeWorld: WorldSave;
  onPlay: () => void;
  onOpenCreateWorld: () => void;
  onOpenWorlds: () => void;
  onOpenSettings: () => void;
  onOpenEngine: () => void;
  onOpenMarketplace: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  activeWorld,
  onPlay,
  onOpenCreateWorld,
  onOpenWorlds,
  onOpenSettings,
  onOpenEngine,
  onOpenMarketplace,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 pointer-events-none">
      {/* Top Studio Bar */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <div className="flex items-center gap-3 px-3 py-2 bg-[#0d1117]/90 border border-slate-700/70">
          <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
            <polygon points="16,2 29,9 16,16 3,9" fill="#f59e0b" />
            <polygon points="3,9 16,16 16,30 3,23" fill="#b45309" />
            <polygon points="29,9 16,16 16,30 29,23" fill="#d97706" />
          </svg>
          <div>
            <div className="font-display text-sm sm:text-base font-bold tracking-wider text-amber-400">
              DELTA?!BOOM! STUDIOS
            </div>
            <div className="text-[11px] text-slate-400">
              Block World Engine · Android Touch Edition
            </div>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-3 px-3 py-2 bg-[#0d1117]/90 border border-slate-700/70 text-xs text-slate-300">
          <span>Active World:</span>
          <span className="font-semibold text-white">{activeWorld.config.name}</span>
          <span className="text-slate-500">·</span>
          <span className="capitalize text-amber-400">{activeWorld.config.mode}</span>
        </div>
      </div>

      {/* Center / Lower-Third Menu Anchor leaving upper-middle sky/terrain readable */}
      <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-5 pb-2 sm:pb-6 pointer-events-auto">
        {/* Bespoke Brand Emblem & Title */}
        <div className="text-center px-5 py-4 bg-[#0d1117]/88 border-2 border-amber-500/40 shadow-2xl w-full">
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white drop-shadow">
            DELTA<span className="text-amber-400">?!</span>BOOM<span className="text-amber-400">!</span> STUDIOS
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-300 tracking-wide">
            Voxel Sandbox · Crafting &amp; Redstone Logic · Integrated Game Engine
          </p>
        </div>

        {/* Primary Play CTA + Core Menu Grid */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlay}
            className="sm:col-span-2 voxel-btn flex items-center justify-center gap-3 min-h-[52px] px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-display text-lg font-bold tracking-wide cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Play World — {activeWorld.config.name}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCreateWorld}
            className="voxel-btn flex items-center justify-center gap-2.5 min-h-[46px] px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm cursor-pointer"
          >
            <PlusSquare className="w-4 h-4 text-amber-400" />
            <span>Create New World</span>
          </button>

          <button
            type="button"
            onClick={onOpenWorlds}
            className="voxel-btn flex items-center justify-center gap-2.5 min-h-[46px] px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm cursor-pointer"
          >
            <Globe className="w-4 h-4 text-sky-400" />
            <span>Worlds</span>
          </button>

          <button
            type="button"
            onClick={onOpenEngine}
            className="voxel-btn flex items-center justify-center gap-2.5 min-h-[46px] px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer"
          >
            <Cpu className="w-4 h-4" />
            <span>Game Engine Center</span>
          </button>

          <button
            type="button"
            onClick={onOpenMarketplace}
            className="voxel-btn flex items-center justify-center gap-2.5 min-h-[46px] px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-emerald-400" />
            <span>Marketplace</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="sm:col-span-2 voxel-btn flex items-center justify-center gap-2.5 min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-sm cursor-pointer"
          >
            <Settings className="w-4 h-4 text-slate-400" />
            <span>Settings &amp; Android Performance</span>
          </button>
        </div>

        <div className="text-xs text-slate-200 bg-[#0d1117]/80 px-3 py-1.5">
          Touch Joystick &amp; Look · Tap Break / Place · Press Enter to Start
        </div>
      </div>
    </div>
  );
};
