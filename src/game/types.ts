export enum BlockId {
  AIR = 0,
  GRASS = 1,
  DIRT = 2,
  STONE = 3,
  OAK_LOG = 4,
  OAK_LEAVES = 5,
  SAND = 6,
  WATER = 7,
  LAVA = 8,
  SNOW = 9,
  ICE = 10,
  COAL_ORE = 11,
  IRON_ORE = 12,
  GOLD_ORE = 13,
  DIAMOND_ORE = 14,
  OAK_PLANKS = 15,
  COBBLESTONE = 16,
  GLASS = 17,
  TORCH = 18,
  CRAFTING_TABLE = 19,
  CHEST = 20,
  OAK_DOOR = 21,
  REDSTONE_WIRE = 22,
  REDSTONE_TORCH = 23,
  REDSTONE_LAMP_OFF = 24,
  REDSTONE_LAMP_ON = 25,
  PISTON_BLOCK = 26,
  LEVER = 27,
  BRICK = 28,
  OBSIDIAN = 29,
  BEDROCK = 30,
  CACTUS = 31,
  PINE_LOG = 32,
  PINE_LEAVES = 33,
  GLOWSTONE = 34,
  TNT = 35,
}

export type GameMode = 'survival' | 'creative' | 'adventure' | 'spectator';

export type WeatherType = 'clear' | 'rain' | 'snow';

export type TerrainPreset = 'balanced' | 'mountains' | 'desert' | 'snowy' | 'archipelago';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type ToolKind = 'pickaxe' | 'axe' | 'shovel' | 'sword';
export type ToolTier = 'wood' | 'stone' | 'iron' | 'diamond';

export interface InventorySlot {
  itemId: string;
  label: string;
  count: number;
  blockId?: BlockId;
  toolKind?: ToolKind;
  toolTier?: ToolTier;
}

export interface WorldConfig {
  id: string;
  name: string;
  seed: string;
  mode: GameMode;
  terrainPreset: TerrainPreset;
  weather: WeatherType;
  timeOfDay: number; // 0..1 (0.25 = noon, 0.75 = midnight)
  createdAt: number;
  updatedAt: number;
}

export interface WorldSave {
  config: WorldConfig;
  playerPos: [number, number, number];
  playerYaw: number;
  playerPitch: number;
  health: number;
  hunger: number;
  inventory: InventorySlot[];
  selectedHotbar: number;
  modifiedBlocks: Record<string, number>;
  activeLevers: string[];
  openDoors: string[];
  chests: Record<string, InventorySlot[]>;
}

export interface EngineSettings {
  renderDistance: number; // 2..5 chunks
  graphicsQuality: GraphicsQuality;
  touchSensitivity: number; // 0.5..2.0
  cameraLookMode: 'drag' | 'aim';
  invertCameraX: boolean;
  invertCameraY: boolean;
  joystickSize: 'compact' | 'standard' | 'large';
  soundEnabled: boolean;
  showCoordinates: boolean;
  fov: number;
  activeTexturePack: string;
}

export interface PhysicsConfig {
  gravity: number;
  jumpForce: number;
  walkSpeed: number;
  fogDensity: number;
  sunIntensity: number;
  timeSpeed: number;
}

export interface AIStructureSpec {
  type: 'tower' | 'cabin' | 'pyramid' | 'bridge' | 'arch' | 'platform' | 'fortress' | 'lamp_post';
  blockMaterial: string;
  accentMaterial?: string;
  offsetX: number;
  offsetZ: number;
  width: number;
  height: number;
}

export interface AIWorldBlueprint {
  title: string;
  description: string;
  terrainPreset: TerrainPreset;
  weather: WeatherType;
  timeOfDay: number;
  gravity?: number;
  structures: AIStructureSpec[];
}

export type MiniGameId = 'sky_parkour' | 'redstone_puzzle' | 'survival_arena';

export interface MiniGameState {
  active: boolean;
  id: MiniGameId | null;
  title: string;
  objective: string;
  elapsed: number;
  score: number;
  targetScore: number;
  completed: boolean;
  goalPos?: [number, number, number];
}

export type AppScreen =
  | 'title'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'create_world'
  | 'worlds'
  | 'settings'
  | 'engine'
  | 'marketplace';
