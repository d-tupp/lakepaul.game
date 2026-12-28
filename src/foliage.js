import * as THREE from 'three';
import * as CONFIG from './config.js';
import { getTerrainHeight, getRawElevation } from './terrain.js';

export const colliders = [];

export function addForest(scene) {
  if (!window._terrain) return;

  const { heights, minH, size } = window._terrain;

  const pine1 = new THREE.MeshStandardMaterial({ color: 0x1a4d2e, roughness: 0.85 });
  const pine2 = new THREE.MeshStandardMaterial({ color: 0x246038, roughness: 0.85 });
  const decid = new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: 0.8 });
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.9 });
  const bushM  = new THREE.MeshStandardMaterial({ color: 0x3a7a42, roughness: 0.85 });

  const topG = new THREE.ConeGeometry(2.0, 6.2, 7);
  const midG = new THREE.ConeGeometry(2.85, 5.2, 7);
  const botG = new THREE.ConeGeometry(3.5, 4.4, 7);
  const decidG = new THREE.IcosahedronGeometry(3.4, 1);
  const trunkG = new THREE.CylinderGeometry(0.28, 0.48, 4.0, 7);
  const bushG  = new THREE.IcosahedronGeometry(1.3, 0);

  const maxP = 3200, maxD = 2800, maxB = 2500;

  const pTop = new THREE.InstancedMesh(topG, pine1, maxP);
  const pMid = new THREE.InstancedMesh(midG, pine2, maxP);
  const pBot = new THREE.InstancedMesh(botG, pine1, maxP);
  const dMesh = new THREE.InstancedMesh(decidG, decid, maxD);
  const tMesh = new THREE.InstancedMesh(trunkG, trunkM, maxP + maxD);
  const bMesh = new THREE.InstancedMesh(bushG, bushM, maxB);

  [pTop, pMid, pBot, dMesh, tMesh, bMesh].forEach(m => {
    m.castShadow = true;
    m.receiveShadow = true;
  });

  const dummy = new THREE.Object3D();
  let pC = 0, dC = 0, tC = 0, bC = 0;
  const step = Math.max(1, (size / 95) | 0);

  for (let j = 2; j < size - 2; j += step) {
    for (let i = 2; i < size - 2; i += step) {
      const h = heights[j * size + i];
      if (h < 196 || h > 279) continue;

      const x = (i / (size - 1) - 0.5) * 2 * CONFIG.HALF_SIZE_M + (Math.random() - 0.5) * 34;
      const z = (j / (size - 1) - 0.5) * 2 * CONFIG.HALF_SIZE_M + (Math.random() - 0.5) * 34;
      const y = (h - minH) * CONFIG.VERT_EXAG;
      const rnd = Math.random();

      if (rnd < 0.80) {
        const s = 0.55 + Math.random() * 1.25;
        const isPine = Math.random() > 0.37;

        if (isPine && pC < maxP) {
          dummy.position.set(x, y + 9.5 * s, z);
          dummy.scale.setScalar(s);
          dummy.rotation.y = Math.random() * 6.28;
          dummy.updateMatrix();
          pTop.setMatrixAt(pC, dummy.matrix);

          dummy.position.set(x, y + 6.4 * s, z);
          dummy.scale.set(s * 1.05, s, s * 1.05);
          dummy.updateMatrix();
          pMid.setMatrixAt(pC, dummy.matrix);

          dummy.position.set(x, y + 3.7 * s, z);
          dummy.scale.set(s * 1.12, s, s * 1.12);
          dummy.updateMatrix();
          pBot.setMatrixAt(pC, dummy.matrix);

          colliders.push({ x, z, radius: 2.25 * s });
          pC++;
        } else if (dC < maxD) {
          dummy.position.set(x, y + 5.4 * s, z);
          dummy.scale.set(s * 0.95, s * 0.88, s * 0.95);
          dummy.rotation.y = Math.random() * 6.28;
          dummy.updateMatrix();
          dMesh.setMatrixAt(dC++, dummy.matrix);
          colliders.push({ x, z, radius: 2.7 * s });
        }

        if (tC < maxP + maxD) {
          dummy.position.set(x, y + 2.0 * s, z);
          dummy.scale.set(s * 0.85, s, s * 0.85);
          dummy.updateMatrix();
          tMesh.setMatrixAt(tC++, dummy.matrix);
        }
      } else if (rnd < 0.95 && bC < maxB) {
        const s = 0.4 + Math.random() * 1.1;
        dummy.position.set(x, y + 0.85 * s, z);
        dummy.scale.set(s, s * 0.7, s);
        dummy.rotation.y = Math.random() * 6.28;
        dummy.updateMatrix();
        bMesh.setMatrixAt(bC++, dummy.matrix);
      }
    }
  }

  pTop.count = pC; pMid.count = pC; pBot.count = pC;
  dMesh.count = dC; tMesh.count = tC; bMesh.count = bC;

  scene.add(pTop, pMid, pBot, dMesh, tMesh, bMesh);
  console.log(`Forest planted: ${pC} pines, ${dC} deciduous, ${bC} bushes`);
}

export function addGroundCover(scene) {
  if (!window._terrain) return;
  const { heights, minH, size } = window._terrain;

  const rockM = new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 0.9 });
  const logM  = new THREE.MeshStandardMaterial({ color: 0x5a3e28, roughness: 0.95 });

  const rockG = new THREE.DodecahedronGeometry(1.1, 0);
  const logG  = new THREE.CylinderGeometry(0.22, 0.28, 2.6, 6);

  const maxR = 520, maxL = 170;
  const rocks = new THREE.InstancedMesh(rockG, rockM, maxR);
  const logs  = new THREE.InstancedMesh(logG, logM, maxL);
  rocks.castShadow = logs.castShadow = true;

  const dummy = new THREE.Object3D();
  let rC = 0, lC = 0;
  const step = Math.max(2, (size / 48) | 0);

  for (let j = 3; j < size - 3; j += step) {
    for (let i = 3; i < size - 3; i += step) {
      const h = heights[j * size + i];
      if (h < 198 || h > 276) continue;

      const x = (i / (size - 1) - 0.5) * 2 * CONFIG.HALF_SIZE_M + (Math.random() - 0.5) * 24;
      const z = (j / (size - 1) - 0.5) * 2 * CONFIG.HALF_SIZE_M + (Math.random() - 0.5) * 24;
      const y = (h - minH) * CONFIG.VERT_EXAG;

      if (Math.random() < 0.24 && rC < maxR) {
        const s = 0.5 + Math.random() * 1.5;
        dummy.position.set(x, y + 0.4 * s, z);
        dummy.scale.set(s, s * 0.65, s);
        dummy.rotation.set(Math.random(), Math.random(), Math.random());
        dummy.updateMatrix();
        rocks.setMatrixAt(rC++, dummy.matrix);
        colliders.push({ x, z, radius: 1.25 * s });
      }

      if (Math.random() < 0.07 && lC < maxL) {
        dummy.position.set(x, y + 0.28, z);
        dummy.scale.setScalar(0.75 + Math.random() * 0.6);
        dummy.rotation.set(0, Math.random() * 6.28, (Math.random() - 0.5) * 0.4);
        dummy.updateMatrix();
        logs.setMatrixAt(lC++, dummy.matrix);
      }
    }
  }

  rocks.count = rC;
  logs.count = lC;
  scene.add(rocks, logs);
}