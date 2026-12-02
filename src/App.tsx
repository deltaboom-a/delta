import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessGateModal } from './components/AccessGateModal';
import { CreateWorldModal } from './components/CreateWorldModal';
import { GameEngineCenter } from './components/GameEngineCenter';
import { InventoryModal } from './components/InventoryModal';
import { MarketplaceModal } from './components/MarketplaceModal';
import { MobileHUD } from './components/MobileHUD';
import { GameOverModal, PauseModal } from './components/PauseAndGameOverModals';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { WorldsModal } from './components/WorldsModal';
import { HudTelemetry, VoxelWorldEngine } from './engine/VoxelWorldEngine';
import { soundEngine } from './game/audio';
import { BLOCK_DEFS } from './game/blocks';
import {
  addItemToInventory,
  consumeInventorySlot,
  createBlockSlot,
  createDefaultCreativeInventory,
} from './game/crafting';
import { buildMiniGameInWorld, MarketplacePack } from './game/engineTemplates';
import { coordKey } from './game/redstone';
import {
  createNewWorldSave,
  deleteWorldSave,
  loadInstalledPacks,
  loadSavedWorlds,
  loadSettings,
  saveInstalledPacks,
  saveSettings,
  upsertWorldSave,
} from './game/storage';
import {
  AIWorldBlueprint,
  AppScreen,
  BlockId,
  EngineSettings,
  GameMode,
  InventorySlot,
  MiniGameId,
  MiniGameState,
  PhysicsConfig,
  TerrainPreset,
  WeatherType,
  WorldSave,
} from './game/types';
import { VoxelWorld } from './game/worldGen';

