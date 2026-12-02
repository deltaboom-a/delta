import { createDefaultCreativeInventory, createDefaultSurvivalInventory } from './crafting';
import { EngineSettings, GameMode, TerrainPreset, WorldSave } from './types';

const WORLDS_KEY = 'deltaboom_worlds_v1';
const SETTINGS_KEY = 'deltaboom_settings_v1';
const PACKS_KEY = 'deltaboom_installed_packs_v1';

export const DEFAULT_SETTINGS: EngineSettings = {
  renderDistance: 3,
  graphicsQuality: 'medium',
  touchSensitivity: 1.0,
  cameraLookMode: 'drag',
  invertCameraX: false,
  invertCameraY: false,
  joystickSize: 'standard',
  soundEnabled: true,
  showCoordinates: true,
  fov: 72,
  activeTexturePack: 'pack_crisp_classic',
};

export function createNewWorldSave(params: {
  name: string;
  seed: string;
  mode: GameMode;
  terrainPreset: TerrainPreset;
}): WorldSave {
  const now = Date.now();
  return {
    config: {
      id: `world_${now}_${Math.random().toString(36).slice(2, 7)}`,
      name: params.name.trim() || 'Frontier Valley',
      seed: params.seed.trim() || 'DELTA-BOOM-2026',
      mode: params.mode,
      terrainPreset: params.terrainPreset,
      weather: params.terrainPreset === 'snowy' ? 'snow' : 'clear',
      timeOfDay: 0.28,
      createdAt: now,
      updatedAt: now,
    },
    playerPos: [0, 30, 1],
    playerYaw: 0,
    playerPitch: -0.06,
    health: 20,
    hunger: 20,
    inventory: params.mode === 'creative' ? createDefaultCreativeInventory() : createDefaultSurvivalInventory(),
    selectedHotbar: 0,
    modifiedBlocks: {},
    activeLevers: [],
    openDoors: [],
    chests: {},
  };
}

export function loadSavedWorlds(): WorldSave[] {
  try {
    const raw = localStorage.getItem(WORLDS_KEY);
    if (!raw) {
      const starter = createNewWorldSave({
        name: 'Emerald Frontier',
        seed: 'DELTA-BOOM-2026',
        mode: 'survival',
        terrainPreset: 'balanced',
      });
      starter.config.id = 'world_starter_emerald';
      saveWorlds([starter]);
      return [starter];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : [
          createNewWorldSave({
            name: 'Emerald Frontier',
            seed: 'DELTA-BOOM-2026',
            mode: 'survival',
            terrainPreset: 'balanced',
          }),
        ];
  } catch {
    return [
      createNewWorldSave({
        name: 'Emerald Frontier',
        seed: 'DELTA-BOOM-2026',
        mode: 'survival',
        terrainPreset: 'balanced',
      }),
    ];
  }
}

export function saveWorlds(worlds: WorldSave[]): void {
  try {
    localStorage.setItem(WORLDS_KEY, JSON.stringify(worlds));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertWorldSave(world: WorldSave): WorldSave[] {
  const existing = loadSavedWorlds();
  const idx = existing.findIndex((w) => w.config.id === world.config.id);
  const updated = { ...world, config: { ...world.config, updatedAt: Date.now() } };
  if (idx >= 0) {
    existing[idx] = updated;
  } else {
    existing.unshift(updated);
  }
  saveWorlds(existing);
  return existing;
}

export function deleteWorldSave(id: string): WorldSave[] {
  const next = loadSavedWorlds().filter((w) => w.config.id !== id);
  saveWorlds(next);
  return next;
}

export function loadSettings(): EngineSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: EngineSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadInstalledPacks(): string[] {
  try {
    const raw = localStorage.getItem(PACKS_KEY);
    if (!raw) return ['pack_crisp_classic'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : ['pack_crisp_classic'];
  } catch {
    return ['pack_crisp_classic'];
  }
}

export function saveInstalledPacks(ids: string[]): void {
  try {
    localStorage.setItem(PACKS_KEY, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}
