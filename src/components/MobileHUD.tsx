import React, { useRef, useState } from 'react';
import {
  Backpack,
  Cpu,
  Pause,
  Pickaxe,
  Box,
  ArrowUp,
  ArrowDown,
  Zap,
  Plane,
  Heart,
} from 'lucide-react';
import { HudTelemetry } from '../engine/VoxelWorldEngine';
import { EngineSettings, GameMode, InventorySlot, MiniGameState } from '../game/types';
import { BlockIcon } from './BlockIcon';

interface MobileHUDProps {
  mode: GameMode;
  telemetry: HudTelemetry;
  settings: EngineSettings;
  inventory: InventorySlot[];
  selectedHotbar: number;
  miniGame: MiniGameState;
  onSelectHotbar: (idx: number) => void;
  onMoveVector: (mx: number, mz: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onJumpStart: () => void;
  onJumpEnd: () => void;
  onCrouchToggle: (active: boolean) => void;
  onBreakStart: () => void;
  onBreakEnd: () => void;
  onBreakTap: () => void;
  onPlaceOrInteract: () => void;
  onToggleFly: () => void;
  onOpenInventory: () => void;
  onOpenEngine: () => void;
  onOpenPause: () => void;
}

export const MobileHUD: React.FC<MobileHUDProps> = ({
  mode,
  telemetry,
  settings,
  inventory,
  selectedHotbar,
  miniGame,
  onSelectHotbar,
  onMoveVector,
  onLookDelta,
  onJumpStart,
  onJumpEnd,
  onCrouchToggle,
  onBreakStart,
  onBreakEnd,
  onBreakTap,
  onPlaceOrInteract,
  onToggleFly,
  onOpenInventory,
  onOpenEngine,
  onOpenPause,
}) => {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [crouching, setCrouching] = useState(false);

  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const joyPx = settings.joystickSize === 'compact' ? 96 : settings.joystickSize === 'large' ? 132 : 112;
  const maxRadius = joyPx * 0.36;

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onMoveVector(dx / maxRadius, -dy / maxRadius);
  };

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMoveVector(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const hotbarSlots = Array.from({ length: 7 }, (_, i) => inventory[i]);
  const timeLabel =
    telemetry.timeOfDay < 0.12 || telemetry.timeOfDay > 0.88
      ? 'Dawn'
      : telemetry.timeOfDay < 0.45
        ? 'Day'
        : telemetry.timeOfDay < 0.58
          ? 'Dusk'
          : 'Night';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Right-Side & Full-Screen Camera Touch Drag Surface */}
      <div
        data-testid="touch-look-pad"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="absolute inset-0 pointer-events-auto"
        aria-label="Camera Look Touch Surface"
      />

