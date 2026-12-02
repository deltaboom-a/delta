import * as THREE from 'three';
import { BLOCK_DEFS } from '../game/blocks';
import { BlockId } from '../game/types';

export const ATLAS_COLS = 16;
export const ATLAS_ROWS = 16;
export const TILE_PX = 16;

export interface BlockTileIndices {
  top: number;
  side: number;
  bottom: number;
}

// Each block uses up to 3 tiles (top, side, bottom) in a 16x16 grid (256 tiles)
export function getBlockTileIndices(id: BlockId): BlockTileIndices {
  switch (id) {
    case BlockId.GRASS:
      return { top: 1, side: 2, bottom: 3 };
    case BlockId.DIRT:
      return { top: 3, side: 3, bottom: 3 };
    case BlockId.STONE:
      return { top: 4, side: 4, bottom: 4 };
    case BlockId.OAK_LOG:
      return { top: 5, side: 6, bottom: 5 };
    case BlockId.OAK_LEAVES:
      return { top: 7, side: 7, bottom: 7 };
    case BlockId.SAND:
      return { top: 8, side: 8, bottom: 8 };
    case BlockId.WATER:
      return { top: 9, side: 9, bottom: 9 };
    case BlockId.LAVA:
      return { top: 10, side: 10, bottom: 10 };
    case BlockId.SNOW:
      return { top: 11, side: 11, bottom: 11 };
    case BlockId.ICE:
      return { top: 12, side: 12, bottom: 12 };
    case BlockId.COAL_ORE:
      return { top: 13, side: 13, bottom: 13 };
    case BlockId.IRON_ORE:
      return { top: 14, side: 14, bottom: 14 };
    case BlockId.GOLD_ORE:
      return { top: 15, side: 15, bottom: 15 };
    case BlockId.DIAMOND_ORE:
      return { top: 16, side: 16, bottom: 16 };
    case BlockId.OAK_PLANKS:
      return { top: 17, side: 17, bottom: 17 };
    case BlockId.COBBLESTONE:
      return { top: 18, side: 18, bottom: 18 };
    case BlockId.GLASS:
      return { top: 19, side: 19, bottom: 19 };
    case BlockId.TORCH:
      return { top: 20, side: 20, bottom: 20 };
    case BlockId.CRAFTING_TABLE:
      return { top: 21, side: 22, bottom: 17 };
    case BlockId.CHEST:
      return { top: 23, side: 24, bottom: 23 };
    case BlockId.OAK_DOOR:
      return { top: 25, side: 25, bottom: 25 };
    case BlockId.REDSTONE_WIRE:
      return { top: 26, side: 26, bottom: 26 };
    case BlockId.REDSTONE_TORCH:
      return { top: 27, side: 27, bottom: 27 };
    case BlockId.REDSTONE_LAMP_OFF:
      return { top: 28, side: 28, bottom: 28 };
    case BlockId.REDSTONE_LAMP_ON:
      return { top: 29, side: 29, bottom: 29 };
    case BlockId.PISTON_BLOCK:
      return { top: 17, side: 30, bottom: 18 };
    case BlockId.LEVER:
      return { top: 31, side: 31, bottom: 31 };
    case BlockId.BRICK:
      return { top: 32, side: 32, bottom: 32 };
    case BlockId.OBSIDIAN:
      return { top: 33, side: 33, bottom: 33 };
    case BlockId.BEDROCK:
      return { top: 34, side: 34, bottom: 34 };
    case BlockId.CACTUS:
      return { top: 35, side: 36, bottom: 35 };
    case BlockId.PINE_LOG:
      return { top: 37, side: 38, bottom: 37 };
    case BlockId.PINE_LEAVES:
      return { top: 39, side: 39, bottom: 39 };
    case BlockId.GLOWSTONE:
      return { top: 40, side: 40, bottom: 40 };
    case BlockId.TNT:
      return { top: 41, side: 42, bottom: 41 };
    default:
      return { top: 4, side: 4, bottom: 4 };
  }
}

function tileCoord(tileIndex: number): { tx: number; ty: number } {
  return {
    tx: (tileIndex % ATLAS_COLS) * TILE_PX,
    ty: Math.floor(tileIndex / ATLAS_COLS) * TILE_PX,
  };
}

