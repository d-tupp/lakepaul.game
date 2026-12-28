import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import * as CONFIG from './config.js';
import { buildTerrain, getTerrainHeight, getRawElevation } from './terrain.js';
import { createCharacter, createATV, createPlane } from './vehicles.js';
import { addForest, addGroundCover, colliders } from './foliage.js';

// ---------- Scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7eafc8);
scene.fog = new THREE.FogExp2(0x7eafc8, 0.000024);

const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.3, 70000);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.body.appendChild(renderer.domElement);

// Lighting
scene.add(new THREE.AmbientLight(0xb0c4d8, 0.4));
scene.add(new THREE.HemisphereLight(0x87b8d0, 0x3a5a28, 0.48));
const sun = new THREE.DirectionalLight(0xfff0d6, 1.5);
sun.position.set(14000, 18000, 8000);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 200;
sun.shadow.camera.far = 55000;
sun.shadow.camera.left = sun.shadow.camera.bottom = -20000;
sun.shadow.camera.right = sun.shadow.camera.top = 20000;
sun.shadow.bias = -0.00015;
scene.add(sun);

// Post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.55, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- Player & Vehicles ----------
const character = createCharacter();
const atv = createATV();
const plane = createPlane();
scene.add(character, atv, plane);

let mode = 'foot';
let active = character;
atv.visible = false;
plane.visible = false;

// ---------- Input (FIXED left/right) ----------
let camYaw = 0;
let camPitch = 0.22;
let camDist = 8.5;
let pointerLocked = false;

document.body.addEventListener('click', () => document.body.requestPointerLock());
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === document.body;
});

document.addEventListener('mousemove', (e) => {
  if (!pointerLocked) return;
  camYaw -= e.movementX * 0.0024;
  camPitch += e.movementY * 0.0020;
  camPitch = Math.max(-0.28, Math.min(1.15, camPitch));
});

const keys = { w: false, a: false, s: false, d: false, shift: false };

document.addEventListener('keydown', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.w = true;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.s = true;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.a = true;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.d = true;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = true;
  if (e.code === 'Digit1') setMode('foot');
  if (e.code === 'Digit2') setMode('atv');
  if (e.code === 'Digit3') setMode('plane');
});

document.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.w = false;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.s = false;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.a = false;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.d = false;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = false;
});

function setMode(m) {
  mode = m;
  character.visible = m === 'foot';
  atv.visible = m === 'atv';
  plane.visible = m === 'plane';

  const pos = active.position.clone();
  const rotY = active.rotation.y;

  if (m === 'foot') {
    active = character;
    camDist = 8.5;
    document.getElementById('modeName').textContent = 'On Foot';
  } else if (m === 'atv') {
    active = atv;
    camDist = 12;
    document.getElementById('modeName').textContent = 'ATV';
  } else {
    active = plane;
    camDist = 19;
    document.getElementById('modeName').textContent = 'Airplane';
  }

  active.position.copy(pos);
  active.rotation.y = rotY;
  if (m !== 'plane') active.position.y = getTerrainHeight(pos.x, pos.z);
}

// ---------- Collision ----------
function resolveCollision(x, z, radius) {
  let nx = x, nz = z;
  for (const c of colliders) {
    const dx = nx - c.x;
    const dz = nz - c.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const minD = radius + c.radius;
    if (dist < minD && dist > 0.001) {
      const push = (minD - dist) / dist;
      nx += dx * push;
      nz += dz * push;
    }
  }
  return { x: nx, z: nz };
}

