import { BlockId } from './types';

export function coordKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

const DIRS: [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

export interface RedstoneEvalResult {
  poweredCoords: Set<string>;
  toggledDoors: string[];
  detonatedTnt: [number, number, number][];
}

export function evaluateRedstoneAround(
  centerX: number,
  centerY: number,
  centerZ: number,
  getBlock: (x: number, y: number, z: number) => BlockId,
  setBlock: (x: number, y: number, z: number, id: BlockId) => void,
  activeLevers: Set<string>,
  openDoors: Set<string>,
  radius = 18,
): RedstoneEvalResult {
  const powered = new Set<string>();
  const queue: { x: number; y: number; z: number; power: number }[] = [];

  // Scan local neighborhood for active power sources (REDSTONE_TORCH or active LEVER)
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -6; dy <= 6; dy++) {
      for (let dz = -radius; dz <= radius; dz++) {
        const x = centerX + dx;
        const y = centerY + dy;
        const z = centerZ + dz;
        const b = getBlock(x, y, z);
        const key = coordKey(x, y, z);
        if (b === BlockId.REDSTONE_TORCH || (b === BlockId.LEVER && activeLevers.has(key))) {
          powered.add(key);
          queue.push({ x, y, z, power: 15 });
        }
      }
    }
  }

  // BFS power propagation through REDSTONE_WIRE (and direct neighbor activation)
  const visitedPower = new Map<string, number>();
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.power <= 0) continue;

    for (const [ox, oy, oz] of DIRS) {
      const nx = cur.x + ox;
      const ny = cur.y + oy;
      const nz = cur.z + oz;
      const nKey = coordKey(nx, ny, nz);
      const nb = getBlock(nx, ny, nz);

      if (nb === BlockId.REDSTONE_WIRE) {
        const nextPower = cur.power - 1;
        const prev = visitedPower.get(nKey) ?? -1;
        if (nextPower > prev) {
          visitedPower.set(nKey, nextPower);
          powered.add(nKey);
          queue.push({ x: nx, y: ny, z: nz, power: nextPower });
        }
      } else if (
        nb === BlockId.REDSTONE_LAMP_OFF ||
        nb === BlockId.REDSTONE_LAMP_ON ||
        nb === BlockId.OAK_DOOR ||
        nb === BlockId.PISTON_BLOCK ||
        nb === BlockId.TNT
      ) {
        powered.add(nKey);
      }
    }
  }

  const toggledDoors: string[] = [];
  const detonatedTnt: [number, number, number][] = [];

  // Apply output block states within radius
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -6; dy <= 6; dy++) {
      for (let dz = -radius; dz <= radius; dz++) {
        const x = centerX + dx;
        const y = centerY + dy;
        const z = centerZ + dz;
        const key = coordKey(x, y, z);
        const b = getBlock(x, y, z);
        const isPow = powered.has(key);

        if (b === BlockId.REDSTONE_LAMP_OFF && isPow) {
          setBlock(x, y, z, BlockId.REDSTONE_LAMP_ON);
        } else if (b === BlockId.REDSTONE_LAMP_ON && !isPow) {
          setBlock(x, y, z, BlockId.REDSTONE_LAMP_OFF);
        } else if (b === BlockId.OAK_DOOR) {
          const wasOpen = openDoors.has(key);
          if (isPow && !wasOpen) {
            openDoors.add(key);
            toggledDoors.push(key);
          } else if (!isPow && wasOpen) {
            openDoors.delete(key);
            toggledDoors.push(key);
          }
        } else if (b === BlockId.PISTON_BLOCK && isPow) {
          // Push block above piston up by 1 if air above it
          const above = getBlock(x, y + 1, z);
          const above2 = getBlock(x, y + 2, z);
          if (above !== BlockId.AIR && above !== BlockId.BEDROCK && above2 === BlockId.AIR) {
            setBlock(x, y + 2, z, above);
            setBlock(x, y + 1, z, BlockId.AIR);
          }
        } else if (b === BlockId.TNT && isPow) {
          detonatedTnt.push([x, y, z]);
        }
      }
    }
  }

  return {
    poweredCoords: powered,
    toggledDoors,
    detonatedTnt,
  };
}
