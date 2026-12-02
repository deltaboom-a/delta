import { getBlockByKey, isSolidBlock } from './blocks';
import { createBlockSlot, createToolSlot } from './crafting';
import { SeededNoise, mulberry32, hashStringSeed } from './noise';
import { coordKey, evaluateRedstoneAround } from './redstone';
import { AIStructureSpec, BlockId, InventorySlot, TerrainPreset } from './types';

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 64;
export const SEA_LEVEL = 22;

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function worldToChunk(wx: number, wz: number): { cx: number; cz: number; lx: number; lz: number } {
  const cx = Math.floor(wx / CHUNK_SIZE);
  const cz = Math.floor(wz / CHUNK_SIZE);
  const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  return { cx, cz, lx, lz };
}

export interface VoxelRaycastHit {
  hit: boolean;
  x: number;
  y: number;
  z: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  blockId: BlockId;
  distance: number;
}

export class VoxelWorld {
  readonly seed: string;
  readonly terrainPreset: TerrainPreset;
  private elevationNoise: SeededNoise;
  private biomeNoise: SeededNoise;
  private detailNoise: SeededNoise;
  private caveNoise: SeededNoise;

  chunks = new Map<string, Uint8Array>();
  modifiedBlocks = new Map<string, BlockId>();
  activeLevers = new Set<string>();
  openDoors = new Set<string>();
  poweredBlocks = new Set<string>();
  chests = new Map<string, InventorySlot[]>();

  constructor(seed = 'DELTA-BOOM-2026', terrainPreset: TerrainPreset = 'balanced') {
    this.seed = seed;
    this.terrainPreset = terrainPreset;
    this.elevationNoise = new SeededNoise(`${seed}:elev`);
    this.biomeNoise = new SeededNoise(`${seed}:biome`);
    this.detailNoise = new SeededNoise(`${seed}:detail`);
    this.caveNoise = new SeededNoise(`${seed}:cave`);
  }

  getBiomeAt(wx: number, wz: number): 'plains' | 'forest' | 'mountains' | 'desert' | 'snowy' | 'ocean' {
    if (this.terrainPreset === 'desert') return 'desert';
    if (this.terrainPreset === 'snowy') return 'snowy';

    const temp = this.biomeNoise.fbm2D(wx * 0.008, wz * 0.008, 3);
    const moisture = this.biomeNoise.fbm2D((wx + 500) * 0.008, (wz - 500) * 0.008, 3);
    const ridge = Math.abs(this.elevationNoise.fbm2D(wx * 0.012, wz * 0.012, 3));

    if (this.terrainPreset === 'archipelago' && ridge < 0.16) return 'ocean';
    if (this.terrainPreset === 'mountains' && ridge > 0.15) return 'mountains';
    if (temp > 0.24 && moisture < 0.08) return 'desert';
    if (temp < -0.22) return 'snowy';
    if (ridge > 0.34) return 'mountains';
    if (moisture > 0.04) return 'forest';
    return 'plains';
  }

  getTerrainHeightAt(wx: number, wz: number): number {
    const biome = this.getBiomeAt(wx, wz);
    const base = this.elevationNoise.fbm2D(wx * 0.014, wz * 0.014, 4);
    const detail = this.detailNoise.fbm2D(wx * 0.05, wz * 0.05, 2);
    const riverVal = Math.abs(this.biomeNoise.noise2D(wx * 0.018 + 12.4, wz * 0.018 - 8.2));

    let height = SEA_LEVEL + 4 + base * 10 + detail * 2.5;
    if (biome === 'mountains') {
      height += 10 + Math.max(0, base) * 16;
    } else if (biome === 'desert') {
      height = SEA_LEVEL + 3 + base * 5 + Math.sin(wx * 0.12) * 1.2;
    } else if (biome === 'ocean') {
      height = SEA_LEVEL - 5 + base * 4;
    } else if (this.terrainPreset === 'archipelago') {
      height = SEA_LEVEL - 2 + base * 11;
    }

    // Carve gentle rivers
    if (riverVal < 0.055 && biome !== 'mountains') {
      const riverDepth = (1 - riverVal / 0.055) * 6;
      height -= riverDepth;
    }

    return Math.max(4, Math.min(CHUNK_HEIGHT - 12, Math.round(height)));
  }