function buildWorldFromSave(save: WorldSave): VoxelWorld {
  const world = new VoxelWorld(save.config.seed, save.config.terrainPreset);
  world.ensureSpawnClearing();
  for (const [k, id] of Object.entries(save.modifiedBlocks || {})) {
    const [x, y, z] = k.split(',').map(Number);
    world.setBlock(x, y, z, id as BlockId, true);
  }
  world.activeLevers = new Set(save.activeLevers || []);
  world.openDoors = new Set(save.openDoors || []);
  for (const [k, slots] of Object.entries(save.chests || {})) {
    world.chests.set(k, slots);
  }
  return world;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VoxelWorldEngine | null>(null);

  const [worlds, setWorlds] = useState<WorldSave[]>(() => loadSavedWorlds());
  const [activeSave, setActiveSave] = useState<WorldSave>(() => loadSavedWorlds()[0]);
  const [settings, setSettings] = useState<EngineSettings>(() => loadSettings());
  const [installedPacks, setInstalledPacks] = useState<string[]>(() => loadInstalledPacks());

  const worldRef = useRef<VoxelWorld>(buildWorldFromSave(activeSave));

  const [isAuthorized, setIsAuthorized] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  });
  const [screen, setScreen] = useState<AppScreen>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });
  const [returnScreen, setReturnScreen] = useState<AppScreen>('title');

  const [mode, setMode] = useState<GameMode>(activeSave.config.mode);
  const [weather, setWeather] = useState<WeatherType>(activeSave.config.weather);
  const [timeOfDay, setTimeOfDay] = useState<number>(activeSave.config.timeOfDay);
  const [inventory, setInventory] = useState<InventorySlot[]>(activeSave.inventory);
  const [selectedHotbar, setSelectedHotbar] = useState<number>(activeSave.selectedHotbar || 0);
  const [inventoryOpen, setInventoryOpen] = useState<boolean>(false);
  const [inventoryInitialTab, setInventoryInitialTab] = useState<'blocks' | 'crafting' | 'chest'>('blocks');
  const [openChestKey, setOpenChestKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string>('');

  const [physicsConfig, setPhysicsConfig] = useState<PhysicsConfig>({
    gravity: 24,
    jumpForce: 8.8,
    walkSpeed: 6.2,
    fogDensity: 0.014,
    sunIntensity: 1.45,
    timeSpeed: 0.004,
  });

  const [miniGame, setMiniGame] = useState<MiniGameState>({
    active: false,
    id: null,
    title: '',
    objective: '',
    elapsed: 0,
    score: 0,
    targetScore: 1,
    completed: false,
  });

  const [telemetry, setTelemetry] = useState<HudTelemetry>({
    x: 0,
    y: 26,
    z: 1,
    biome: 'plains',
    targetBlockName: null,
    targetInteractive: false,
    targetCoord: null,
    flying: false,
    inWater: false,
    timeOfDay: 0.28,
    health: 20,
    hunger: 20,
    breakProgress: 0,
    miniGameScoreDelta: 0,
  });

  // Mutable refs for stable engine callbacks
  const screenRef = useRef<AppScreen>(screen);
  screenRef.current = screen;
  const modeRef = useRef<GameMode>(mode);
  modeRef.current = mode;
  const invRef = useRef<InventorySlot[]>(inventory);
  invRef.current = inventory;
  const hotbarRef = useRef<number>(selectedHotbar);
  hotbarRef.current = selectedHotbar;
  const miniGameRef = useRef<MiniGameState>(miniGame);
  miniGameRef.current = miniGame;
  const authorizedRef = useRef<boolean>(isAuthorized);
  authorizedRef.current = isAuthorized;
  const inventoryOpenRef = useRef<boolean>(inventoryOpen);
  inventoryOpenRef.current = inventoryOpen;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? '' : prev)), 2600);
  }, []);

  // Mirror state to document.body.dataset.state for testability
  useEffect(() => {
    const mapped = !isAuthorized
      ? 'gate'
      : screen === 'playing'
        ? 'playing'
        : screen === 'paused'
          ? 'paused'
          : screen === 'gameover'
            ? 'gameover'
            : 'title';
    document.body.dataset.state = mapped;
  }, [isAuthorized, screen]);

  // Sync sound setting
  useEffect(() => {
    soundEngine.enabled = settings.soundEnabled;
  }, [settings.soundEnabled]);

  // Initialize Three.js WebGL Engine once
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const engine = new VoxelWorldEngine(mount, worldRef.current, settings, {
      onTelemetry: (t) => {
        setTelemetry(t);
        // Mini-Game progression checks
        const mg = miniGameRef.current;
        if (mg.active && !mg.completed) {
          let nextScore = mg.score + t.miniGameScoreDelta;
          let won = nextScore >= mg.targetScore && mg.targetScore > 1;
          if (mg.goalPos && mg.targetScore === 1) {
            const dist = Math.hypot(
              t.x - mg.goalPos[0],
              t.y - mg.goalPos[1],
              t.z - mg.goalPos[2],
            );
            if (dist < 2.1) {
              won = true;
              nextScore = 1;
            }
          }
          if (won) {
            soundEngine.playVictory();
            setMiniGame((prev) => ({ ...prev, score: nextScore, completed: true, active: false }));
            setScreen('gameover');
          } else if (t.miniGameScoreDelta > 0) {
            setMiniGame((prev) => ({ ...prev, score: nextScore }));
          }
        }
      },
      onBreakBlock: (blockId) => {
        if (blockId === BlockId.TNT) {
          soundEngine.playExplosion();
        } else {
          soundEngine.playBreak();
        }
        if (modeRef.current === 'survival') {
          const dropId = BLOCK_DEFS[blockId]?.dropBlockId ?? BlockId.AIR;
          if (dropId !== BlockId.AIR) {
            setInventory((prev) => addItemToInventory(prev, createBlockSlot(dropId, 1)));
          }
        }
      },
      onPlayerHurt: (hp) => {
        soundEngine.playHurt();
        if (hp <= 0) {
          setMiniGame((prev) => ({ ...prev, active: false, completed: false }));
          setScreen('gameover');
        }
      },
    });

    engine.mode = activeSave.config.mode;
    engine.weather = activeSave.config.weather;
    engine.timeOfDay = activeSave.config.timeOfDay;
    if (activeSave.playerPos) {
      engine.player.x = activeSave.playerPos[0];
      engine.player.y = activeSave.playerPos[1];
      engine.player.z = activeSave.playerPos[2];
    }
    if (typeof activeSave.playerYaw === 'number') engine.player.yaw = activeSave.playerYaw;
    if (typeof activeSave.playerPitch === 'number') engine.player.pitch = activeSave.playerPitch;
    engine.setPlayingState(screenRef.current === 'playing', false);
    engineRef.current = engine;

    const handleResize = () => {
      engine.resize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync playing / paused state into engine
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const isPlaying = screen === 'playing' && !inventoryOpen;
    const isPaused = screen === 'paused' || screen === 'gameover' || inventoryOpen;
    engine.setPlayingState(isPlaying, isPaused);
    engine.mode = mode;
    engine.weather = weather;
    engine.physicsConfig = physicsConfig;
  }, [screen, inventoryOpen, mode, weather, physicsConfig]);

  // Mini-game elapsed timer
  useEffect(() => {
    if (!miniGame.active || screen !== 'playing' || inventoryOpen) return;
    const timer = window.setInterval(() => {
      setMiniGame((prev) => (prev.active ? { ...prev, elapsed: prev.elapsed + 0.1 } : prev));
    }, 100);
    return () => window.clearInterval(timer);
  }, [miniGame.active, screen, inventoryOpen]);

  // Desktop keyboard fallback + Title Enter/Space start + Escape/P pause
  useEffect(() => {
    const keys = new Set<string>();

    const updateMoveFromKeys = () => {
      const engine = engineRef.current;
      if (!engine) return;
      let mx = 0;
      let mz = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      engine.input.moveX = mx;
      engine.input.moveZ = mz;
      engine.input.jumpHeld = keys.has('Space');
      engine.input.crouchHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!authorizedRef.current) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (screenRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        soundEngine.playClick();
        setScreen('playing');
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (inventoryOpenRef.current) {
          setInventoryOpen(false);
          return;
        }
        if (screenRef.current === 'playing') {
          setScreen('paused');
          return;
        }
        if (screenRef.current === 'paused') {
          setScreen('playing');
          return;
        }
      }

      if (screenRef.current !== 'playing') return;

      if (e.code === 'KeyE') {
        setInventoryInitialTab('blocks');
        setOpenChestKey(null);
        setInventoryOpen((o) => !o);
        return;
      }

      if (e.code >= 'Digit1' && e.code <= 'Digit7') {
        setSelectedHotbar(Number(e.code.replace('Digit', '')) - 1);
        return;
      }

      if (e.code === 'Space' && !keys.has('Space')) {
        if (engineRef.current) engineRef.current.input.jumpJustPressed = true;
      }

      keys.add(e.code);
      updateMoveFromKeys();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      updateMoveFromKeys();
    };

    const clearHeld = () => {
      keys.clear();
      if (engineRef.current) {
        engineRef.current.input.moveX = 0;
        engineRef.current.input.moveZ = 0;
        engineRef.current.input.jumpHeld = false;
        engineRef.current.input.crouchHeld = false;
        engineRef.current.input.breakHeld = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', clearHeld);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
      document.removeEventListener('visibilitychange', clearHeld);
    };
  }, []);

  const persistActiveWorld = useCallback(() => {
    const engine = engineRef.current;
    const world = worldRef.current;
    if (!engine) return;
    const modifiedObj: Record<string, number> = {};
    for (const [k, id] of world.modifiedBlocks.entries()) {
      modifiedObj[k] = id;
    }
    const chestsObj: Record<string, InventorySlot[]> = {};
    for (const [k, slots] of world.chests.entries()) {
      chestsObj[k] = slots;
    }
    const updated: WorldSave = {
      config: {
        ...activeSave.config,
        mode,
        weather,
        timeOfDay: engine.timeOfDay,
        updatedAt: Date.now(),
      },
      playerPos: [engine.player.x, engine.player.y, engine.player.z],
      playerYaw: engine.player.yaw,
      playerPitch: engine.player.pitch,
      health: engine.health,
      hunger: engine.hunger,
      inventory,
      selectedHotbar,
      modifiedBlocks: modifiedObj,
      activeLevers: Array.from(world.activeLevers),
      openDoors: Array.from(world.openDoors),
      chests: chestsObj,
    };
    setActiveSave(updated);
    setWorlds(upsertWorldSave(updated));
  }, [activeSave.config, mode, weather, inventory, selectedHotbar]);

  const loadWorldIntoEngine = (save: WorldSave) => {
    const nextWorld = buildWorldFromSave(save);
    worldRef.current = nextWorld;
    setActiveSave(save);
    setMode(save.config.mode);
    setWeather(save.config.weather);
    setTimeOfDay(save.config.timeOfDay);
    setInventory(save.inventory);
    setSelectedHotbar(save.selectedHotbar || 0);
    setMiniGame({
      active: false,
      id: null,
      title: '',
      objective: '',
      elapsed: 0,
      score: 0,
      targetScore: 1,
      completed: false,
    });

    if (engineRef.current) {
      engineRef.current.replaceWorld(nextWorld);
      engineRef.current.mode = save.config.mode;
      engineRef.current.weather = save.config.weather;
      engineRef.current.timeOfDay = save.config.timeOfDay;
      engineRef.current.health = save.health ?? 20;
      engineRef.current.hunger = save.hunger ?? 20;
      if (save.playerPos) {
        engineRef.current.player.x = save.playerPos[0];
        engineRef.current.player.y = save.playerPos[1];
        engineRef.current.player.z = save.playerPos[2];
      }
      if (typeof save.playerYaw === 'number') engineRef.current.player.yaw = save.playerYaw;
      if (typeof save.playerPitch === 'number') engineRef.current.player.pitch = save.playerPitch;
      engineRef.current.spawnCritters(false);
    }
    setScreen('playing');
  };

  const handleCreateWorld = (params: {
    name: string;
    seed: string;
    mode: GameMode;
    terrainPreset: TerrainPreset;
  }) => {
    const created = createNewWorldSave(params);
    const nextList = upsertWorldSave(created);
    setWorlds(nextList);
    loadWorldIntoEngine(created);
  };

  const handleDeleteWorld = (id: string) => {
    const next = deleteWorldSave(id);
    setWorlds(next);
    if (activeSave.config.id === id && next.length > 0) {
      setActiveSave(next[0]);
    }
  };

  const handleUpdateSettings = (next: EngineSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  };

  const handlePlaceOrInteract = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const activeSlot = invRef.current[hotbarRef.current];
    const res = engine.triggerPlaceOrInteract(activeSlot?.blockId);
    if (res.action === 'open_crafting') {
      soundEngine.playClick();
      setOpenChestKey(null);
      setInventoryInitialTab('crafting');
      setInventoryOpen(true);
    } else if (res.action === 'open_chest' && res.coord) {
      soundEngine.playClick();
      const key = coordKey(res.coord[0], res.coord[1], res.coord[2]);
      if (!worldRef.current.chests.has(key)) {
        worldRef.current.chests.set(key, []);
      }
      setOpenChestKey(key);
      setInventoryInitialTab('chest');
      setInventoryOpen(true);
    } else if (res.action === 'interacted') {
      soundEngine.playLever();
    } else if (res.action === 'placed') {
      soundEngine.playPlace();
      if (modeRef.current === 'survival') {
        setInventory((prev) => consumeInventorySlot(prev, hotbarRef.current, 1));
      }
    }
  };

  const handleApplyMarketplacePack = (pack: MarketplacePack) => {
    const nextInstalled = Array.from(new Set([...installedPacks, pack.id]));
    setInstalledPacks(nextInstalled);
    saveInstalledPacks(nextInstalled);

    if (pack.textureTheme) {
      const nextSettings = { ...settings, activeTexturePack: pack.id };
      handleUpdateSettings(nextSettings);
      showToast(`Applied "${pack.title}" texture pack!`);
      return;
    }

    if (pack.miniGameId) {
      handleLaunchMiniGame(pack.miniGameId);
      return;
    }

    if (pack.structureType) {
      const engine = engineRef.current;
      const px = engine ? Math.round(engine.player.x) : 0;
      const pz = engine ? Math.round(engine.player.z - 8) : -8;
      const py = worldRef.current.findTopSolidY(px, pz);
      worldRef.current.placeStructure(pack.structureType, px, py, pz, 'cobblestone', 'oak_planks', true);
      engine?.markAreaDirty(px, pz, 10);
      showToast(`Spawned "${pack.title}" ahead of you!`);
      setScreen('playing');
    }
  };

  const handleLaunchMiniGame = (id: MiniGameId) => {
    const engine = engineRef.current;
    if (!engine) return;
    const launch = buildMiniGameInWorld(id, worldRef.current);
    engine.markAreaDirty(launch.spawnPos[0], launch.spawnPos[2], 24);
    engine.forceRebuildVisibleChunks();
    engine.player.x = launch.spawnPos[0];
    engine.player.y = launch.spawnPos[1];
    engine.player.z = launch.spawnPos[2];
    engine.player.vx = 0;
    engine.player.vy = 0;
    engine.player.vz = 0;
    engine.player.yaw = 0;
    engine.player.pitch = -0.05;
    engine.health = 20;
    engine.spawnCritters(id === 'survival_arena');

    if (launch.physicsOverride) {
      setPhysicsConfig((prev) => ({ ...prev, ...launch.physicsOverride }));
    }
    setMode(id === 'survival_arena' ? 'survival' : 'adventure');
    setMiniGame({
      active: true,
      id,
      title: launch.title,
      objective: launch.objective,
      elapsed: 0,
      score: 0,
      targetScore: launch.targetScore,
      completed: false,
      goalPos: launch.goalPos,
    });
    setScreen('playing');
    showToast(`Started ${launch.title}!`);
  };

  const handleApplyAIBlueprint = (bp: AIWorldBlueprint) => {
    const engine = engineRef.current;
    if (!engine) return;
    setWeather(bp.weather || 'clear');
    if (typeof bp.timeOfDay === 'number') {
      engine.timeOfDay = Math.max(0, Math.min(1, bp.timeOfDay));
      setTimeOfDay(engine.timeOfDay);
    }
    if (typeof bp.gravity === 'number') {
      setPhysicsConfig((prev) => ({ ...prev, gravity: Math.max(6, Math.min(40, bp.gravity!)) }));
    }
    const baseX = Math.round(engine.player.x);
    const baseZ = Math.round(engine.player.z - 10);
    for (const s of bp.structures || []) {
      const sx = baseX + Math.round(s.offsetX || 0);
      const sz = baseZ + Math.round(s.offsetZ || 0);
      const sy = worldRef.current.findTopSolidY(sx, sz);
      worldRef.current.placeStructure(
        s.type,
        sx,
        sy,
        sz,
        s.blockMaterial || 'cobblestone',
        s.accentMaterial || 'oak_planks',
        true,
      );
    }
    engine.markAreaDirty(baseX, baseZ, 26);
    engine.forceRebuildVisibleChunks();
    showToast(`Built AI Blueprint: ${bp.title}`);
  };

  const handleModeChange = (nextMode: GameMode) => {
    setMode(nextMode);
    if (nextMode === 'creative' && inventory.length < 10) {
      setInventory(createDefaultCreativeInventory());
    }
  };

  const openEngineFrom = (from: AppScreen) => {
    setReturnScreen(from);
    setScreen('engine');
  };

  const openSettingsFrom = (from: AppScreen) => {
    setReturnScreen(from);
    setScreen('settings');
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0d1117]">
      {/* Isolated WebGL Three.js Mount */}
      <div
        ref={mountRef}
        data-testid="voxel-canvas-mount"
        className="fixed inset-0 z-0"
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-amber-500 text-slate-950 font-display text-xs font-bold shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* Access Gate */}
      {!isAuthorized && (
        <AccessGateModal
          onUnlock={() => {
            soundEngine.playVictory();
            setIsAuthorized(true);
          }}
        />
      )}

      {/* Title Screen */}
      {isAuthorized && screen === 'title' && (
        <TitleScreen
          activeWorld={activeSave}
          onPlay={() => {
            soundEngine.playClick();
            setScreen('playing');
          }}
          onOpenCreateWorld={() => setScreen('create_world')}
          onOpenWorlds={() => setScreen('worlds')}
          onOpenSettings={() => openSettingsFrom('title')}
          onOpenEngine={() => openEngineFrom('title')}
          onOpenMarketplace={() => setScreen('marketplace')}
        />
      )}

      {/* Active Gameplay Mobile Touch HUD */}
      {screen === 'playing' && !inventoryOpen && (
        <MobileHUD
          mode={mode}
          telemetry={telemetry}
          settings={settings}
          inventory={inventory}
          selectedHotbar={selectedHotbar}
          miniGame={miniGame}
          onSelectHotbar={setSelectedHotbar}
          onMoveVector={(mx, mz) => {
            if (engineRef.current) {
              engineRef.current.input.moveX = mx;
              engineRef.current.input.moveZ = mz;
            }
          }}
          onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onJumpStart={() => {
            if (engineRef.current) {
              engineRef.current.input.jumpHeld = true;
              engineRef.current.input.jumpJustPressed = true;
              soundEngine.playJump();
            }
          }}
          onJumpEnd={() => {
            if (engineRef.current) engineRef.current.input.jumpHeld = false;
          }}
          onCrouchToggle={(active) => {
            if (engineRef.current) engineRef.current.input.crouchHeld = active;
          }}
          onBreakStart={() => {
            if (engineRef.current) engineRef.current.input.breakHeld = true;
          }}
          onBreakEnd={() => {
            if (engineRef.current) engineRef.current.input.breakHeld = false;
          }}
          onBreakTap={() => {
            engineRef.current?.triggerBreakTap();
          }}
          onPlaceOrInteract={handlePlaceOrInteract}
          onToggleFly={() => {
            const flying = engineRef.current?.toggleFly();
            showToast(flying ? 'Flight Enabled' : 'Flight Disabled');
          }}
          onOpenInventory={() => {
            setOpenChestKey(null);
            setInventoryInitialTab('blocks');
            setInventoryOpen(true);
          }}
          onOpenEngine={() => openEngineFrom('playing')}
          onOpenPause={() => setScreen('paused')}
        />
      )}

      {/* Inventory / Crafting / Storage Chest Modal */}
      {screen === 'playing' && inventoryOpen && (
        <InventoryModal
          mode={mode}
          inventory={inventory}
          selectedHotbar={selectedHotbar}
          chestSlots={openChestKey ? worldRef.current.chests.get(openChestKey) ?? [] : null}
          chestCoordLabel={openChestKey ? `(${openChestKey})` : null}
          theme={settings.activeTexturePack}
          initialTab={inventoryInitialTab}
          onUpdateInventory={(next, selectIdx) => {
            setInventory(next);
            if (selectIdx !== undefined) setSelectedHotbar(selectIdx);
          }}
          onUpdateChest={(nextChest, nextInv) => {
            if (openChestKey) {
              worldRef.current.chests.set(openChestKey, nextChest);
            }
            setInventory(nextInv);
          }}
          onClose={() => setInventoryOpen(false)}
        />
      )}

      {/* Create New World */}
      {screen === 'create_world' && (
        <CreateWorldModal
          onCreateWorld={handleCreateWorld}
          onClose={() => setScreen('title')}
        />
      )}

      {/* Worlds List */}
      {screen === 'worlds' && (
        <WorldsModal
          worlds={worlds}
          activeWorldId={activeSave.config.id}
          onSelectWorld={loadWorldIntoEngine}
          onDeleteWorld={handleDeleteWorld}
          onOpenCreate={() => setScreen('create_world')}
          onClose={() => setScreen('title')}
        />
      )}

      {/* Settings */}
      {screen === 'settings' && (
        <SettingsModal
          settings={settings}
          onChange={handleUpdateSettings}
          onClose={() => setScreen(returnScreen)}
        />
      )}

      {/* Marketplace */}
      {screen === 'marketplace' && (
        <MarketplaceModal
          installedPacks={installedPacks}
          activeTexturePack={settings.activeTexturePack}
          onApplyPack={handleApplyMarketplacePack}
          onClose={() => setScreen('title')}
        />
      )}

      {/* DELTA?!BOOM! GAME ENGINE Center */}
      {screen === 'engine' && (
        <GameEngineCenter
          world={worldRef.current}
          worldName={activeSave.config.name}
          playerPos={[telemetry.x, telemetry.y, telemetry.z]}
          timeOfDay={engineRef.current?.timeOfDay ?? timeOfDay}
          weather={weather}
          physicsConfig={physicsConfig}
          onSetTimeOfDay={(t) => {
            setTimeOfDay(t);
            if (engineRef.current) engineRef.current.timeOfDay = t;
          }}
          onSetWeather={(w) => {
            setWeather(w);
            if (engineRef.current) engineRef.current.weather = w;
          }}
          onUpdatePhysics={setPhysicsConfig}
          onWorldModified={(cx, cz, radius = 12) => {
            engineRef.current?.markAreaDirty(cx, cz, radius);
            engineRef.current?.forceRebuildVisibleChunks();
          }}
          onTeleportPlayer={(x, y, z) => {
            if (engineRef.current) {
              engineRef.current.player.x = x;
              engineRef.current.player.y = y;
              engineRef.current.player.z = z;
            }
          }}
          onApplyAIBlueprint={handleApplyAIBlueprint}
          onLaunchMiniGame={handleLaunchMiniGame}
          onClose={() => setScreen(returnScreen)}
        />
      )}

      {/* Pause Modal */}
      {screen === 'paused' && (
        <PauseModal
          worldName={activeSave.config.name}
          mode={mode}
          onChangeMode={handleModeChange}
          onResume={() => setScreen('playing')}
          onOpenEngine={() => openEngineFrom('paused')}
          onOpenSettings={() => openSettingsFrom('paused')}
          onSaveAndExit={() => {
            persistActiveWorld();
            setScreen('title');
          }}
        />
      )}

      {/* Game Over / Mini-Game Complete Modal */}
      {screen === 'gameover' && (
        <GameOverModal
          miniGame={miniGame}
          coords={[telemetry.x, telemetry.y, telemetry.z]}
          onRespawn={() => {
            const engine = engineRef.current;
            if (engine) {
              const sy = worldRef.current.ensureSpawnClearing();
              engine.player.x = 0.5;
              engine.player.y = sy;
              engine.player.z = 1.5;
              engine.player.vx = 0;
              engine.player.vy = 0;
              engine.player.vz = 0;
              engine.health = 20;
              engine.hunger = 20;
              engine.spawnCritters(false);
            }
            setMiniGame((prev) => ({ ...prev, active: false, completed: false }));
            setScreen('playing');
          }}
          onExitToTitle={() => {
            persistActiveWorld();
            setScreen('title');
          }}
        />
      )}
    </main>
  );
}
