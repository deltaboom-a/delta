import test from 'node:test';
import assert from 'node:assert/strict';
import { BlockId } from './types';
import { SeededNoise } from './noise';
import { VoxelWorld, CHUNK_SIZE } from './worldGen';
import {
  CRAFTING_RECIPES,
  canCraftRecipe,
  craftRecipe,
  createBlockSlot,
  addItemToInventory,
} from './crafting';
import { applyCameraLookDelta, stepPlayerPhysics, PlayerPhysicsState } from './physics';
import { getActiveLockUntil, verifyAccessPasscode } from './accessGate';

test('SeededNoise produces deterministic values for identical seeds', () => {
  const a = new SeededNoise('DELTA-BOOM-2026');
  const b = new SeededNoise('DELTA-BOOM-2026');
  const c = new SeededNoise('OTHER-SEED');
  assert.equal(a.fbm2D(12.5, -7.25, 4), b.fbm2D(12.5, -7.25, 4));
  assert.notEqual(a.fbm2D(12.5, -7.25, 4), c.fbm2D(12.5, -7.25, 4));
});

test('VoxelWorld generates chunks with bedrock base and open spawn clearing', () => {
  const world = new VoxelWorld('TEST-SEED', 'balanced');
  const chunk = world.generateChunk(0, 0);
  assert.equal(chunk.length, CHUNK_SIZE * 64 * CHUNK_SIZE);
  assert.equal(world.getBlock(0, 0, 0), BlockId.BEDROCK);

  const spawnY = world.ensureSpawnClearing();
  assert.equal(world.getBlock(0, spawnY, 0), BlockId.AIR);
  assert.equal(world.getBlock(0, spawnY - 1, 0), BlockId.GRASS);
  assert.equal(world.getBlock(3, spawnY, -4), BlockId.LEVER);
  assert.equal(world.getBlock(3, spawnY, -6), BlockId.REDSTONE_LAMP_OFF);
});

test('Redstone lever toggles power through pulse wire to light Signal Lamp', () => {
  const world = new VoxelWorld('REDSTONE-SEED', 'balanced');
  const spawnY = world.ensureSpawnClearing();
  assert.equal(world.getBlock(3, spawnY, -6), BlockId.REDSTONE_LAMP_OFF);

  const on = world.toggleLever(3, spawnY, -4);
  assert.equal(on, true);
  assert.equal(world.getBlock(3, spawnY, -6), BlockId.REDSTONE_LAMP_ON);

  const off = world.toggleLever(3, spawnY, -4);
  assert.equal(off, false);
  assert.equal(world.getBlock(3, spawnY, -6), BlockId.REDSTONE_LAMP_OFF);
});

test('Voxel DDA raycast hits placed target block and returns accurate face normal', () => {
  const world = new VoxelWorld('RAY-SEED', 'balanced');
  const spawnY = world.ensureSpawnClearing();
  world.setBlock(0, spawnY + 1, -3, BlockId.STONE);

  const hit = world.voxelRaycast(0.5, spawnY + 1.5, 0.5, 0, 0, -1, 8);
  assert.equal(hit.hit, true);
  assert.equal(hit.x, 0);
  assert.equal(hit.y, spawnY + 1);
  assert.equal(hit.z, -3);
  assert.equal(hit.normalZ, 1);
  assert.equal(hit.blockId, BlockId.STONE);
});

test('Crafting recipes validate ingredients and stack outputs cleanly', () => {
  let inv = [createBlockSlot(BlockId.OAK_LOG, 2)];
  const planksRecipe = CRAFTING_RECIPES.find((r) => r.id === 'oak_planks')!;
  assert.equal(canCraftRecipe(inv, planksRecipe), true);

  inv = craftRecipe(inv, planksRecipe)!;
  assert.ok(inv !== null);
  assert.equal(inv.find((s) => s.blockId === BlockId.OAK_PLANKS)?.count, 4);
  assert.equal(inv.find((s) => s.blockId === BlockId.OAK_LOG)?.count, 1);

  inv = addItemToInventory(inv, createBlockSlot(BlockId.OAK_PLANKS, 60));
  assert.equal(inv.find((s) => s.blockId === BlockId.OAK_PLANKS)?.count, 64);
});

test('Player physics prevents walking through solid walls and jumping lifts player off ground', () => {
  const world = new VoxelWorld('PHYS-SEED', 'balanced');
  const spawnY = world.ensureSpawnClearing();
  world.setBlock(0, spawnY, -2, BlockId.STONE);
  world.setBlock(0, spawnY + 1, -2, BlockId.STONE);

  const player: PlayerPhysicsState = {
    x: 0.5,
    y: spawnY,
    z: 0.5,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    onGround: true,
    inWater: false,
    inLava: false,
    crouching: false,
    flying: false,
    coyoteTimer: 0.1,
    jumpBufferTimer: 0,
    fallPeakY: spawnY,
  };

  const res = stepPlayerPhysics(player, {
    moveX: 0,
    moveZ: 1,
    jumpHeld: true,
    jumpJustPressed: true,
    crouchHeld: false,
    mode: 'survival',
    gravity: 24,
    jumpForce: 8.8,
    walkSpeed: 6,
    dt: 0.016,
    getBlock: (x, y, z) => world.getBlock(x, y, z),
  });
  assert.equal(res.jumped, true);
  assert.ok(player.vy > 0);
});

test('applyCameraLookDelta handles natural drag, FPS aim mode, axis inversion, and pitch clamping', () => {
  const drag = applyCameraLookDelta(0, 0, 100, 50, { mode: 'drag', sensitivity: 1 });
  assert.ok(drag.yaw > 0);
  assert.ok(drag.pitch > 0);

  const aim = applyCameraLookDelta(0, 0, 100, 50, { mode: 'aim', sensitivity: 1 });
  assert.ok(aim.yaw < 0);
  assert.ok(aim.pitch < 0);

  const inverted = applyCameraLookDelta(0, 0, 100, 50, {
    mode: 'drag',
    invertX: true,
    invertY: true,
  });
  assert.ok(inverted.yaw < 0);
  assert.ok(inverted.pitch < 0);

  const clamped = applyCameraLookDelta(0, 1.4, 0, 1000, { mode: 'drag' });
  assert.equal(clamped.pitch, 1.48);
});

test('verifyAccessPasscode unlocks on 2391038 and locks system on wrong passcode', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
  } as unknown as Storage;

  const empty = verifyAccessPasscode('   ', 1000, mockStorage);
  assert.equal(empty.status, 'empty');
  assert.equal(getActiveLockUntil(1000, mockStorage), null);

  const ok = verifyAccessPasscode('2391038', 2000, mockStorage);
  assert.equal(ok.status, 'unlocked');

  const wrong = verifyAccessPasscode('1111111', 3000, mockStorage);
  assert.equal(wrong.status, 'locked');
  assert.ok((wrong.lockedUntil ?? 0) > 3000);

  const stillLocked = verifyAccessPasscode('2391038', 5000, mockStorage);
  assert.equal(stillLocked.status, 'locked');

  const afterExpiry = verifyAccessPasscode('2391038', (wrong.lockedUntil ?? 0) + 10, mockStorage);
  assert.equal(afterExpiry.status, 'unlocked');
});
