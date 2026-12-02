import { isLiquidBlock, isSolidBlock } from './blocks';
import { BlockId, GameMode } from './types';

export interface PlayerPhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  onGround: boolean;
  inWater: boolean;
  inLava: boolean;
  crouching: boolean;
  flying: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  fallPeakY: number;
}

export interface PhysicsStepInput {
  moveX: number; // -1..1 (strafe right +)
  moveZ: number; // -1..1 (forward +)
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  crouchHeld: boolean;
  mode: GameMode;
  gravity: number;
  jumpForce: number;
  walkSpeed: number;
  dt: number;
  getBlock: (x: number, y: number, z: number) => BlockId;
  openDoors?: Set<string>;
}

export interface PhysicsStepResult {
  fallDamage: number;
  lavaDamage: number;
  jumped: boolean;
  landed: boolean;
}

const PLAYER_RADIUS = 0.3;
const STAND_HEIGHT = 1.75;
const CROUCH_HEIGHT = 1.38;

function isBlockBlocking(
  x: number,
  y: number,
  z: number,
  getBlock: (x: number, y: number, z: number) => BlockId,
  openDoors?: Set<string>,
): boolean {
  const b = getBlock(x, y, z);
  if (!isSolidBlock(b)) return false;
  if (b === BlockId.OAK_DOOR && openDoors?.has(`${x},${y},${z}`)) return false;
  return true;
}

export function collidesAt(
  px: number,
  py: number,
  pz: number,
  height: number,
  getBlock: (x: number, y: number, z: number) => BlockId,
  openDoors?: Set<string>,
): boolean {
  const minX = Math.floor(px - PLAYER_RADIUS);
  const maxX = Math.floor(px + PLAYER_RADIUS);
  const minY = Math.floor(py + 0.01);
  const maxY = Math.floor(py + height - 0.01);
  const minZ = Math.floor(pz - PLAYER_RADIUS);
  const maxZ = Math.floor(pz + PLAYER_RADIUS);

  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        if (isBlockBlocking(x, y, z, getBlock, openDoors)) return true;
      }
    }
  }
  return false;
}

