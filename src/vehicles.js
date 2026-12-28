import * as THREE from 'three';

export function createCharacter() {
  const group = new THREE.Group();

  const skin  = new THREE.MeshStandardMaterial({ color: 0xe8c4a2, roughness: 0.8 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.7 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x1a365d, roughness: 0.75 });
  const shoes = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  const hairM = new THREE.MeshStandardMaterial({ color: 0x2c1e12, roughness: 0.9 });

  const legG = new THREE.CylinderGeometry(0.11, 0.13, 0.82, 8);
  const lLeg = new THREE.Mesh(legG, pants); lLeg.position.set(-0.17, 0.41, 0);
  const rLeg = new THREE.Mesh(legG, pants); rLeg.position.set( 0.17, 0.41, 0);

  const shoeG = new THREE.BoxGeometry(0.2, 0.11, 0.34);
  const lShoe = new THREE.Mesh(shoeG, shoes); lShoe.position.set(-0.17, 0.055, 0.06);
  const rShoe = new THREE.Mesh(shoeG, shoes); rShoe.position.set( 0.17, 0.055, 0.06);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.3), shirt);
  torso.position.y = 1.12;

  const armG = new THREE.CylinderGeometry(0.085, 0.095, 0.62, 8);
  const lArm = new THREE.Mesh(armG, skin); lArm.position.set(-0.36, 1.12, 0);
  const rArm = new THREE.Mesh(armG, skin); rArm.position.set( 0.36, 1.12, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), skin);
  head.position.y = 1.68;

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), hairM);
  hair.position.y = 1.78;
  hair.scale.set(1.05, 0.72, 1.05);

  [lLeg, rLeg, lShoe, rShoe, torso, lArm, rArm, head, hair].forEach(m => {
    m.castShadow = true;
    group.add(m);
  });

  group.userData.limbs = { lLeg, rLeg, lArm, rArm };
  return group;
}

export function createATV() {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xc53030, roughness: 0.55, metalness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 2.5), bodyMat);
  body.position.y = 0.55;

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 0.9), bodyMat);
  hood.position.set(0, 0.85, 0.7);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.3, 0.85), darkMat);
  seat.position.set(0, 0.95, -0.25);

  const wheelG = new THREE.CylinderGeometry(0.48, 0.48, 0.28, 10);
  wheelG.rotateZ(Math.PI / 2);

  const positions = [
    [-0.82, 0.48, 0.85],
    [ 0.82, 0.48, 0.85],
    [-0.82, 0.48, -0.85],
    [ 0.82, 0.48, -0.85]
  ];
  positions.forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wheelG, darkMat);
    w.position.set(x, y, z);
    group.add(w);
  });

  group.add(body, hood, seat);
  return group;
}

export function createPlane() {
  const group = new THREE.Group();

  const white = new THREE.MeshStandardMaterial({ color: 0xf0f4f8, roughness: 0.4, metalness: 0.15 });
  const blue  = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.45 });
  const dark  = new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.6 });

  const fuse = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 5.2), white);
  fuse.position.y = 1.15;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.65, 1.5), blue);
  cabin.position.set(0, 1.55, 0.5);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.12, 1.5), white);
  wing.position.set(0, 1.25, 0.2);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.1, 0.9), white);
  hStab.position.set(0, 1.3, -2.4);

  const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 1.0), blue);
  vStab.position.set(0, 1.9, -2.4);

  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.18), dark);
  prop.position.set(0, 1.15, 2.75);

  group.add(fuse, cabin, wing, hStab, vStab, prop);
  group.userData.prop = prop;
  return group;
}