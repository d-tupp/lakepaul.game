import * as THREE from 'three';
import * as CONFIG from './config.js';

let heights = null;
let minH = 0;
let maxH = 0;
let size = CONFIG.GRID_RES;

export function getRawElevation(wx, wz) {
  if (!heights) return 999;
  const u = wx / (2 * CONFIG.HALF_SIZE_M) + 0.5;
  const v = wz / (2 * CONFIG.HALF_SIZE_M) + 0.5;
  if (u < 0 || u > 1 || v < 0 || v > 1) return 999;
  const i = Math.min(size - 1, Math.max(0, (u * (size - 1)) | 0));
  const j = Math.min(size - 1, Math.max(0, (v * (size - 1)) | 0));
  return heights[j * size + i];
}

export function getTerrainHeight(wx, wz) {
  if (!heights) return 0;
  return (getRawElevation(wx, wz) - minH) * CONFIG.VERT_EXAG;
}

function lonLatToTile(lon, lat, z) {
  const n = 2 ** z;
  const x = Math.floor((lon + 180) / 360 * n);
  const latRad = lat * Math.PI / 180;
  const y = Math.floor((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n);
  return { x, y };
}

function decodeTerrarium(r, g, b) {
  return (r * 256 + g + b / 256) - 32768;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(url));
    img.src = url;
  });
}

const elevCache = new Map();
const satCache = new Map();

async function fetchElevTile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  if (elevCache.has(key)) return elevCache.get(key);
  const img = await loadImage(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, 256, 256).data;
  elevCache.set(key, data);
  return data;
}

async function fetchSatTile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  if (satCache.has(key)) return satCache.get(key);
  const img = await loadImage(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, 256, 256).data;
  satCache.set(key, data);
  return data;
}

async function sampleElev(lon, lat) {
  const { x, y } = lonLatToTile(lon, lat, CONFIG.TILE_ZOOM);
  const data = await fetchElevTile(CONFIG.TILE_ZOOM, x, y);
  const n = 2 ** CONFIG.TILE_ZOOM;
  const fx = ((lon + 180) / 360 * n - x) * 256;
  const latRad = lat * Math.PI / 180;
  const fy = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n - y) * 256;
  const px = Math.min(255, Math.max(0, fx | 0));
  const py = Math.min(255, Math.max(0, fy | 0));
  const i = (py * 256 + px) * 4;
  return decodeTerrarium(data[i], data[i + 1], data[i + 2]);
}

async function sampleSat(lon, lat) {
  const { x, y } = lonLatToTile(lon, lat, CONFIG.SAT_ZOOM);
  const data = await fetchSatTile(CONFIG.SAT_ZOOM, x, y);
  const n = 2 ** CONFIG.SAT_ZOOM;
  const fx = ((lon + 180) / 360 * n - x) * 256;
  const latRad = lat * Math.PI / 180;
  const fy = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n - y) * 256;
  const px = Math.min(255, Math.max(0, fx | 0));
  const py = Math.min(255, Math.max(0, fy | 0));
  const i = (py * 256 + px) * 4;
  return { r: data[i], g: data[i + 1], b: data[i + 2] };
}

export async function buildTerrain(scene, onProgress) {
  size = CONFIG.GRID_RES;
  heights = new Float32Array(size * size);
  const colors = new Float32Array(size * size * 3);
  const positions = [];
  const indices = [];

  const minLon = CONFIG.CENTER_LON - CONFIG.DEG_LON;
  const maxLon = CONFIG.CENTER_LON + CONFIG.DEG_LON;
  const minLat = CONFIG.CENTER_LAT - CONFIG.DEG_LAT;
  const maxLat = CONFIG.CENTER_LAT + CONFIG.DEG_LAT;

  // Collect tiles
  const elevTiles = new Set();
  const satTiles = new Set();
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const lon = minLon + (i / (size - 1)) * (maxLon - minLon);
      const lat = maxLat - (j / (size - 1)) * (maxLat - minLat);
      const et = lonLatToTile(lon, lat, CONFIG.TILE_ZOOM);
      const st = lonLatToTile(lon, lat, CONFIG.SAT_ZOOM);
      elevTiles.add(`${et.x},${et.y}`);
      satTiles.add(`${st.x},${st.y}`);
    }
  }

  let done = 0;
  const total = elevTiles.size + satTiles.size;

  for (const k of elevTiles) {
    const [x, y] = k.split(',').map(Number);
    try { await fetchElevTile(CONFIG.TILE_ZOOM, x, y); } catch {}
    done++;
    onProgress?.(done / total * 0.45, `Elevation ${done}/${total}`);
  }
  for (const k of satTiles) {
    const [x, y] = k.split(',').map(Number);
    try { await fetchSatTile(CONFIG.SAT_ZOOM, x, y); } catch {}
    done++;
    onProgress?.(done / total * 0.45, `Satellite ${done}/${total}`);
  }

  onProgress?.(0.5, 'Sampling heightmap…');

  minH = Infinity;
  maxH = -Infinity;

  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const lon = minLon + (i / (size - 1)) * (maxLon - minLon);
      const lat = maxLat - (j / (size - 1)) * (maxLat - minLat);
      const h = await sampleElev(lon, lat);
      heights[j * size + i] = h;
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;

      const sat = await sampleSat(lon, lat);
      let r = sat.r / 255, g = sat.g / 255, b = sat.b / 255;
      if (h < CONFIG.WATER_LEVEL) {
        r = 0.11; g = 0.27; b = 0.46;
      }
      const idx = (j * size + i) * 3;
      colors[idx] = r;
      colors[idx + 1] = g;
      colors[idx + 2] = b;
    }
  }

  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = (i / (size - 1) - 0.5) * 2 * CONFIG.HALF_SIZE_M;
      const z = (j / (size - 1) - 0.5) * 2 * CONFIG.HALF_SIZE_M;
      const y = (heights[j * size + i] - minH) * CONFIG.VERT_EXAG;
      positions.push(x, y, z);
    }
  }

  for (let j = 0; j < size - 1; j++) {
    for (let i = 0; i < size - 1; i++) {
      const a = j * size + i;
      const b = a + 1;
      const c = a + size;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    side: THREE.DoubleSide
  }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Water planes
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1a6a9c,
    transparent: true,
    opacity: 0.82,
    roughness: 0.15,
    metalness: 0.25
  });
  const waterY = (CONFIG.WATER_LEVEL - minH) * CONFIG.VERT_EXAG + 0.9;

  const mainLake = new THREE.Mesh(new THREE.CircleGeometry(980, 64), waterMat);
  mainLake.rotation.x = -Math.PI / 2;
  mainLake.position.set(-340, waterY, 50);
  scene.add(mainLake);

  [[1350, -880, 400], [-1250, 980, 310], [920, 1250, 270], [-980, -820, 350]].forEach(([x, z, r]) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), waterMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, waterY - 1.2, z);
    scene.add(m);
  });

  // expose for other modules
  window._terrain = { heights, minH, maxH, size, HALF_SIZE_M: CONFIG.HALF_SIZE_M, VERT_EXAG: CONFIG.VERT_EXAG };

  onProgress?.(0.85, 'Terrain ready');
  return { heights, minH, maxH, size };
}