      {/* Exact Center Crosshair & Break Progress Ring */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center">
        <div className="relative w-7 h-7 flex items-center justify-center">
          <span className="w-4 h-0.5 bg-white/90 shadow" />
          <span className="absolute w-0.5 h-4 bg-white/90 shadow" />
          {telemetry.breakProgress > 0 && (
            <svg className="absolute inset-0 w-7 h-7 -rotate-90" viewBox="0 0 28 28">
              <circle
                cx="14"
                cy="14"
                r="11"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="3"
                strokeDasharray={69.1}
                strokeDashoffset={69.1 * (1 - telemetry.breakProgress)}
              />
            </svg>
          )}
        </div>
      </div>

      {/* Top Compact HUD Bar */}
      <div className="relative z-20 flex items-start justify-between p-2.5 sm:p-4 gap-2 pointer-events-none">
        {/* Top-Left Status Cluster */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#0d1117]/85 border border-slate-700/70 text-xs">
            <span className="font-display font-bold text-amber-400 uppercase">{mode}</span>
            <span className="text-slate-500">·</span>
            <span className="capitalize text-slate-200">{telemetry.biome}</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-300">{timeLabel}</span>
            {settings.showCoordinates && (
              <>
                <span className="hidden sm:inline text-slate-500">·</span>
                <span className="hidden sm:inline font-mono-num text-slate-300">
                  {telemetry.x}, {telemetry.y}, {telemetry.z}
                </span>
              </>
            )}
          </div>

          {mode === 'survival' && (
            <div className="flex items-center gap-3 px-2.5 py-1 bg-[#0d1117]/85 border border-slate-700/70">
              <div className="flex items-center gap-1" aria-label={`Health ${telemetry.health} of 20`}>
                <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                <div className="w-20 h-2 bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-rose-500 transition-all"
                    style={{ width: `${(telemetry.health / 20) * 100}%` }}
                  />
                </div>
                <span className="font-mono-num text-[11px] text-rose-300">{telemetry.health}</span>
              </div>
              <div className="flex items-center gap-1" aria-label={`Stamina ${telemetry.hunger} of 20`}>
                <div className="w-14 h-2 bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-all"
                    style={{ width: `${(telemetry.hunger / 20) * 100}%` }}
                  />
                </div>
                <span className="font-mono-num text-[11px] text-amber-300">{telemetry.hunger}</span>
              </div>
            </div>
          )}

          {telemetry.targetBlockName && (
            <div className="px-2.5 py-1 bg-[#0d1117]/80 text-[11px] text-slate-200 w-fit">
              Target: <span className="font-semibold text-white">{telemetry.targetBlockName}</span>
            </div>
          )}
        </div>

        {/* Mini-Game Objective Banner */}
        {miniGame.active && (
          <div className="hidden md:flex flex-col items-center px-4 py-1.5 bg-[#0d1117]/90 border border-amber-500/50 text-center max-w-md pointer-events-auto">
            <div className="font-display text-xs font-bold text-amber-400">
              {miniGame.title} · <span className="font-mono-num text-white">{miniGame.elapsed.toFixed(1)}s</span>
              {miniGame.targetScore > 1 && (
                <span className="ml-2 font-mono-num text-emerald-400">
                  {miniGame.score}/{miniGame.targetScore}
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-300 truncate max-w-full">{miniGame.objective}</div>
          </div>
        )}

        {/* Top-Right Utility Controls (Inventory, Engine, Pause) */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenInventory();
            }}
            aria-label="Open Inventory"
            className="voxel-btn flex items-center justify-center min-w-[44px] min-h-[44px] px-2.5 bg-slate-800/95 hover:bg-slate-700 text-slate-100 cursor-pointer"
          >
            <Backpack className="w-5 h-5 text-amber-400" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenEngine();
            }}
            aria-label="Open Game Engine Center"
            className="voxel-btn flex items-center justify-center min-w-[44px] min-h-[44px] px-2.5 bg-amber-600/95 hover:bg-amber-500 text-slate-950 cursor-pointer"
          >
            <Cpu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPause();
            }}
            aria-label="Pause Game"
            className="voxel-btn flex items-center justify-center min-w-[44px] min-h-[44px] px-2.5 bg-slate-800/95 hover:bg-slate-700 text-slate-100 cursor-pointer"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Left Thumb Zone: Virtual Analog Joystick */}
      <div className="absolute left-3 sm:left-6 bottom-20 sm:bottom-10 z-20 pointer-events-auto">
        <div
          ref={joyRef}
          data-testid="virtual-joystick"
          onPointerDown={handleJoyPointerDown}
          onPointerMove={handleJoyPointerMove}
          onPointerUp={handleJoyPointerUp}
          onPointerCancel={handleJoyPointerUp}
          style={{ width: joyPx, height: joyPx }}
          className="relative rounded-full bg-slate-950/65 border-2 border-slate-400/35 flex items-center justify-center touch-none"
          aria-label="Movement Joystick"
        >
          <div className="absolute inset-3 rounded-full border border-slate-500/25 pointer-events-none" />
          <div
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
            className="w-11 h-11 rounded-full bg-amber-400/90 border-2 border-white/70 shadow-lg pointer-events-none"
          />
        </div>
      </div>

      {/* Right Thumb Zone: Android Touch Action Cluster */}
      <div className="absolute right-3 sm:right-6 bottom-20 sm:bottom-10 z-20 flex flex-col items-end gap-2.5 pointer-events-auto">
        <div className="flex items-center gap-2.5">
          {(mode === 'creative' || mode === 'spectator') && (
            <button
              type="button"
              onClick={onToggleFly}
              aria-label="Toggle Fly"
              className={`voxel-btn flex items-center justify-center w-12 h-12 rounded-lg text-xs font-bold cursor-pointer ${
                telemetry.flying ? 'bg-sky-500 text-slate-950' : 'bg-slate-800/90 text-slate-100'
              }`}
            >
              <Plane className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !crouching;
              setCrouching(next);
              onCrouchToggle(next);
            }}
            aria-label="Crouch"
            className={`voxel-btn flex items-center justify-center w-12 h-12 rounded-lg cursor-pointer ${
              crouching ? 'bg-amber-500 text-slate-950' : 'bg-slate-800/90 text-slate-100'
            }`}
          >
            <ArrowDown className="w-5 h-5" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJumpStart();
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onJumpEnd();
            }}
            onPointerCancel={onJumpEnd}
            onClick={(e) => {
              e.stopPropagation();
            }}
            aria-label="Jump"
            className="voxel-btn flex items-center justify-center w-14 h-14 rounded-lg bg-emerald-600/95 hover:bg-emerald-500 text-white cursor-pointer"
          >
            <ArrowUp className="w-6 h-6" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onBreakStart();
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onBreakEnd();
            }}
            onPointerCancel={onBreakEnd}
            onClick={(e) => {
              e.stopPropagation();
              onBreakTap();
            }}
            aria-label="Break Block"
            className="voxel-btn flex flex-col items-center justify-center w-14 h-14 rounded-lg bg-rose-600/95 hover:bg-rose-500 text-white cursor-pointer"
          >
            <Pickaxe className="w-5 h-5" />
            <span className="text-[10px] font-bold">Break</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPlaceOrInteract();
            }}
            aria-label={telemetry.targetInteractive ? 'Interact' : 'Place Block'}
            className={`voxel-btn flex flex-col items-center justify-center w-14 h-14 rounded-lg text-white cursor-pointer ${
              telemetry.targetInteractive
                ? 'bg-amber-500 text-slate-950'
                : 'bg-sky-600/95 hover:bg-sky-500'
            }`}
          >
            {telemetry.targetInteractive ? <Zap className="w-5 h-5" /> : <Box className="w-5 h-5" />}
            <span className="text-[10px] font-bold">
              {telemetry.targetInteractive ? 'Use' : 'Place'}
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Center Hotbar */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 p-1 bg-[#0d1117]/92 border-2 border-slate-700/80 pointer-events-auto max-w-[calc(100vw-16px)]">
        {hotbarSlots.map((slot, idx) => {
          const active = idx === selectedHotbar;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectHotbar(idx)}
              aria-label={slot ? `Select ${slot.label}` : `Empty Slot ${idx + 1}`}
              className={`relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center border-2 transition-colors cursor-pointer ${
                active
                  ? 'border-amber-400 bg-slate-700/90'
                  : 'border-slate-700 bg-slate-900/90 hover:border-slate-500'
              }`}
            >
              {slot && <BlockIcon slot={slot} theme={settings.activeTexturePack} size={24} />}
              {slot && !slot.toolKind && (
                <span className="absolute bottom-0.5 right-1 font-mono-num text-[10px] font-bold text-white drop-shadow">
                  {slot.count}
                </span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenInventory}
          aria-label="More Blocks & Crafting"
          className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center border-2 border-slate-700 bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold text-sm cursor-pointer"
        >
          ...
        </button>
      </div>
    </div>
  );
};
