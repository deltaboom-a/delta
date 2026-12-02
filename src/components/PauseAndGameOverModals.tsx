import React from 'react';
import { Play, RotateCcw, Home, Cpu, Settings } from 'lucide-react';
import { GameMode, MiniGameState } from '../game/types';

interface PauseModalProps {
  worldName: string;
  mode: GameMode;
  onChangeMode: (mode: GameMode) => void;
  onResume: () => void;
  onOpenEngine: () => void;
  onOpenSettings: () => void;
  onSaveAndExit: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  worldName,
  mode,
  onChangeMode,
  onResume,
  onOpenEngine,
  onOpenSettings,
  onSaveAndExit,
}) => {
  const modes: GameMode[] = ['survival', 'creative', 'adventure', 'spectator'];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="voxel-panel w-full max-w-md p-5 space-y-4">
        <div className="text-center border-b border-slate-800 pb-3">
          <div className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
            DELTA?!BOOM! STUDIOS · PAUSED
          </div>
          <h2 className="font-display text-xl font-bold text-white mt-0.5">{worldName}</h2>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-300 mb-1.5">
            Switch Game Mode
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {modes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeMode(m)}
                className={`py-2 px-3 border text-xs font-bold capitalize cursor-pointer ${
                  mode === m
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onResume}
            className="voxel-btn w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume Game</span>
          </button>

          <button
            type="button"
            onClick={onOpenEngine}
            className="voxel-btn w-full flex items-center justify-center gap-2 py-2.5 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer"
          >
            <Cpu className="w-4 h-4" />
            <span>DELTA?!BOOM! Game Engine</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="voxel-btn w-full flex items-center justify-center gap-2 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={onSaveAndExit}
            className="voxel-btn w-full flex items-center justify-center gap-2 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Save &amp; Exit to Title</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  miniGame: MiniGameState;
  coords: [number, number, number];
  onRespawn: () => void;
  onExitToTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  miniGame,
  coords,
  onRespawn,
  onExitToTitle,
}) => {
  const isVictory = miniGame.completed;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="voxel-panel w-full max-w-md p-6 text-center space-y-4">
        <div
          className={`text-xs font-bold uppercase tracking-wider ${
            isVictory ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {isVictory ? 'Mini-Game Complete' : 'You Fell in Survival'}
        </div>
        <h2 className="font-display text-2xl font-bold text-white">
          {isVictory ? miniGame.title : 'Respawn Required'}
        </h2>

        <div className="grid grid-cols-2 gap-2 text-left bg-slate-900/80 border border-slate-800 p-3">
          <div>
            <div className="text-[11px] text-slate-400">
              {isVictory ? 'Clear Time' : 'Last Position'}
            </div>
            <div className="font-mono-num text-sm font-bold text-white">
              {isVictory ? `${miniGame.elapsed.toFixed(1)}s` : `${coords[0]}, ${coords[1]}, ${coords[2]}`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">
              {isVictory ? 'Score' : 'Mode'}
            </div>
            <div className="font-mono-num text-sm font-bold text-amber-400">
              {isVictory ? `${miniGame.score}/${miniGame.targetScore}` : 'Survival'}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onRespawn}
            className="voxel-btn w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isVictory ? 'Continue Exploring' : 'Respawn at Spawn'}</span>
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="voxel-btn w-full flex items-center justify-center gap-2 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Return to Title</span>
          </button>
        </div>
      </div>
    </div>
  );
};