export function stepPlayerPhysics(state: PlayerPhysicsState, input: PhysicsStepInput): PhysicsStepResult {
  const dt = Math.min(input.dt, 0.05);
  const isSpectator = input.mode === 'spectator';
  const canFly = input.mode === 'creative' || isSpectator;
  if (!canFly) state.flying = false;

  const height = input.crouchHeld ? CROUCH_HEIGHT : STAND_HEIGHT;
  state.crouching = input.crouchHeld;

  const feetBlock = input.getBlock(Math.floor(state.x), Math.floor(state.y + 0.2), Math.floor(state.z));
  const waistBlock = input.getBlock(Math.floor(state.x), Math.floor(state.y + 0.9), Math.floor(state.z));
  state.inWater = feetBlock === BlockId.WATER || waistBlock === BlockId.WATER;
  state.inLava = feetBlock === BlockId.LAVA || waistBlock === BlockId.LAVA;

  // Direction vectors from yaw (yaw=0 looks along -Z)
  const sinYaw = Math.sin(state.yaw);
  const cosYaw = Math.cos(state.yaw);
  // Forward vector: (-sinYaw, -cosYaw), Right vector: (cosYaw, -sinYaw)
  let wishX = -sinYaw * input.moveZ + cosYaw * input.moveX;
  let wishZ = -cosYaw * input.moveZ - sinYaw * input.moveX;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  let speed = input.walkSpeed;
  if (state.crouching && !state.flying) speed *= 0.52;
  if (state.inWater && !state.flying) speed *= 0.65;
  if (state.flying) speed *= 1.85;

  const accel = state.onGround || state.flying ? 18 : 7;
  const targetVx = wishX * speed;
  const targetVz = wishZ * speed;
  const blend = 1 - Math.exp(-accel * dt);
  state.vx += (targetVx - state.vx) * blend;
  state.vz += (targetVz - state.vz) * blend;

  // Coyote time & jump buffer
  if (state.onGround) {
    state.coyoteTimer = 0.1;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }
  if (input.jumpJustPressed) {
    state.jumpBufferTimer = 0.12;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  let jumped = false;
  if (state.flying || isSpectator) {
    const targetVy = input.jumpHeld ? speed * 0.8 : input.crouchHeld ? -speed * 0.8 : 0;
    state.vy += (targetVy - state.vy) * (1 - Math.exp(-14 * dt));
  } else if (state.inWater || state.inLava) {
    state.vy -= input.gravity * 0.25 * dt;
    if (input.jumpHeld) {
      state.vy = Math.min(5.5, state.vy + 18 * dt);
    }
    state.vy *= Math.exp(-3.5 * dt);
  } else {
    state.vy -= input.gravity * dt;
    if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
      state.vy = input.jumpForce;
      state.onGround = false;
      state.coyoteTimer = 0;
      state.jumpBufferTimer = 0;
      state.fallPeakY = state.y;
      jumped = true;
    }
  }

  // Spectator noclip
  if (isSpectator) {
    state.x += state.vx * dt;
    state.y = Math.max(2, Math.min(72, state.y + state.vy * dt));
    state.z += state.vz * dt;
    state.onGround = false;
    return { fallDamage: 0, lavaDamage: 0, jumped: false, landed: false };
  }

  const wasOnGround = state.onGround;
  if (!state.onGround && state.y > state.fallPeakY) {
    state.fallPeakY = state.y;
  }

  // Resolve X with crouch ledge-guard
  const nextX = state.x + state.vx * dt;
  if (!collidesAt(nextX, state.y, state.z, height, input.getBlock, input.openDoors)) {
    const wouldDropWhileCrouching =
      state.crouching &&
      wasOnGround &&
      !collidesAt(nextX, state.y - 0.45, state.z, 0.4, input.getBlock, input.openDoors);
    if (!wouldDropWhileCrouching) {
      state.x = nextX;
    } else {
      state.vx = 0;
    }
  } else {
    state.vx = 0;
  }

  // Resolve Z with crouch ledge-guard
  const nextZ = state.z + state.vz * dt;
  if (!collidesAt(state.x, state.y, nextZ, height, input.getBlock, input.openDoors)) {
    const wouldDropWhileCrouching =
      state.crouching &&
      wasOnGround &&
      !collidesAt(state.x, state.y - 0.45, nextZ, 0.4, input.getBlock, input.openDoors);
    if (!wouldDropWhileCrouching) {
      state.z = nextZ;
    } else {
      state.vz = 0;
    }
  } else {
    state.vz = 0;
  }

  // Resolve Y
  const nextY = state.y + state.vy * dt;
  let landed = false;
  let fallDamage = 0;
  if (!collidesAt(state.x, nextY, state.z, height, input.getBlock, input.openDoors)) {
    state.y = nextY;
    state.onGround = false;
  } else {
    if (state.vy < 0) {
      // Snap to top of blocking voxel
      state.y = Math.floor(nextY + 0.01) + 1;
      if (!wasOnGround && !state.inWater) {
        landed = true;
        const fallDist = state.fallPeakY - state.y;
        if (input.mode === 'survival' && fallDist > 4.2) {
          fallDamage = Math.round((fallDist - 4.0) * 1.8);
        }
      }
      state.onGround = true;
      state.fallPeakY = state.y;
    }
    state.vy = 0;
  }

  // Keep above void
  if (state.y < 1) {
    state.y = 2;
    state.vy = 0;
    state.onGround = true;
  }

  const lavaDamage = input.mode === 'survival' && (state.inLava || isLiquidBlock(feetBlock) && feetBlock === BlockId.LAVA) ? 4 * dt : 0;

  return { fallDamage, lavaDamage, jumped, landed };
}

export function applyCameraLookDelta(
  yaw: number,
  pitch: number,
  dx: number,
  dy: number,
  options: {
    sensitivity?: number;
    mode?: 'drag' | 'aim';
    invertX?: boolean;
    invertY?: boolean;
  } = {},
): { yaw: number; pitch: number } {
  const sens = 0.0042 * (options.sensitivity || 1);
  const baseSign = options.mode === 'aim' ? -1 : 1;
  const signX = baseSign * (options.invertX ? -1 : 1);
  const signY = baseSign * (options.invertY ? -1 : 1);
  const nextYaw = yaw + dx * sens * signX;
  const nextPitch = Math.max(-1.48, Math.min(1.48, pitch + dy * sens * signY));
  return { yaw: nextYaw, pitch: nextPitch };
}
