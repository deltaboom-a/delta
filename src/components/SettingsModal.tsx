import React from 'react';
import { X } from 'lucide-react';
import { EngineSettings, GraphicsQuality } from '../game/types';

interface SettingsModalProps {
  settings: EngineSettings;
  onChange: (next: EngineSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose }) => {
  const update = <K extends keyof EngineSettings>(key: K, val: EngineSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="voxel-panel w-full max-w-xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700/70">
          <h2 className="font-display text-lg font-bold text-white">
            Settings &amp; Android Optimization
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto voxel-scroll p-5 space-y-5">
          {/* Graphics Quality */}
          <div>
            <span className="block text-xs font-semibold text-slate-300 mb-2">
              Graphics Quality (Android Battery &amp; Low-End Tuning)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => update('graphicsQuality', q)}
                  className={`py-2.5 px-3 border-2 capitalize text-xs font-bold cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'border-amber-400 bg-slate-800 text-amber-300'
                      : 'border-slate-800 bg-slate-900 text-slate-300'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Render Distance */}
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label htmlFor="render-dist" className="font-semibold text-slate-300">
                Chunk Render Distance
              </label>
              <span className="font-mono-num text-amber-400">{settings.renderDistance} chunks</span>
            </div>
            <input
              id="render-dist"
              type="range"
              min={2}
              max={5}
              step={1}
              value={settings.renderDistance}
              onChange={(e) => update('renderDistance', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          {/* Touch Sensitivity */}
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label htmlFor="touch-sens" className="font-semibold text-slate-300">
                Touch Camera Sensitivity
              </label>
              <span className="font-mono-num text-amber-400">{settings.touchSensitivity.toFixed(1)}×</span>
            </div>
            <input
              id="touch-sens"
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={settings.touchSensitivity}
              onChange={(e) => update('touchSensitivity', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          {/* FOV */}
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label htmlFor="fov-range" className="font-semibold text-slate-300">
                Camera Field of View
              </label>
              <span className="font-mono-num text-amber-400">{settings.fov}°</span>
            </div>
            <input
              id="fov-range"
              type="range"
              min={55}
              max={95}
              step={1}
              value={settings.fov}
              onChange={(e) => update('fov', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          {/* Virtual Joystick Size */}
          <div>
            <span className="block text-xs font-semibold text-slate-300 mb-2">
              Virtual Joystick Size
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['compact', 'standard', 'large'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => update('joystickSize', sz)}
                  className={`py-2 px-3 border-2 capitalize text-xs font-bold cursor-pointer ${
                    settings.joystickSize === sz
                      ? 'border-amber-400 bg-slate-800 text-amber-300'
                      : 'border-slate-800 bg-slate-900 text-slate-300'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Camera Control Mode & Axis Inversion */}
          <div>
            <span className="block text-xs font-semibold text-slate-300 mb-2">
              Camera Look Control
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'drag', label: 'Natural Drag' },
                  { id: 'aim', label: 'FPS Swipe Aim' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update('cameraLookMode', opt.id)}
                  className={`py-2 px-3 border-2 text-xs font-bold cursor-pointer ${
                    settings.cameraLookMode === opt.id
                      ? 'border-amber-400 bg-slate-800 text-amber-300'
                      : 'border-slate-800 bg-slate-900 text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center justify-between p-3 border border-slate-800 bg-slate-900 cursor-pointer">
              <span className="text-xs font-semibold text-slate-200">Invert Camera X</span>
              <input
                type="checkbox"
                checked={settings.invertCameraX}
                onChange={(e) => update('invertCameraX', e.target.checked)}
                className="w-4 h-4 accent-amber-400"
              />
            </label>
            <label className="flex items-center justify-between p-3 border border-slate-800 bg-slate-900 cursor-pointer">
              <span className="text-xs font-semibold text-slate-200">Invert Camera Y</span>
              <input
                type="checkbox"
                checked={settings.invertCameraY}
                onChange={(e) => update('invertCameraY', e.target.checked)}
                className="w-4 h-4 accent-amber-400"
              />
            </label>
            <label className="flex items-center justify-between p-3 border border-slate-800 bg-slate-900 cursor-pointer">
              <span className="text-xs font-semibold text-slate-200">Procedural Sound FX</span>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => update('soundEnabled', e.target.checked)}
                className="w-4 h-4 accent-amber-400"
              />
            </label>
            <label className="flex items-center justify-between p-3 border border-slate-800 bg-slate-900 cursor-pointer">
              <span className="text-xs font-semibold text-slate-200">Show Coordinates</span>
              <input
                type="checkbox"
                checked={settings.showCoordinates}
                onChange={(e) => update('showCoordinates', e.target.checked)}
                className="w-4 h-4 accent-amber-400"
              />
            </label>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="voxel-btn px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Save &amp; Apply
          </button>
        </div>
      </div>
    </div>
  );
};