// ---------- Animation ----------
const clock = new THREE.Clock();
let walkCycle = 0;
let propSpin = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // FIXED movement – left/right no longer inverted
  const inputX = (keys.d ? 1 : 0) - (keys.a ? 1 : 0); // D = right, A = left
  const inputZ = (keys.w ? 1 : 0) - (keys.s ? 1 : 0); // W = forward

  let speed = CONFIG.WALK_SPEED;
  if (mode === 'atv') speed = CONFIG.ATV_SPEED * (keys.shift ? 1.5 : 1);
  if (mode === 'plane') speed = CONFIG.PLANE_SPEED * (keys.shift ? 1.4 : 1);

  if (inputX !== 0 || inputZ !== 0 || mode === 'plane') {
    const angle = camYaw;

    // Correct camera-relative movement
    let dx = Math.sin(angle) * inputZ * speed * dt + Math.cos(angle) * inputX * speed * dt;
    let dz = Math.cos(angle) * inputZ * speed * dt - Math.sin(angle) * inputX * speed * dt;

    let dy = 0;
    if (mode === 'plane') {
      if (keys.w) dy += 18 * dt;
      if (keys.s) dy -= 14 * dt;
      dy -= camPitch * 9 * dt;
    }

    let newX = active.position.x + dx;
    let newZ = active.position.z + dz;

    if (mode !== 'plane') {
      const rad = mode === 'atv' ? 2.4 : 1.2;
      const resolved = resolveCollision(newX, newZ, rad);
      newX = resolved.x;
      newZ = resolved.z;

      // Block water
      if (getRawElevation(newX, newZ) < CONFIG.WATER_LEVEL + 1.5) {
        newX = active.position.x;
        newZ = active.position.z;
      }
    }

    active.position.x = newX;
    active.position.z = newZ;

    if (mode === 'plane') {
      active.position.y += dy;
      const ground = getTerrainHeight(active.position.x, active.position.z) + 4;
      if (active.position.y < ground) active.position.y = ground;
    } else {
      active.position.y = getTerrainHeight(active.position.x, active.position.z);
    }

    if (Math.abs(dx) + Math.abs(dz) > 0.02) {
      active.rotation.y = Math.atan2(dx, dz);
    }

    // simple walk cycle
    if (mode === 'foot' && character.userData.limbs) {
      walkCycle += dt * (keys.shift ? 13 : 8.5);
      const swing = Math.sin(walkCycle) * 0.5;
      character.userData.limbs.lLeg.rotation.x = swing;
      character.userData.limbs.rLeg.rotation.x = -swing;
      character.userData.limbs.lArm.rotation.x = -swing * 0.6;
      character.userData.limbs.rArm.rotation.x = swing * 0.6;
    }
  }

  if (mode === 'plane' && plane.userData.prop) {
    propSpin += dt * 26;
    plane.userData.prop.rotation.z = propSpin;
  }

  // bounds
  const lim = CONFIG.HALF_SIZE_M * 0.95;
  active.position.x = Math.max(-lim, Math.min(lim, active.position.x));
  active.position.z = Math.max(-lim, Math.min(lim, active.position.z));

  // Camera follow
  const lookY = mode === 'plane' ? active.position.y + 1.0 : active.position.y + 1.5;
  const camX = active.position.x - Math.sin(camYaw) * camDist * Math.cos(camPitch);
  const camZ = active.position.z - Math.cos(camYaw) * camDist * Math.cos(camPitch);
  const camY = active.position.y + (mode === 'plane' ? 6.5 : 2.6) + Math.sin(camPitch) * camDist;

  camera.position.lerp(new THREE.Vector3(camX, camY, camZ), 1 - Math.pow(0.00065, dt));
  camera.lookAt(active.position.x, lookY, active.position.z);

  // UI
  const elev = mode === 'plane'
    ? (active.position.y / CONFIG.VERT_EXAG + (window._terrain?.minH || 0)).toFixed(1)
    : getRawElevation(active.position.x, active.position.z).toFixed(1);

  document.getElementById('elev').textContent = `Elevation: ${elev} m`;
  document.getElementById('pos').textContent = `X: ${active.position.x | 0}  Z: ${active.position.z | 0}`;

  composer.render();
}

// ---------- Boot ----------
async function start() {
  const progress = document.getElementById('progress');
  const status = document.getElementById('status');

  status.textContent = 'Building terrain…';
  await buildTerrain(scene, (p, msg) => {
    progress.style.width = `${p * 100}%`;
    if (msg) status.textContent = msg;
  });

  status.textContent = 'Adding foliage…';
  addForest(scene);
  addGroundCover(scene);

  // Spawn near cottage
  character.position.set(420, 0, -380);
  character.position.y = getTerrainHeight(character.position.x, character.position.z);
  atv.position.copy(character.position);
  plane.position.copy(character.position);
  plane.position.y += 14;

  document.getElementById('loading').style.display = 'none';
  animate();
}

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

start().catch(console.error);