  generateChunk(cx: number, cz: number): Uint8Array {
    const key = chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing) return existing;

    const data = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    const idx = (lx: number, y: number, lz: number) => (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = cx * CHUNK_SIZE + lx;
        const wz = cz * CHUNK_SIZE + lz;
        const biome = this.getBiomeAt(wx, wz);
        const surfaceY = this.getTerrainHeightAt(wx, wz);

        for (let y = 0; y < CHUNK_HEIGHT; y++) {
          if (y === 0) {
            data[idx(lx, y, lz)] = BlockId.BEDROCK;
            continue;
          }

          if (y > surfaceY) {
            if (y <= SEA_LEVEL) {
              data[idx(lx, y, lz)] = biome === 'snowy' && y === SEA_LEVEL ? BlockId.ICE : BlockId.WATER;
            }
            continue;
          }

          // Cave carving underground
          if (y > 2 && y < surfaceY - 2) {
            const cave = this.caveNoise.fbm3D(wx * 0.065, y * 0.085, wz * 0.065, 2);
            if (cave > 0.34) {
              if (y <= 5) {
                data[idx(lx, y, lz)] = BlockId.LAVA;
              }
              continue;
            }
          }

          if (y === surfaceY) {
            if (surfaceY <= SEA_LEVEL + 1 && biome !== 'snowy') {
              data[idx(lx, y, lz)] = BlockId.SAND;
            } else if (biome === 'desert') {
              data[idx(lx, y, lz)] = BlockId.SAND;
            } else if (biome === 'snowy' || (biome === 'mountains' && y > 35)) {
              data[idx(lx, y, lz)] = BlockId.SNOW;
            } else if (biome === 'mountains' && y > 31) {
              data[idx(lx, y, lz)] = BlockId.STONE;
            } else {
              data[idx(lx, y, lz)] = BlockId.GRASS;
            }
          } else if (y >= surfaceY - 3) {
            data[idx(lx, y, lz)] = biome === 'desert' ? BlockId.SAND : BlockId.DIRT;
          } else {
            // Ores & stone
            const oreRoll = Math.abs(this.caveNoise.noise3D(wx * 0.25 + 9, y * 0.25, wz * 0.25 - 4));
            if (y < 14 && oreRoll > 0.42) {
              data[idx(lx, y, lz)] = BlockId.DIAMOND_ORE;
            } else if (y < 20 && oreRoll > 0.37) {
              data[idx(lx, y, lz)] = BlockId.GOLD_ORE;
            } else if (y < 30 && oreRoll > 0.33) {
              data[idx(lx, y, lz)] = BlockId.IRON_ORE;
            } else if (oreRoll > 0.28) {
              data[idx(lx, y, lz)] = BlockId.COAL_ORE;
            } else {
              data[idx(lx, y, lz)] = BlockId.STONE;
            }
          }
        }
      }
    }

    // Deterministic Trees, Cacti, and Underground Structures inside chunk bounds (padded 2 blocks from edges)
    const rand = mulberry32(hashStringSeed(`${this.seed}:${cx}:${cz}`));
    for (let lx = 2; lx < CHUNK_SIZE - 2; lx++) {
      for (let lz = 2; lz < CHUNK_SIZE - 2; lz++) {
        const wx = cx * CHUNK_SIZE + lx;
        const wz = cz * CHUNK_SIZE + lz;
        // Keep origin spawn clearing open
        if (Math.abs(wx) <= 5 && Math.abs(wz) <= 5) continue;

        const biome = this.getBiomeAt(wx, wz);
        const surfaceY = this.getTerrainHeightAt(wx, wz);
        if (surfaceY <= SEA_LEVEL + 1 || surfaceY >= CHUNK_HEIGHT - 9) continue;

        const topBlock = data[idx(lx, surfaceY, lz)];
        if (topBlock === BlockId.GRASS && (biome === 'forest' || biome === 'plains')) {
          const treeChance = biome === 'forest' ? 0.055 : 0.012;
          if (rand() < treeChance) {
            const trunkH = 4 + Math.floor(rand() * 2);
            for (let ty = 1; ty <= trunkH; ty++) {
              data[idx(lx, surfaceY + ty, lz)] = BlockId.OAK_LOG;
            }
            for (let dx = -2; dx <= 2; dx++) {
              for (let dz = -2; dz <= 2; dz++) {
                for (let dy = trunkH - 1; dy <= trunkH + 1; dy++) {
                  if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && dy === trunkH + 1) continue;
                  const bx = lx + dx;
                  const bz = lz + dz;
                  const by = surfaceY + dy;
                  if (bx >= 0 && bx < CHUNK_SIZE && bz >= 0 && bz < CHUNK_SIZE && by < CHUNK_HEIGHT) {
                    if (data[idx(bx, by, bz)] === BlockId.AIR) {
                      data[idx(bx, by, bz)] = BlockId.OAK_LEAVES;
                    }
                  }
                }
              }
            }
          }
        } else if (topBlock === BlockId.SNOW && biome === 'snowy') {
          if (rand() < 0.025) {
            const trunkH = 5;
            for (let ty = 1; ty <= trunkH; ty++) {
              data[idx(lx, surfaceY + ty, lz)] = BlockId.PINE_LOG;
            }
            for (let layer = 0; layer < 4; layer++) {
              const r = layer === 3 ? 0 : layer === 2 ? 1 : 2;
              const by = surfaceY + 2 + layer;
              for (let dx = -r; dx <= r; dx++) {
                for (let dz = -r; dz <= r; dz++) {
                  if (Math.abs(dx) + Math.abs(dz) > r + 1) continue;
                  const bx = lx + dx;
                  const bz = lz + dz;
                  if (bx >= 0 && bx < CHUNK_SIZE && bz >= 0 && bz < CHUNK_SIZE && data[idx(bx, by, bz)] === BlockId.AIR) {
                    data[idx(bx, by, bz)] = BlockId.PINE_LEAVES;
                  }
                }
              }
            }
          }
        } else if (topBlock === BlockId.SAND && biome === 'desert') {
          if (rand() < 0.015) {
            const ch = 2 + Math.floor(rand() * 2);
            for (let ty = 1; ty <= ch; ty++) {
              data[idx(lx, surfaceY + ty, lz)] = BlockId.CACTUS;
            }
          }
        }
      }
    }

    // Occasional underground ruin chamber
    if (rand() < 0.25 && (cx !== 0 || cz !== 0)) {
      const rx = 6;
      const rz = 6;
      const ry = 10;
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dy = 0; dy <= 3; dy++) {
            const isWall = Math.abs(dx) === 2 || Math.abs(dz) === 2 || dy === 0 || dy === 3;
            data[idx(rx + dx, ry + dy, rz + dz)] = isWall ? BlockId.COBBLESTONE : BlockId.AIR;
          }
        }
      }
      data[idx(rx, ry + 1, rz)] = BlockId.CHEST;
      data[idx(rx + 1, ry + 2, rz)] = BlockId.TORCH;
    }

    this.chunks.set(key, data);

    // Re-apply any modified blocks inside this chunk
    for (const [mKey, blockId] of this.modifiedBlocks.entries()) {
      const [mxStr, myStr, mzStr] = mKey.split(',');
      const mx = Number(mxStr);
      const my = Number(myStr);
      const mz = Number(mzStr);
      const pos = worldToChunk(mx, mz);
      if (pos.cx === cx && pos.cz === cz && my >= 0 && my < CHUNK_HEIGHT) {
        data[idx(pos.lx, my, pos.lz)] = blockId;
      }
    }

    return data;
  }

  getBlock(wx: number, wy: number, wz: number): BlockId {
    if (wy < 0) return BlockId.BEDROCK;
    if (wy >= CHUNK_HEIGHT) return BlockId.AIR;
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    const { cx, cz, lx, lz } = worldToChunk(ix, iz);
    const chunk = this.generateChunk(cx, cz);
    return chunk[(iy * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] as BlockId;
  }

  setBlock(wx: number, wy: number, wz: number, blockId: BlockId, recordEdit = true): void {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (iy <= 0 || iy >= CHUNK_HEIGHT) return;
    const { cx, cz, lx, lz } = worldToChunk(ix, iz);
    const chunk = this.generateChunk(cx, cz);
    chunk[(iy * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = blockId;
    if (recordEdit) {
      this.modifiedBlocks.set(coordKey(ix, iy, iz), blockId);
    }
    if (blockId === BlockId.CHEST && !this.chests.has(coordKey(ix, iy, iz))) {
      this.chests.set(coordKey(ix, iy, iz), [
        createBlockSlot(BlockId.OAK_PLANKS, 16),
        createBlockSlot(BlockId.TORCH, 8),
        createBlockSlot(BlockId.IRON_ORE, 4),
        createToolSlot('iron_pickaxe'),
      ]);
    }
  }

  ensureSpawnClearing(): number {
    // Flatten a natural scenic plaza at (-3..3, -5..3) so player spawns on an open path facing -Z toward a landmark watchtower & mountains
    const baseH = Math.max(SEA_LEVEL + 2, this.getTerrainHeightAt(0, 0));
    for (let x = -4; x <= 4; x++) {
      for (let z = -6; z <= 4; z++) {
        for (let y = baseH - 2; y <= baseH; y++) {
          this.setBlock(x, y, z, y === baseH ? BlockId.GRASS : BlockId.DIRT, false);
        }
        for (let y = baseH + 1; y <= baseH + 8; y++) {
          this.setBlock(x, y, z, BlockId.AIR, false);
        }
      }
    }
    // Starter workbench, chest, torch, and interactive Redstone signal demo
    this.setBlock(-2, baseH + 1, -3, BlockId.CRAFTING_TABLE, false);
    this.setBlock(2, baseH + 1, -3, BlockId.CHEST, false);
    this.chests.set(coordKey(2, baseH + 1, -3), [
      createBlockSlot(BlockId.GLOWSTONE, 6),
      createBlockSlot(BlockId.DIAMOND_ORE, 3),
      createBlockSlot(BlockId.REDSTONE_WIRE, 12),
      createToolSlot('iron_pickaxe'),
    ]);
    this.setBlock(-2, baseH + 2, -3, BlockId.TORCH, false);

    // Interactive Redstone Signal Arch & Scenic Landmark Beacon ahead at z = -12
    this.setBlock(3, baseH + 1, -4, BlockId.LEVER, false);
    this.setBlock(3, baseH + 1, -5, BlockId.REDSTONE_WIRE, false);
    this.setBlock(3, baseH + 1, -6, BlockId.REDSTONE_LAMP_OFF, false);

    // Scenic Stone & Timber Watchtower landmark at (0, -14) visible immediately on spawn/title
    this.placeStructure('tower', 0, Math.max(SEA_LEVEL + 2, this.getTerrainHeightAt(0, -14)), -14, 'cobblestone', 'oak_planks', false);

    return baseH + 1;
  }

  toggleLever(x: number, y: number, z: number): boolean {
    const key = coordKey(x, y, z);
    if (this.activeLevers.has(key)) {
      this.activeLevers.delete(key);
    } else {
      this.activeLevers.add(key);
    }
    this.updateRedstoneNear(x, y, z);
    return this.activeLevers.has(key);
  }

  toggleDoor(x: number, y: number, z: number): boolean {
    const key = coordKey(x, y, z);
    if (this.openDoors.has(key)) {
      this.openDoors.delete(key);
      return false;
    }
    this.openDoors.add(key);
    return true;
  }

  updateRedstoneNear(x: number, y: number, z: number): [number, number, number][] {
    const res = evaluateRedstoneAround(
      x,
      y,
      z,
      (bx, by, bz) => this.getBlock(bx, by, bz),
      (bx, by, bz, id) => this.setBlock(bx, by, bz, id, true),
      this.activeLevers,
      this.openDoors,
    );
    this.poweredBlocks = res.poweredCoords;
    return res.detonatedTnt;
  }

  detonateTnt(cx: number, cy: number, cz: number, radius = 3): void {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dz = -radius; dz <= radius; dz++) {
          if (dx * dx + dy * dy + dz * dz <= radius * radius + 1) {
            const b = this.getBlock(cx + dx, cy + dy, cz + dz);
            if (b !== BlockId.BEDROCK && b !== BlockId.AIR) {
              this.setBlock(cx + dx, cy + dy, cz + dz, BlockId.AIR, true);
            }
          }
        }
      }
    }
  }

  voxelRaycast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDistance = 6.5,
  ): VoxelRaycastHit {
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) {
      return { hit: false, x: 0, y: 0, z: 0, normalX: 0, normalY: 0, normalZ: 0, blockId: BlockId.AIR, distance: 0 };
    }
    const ndx = dx / len;
    const ndy = dy / len;
    const ndz = dz / len;

    let x = Math.floor(ox);
    let y = Math.floor(oy);
    let z = Math.floor(oz);

    const stepX = ndx >= 0 ? 1 : -1;
    const stepY = ndy >= 0 ? 1 : -1;
    const stepZ = ndz >= 0 ? 1 : -1;

    const tDeltaX = Math.abs(ndx) > 1e-6 ? Math.abs(1 / ndx) : 1e9;
    const tDeltaY = Math.abs(ndy) > 1e-6 ? Math.abs(1 / ndy) : 1e9;
    const tDeltaZ = Math.abs(ndz) > 1e-6 ? Math.abs(1 / ndz) : 1e9;

    let tMaxX = ndx > 0 ? (x + 1 - ox) * tDeltaX : ndx < 0 ? (ox - x) * tDeltaX : 1e9;
    let tMaxY = ndy > 0 ? (y + 1 - oy) * tDeltaY : ndy < 0 ? (oy - y) * tDeltaY : 1e9;
    let tMaxZ = ndz > 0 ? (z + 1 - oz) * tDeltaZ : ndz < 0 ? (oz - z) * tDeltaZ : 1e9;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let dist = 0;

    for (let i = 0; i < 64; i++) {
      const b = this.getBlock(x, y, z);
      if (b !== BlockId.AIR && b !== BlockId.WATER && b !== BlockId.LAVA && dist > 0.05) {
        return { hit: true, x, y, z, normalX: nx, normalY: ny, normalZ: nz, blockId: b, distance: dist };
      }

      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          x += stepX;
          tMaxX += tDeltaX;
          nx = -stepX;
          ny = 0;
          nz = 0;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          y += stepY;
          tMaxY += tDeltaY;
          nx = 0;
          ny = -stepY;
          nz = 0;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      }

      if (dist > maxDistance) break;
    }

    return { hit: false, x: 0, y: 0, z: 0, normalX: 0, normalY: 0, normalZ: 0, blockId: BlockId.AIR, distance: maxDistance };
  }

  placeStructure(
    type: AIStructureSpec['type'] | 'redstone_gate',
    cx: number,
    baseY: number,
    cz: number,
    materialKey = 'cobblestone',
    accentKey = 'oak_planks',
    recordEdit = true,
  ): void {
    const mat = getBlockByKey(materialKey);
    const acc = getBlockByKey(accentKey);
    const set = (x: number, y: number, z: number, id: BlockId) => this.setBlock(x, y, z, id, recordEdit);
    const fillFoundation = (minDx: number, maxDx: number, minDz: number, maxDz: number, fillId: BlockId) => {
      for (let dx = minDx; dx <= maxDx; dx++) {
        for (let dz = minDz; dz <= maxDz; dz++) {
          for (let fy = baseY - 1; fy >= Math.max(2, baseY - 8); fy--) {
            const existing = this.getBlock(cx + dx, fy, cz + dz);
            if (isSolidBlock(existing)) break;
            set(cx + dx, fy, cz + dz, fillId);
          }
        }
      }
    };

    if (type === 'tower') {
      fillFoundation(-2, 2, -2, 2, mat);
      const r = 2;
      for (let dy = 0; dy <= 9; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            const isEdge = Math.abs(dx) === r || Math.abs(dz) === r;
            if (dy === 9) {
              if ((dx + dz) % 2 === 0 && isEdge) set(cx + dx, baseY + dy, cz + dz, mat);
              continue;
            }
            if (isEdge) {
              if (dy === 1 && dx === 0 && dz === r) {
                set(cx + dx, baseY + dy, cz + dz, BlockId.OAK_DOOR);
              } else if (dy === 4 && (dx === 0 || dz === 0)) {
                set(cx + dx, baseY + dy, cz + dz, BlockId.GLASS);
              } else {
                set(cx + dx, baseY + dy, cz + dz, dy % 3 === 0 ? acc : mat);
              }
            } else {
              set(cx + dx, baseY + dy, cz + dz, dy === 0 || dy === 8 ? acc : BlockId.AIR);
            }
          }
        }
      }
      set(cx, baseY + 9, cz, BlockId.GLOWSTONE);
    } else if (type === 'cabin') {
      fillFoundation(-3, 3, -3, 3, mat);
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          set(cx + dx, baseY, cz + dz, mat);
          for (let dy = 1; dy <= 3; dy++) {
            const edge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
            if (edge) {
              if (dy === 1 && dx === 0 && dz === 3) set(cx + dx, baseY + dy, cz + dz, BlockId.OAK_DOOR);
              else if (dy === 2 && (Math.abs(dx) === 1 || Math.abs(dz) === 1)) set(cx + dx, baseY + dy, cz + dz, BlockId.GLASS);
              else set(cx + dx, baseY + dy, cz + dz, acc);
            } else {
              set(cx + dx, baseY + dy, cz + dz, BlockId.AIR);
            }
          }
          set(cx + dx, baseY + 4, cz + dz, mat);
        }
      }
      set(cx, baseY + 1, cz, BlockId.CHEST);
      set(cx - 1, baseY + 1, cz, BlockId.CRAFTING_TABLE);
      set(cx + 1, baseY + 2, cz, BlockId.TORCH);
    } else if (type === 'pyramid') {
      fillFoundation(-5, 5, -5, 5, mat);
      const size = 5;
      for (let dy = 0; dy <= size; dy++) {
        const r = size - dy;
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            set(cx + dx, baseY + dy, cz + dz, dy === size ? BlockId.GLOWSTONE : mat);
          }
        }
      }
    } else if (type === 'bridge') {
      for (let dz = -5; dz <= 5; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          set(cx + dx, baseY + 1, cz + dz, acc);
          if (Math.abs(dx) === 1 && Math.abs(dz) % 2 === 0) {
            set(cx + dx, baseY + 2, cz + dz, mat);
          }
        }
      }
    } else if (type === 'arch' || type === 'redstone_gate') {
      fillFoundation(-2, 2, -1, 1, mat);
      for (let dy = 1; dy <= 4; dy++) {
        set(cx - 2, baseY + dy, cz, mat);
        set(cx + 2, baseY + dy, cz, mat);
      }
      for (let dx = -2; dx <= 2; dx++) {
        set(cx + dx, baseY + 5, cz, mat);
      }
      set(cx, baseY + 5, cz, BlockId.REDSTONE_LAMP_OFF);
      set(cx - 1, baseY + 1, cz + 1, BlockId.LEVER);
      set(cx, baseY + 1, cz + 1, BlockId.REDSTONE_WIRE);
      set(cx, baseY + 1, cz, BlockId.OAK_DOOR);
    } else if (type === 'fortress') {
      fillFoundation(-4, 4, -4, 4, mat);
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          const wall = Math.abs(dx) === 4 || Math.abs(dz) === 4;
          set(cx + dx, baseY, cz + dz, mat);
          if (wall) {
            for (let dy = 1; dy <= 5; dy++) {
              if (dy === 5 && (dx + dz) % 2 !== 0) continue;
              if (dx === 0 && dz === 4 && dy <= 2) continue;
              set(cx + dx, baseY + dy, cz + dz, mat);
            }
          }
        }
      }
      set(cx, baseY + 1, cz, BlockId.TORCH);
    } else if (type === 'lamp_post') {
      for (let dy = 1; dy <= 4; dy++) set(cx, baseY + dy, cz, mat);
      set(cx, baseY + 5, cz, BlockId.GLOWSTONE);
    } else {
      // platform
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          set(cx + dx, baseY + 1, cz + dz, mat);
        }
      }
    }
  }

  applyTerrainBrush(
    cx: number,
    cz: number,
    radius: number,
    action: 'raise' | 'lower' | 'flatten' | 'paint',
    paintBlock: BlockId = BlockId.GRASS,
  ): void {
    const centerSurface = this.findTopSolidY(cx, cz);
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        if (dx * dx + dz * dz > radius * radius + 0.5) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const topY = this.findTopSolidY(wx, wz);
        if (action === 'raise') {
          const topBlock = this.getBlock(wx, topY, wz);
          this.setBlock(wx, topY + 1, wz, topBlock === BlockId.AIR ? paintBlock : topBlock, true);
        } else if (action === 'lower') {
          if (topY > 2) this.setBlock(wx, topY, wz, BlockId.AIR, true);
        } else if (action === 'flatten') {
          if (topY < centerSurface) {
            for (let y = topY + 1; y <= centerSurface; y++) {
              this.setBlock(wx, y, wz, y === centerSurface ? paintBlock : BlockId.DIRT, true);
            }
          } else if (topY > centerSurface) {
            for (let y = centerSurface + 1; y <= topY; y++) {
              this.setBlock(wx, y, wz, BlockId.AIR, true);
            }
          }
        } else if (action === 'paint') {
          this.setBlock(wx, topY, wz, paintBlock, true);
        }
      }
    }
  }

  findTopSolidY(wx: number, wz: number): number {
    for (let y = CHUNK_HEIGHT - 1; y >= 1; y--) {
      const b = this.getBlock(wx, y, wz);
      if (isSolidBlock(b)) return y;
    }
    return SEA_LEVEL;
  }

  exportSceneSnapshot(centerX: number, centerZ: number, radius = 12): {
    engine: string;
    seed: string;
    terrainPreset: TerrainPreset;
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
    voxels: Array<{ x: number; y: number; z: number; id: number }>;
  } {
    const voxels: Array<{ x: number; y: number; z: number; id: number }> = [];
    const ix = Math.round(centerX);
    const iz = Math.round(centerZ);
    for (let x = ix - radius; x <= ix + radius; x++) {
      for (let z = iz - radius; z <= iz + radius; z++) {
        for (let y = 1; y < CHUNK_HEIGHT; y++) {
          const b = this.getBlock(x, y, z);
          if (b === BlockId.AIR) continue;
          // Export surface/exposed voxels only for compact scene interchange
          const exposed =
            this.getBlock(x + 1, y, z) === BlockId.AIR ||
            this.getBlock(x - 1, y, z) === BlockId.AIR ||
            this.getBlock(x, y + 1, z) === BlockId.AIR ||
            this.getBlock(x, y - 1, z) === BlockId.AIR ||
            this.getBlock(x, y, z + 1) === BlockId.AIR ||
            this.getBlock(x, y, z - 1) === BlockId.AIR;
          if (exposed) {
            voxels.push({ x, y, z, id: b });
          }
        }
      }
    }
    return {
      engine: 'DELTA?!BOOM! GAME ENGINE',
      seed: this.seed,
      terrainPreset: this.terrainPreset,
      bounds: { minX: ix - radius, maxX: ix + radius, minZ: iz - radius, maxZ: iz + radius },
      voxels,
    };
  }
}