function hashPx(x: number, y: number, salt: number): number {
  let n = (x * 374761393 + y * 668265263 + salt * 1442695041) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

function fillPixelNoise(
  ctx: CanvasRenderingContext2D,
  tileIndex: number,
  baseHex: string,
  darkHex: string,
  lightHex: string,
  salt: number,
) {
  const { tx, ty } = tileCoord(tileIndex);
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const r = hashPx(x, y, salt);
      ctx.fillStyle = r < 0.2 ? darkHex : r > 0.8 ? lightHex : baseHex;
      ctx.fillRect(tx + x, ty + y, 1, 1);
    }
  }
}

function drawTileOre(
  ctx: CanvasRenderingContext2D,
  tileIndex: number,
  oreHex: string,
  highlightHex: string,
  salt: number,
) {
  fillPixelNoise(ctx, tileIndex, '#747a81', '#5c6269', '#8b9199', salt);
  const { tx, ty } = tileCoord(tileIndex);
  const flecks = [
    [3, 3], [4, 3], [4, 4],
    [10, 4], [11, 4], [11, 5],
    [5, 10], [6, 10], [6, 11],
    [11, 11], [12, 11], [12, 12],
    [2, 7], [8, 7],
  ];
  for (let i = 0; i < flecks.length; i++) {
    const [fx, fy] = flecks[i];
    ctx.fillStyle = i % 3 === 0 ? highlightHex : oreHex;
    ctx.fillRect(tx + fx, ty + fy, 1, 1);
  }
}

