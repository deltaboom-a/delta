import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BLOCK_DEFS, isSolidBlock } from '../game/blocks';
import { applyCameraLookDelta, stepPlayerPhysics, PlayerPhysicsState } from '../game/physics';
import { coordKey } from '../game/redstone';
import { BlockId, EngineSettings, GameMode, PhysicsConfig, WeatherType } from '../game/types';
import { CHUNK_HEIGHT, CHUNK_SIZE, VoxelWorld, chunkKey, worldToChunk } from '../game/worldGen';
import { ATLAS_COLS, ATLAS_ROWS, createVoxelAtlasTexture, getBlockTileIndices } from './voxelTextures';

export interface HudTelemetry {
  x: number;
  y: number;
  z: number;
  biome: string;
  targetBlockName: string | null;
  targetInteractive: boolean;
  targetCoord: [number, number, number] | null;
  flying: boolean;
  inWater: boolean;
  timeOfDay: number;
  health: number;
  hunger: number;
  breakProgress: number;
  miniGameScoreDelta: number;
}

export interface InputState {
  moveX: number;
  moveZ: number;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  crouchHeld: boolean;
  breakHeld: boolean;
}

interface FaceDef {
  dir: [number, number, number];
  corners: [number, number, number][];
  shade: number;
  uvType: 'top' | 'side' | 'bottom';
}

const FACES: FaceDef[] = [
  {
    dir: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    shade: 1.0,
    uvType: 'top',
  },
  {
    dir: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    shade: 0.6,
    uvType: 'bottom',
  },
  {
    dir: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    shade: 0.78,
    uvType: 'side',
  },
  {
    dir: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    shade: 0.78,
    uvType: 'side',
  },
  {
    dir: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    shade: 0.88,
    uvType: 'side',
  },
  {
    dir: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    shade: 0.88,
    uvType: 'side',
  },
];

// Pre-allocated scratch helpers (zero GC inside tick)
const _lookDir = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _skyColor = new THREE.Color();
const _daySky = new THREE.Color('#78b9f7');
const _sunsetSky = new THREE.Color('#d97d54');
const _nightSky = new THREE.Color('#0c1428');
const _sunColor = new THREE.Color();

interface ChunkMeshes {
  opaque: THREE.Mesh | null;
  transparent: THREE.Mesh | null;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  scale: number;
}

interface SentinelEntity {
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  hp: number;
  phase: number;
  hostile: boolean;
  hitFlash: number;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createCompositeMob(hostile: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: hostile ? '#b91c1c' : '#e2e8f0',
    roughness: 0.72,
    metalness: hostile ? 0.35 : 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: hostile ? '#f59e0b' : '#475569',
    roughness: 0.25,
    metalness: 0.5,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: hostile ? '#fef08a' : '#0f172a',
    emissive: hostile ? new THREE.Color('#f59e0b') : new THREE.Color('#000000'),
    emissiveIntensity: hostile ? 1.2 : 0,
    roughness: 0.2,
  });

  // Shadow contact disc
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.48, 16), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  g.add(shadow);

  // Legs (4)
  const legGeo = new THREE.BoxGeometry(0.18, 0.38, 0.18);
  const legOffsets: [number, number][] = [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, accentMat);
    leg.position.set(lx, 0.19, lz);
    g.add(leg);
  }

  // Primary Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.78), bodyMat);
  torso.position.set(0, 0.64, 0);
  torso.castShadow = true;
  g.add(torso);

  // Secondary Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.44), bodyMat);
  head.position.set(0, 0.96, 0.44);
  g.add(head);

  // Accent Visor / Crest
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.14), eyeMat);
  visor.position.set(0, 0.98, 0.64);
  g.add(visor);

  return g;
}

export class VoxelWorldEngine {
  readonly isSoftwareGl: boolean;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private sunMesh: THREE.Mesh;
  private moonMesh: THREE.Mesh;
  private cloudsGroup: THREE.Group;
  private targetWireframe: THREE.LineSegments;
  private particleInstanced: THREE.InstancedMesh;
  private particles: BurstParticle[] = [];
  private weatherPoints: THREE.Points;
  private weatherPositions: Float32Array;
  private viewModelGroup: THREE.Group;
  private handSwing = 0;

  private atlasTexture: THREE.CanvasTexture;
  private opaqueMaterial: THREE.MeshStandardMaterial;
  private transparentMaterial: THREE.MeshStandardMaterial;

  private world: VoxelWorld;
  private chunkMeshes = new Map<string, ChunkMeshes>();
  private dirtyChunks = new Set<string>();
  private sentinels: SentinelEntity[] = [];

  player: PlayerPhysicsState;
  mode: GameMode = 'survival';
  weather: WeatherType = 'clear';
  timeOfDay = 0.28;
  health = 20;
  hunger = 20;
  physicsConfig: PhysicsConfig = {
    gravity: 24,
    jumpForce: 8.8,
    walkSpeed: 6.2,
    fogDensity: 0.014,
    sunIntensity: 1.45,
    timeSpeed: 0.004,
  };
  settings: EngineSettings;
  input: InputState = {
    moveX: 0,
    moveZ: 0,
    jumpHeld: false,
    jumpJustPressed: false,
    crouchHeld: false,
    breakHeld: false,
  };

  private isPlaying = false;
  private isPaused = false;
  private flyoverAngle = 0;
  private breakTimer = 0;
  private breakTargetKey = '';
  private stepTimer = 0;
  private hungerTimer = 0;
  private hudEmitTimer = 0;
  private pendingMiniGameScore = 0;
  private lastHudHitKey = '';

  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private onTelemetry: (t: HudTelemetry) => void;
  private onBreakBlock: (blockId: BlockId, x: number, y: number, z: number) => void;
  private onPlayerHurt: (hp: number) => void;

  constructor(
    container: HTMLElement,
    world: VoxelWorld,
    settings: EngineSettings,
    callbacks: {
      onTelemetry: (t: HudTelemetry) => void;
      onBreakBlock: (blockId: BlockId, x: number, y: number, z: number) => void;
      onPlayerHurt: (hp: number) => void;
    },
  ) {
    this.world = world;
    this.settings = settings;
    this.onTelemetry = callbacks.onTelemetry;
    this.onBreakBlock = callbacks.onBreakBlock;
    this.onPlayerHurt = callbacks.onPlayerHurt;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.graphicsQuality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#78b9f7');
    this.scene.fog = new THREE.FogExp2('#78b9f7', this.physicsConfig.fogDensity);

    // Studio RoomEnvironment reflection map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(settings.fov || 72, aspect, 0.1, 220);

    // Warm/cool outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight('#a6d8ff', '#4f4638', 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2d6', this.physicsConfig.sunIntensity);
    this.sunLight.position.set(28, 48, 18);
    this.sunLight.castShadow = !this.isSoftwareGl && settings.graphicsQuality === 'high';
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 110;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Celestial Sun & Moon blocks
    this.sunMesh = new THREE.Mesh(
      new THREE.BoxGeometry(6, 6, 6),
      new THREE.MeshBasicMaterial({ color: '#ffe57f', fog: false }),
    );
    this.moonMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 4.5, 4.5),
      new THREE.MeshBasicMaterial({ color: '#dbeafe', fog: false }),
    );
    this.scene.add(this.sunMesh);
    this.scene.add(this.moonMesh);

    // Blocky clouds
    this.cloudsGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.88,
    });
    const cloudGeo = new THREE.BoxGeometry(6, 1.4, 4);
    for (let i = 0; i < 16; i++) {
      const c = new THREE.Mesh(cloudGeo, cloudMat);
      const angle = (i / 16) * Math.PI * 2;
      const rad = 24 + (i % 3) * 14;
      c.position.set(Math.cos(angle) * rad, 54 + (i % 2) * 3, Math.sin(angle) * rad);
      c.scale.set(1 + (i % 3) * 0.4, 1, 1 + ((i + 1) % 2) * 0.5);
      this.cloudsGroup.add(c);
    }
    this.scene.add(this.cloudsGroup);

    // Voxel atlas & materials
    this.atlasTexture = createVoxelAtlasTexture(this.renderer, settings.activeTexturePack);
    this.opaqueMaterial = new THREE.MeshStandardMaterial({
      map: this.atlasTexture,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.04,
      alphaTest: 0.1,
    });
    this.transparentMaterial = new THREE.MeshStandardMaterial({
      map: this.atlasTexture,
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.08,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    });

    // Block selection wireframe
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.008, 1.008, 1.008));
    this.targetWireframe = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: '#0f172a', linewidth: 2 }),
    );
    this.targetWireframe.visible = false;
    this.scene.add(this.targetWireframe);

    // Pooled burst particles
    const partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const partMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8 });
    this.particleInstanced = new THREE.InstancedMesh(partGeo, partMat, 48);
    this.particleInstanced.frustumCulled = false;
    for (let i = 0; i < 48; i++) {
      this.particles.push({ x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0, life: 0, scale: 0 });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleInstanced);

    // Pooled weather particles (rain / snow)
    const weatherCount = 280;
    this.weatherPositions = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 32;
      this.weatherPositions[i * 3 + 1] = Math.random() * 22;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    const weatherGeo = new THREE.BufferGeometry();
    weatherGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    this.weatherPoints = new THREE.Points(
      weatherGeo,
      new THREE.PointsMaterial({ color: '#e0f2fe', size: 0.18, transparent: true, opacity: 0.78 }),
    );
    this.weatherPoints.visible = false;
    this.scene.add(this.weatherPoints);

    // First-person composite 3D hand + tool viewmodel
    this.viewModelGroup = new THREE.Group();
    const armMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.45),
      new THREE.MeshStandardMaterial({ color: '#d9a47e', roughness: 0.75 }),
    );
    armMesh.position.set(0.36, -0.34, -0.45);
    armMesh.rotation.set(0.25, -0.35, 0.1);
    const toolBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.18),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3, metalness: 0.4 }),
    );
    toolBlock.position.set(0.32, -0.22, -0.62);
    this.viewModelGroup.add(armMesh, toolBlock);
    this.camera.add(this.viewModelGroup);
    this.scene.add(this.camera);

    const spawnY = this.world.ensureSpawnClearing();
    this.player = {
      x: 0.5,
      y: spawnY,
      z: 1.5,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: -0.05,
      onGround: true,
      inWater: false,
      inLava: false,
      crouching: false,
      flying: false,
      coyoteTimer: 0.1,
      jumpBufferTimer: 0,
      fallPeakY: spawnY,
    };

    this.spawnCritters(false);
    this.syncChunksAround(0, 0);
    this.rebuildDirtyChunks(16);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (!this.isPaused) {
      this.timeOfDay = (this.timeOfDay + this.physicsConfig.timeSpeed * dt) % 1;
      this.updateAtmosphere(dt);
      this.cloudsGroup.rotation.y += dt * 0.012;

      if (this.isPlaying) {
        this.stepGameplay(dt);
      } else {
        // Live world camera flyover on Title screen
        this.flyoverAngle += dt * 0.18;
        const camX = Math.sin(this.flyoverAngle) * 20;
        const camZ = Math.cos(this.flyoverAngle) * 20 - 8;
        const ground = this.world.getTerrainHeightAt(Math.round(camX), Math.round(camZ));
        this.camera.position.set(camX, Math.max(ground + 12, 34), camZ);
        this.camera.lookAt(0, 26, -12);
        this.viewModelGroup.visible = false;
        this.targetWireframe.visible = false;
      }

      this.stepParticles(dt);
      this.stepWeather(dt);
      this.stepSentinels(dt);
      this.syncChunksAround(this.isPlaying ? this.player.x : 0, this.isPlaying ? this.player.z : -8);
      this.rebuildDirtyChunks(2);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private stepGameplay(dt: number): void {
    this.viewModelGroup.visible = this.mode !== 'spectator';

    const res = stepPlayerPhysics(this.player, {
      moveX: this.input.moveX,
      moveZ: this.input.moveZ,
      jumpHeld: this.input.jumpHeld,
      jumpJustPressed: this.input.jumpJustPressed,
      crouchHeld: this.input.crouchHeld,
      mode: this.mode,
      gravity: this.physicsConfig.gravity,
      jumpForce: this.physicsConfig.jumpForce,
      walkSpeed: this.physicsConfig.walkSpeed,
      dt,
      getBlock: (x, y, z) => this.world.getBlock(x, y, z),
      openDoors: this.world.openDoors,
    });
    this.input.jumpJustPressed = false;

    if (res.fallDamage > 0) {
      this.damagePlayer(res.fallDamage);
    }
    if (res.lavaDamage > 0) {
      this.damagePlayer(res.lavaDamage);
    }

    // Survival hunger gentle drain
    if (this.mode === 'survival') {
      this.hungerTimer += dt;
      if (this.hungerTimer > 28) {
        this.hungerTimer = 0;
        if (this.hunger > 0) this.hunger = Math.max(0, this.hunger - 1);
      }
    }

    // Camera eye position & orientation
    const eyeHeight = this.player.crouching ? 1.25 : 1.62;
    const speedMag = Math.hypot(this.player.vx, this.player.vz);
    if (this.player.onGround && speedMag > 0.6) {
      this.stepTimer += dt * speedMag;
    }
    const bobY = this.player.onGround && speedMag > 0.6 ? Math.sin(this.stepTimer * 2.1) * 0.045 : 0;

    this.camera.position.set(this.player.x, this.player.y + eyeHeight + bobY, this.player.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.player.yaw;
    this.camera.rotation.x = this.player.pitch;

    // Viewmodel swing
    this.handSwing = Math.max(0, this.handSwing - dt * 4.5);
    this.viewModelGroup.rotation.x = -Math.sin(this.handSwing * Math.PI) * 0.65;
    this.viewModelGroup.position.y = Math.sin(this.stepTimer * 2.1) * 0.015;

    // Raycast target block
    this.camera.getWorldDirection(_lookDir);
    const hit = this.world.voxelRaycast(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      _lookDir.x,
      _lookDir.y,
      _lookDir.z,
      6.2,
    );

    let targetName: string | null = null;
    let targetInteractive = false;
    let targetCoord: [number, number, number] | null = null;

    if (hit.hit) {
      const def = BLOCK_DEFS[hit.blockId];
      targetName = def.name;
      targetInteractive = Boolean(def.interactive);
      targetCoord = [hit.x, hit.y, hit.z];
      this.targetWireframe.visible = true;
      this.targetWireframe.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);

      // Hold-to-break logic
      if (this.input.breakHeld && this.mode !== 'spectator' && this.mode !== 'adventure') {
        const key = coordKey(hit.x, hit.y, hit.z);
        if (key !== this.breakTargetKey) {
          this.breakTargetKey = key;
          this.breakTimer = 0;
        }
        const hardness = this.mode === 'creative' ? 0.14 : Math.max(0.18, def.hardness * 0.75);
        this.breakTimer += dt;
        if (this.breakTimer >= hardness) {
          this.breakTargetBlock(hit.x, hit.y, hit.z, hit.blockId);
          this.breakTimer = 0;
          this.breakTargetKey = '';
        }
      } else {
        this.breakTimer = 0;
      }
    } else {
      this.targetWireframe.visible = false;
      this.breakTimer = 0;
    }

    // Throttle React telemetry to ~8Hz
    this.hudEmitTimer += dt;
    const hitKey = targetCoord ? `${targetCoord.join(',')}:${targetName}` : 'none';
    if (this.hudEmitTimer >= 0.12 || hitKey !== this.lastHudHitKey || this.pendingMiniGameScore > 0) {
      this.hudEmitTimer = 0;
      this.lastHudHitKey = hitKey;
      const def = hit.hit ? BLOCK_DEFS[hit.blockId] : null;
      const hardness = def ? (this.mode === 'creative' ? 0.14 : Math.max(0.18, def.hardness * 0.75)) : 1;
      const scoreDelta = this.pendingMiniGameScore;
      this.pendingMiniGameScore = 0;
      this.onTelemetry({
        x: Math.round(this.player.x),
        y: Math.round(this.player.y),
        z: Math.round(this.player.z),
        biome: this.world.getBiomeAt(Math.round(this.player.x), Math.round(this.player.z)),
        targetBlockName: targetName,
        targetInteractive,
        targetCoord,
        flying: this.player.flying,
        inWater: this.player.inWater,
        timeOfDay: this.timeOfDay,
        health: Math.ceil(this.health),
        hunger: Math.ceil(this.hunger),
        breakProgress: hit.hit && this.input.breakHeld ? Math.min(1, this.breakTimer / hardness) : 0,
        miniGameScoreDelta: scoreDelta,
      });
    }
  }

  damagePlayer(amount: number): void {
    if (this.mode !== 'survival') return;
    const prev = Math.ceil(this.health);
    this.health = Math.max(0, this.health - amount);
    const next = Math.ceil(this.health);
    if (next !== prev) {
      this.onPlayerHurt(next);
    }
  }

  private breakTargetBlock(x: number, y: number, z: number, blockId: BlockId): void {
    if (blockId === BlockId.BEDROCK && this.mode !== 'creative') return;
    if (blockId === BlockId.TNT) {
      this.world.detonateTnt(x, y, z, 3);
      this.spawnParticles(x + 0.5, y + 0.5, z + 0.5, 24);
      this.markAreaDirty(x, z, 5);
      this.onBreakBlock(blockId, x, y, z);
      return;
    }
    this.world.setBlock(x, y, z, BlockId.AIR, true);
    this.world.updateRedstoneNear(x, y, z);
    this.markAreaDirty(x, z, 2);
    this.spawnParticles(x + 0.5, y + 0.5, z + 0.5, 10);
    this.handSwing = 1;
    this.onBreakBlock(blockId, x, y, z);
  }

  triggerBreakTap(): boolean {
    if (!this.isPlaying || this.mode === 'spectator') return false;
    this.handSwing = 1;

    // Check if attacking a hostile Sentinel entity in front of camera
    this.camera.getWorldDirection(_lookDir);
    for (let i = this.sentinels.length - 1; i >= 0; i--) {
      const s = this.sentinels[i];
      const dx = s.x - this.camera.position.x;
      const dy = s.y + 0.6 - this.camera.position.y;
      const dz = s.z - this.camera.position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 4.5) {
        const dot = (dx * _lookDir.x + dy * _lookDir.y + dz * _lookDir.z) / Math.max(0.01, dist);
        if (dot > 0.72) {
          s.hp -= 1;
          s.hitFlash = 0.15;
          this.spawnParticles(s.x, s.y + 0.6, s.z, 10);
          if (s.hp <= 0) {
            this.scene.remove(s.group);
            this.sentinels.splice(i, 1);
            if (s.hostile) this.pendingMiniGameScore += 1;
          }
          return true;
        }
      }
    }

    if (this.mode === 'adventure') return false;

    const hit = this.world.voxelRaycast(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      _lookDir.x,
      _lookDir.y,
      _lookDir.z,
      6.2,
    );
    if (!hit.hit) return false;
    this.breakTargetBlock(hit.x, hit.y, hit.z, hit.blockId);
    return true;
  }

  triggerPlaceOrInteract(selectedBlockId: BlockId | undefined): {
    action: 'placed' | 'interacted' | 'open_crafting' | 'open_chest' | 'none';
    coord?: [number, number, number];
  } {
    if (!this.isPlaying || this.mode === 'spectator') return { action: 'none' };
    this.camera.getWorldDirection(_lookDir);
    const hit = this.world.voxelRaycast(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      _lookDir.x,
      _lookDir.y,
      _lookDir.z,
      6.2,
    );
    if (!hit.hit) return { action: 'none' };

    if (hit.blockId === BlockId.CRAFTING_TABLE) {
      return { action: 'open_crafting', coord: [hit.x, hit.y, hit.z] };
    }
    if (hit.blockId === BlockId.CHEST) {
      return { action: 'open_chest', coord: [hit.x, hit.y, hit.z] };
    }
    if (hit.blockId === BlockId.LEVER) {
      this.world.toggleLever(hit.x, hit.y, hit.z);
      this.markAreaDirty(hit.x, hit.z, 18);
      this.handSwing = 1;
      return { action: 'interacted', coord: [hit.x, hit.y, hit.z] };
    }
    if (hit.blockId === BlockId.OAK_DOOR) {
      this.world.toggleDoor(hit.x, hit.y, hit.z);
      this.markAreaDirty(hit.x, hit.z, 1);
      this.handSwing = 1;
      return { action: 'interacted', coord: [hit.x, hit.y, hit.z] };
    }
    if (hit.blockId === BlockId.TNT) {
      this.world.detonateTnt(hit.x, hit.y, hit.z, 3);
      this.spawnParticles(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 24);
      this.markAreaDirty(hit.x, hit.z, 5);
      return { action: 'interacted', coord: [hit.x, hit.y, hit.z] };
    }

    if (this.mode === 'adventure' || !selectedBlockId) return { action: 'none' };

    const px = hit.x + hit.normalX;
    const py = hit.y + hit.normalY;
    const pz = hit.z + hit.normalZ;
    if (py <= 0 || py >= CHUNK_HEIGHT) return { action: 'none' };

    // Prevent placing solid block inside player's own body
    const dx = Math.abs(px + 0.5 - this.player.x);
    const dz = Math.abs(pz + 0.5 - this.player.z);
    const dy = py - this.player.y;
    if (isSolidBlock(selectedBlockId) && dx < 0.72 && dz < 0.72 && dy >= -0.4 && dy <= 1.65) {
      return { action: 'none' };
    }

    this.world.setBlock(px, py, pz, selectedBlockId, true);
    const detonated = this.world.updateRedstoneNear(px, py, pz);
    for (const [tx, ty, tz] of detonated) {
      this.world.detonateTnt(tx, ty, tz, 3);
    }
    this.markAreaDirty(px, pz, 16);
    this.handSwing = 1;
    return { action: 'placed', coord: [px, py, pz] };
  }

  addLookDelta(dx: number, dy: number): void {
    const next = applyCameraLookDelta(this.player.yaw, this.player.pitch, dx, dy, {
      sensitivity: this.settings.touchSensitivity,
      mode: this.settings.cameraLookMode,
      invertX: this.settings.invertCameraX,
      invertY: this.settings.invertCameraY,
    });
    this.player.yaw = next.yaw;
    this.player.pitch = next.pitch;
  }

  setPlayingState(playing: boolean, paused: boolean): void {
    this.isPlaying = playing;
    this.isPaused = paused;
  }

  toggleFly(): boolean {
    if (this.mode === 'creative' || this.mode === 'spectator') {
      this.player.flying = !this.player.flying;
      return this.player.flying;
    }
    this.player.flying = false;
    return false;
  }

  spawnCritters(hostileArena: boolean): void {
    for (const s of this.sentinels) {
      this.scene.remove(s.group);
    }
    this.sentinels = [];

    const count = hostileArena ? 5 : 4;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const dist = hostileArena ? 4.5 : 10 + i * 3;
      const sx = hostileArena ? Math.cos(angle) * dist : Math.cos(angle) * dist;
      const sz = hostileArena ? -24 + Math.sin(angle) * dist : -8 + Math.sin(angle) * dist;
      const sy = this.world.findTopSolidY(Math.round(sx), Math.round(sz)) + 1;
      const group = createCompositeMob(hostileArena);
      group.position.set(sx, sy, sz);
      this.scene.add(group);
      this.sentinels.push({
        group,
        x: sx,
        y: sy,
        z: sz,
        hp: hostileArena ? 2 : 4,
        phase: i * 1.4,
        hostile: hostileArena,
        hitFlash: 0,
      });
    }
  }

  private stepSentinels(dt: number): void {
    for (const s of this.sentinels) {
      s.phase += dt;
      if (s.hitFlash > 0) {
        s.hitFlash = Math.max(0, s.hitFlash - dt);
        s.group.scale.setScalar(1.12);
      } else {
        s.group.scale.setScalar(1);
      }

      if (s.hostile && this.isPlaying) {
        const dx = this.player.x - s.x;
        const dz = this.player.z - s.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 1.35) {
          const spd = 2.4;
          const nx = s.x + (dx / dist) * spd * dt;
          const nz = s.z + (dz / dist) * spd * dt;
          const topY = this.world.findTopSolidY(Math.round(nx), Math.round(nz)) + 1;
          if (Math.abs(topY - s.y) <= 1.5) {
            s.x = nx;
            s.z = nz;
            s.y = topY;
          }
          s.group.rotation.y = Math.atan2(dx, dz);
        } else {
          this.damagePlayer(1.5 * dt);
        }
      } else {
        const nx = s.x + Math.cos(s.phase * 0.4) * dt * 0.7;
        const nz = s.z + Math.sin(s.phase * 0.4) * dt * 0.7;
        const topY = this.world.findTopSolidY(Math.round(nx), Math.round(nz)) + 1;
        if (Math.abs(topY - s.y) <= 1.2) {
          s.x = nx;
          s.z = nz;
          s.y = topY;
        }
        s.group.rotation.y = Math.atan2(Math.cos(s.phase * 0.4), Math.sin(s.phase * 0.4));
      }
      s.group.position.set(s.x, s.y, s.z);
    }
  }

  private spawnParticles(x: number, y: number, z: number, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        p.x = x + (Math.random() - 0.5) * 0.5;
        p.y = y + (Math.random() - 0.5) * 0.5;
        p.z = z + (Math.random() - 0.5) * 0.5;
        p.vx = (Math.random() - 0.5) * 4.5;
        p.vy = 1.8 + Math.random() * 3.5;
        p.vz = (Math.random() - 0.5) * 4.5;
        p.life = 0.55 + Math.random() * 0.35;
        p.scale = 0.7 + Math.random() * 0.6;
        spawned++;
      }
    }
  }

  private stepParticles(dt: number): void {
    let changed = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 14 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.scale.setScalar(Math.max(0, p.life * 1.4 * p.scale));
        _dummy.updateMatrix();
        this.particleInstanced.setMatrixAt(i, _dummy.matrix);
        changed = true;
      }
    }
    if (changed) {
      this.particleInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private stepWeather(dt: number): void {
    if (this.weather === 'clear') {
      this.weatherPoints.visible = false;
      return;
    }
    this.weatherPoints.visible = true;
    const mat = this.weatherPoints.material as THREE.PointsMaterial;
    mat.color.set(this.weather === 'rain' ? '#93c5fd' : '#f8fafc');
    mat.size = this.weather === 'rain' ? 0.14 : 0.24;

    const fallSpeed = this.weather === 'rain' ? 18 : 3.2;
    const anchorX = this.isPlaying ? this.player.x : 0;
    const anchorY = this.isPlaying ? this.player.y : 26;
    const anchorZ = this.isPlaying ? this.player.z : -8;
    this.weatherPoints.position.set(anchorX, anchorY - 4, anchorZ);

    for (let i = 0; i < this.weatherPositions.length; i += 3) {
      this.weatherPositions[i + 1] -= fallSpeed * dt;
      if (this.weather === 'snow') {
        this.weatherPositions[i] += Math.sin(this.flyoverAngle + i) * dt * 0.8;
      }
      if (this.weatherPositions[i + 1] < -4) {
        this.weatherPositions[i + 1] = 20;
      }
    }
    (this.weatherPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateAtmosphere(_dt: number): void {
    // 0.0 = dawn, 0.25 = noon, 0.5 = sunset, 0.75 = midnight
    const sunAngle = this.timeOfDay * Math.PI * 2;
    const elevation = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle) * 65;
    const sunY = elevation * 65;

    const px = this.isPlaying ? this.player.x : 0;
    const pz = this.isPlaying ? this.player.z : -8;

    this.sunMesh.position.set(px + sunX, 24 + sunY, pz - 20);
    this.moonMesh.position.set(px - sunX, 24 - sunY, pz - 20);
    this.sunLight.position.set(px + sunX * 0.6, Math.max(12, 24 + sunY * 0.7), pz + 16);
    this.sunLight.target.position.set(px, 22, pz);

    const daylight = Math.max(0, elevation);
    const twilight = Math.max(0, 1 - Math.abs(elevation) * 4);

    if (elevation >= 0) {
      _skyColor.copy(_sunsetSky).lerp(_daySky, Math.min(1, daylight * 1.8));
    } else {
      _skyColor.copy(_nightSky).lerp(_sunsetSky, twilight * 0.7);
    }

    if (this.weather === 'rain') {
      _skyColor.lerp(new THREE.Color('#475569'), 0.45);
    }

    (this.scene.background as THREE.Color).copy(_skyColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyColor);
      this.scene.fog.density = this.physicsConfig.fogDensity * (this.weather === 'rain' ? 1.45 : 1);
    }

    this.sunLight.intensity = 0.25 + daylight * this.physicsConfig.sunIntensity;
    _sunColor.set(twilight > 0.35 ? '#ffb37a' : '#fff2d6');
    this.sunLight.color.copy(_sunColor);
    this.hemiLight.intensity = 0.28 + daylight * 0.55;
  }

  applySettings(next: EngineSettings): void {
    const themeChanged = next.activeTexturePack !== this.settings.activeTexturePack;
    this.settings = next;
    this.camera.fov = next.fov || 72;
    this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.graphicsQuality === 'high';
    this.sunLight.castShadow = this.renderer.shadowMap.enabled;

    if (themeChanged) {
      this.atlasTexture.dispose();
      this.atlasTexture = createVoxelAtlasTexture(this.renderer, next.activeTexturePack);
      this.opaqueMaterial.map = this.atlasTexture;
      this.opaqueMaterial.needsUpdate = true;
      this.transparentMaterial.map = this.atlasTexture;
      this.transparentMaterial.needsUpdate = true;
    }
    this.syncChunksAround(this.isPlaying ? this.player.x : 0, this.isPlaying ? this.player.z : -8);
  }

  markAreaDirty(wx: number, wz: number, radius = 1): void {
    const minCx = Math.floor((wx - radius) / CHUNK_SIZE);
    const maxCx = Math.floor((wx + radius) / CHUNK_SIZE);
    const minCz = Math.floor((wz - radius) / CHUNK_SIZE);
    const maxCz = Math.floor((wz + radius) / CHUNK_SIZE);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        this.dirtyChunks.add(chunkKey(cx, cz));
      }
    }
  }

  forceRebuildVisibleChunks(): void {
    for (const key of this.chunkMeshes.keys()) {
      this.dirtyChunks.add(key);
    }
    this.rebuildDirtyChunks(16);
  }

  replaceWorld(newWorld: VoxelWorld): void {
    for (const entry of this.chunkMeshes.values()) {
      if (entry.opaque) {
        this.scene.remove(entry.opaque);
        entry.opaque.geometry.dispose();
      }
      if (entry.transparent) {
        this.scene.remove(entry.transparent);
        entry.transparent.geometry.dispose();
      }
    }
    this.chunkMeshes.clear();
    this.dirtyChunks.clear();
    this.world = newWorld;
    const spawnY = this.world.ensureSpawnClearing();
    this.player.x = 0.5;
    this.player.y = spawnY;
    this.player.z = 1.5;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.syncChunksAround(0, 0);
    this.rebuildDirtyChunks(16);
  }

  private syncChunksAround(wx: number, wz: number): void {
    const center = worldToChunk(Math.floor(wx), Math.floor(wz));
    const r = Math.max(2, Math.min(5, this.settings.renderDistance || 3));
    const wanted = new Set<string>();

    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (dx * dx + dz * dz > r * r + 1) continue;
        const cx = center.cx + dx;
        const cz = center.cz + dz;
        const key = chunkKey(cx, cz);
        wanted.add(key);
        if (!this.chunkMeshes.has(key)) {
          this.chunkMeshes.set(key, { opaque: null, transparent: null });
          this.dirtyChunks.add(key);
        }
      }
    }

    for (const [key, entry] of this.chunkMeshes.entries()) {
      if (!wanted.has(key)) {
        if (entry.opaque) {
          this.scene.remove(entry.opaque);
          entry.opaque.geometry.dispose();
        }
        if (entry.transparent) {
          this.scene.remove(entry.transparent);
          entry.transparent.geometry.dispose();
        }
        this.chunkMeshes.delete(key);
        this.dirtyChunks.delete(key);
      }
    }
  }

  private rebuildDirtyChunks(maxPerFrame: number): void {
    let built = 0;
    for (const key of this.dirtyChunks) {
      if (built >= maxPerFrame) break;
      this.dirtyChunks.delete(key);
      if (!this.chunkMeshes.has(key)) continue;
      const [cxStr, czStr] = key.split(',');
      this.buildChunkMesh(Number(cxStr), Number(czStr));
      built++;
    }
  }

  private buildChunkMesh(cx: number, cz: number): void {
    const key = chunkKey(cx, cz);
    const entry = this.chunkMeshes.get(key);
    if (!entry) return;

    this.world.generateChunk(cx, cz);

    const opPos: number[] = [];
    const opNorm: number[] = [];
    const opUv: number[] = [];
    const opCol: number[] = [];
    const opIdx: number[] = [];

    const trPos: number[] = [];
    const trNorm: number[] = [];
    const trUv: number[] = [];
    const trCol: number[] = [];
    const trIdx: number[] = [];

    const tileU = 1 / ATLAS_COLS;
    const tileV = 1 / ATLAS_ROWS;
    const eps = 0.0015;

    const pushBox = (
      wx: number,
      wy: number,
      wz: number,
      minX: number,
      minY: number,
      minZ: number,
      maxX: number,
      maxY: number,
      maxZ: number,
      blockId: BlockId,
      transparentMesh: boolean,
      cullNeighbors: boolean,
    ) => {
      const def = BLOCK_DEFS[blockId];
      const tiles = getBlockTileIndices(blockId);
      const posArr = transparentMesh ? trPos : opPos;
      const normArr = transparentMesh ? trNorm : opNorm;
      const uvArr = transparentMesh ? trUv : opUv;
      const colArr = transparentMesh ? trCol : opCol;
      const idxArr = transparentMesh ? trIdx : opIdx;

      const tint = def.emissive > 0 ? 1.15 : 1.0;

      for (const face of FACES) {
        if (cullNeighbors) {
          const nb = this.world.getBlock(wx + face.dir[0], wy + face.dir[1], wz + face.dir[2]);
          if (nb !== BlockId.AIR) {
            const nbDef = BLOCK_DEFS[nb];
            if (blockId === nb) continue;
            if (!nbDef.transparent && !def.transparent) continue;
            if (!nbDef.transparent && def.liquid) continue;
          }
        }

        const tileIdx = face.uvType === 'top' ? tiles.top : face.uvType === 'bottom' ? tiles.bottom : tiles.side;
        const tx = tileIdx % ATLAS_COLS;
        const ty = Math.floor(tileIdx / ATLAS_COLS);
        const u0 = tx * tileU + eps;
        const u1 = (tx + 1) * tileU - eps;
        const v1 = 1 - ty * tileV - eps;
        const v0 = 1 - (ty + 1) * tileV + eps;

        const baseVertex = posArr.length / 3;
        const shade = Math.min(1.25, face.shade * tint);

        for (const c of face.corners) {
          posArr.push(
            wx + (c[0] === 0 ? minX : maxX),
            wy + (c[1] === 0 ? minY : maxY),
            wz + (c[2] === 0 ? minZ : maxZ),
          );
          normArr.push(face.dir[0], face.dir[1], face.dir[2]);
          colArr.push(shade, shade, shade);
        }

        uvArr.push(u0, v0, u1, v0, u1, v1, u0, v1);
        idxArr.push(baseVertex, baseVertex + 1, baseVertex + 2, baseVertex, baseVertex + 2, baseVertex + 3);
      }
    };

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = cx * CHUNK_SIZE + lx;
        const wz = cz * CHUNK_SIZE + lz;
        for (let wy = 0; wy < CHUNK_HEIGHT; wy++) {
          const b = this.world.getBlock(wx, wy, wz);
          if (b === BlockId.AIR) continue;

          if (b === BlockId.TORCH || b === BlockId.REDSTONE_TORCH) {
            pushBox(wx, wy, wz, 0.4, 0, 0.4, 0.6, 0.72, 0.6, b, false, false);
          } else if (b === BlockId.REDSTONE_WIRE) {
            pushBox(wx, wy, wz, 0.12, 0, 0.12, 0.88, 0.08, 0.88, b, false, false);
          } else if (b === BlockId.LEVER) {
            const active = this.world.activeLevers.has(coordKey(wx, wy, wz));
            pushBox(wx, wy, wz, 0.3, 0, 0.3, 0.7, 0.18, 0.7, BlockId.COBBLESTONE, false, false);
            pushBox(wx, wy, wz, active ? 0.55 : 0.35, 0.18, 0.42, active ? 0.75 : 0.55, 0.62, 0.58, b, false, false);
          } else if (b === BlockId.OAK_DOOR) {
            const isOpen = this.world.openDoors.has(coordKey(wx, wy, wz));
            if (isOpen) {
              pushBox(wx, wy, wz, 0.05, 0, 0.05, 0.22, 1.0, 0.95, b, false, false);
            } else {
              pushBox(wx, wy, wz, 0.05, 0, 0.4, 0.95, 1.0, 0.58, b, false, false);
            }
          } else if (b === BlockId.WATER || b === BlockId.LAVA) {
            const above = this.world.getBlock(wx, wy + 1, wz);
            const topY = above === b ? 1.0 : 0.86;
            pushBox(wx, wy, wz, 0, 0, 0, 1, topY, 1, b, b === BlockId.WATER, true);
          } else {
            const def = BLOCK_DEFS[b];
            pushBox(wx, wy, wz, 0, 0, 0, 1, 1, 1, b, def.transparent, true);
          }
        }
      }
    }

    if (entry.opaque) {
      this.scene.remove(entry.opaque);
      entry.opaque.geometry.dispose();
      entry.opaque = null;
    }
    if (entry.transparent) {
      this.scene.remove(entry.transparent);
      entry.transparent.geometry.dispose();
      entry.transparent = null;
    }

    if (opIdx.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(opPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(opNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(opUv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(opCol, 3));
      geo.setIndex(opIdx);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.opaqueMaterial);
      mesh.castShadow = !this.isSoftwareGl && this.settings.graphicsQuality === 'high';
      mesh.receiveShadow = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
      this.scene.add(mesh);
      entry.opaque = mesh;
    }

    if (trIdx.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(trPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(trNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(trUv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(trCol, 3));
      geo.setIndex(trIdx);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.transparentMaterial);
      this.scene.add(mesh);
      entry.transparent = mesh;
    }
  }

  resize(width: number, height: number): void {
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    for (const entry of this.chunkMeshes.values()) {
      if (entry.opaque) entry.opaque.geometry.dispose();
      if (entry.transparent) entry.transparent.geometry.dispose();
    }
    this.chunkMeshes.clear();
    this.atlasTexture.dispose();
    this.opaqueMaterial.dispose();
    this.transparentMaterial.dispose();
    this.renderer.dispose();
  }
}