export function buildVoxelAtlasCanvas(theme = 'classic'): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * TILE_PX;
  canvas.height = ATLAS_ROWS * TILE_PX;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const isVivid = theme === 'vivid' || theme === 'pack_vivid_arcade';
  const isNordic = theme === 'nordic' || theme === 'pack_nordic_slate';

  const grassBase = isVivid ? '#47b84b' : isNordic ? '#4a8c66' : '#5aa643';
  const grassDark = isVivid ? '#2f9434' : isNordic ? '#34694a' : '#41802f';
  const grassLight = isVivid ? '#73d66b' : isNordic ? '#65ad82' : '#73bf56';

  const stoneBase = isNordic ? '#5f6b7a' : '#767c84';
  const stoneDark = isNordic ? '#495361' : '#5b6169';
  const stoneLight = isNordic ? '#768394' : '#8e949c';

  // 1: Grass top
  fillPixelNoise(ctx, 1, grassBase, grassDark, grassLight, 1);

  // 2: Grass side (dirt + grass overhang)
  fillPixelNoise(ctx, 2, '#7b5536', '#5e3f25', '#916744', 2);
  {
    const { tx, ty } = tileCoord(2);
    for (let x = 0; x < TILE_PX; x++) {
      const drop = 3 + Math.floor(hashPx(x, 0, 22) * 3);
      for (let y = 0; y < drop; y++) {
        ctx.fillStyle = y === drop - 1 ? grassDark : hashPx(x, y, 23) > 0.5 ? grassBase : grassLight;
        ctx.fillRect(tx + x, ty + y, 1, 1);
      }
    }
  }

  // 3: Dirt
  fillPixelNoise(ctx, 3, '#7b5536', '#5e3f25', '#916744', 3);

  // 4: Stone
  fillPixelNoise(ctx, 4, stoneBase, stoneDark, stoneLight, 4);

  // 5: Oak log top (rings)
  fillPixelNoise(ctx, 5, '#b58d58', '#9c7544', '#c9a16b', 5);
  {
    const { tx, ty } = tileCoord(5);
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx + 0.5, ty + 0.5, 15, 15);
    ctx.strokeRect(tx + 3.5, ty + 3.5, 9, 9);
  }

  // 6: Oak log side (bark)
  {
    const { tx, ty } = tileCoord(6);
    for (let x = 0; x < TILE_PX; x++) {
      const col = x % 3 === 0 ? '#4d331c' : x % 2 === 0 ? '#6b4a2b' : '#7a5634';
      ctx.fillStyle = col;
      ctx.fillRect(tx + x, ty, 1, TILE_PX);
      for (let y = 0; y < TILE_PX; y++) {
        if (hashPx(x, y, 6) > 0.85) {
          ctx.fillStyle = '#3b2513';
          ctx.fillRect(tx + x, ty + y, 1, 1);
        }
      }
    }
  }

  // 7: Oak leaves
  fillPixelNoise(ctx, 7, grassBase, '#265c21', grassLight, 7);

  // 8: Sand
  fillPixelNoise(ctx, 8, isVivid ? '#ebd18a' : '#e2cb8b', '#cbb16e', '#f2dfaa', 8);

  // 9: Water
  fillPixelNoise(ctx, 9, '#2e7fd9', '#2366b5', '#5ea6f2', 9);

  // 10: Lava
  fillPixelNoise(ctx, 10, '#f25c16', '#b82e08', '#ffcf40', 10);

  // 11: Snow
  fillPixelNoise(ctx, 11, '#f2f7fc', '#d9e5f0', '#ffffff', 11);

  // 12: Ice
  fillPixelNoise(ctx, 12, '#8cd3f7', '#68b4de', '#d4f2ff', 12);

  // 13-16: Ores
  drawTileOre(ctx, 13, '#1e2229', '#383e47', 13); // Coal
  drawTileOre(ctx, 14, '#d9a47e', '#f5ccb0', 14); // Iron
  drawTileOre(ctx, 15, '#f5c736', '#ffea80', 15); // Gold
  drawTileOre(ctx, 16, '#38e2de', '#a6fffd', 16); // Diamond

  // 17: Oak planks
  {
    const { tx, ty } = tileCoord(17);
    fillPixelNoise(ctx, 17, '#c4965a', '#ab7d43', '#d4a66a', 17);
    ctx.fillStyle = '#785225';
    for (let y = 0; y < TILE_PX; y += 4) {
      ctx.fillRect(tx, ty + y, TILE_PX, 1);
    }
    ctx.fillRect(tx + 7, ty, 1, 4);
    ctx.fillRect(tx + 12, ty + 4, 1, 4);
    ctx.fillRect(tx + 4, ty + 8, 1, 4);
    ctx.fillRect(tx + 10, ty + 12, 1, 4);
  }

  // 18: Cobblestone
  {
    const { tx, ty } = tileCoord(18);
    fillPixelNoise(ctx, 18, stoneBase, '#484d54', stoneLight, 18);
    ctx.fillStyle = '#3c4047';
    ctx.fillRect(tx, ty + 5, 16, 1);
    ctx.fillRect(tx, ty + 11, 16, 1);
    ctx.fillRect(tx + 6, ty, 1, 5);
    ctx.fillRect(tx + 11, ty + 6, 1, 5);
    ctx.fillRect(tx + 4, ty + 12, 1, 4);
  }

  // 19: Glass (transparent center + crisp border + diagonal gleam)
  {
    const { tx, ty } = tileCoord(19);
    ctx.clearRect(tx, ty, TILE_PX, TILE_PX);
    ctx.fillStyle = 'rgba(189, 232, 245, 0.28)';
    ctx.fillRect(tx, ty, TILE_PX, TILE_PX);
    ctx.fillStyle = '#d6f4ff';
    ctx.fillRect(tx, ty, 16, 1);
    ctx.fillRect(tx, ty + 15, 16, 1);
    ctx.fillRect(tx, ty, 1, 16);
    ctx.fillRect(tx + 15, ty, 1, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tx + 3, ty + 3, 2, 2);
    ctx.fillRect(tx + 5, ty + 5, 1, 1);
    ctx.fillRect(tx + 11, ty + 10, 2, 2);
  }

  // 20: Torch
  {
    const { tx, ty } = tileCoord(20);
    fillPixelNoise(ctx, 20, '#8f6234', '#6b4722', '#b07b46', 20);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(tx + 4, ty + 2, 8, 5);
    ctx.fillStyle = '#ff7b1c';
    ctx.fillRect(tx + 6, ty + 4, 4, 3);
  }

  // 21: Workbench top
  {
    const { tx, ty } = tileCoord(21);
    fillPixelNoise(ctx, 21, '#c99352', '#a87539', '#deb076', 21);
    ctx.fillStyle = '#473019';
    ctx.fillRect(tx, ty, 16, 1);
    ctx.fillRect(tx, ty + 15, 16, 1);
    ctx.fillRect(tx, ty, 1, 16);
    ctx.fillRect(tx + 15, ty, 1, 16);
    ctx.fillRect(tx + 5, ty + 1, 1, 14);
    ctx.fillRect(tx + 10, ty + 1, 1, 14);
    ctx.fillRect(tx + 1, ty + 5, 14, 1);
    ctx.fillRect(tx + 1, ty + 10, 14, 1);
  }

  // 22: Workbench side
  {
    const { tx, ty } = tileCoord(22);
    fillPixelNoise(ctx, 22, '#9c6a38', '#784e25', '#b8834d', 22);
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(tx + 3, ty + 4, 3, 7);
    ctx.fillRect(tx + 9, ty + 4, 4, 2);
    ctx.fillStyle = '#473019';
    ctx.fillRect(tx + 10, ty + 6, 2, 6);
  }

  // 23: Chest top
  fillPixelNoise(ctx, 23, '#ad7a3e', '#875c2b', '#c99655', 23);
  {
    const { tx, ty } = tileCoord(23);
    ctx.fillStyle = '#382510';
    ctx.strokeStyle = '#382510';
    ctx.fillRect(tx, ty, 16, 1);
    ctx.fillRect(tx, ty + 15, 16, 1);
    ctx.fillRect(tx, ty, 1, 16);
    ctx.fillRect(tx + 15, ty, 1, 16);
  }

  // 24: Chest front/side (golden clasp)
  {
    const { tx, ty } = tileCoord(24);
    fillPixelNoise(ctx, 24, '#996a33', '#784f21', '#b88244', 24);
    ctx.fillStyle = '#2e1e0c';
    ctx.fillRect(tx, ty + 5, 16, 1);
    ctx.fillStyle = '#f2c144';
    ctx.fillRect(tx + 6, ty + 4, 4, 4);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(tx + 7, ty + 6, 2, 1);
  }

  // 25: Oak door
  {
    const { tx, ty } = tileCoord(25);
    fillPixelNoise(ctx, 25, '#966532', '#734b21', '#b37e46', 25);
    ctx.fillStyle = '#4f3214';
    ctx.fillRect(tx + 2, ty + 2, 5, 5);
    ctx.fillRect(tx + 9, ty + 2, 5, 5);
    ctx.fillStyle = '#f2c144';
    ctx.fillRect(tx + 12, ty + 8, 2, 2);
  }

  // 26: Redstone wire
  {
    const { tx, ty } = tileCoord(26);
    fillPixelNoise(ctx, 26, '#8c121e', '#590810', '#ff475a', 26);
    ctx.fillStyle = '#ff6b7a';
    ctx.fillRect(tx + 6, ty, 4, 16);
    ctx.fillRect(tx, ty + 6, 16, 4);
  }

  // 27: Redstone torch
  {
    const { tx, ty } = tileCoord(27);
    fillPixelNoise(ctx, 27, '#754e2b', '#52341a', '#94673d', 27);
    ctx.fillStyle = '#ff293e';
    ctx.fillRect(tx + 4, ty + 2, 8, 6);
    ctx.fillStyle = '#ff99a3';
    ctx.fillRect(tx + 6, ty + 4, 4, 2);
  }

  // 28: Signal Lamp Off
  {
    const { tx, ty } = tileCoord(28);
    fillPixelNoise(ctx, 28, '#543c29', '#382517', '#73563e', 28);
    ctx.fillStyle = '#26180d';
    ctx.fillRect(tx, ty, 16, 1);
    ctx.fillRect(tx, ty + 15, 16, 1);
    ctx.fillRect(tx, ty, 1, 16);
    ctx.fillRect(tx + 15, ty, 1, 16);
    ctx.fillRect(tx + 7, ty, 2, 16);
    ctx.fillRect(tx, ty + 7, 16, 2);
  }

  // 29: Signal Lamp On
  {
    const { tx, ty } = tileCoord(29);
    fillPixelNoise(ctx, 29, '#ffcf54', '#e89d23', '#fff5ba', 29);
    ctx.fillStyle = '#996015';
    ctx.fillRect(tx, ty, 16, 1);
    ctx.fillRect(tx, ty + 15, 16, 1);
    ctx.fillRect(tx, ty, 1, 16);
    ctx.fillRect(tx + 15, ty, 1, 16);
  }

  // 30: Piston side
  {
    const { tx, ty } = tileCoord(30);
    fillPixelNoise(ctx, 30, '#6c727a', '#52575e', '#858c96', 30);
    ctx.fillStyle = '#c79758';
    ctx.fillRect(tx, ty, 16, 4);
    ctx.fillStyle = '#e04242';
    ctx.fillRect(tx + 6, ty + 8, 4, 4);
  }

  // 31: Lever
  {
    const { tx, ty } = tileCoord(31);
    fillPixelNoise(ctx, 31, '#686e75', '#4b5057', '#868d96', 31);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(tx + 6, ty + 3, 4, 8);
  }

  // 32: Brick
  {
    const { tx, ty } = tileCoord(32);
    fillPixelNoise(ctx, 32, '#9c4634', '#7d3324', '#b85a46', 32);
    ctx.fillStyle = '#cfc5bd';
    for (let y = 0; y < 16; y += 4) ctx.fillRect(tx, ty + y, 16, 1);
    ctx.fillRect(tx + 4, ty, 1, 4);
    ctx.fillRect(tx + 12, ty + 4, 1, 4);
    ctx.fillRect(tx + 6, ty + 8, 1, 4);
    ctx.fillRect(tx + 13, ty + 12, 1, 4);
  }

  // 33: Obsidian
  fillPixelNoise(ctx, 33, '#1f162e', '#120b1c', '#4b2d73', 33);

  // 34: Bedrock
  fillPixelNoise(ctx, 34, '#292d33', '#15171c', '#4a5059', 34);

  // 35 & 36: Cactus
  fillPixelNoise(ctx, 35, '#569c46', '#3d7830', '#70ba5f', 35);
  {
    const { tx, ty } = tileCoord(36);
    fillPixelNoise(ctx, 36, '#458737', '#2f6324', '#5ba64b', 36);
    ctx.fillStyle = '#1b3b14';
    for (let y = 2; y < 15; y += 4) {
      ctx.fillRect(tx + 3, ty + y, 1, 1);
      ctx.fillRect(tx + 12, ty + y + 1, 1, 1);
    }
  }

  // 37 & 38: Pine log
  fillPixelNoise(ctx, 37, '#8c6642', '#6b4b2e', '#a67d56', 37);
  fillPixelNoise(ctx, 38, '#47301d', '#2e1d10', '#5e422b', 38);

  // 39: Pine leaves
  fillPixelNoise(ctx, 39, '#214f36', '#143322', '#2f6b4b', 39);

  // 40: Glowstone
  fillPixelNoise(ctx, 40, '#f5c249', '#cc8d1f', '#fff3b8', 40);

  // 41 & 42: TNT (Boom Charge)
  fillPixelNoise(ctx, 41, '#b53428', '#852219', '#d9483b', 41);
  {
    const { tx, ty } = tileCoord(42);
    fillPixelNoise(ctx, 42, '#d64538', '#ad2f24', '#ed5e51', 42);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(tx, ty + 5, 16, 6);
    ctx.fillStyle = '#111827';
    // Pixel "BOOM" stripes
    ctx.fillRect(tx + 2, ty + 7, 2, 2);
    ctx.fillRect(tx + 6, ty + 7, 3, 2);
    ctx.fillRect(tx + 11, ty + 7, 3, 2);
  }

  return canvas;
}

export function createVoxelAtlasTexture(renderer: THREE.WebGLRenderer, theme = 'classic'): THREE.CanvasTexture {
  const canvas = buildVoxelAtlasCanvas(theme);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

const iconCache = new Map<string, string>();

export function getBlockPreviewColor(id: BlockId): string {
  return BLOCK_DEFS[id]?.topColor ?? '#7d838a';
}

export function getBlockIconDataUrl(id: BlockId, theme = 'classic'): string {
  const cacheKey = `${theme}:${id}`;
  const cached = iconCache.get(cacheKey);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const atlas = buildVoxelAtlasCanvas(theme);
  const tiles = getBlockTileIndices(id);
  const { tx, ty } = tileCoord(tiles.side);

  const out = document.createElement('canvas');
  out.width = 32;
  out.height = 32;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(atlas, tx, ty, TILE_PX, TILE_PX, 0, 0, 32, 32);

  // Add subtle top edge highlight
  const topTile = tileCoord(tiles.top);
  ctx.drawImage(atlas, topTile.tx, topTile.ty, TILE_PX, 5, 0, 0, 32, 8);

  const url = out.toDataURL();
  iconCache.set(cacheKey, url);
  return url;
}
