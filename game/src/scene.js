// Three.js scene: renderer, sky, lights, ground grid, cliff slabs for the
// bridge trial, and the dust and debris particles the game throws around.
import * as THREE from 'three';

export const PART_COLORS = {
  beam: 0xf2a33c,
  block: 0x2e7f7a,
  plank: 0xc4552d,
  ball: 0xe8d44d,
  wheel: 0x3a3f4a,
  crate: 0x9a6b3f,
  wrecker: 0x22242a,
  load: 0xb03a5b,
};

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fc3d9);
  scene.fog = new THREE.Fog(0x8fc3d9, 55, 120);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);

  const sun = new THREE.DirectionalLight(0xfff2d0, 2.4);
  sun.position.set(18, 30, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -30;
  sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -30;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbfe3f0, 0x8a7a5e, 1.1));

  // Ground: a big warm slab with a painted grid so placement reads clearly.
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(90, 1, 90),
    new THREE.MeshStandardMaterial({ color: 0x7fae7a, roughness: 0.95 }),
  );
  ground.position.y = -0.5;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(60, 60, 0x4c7a4a, 0x6d9a68);
  grid.position.y = 0.02;
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  scene.add(grid);

  // Cliff slabs for the bridge trial (hidden until the challenge starts).
  const cliffMeshes = [];
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x8d7d6b, roughness: 1 });
  for (const side of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(8, 2, 6), cliffMat);
    slab.position.set(side * 8, 3, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    slab.visible = false;
    scene.add(slab);
    cliffMeshes.push(slab);
  }

  // Gold height line for the tower trial.
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffd23e });
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-6, 8, -6), new THREE.Vector3(6, 8, -6),
    new THREE.Vector3(6, 8, 6), new THREE.Vector3(-6, 8, 6),
    new THREE.Vector3(-6, 8, -6),
  ]);
  const heightLine = new THREE.Line(lineGeo, lineMat);
  heightLine.visible = false;
  scene.add(heightLine);

  // Distant hills and a few clouds so the horizon is not empty.
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x5d8a6a, roughness: 1 });
  for (const [x, z, r] of [[-38, -30, 16], [30, -38, 20], [-8, -44, 18], [42, 18, 14]]) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), hillMat);
    hill.scale.y = 0.35;
    hill.position.set(x, -1, z);
    scene.add(hill);
  }
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.9 });
  for (const [x, y, z] of [[-20, 22, -30], [8, 26, -36], [26, 20, -28]]) {
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(3, 10, 8), cloudMat);
    cloud.scale.set(2.2, 0.7, 1.2);
    cloud.position.set(x, y, z);
    scene.add(cloud);
  }

  // Particle pool for dust puffs and explosion debris.
  const particleCount = 320;
  const particleGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particles = new THREE.Points(particleGeo, new THREE.PointsMaterial({
    color: 0xffd9a0, size: 0.35, transparent: true, opacity: 0.95,
  }));
  particles.visible = false;
  particles.frustumCulled = false;
  scene.add(particles);
  const particleVel = [];
  for (let i = 0; i < particleCount; i++) particleVel.push(new THREE.Vector3());
  let particleLife = 0;

  function burst(at, count, color, speed) {
    const pos = particleGeo.attributes.position;
    let placed = 0;
    for (let i = 0; i < particleCount && placed < count; i++) {
      const idx = (burstCursor + i) % particleCount;
      pos.setXYZ(idx, at.x, at.y, at.z);
      const a = Math.random() * Math.PI * 2;
      const b = (Math.random() - 0.3) * Math.PI;
      const s = speed * (0.4 + Math.random() * 0.8);
      particleVel[idx].set(Math.cos(a) * Math.cos(b) * s, Math.abs(Math.sin(b)) * s + 2, Math.sin(a) * Math.cos(b) * s);
      placed++;
    }
    burstCursor = (burstCursor + placed) % particleCount;
    particles.material.color.setHex(color);
    particles.visible = true;
    particleLife = 1;
  }
  let burstCursor = 0;

  function stepParticles(dt) {
    if (particleLife <= 0) { particles.visible = false; return; }
    particleLife -= dt * 0.9;
    const pos = particleGeo.attributes.position;
    for (let i = 0; i < particleCount; i++) {
      pos.setXYZ(i,
        pos.getX(i) + particleVel[i].x * dt,
        Math.max(0.05, pos.getY(i) + particleVel[i].y * dt),
        pos.getZ(i) + particleVel[i].z * dt);
      particleVel[i].y -= 9 * dt;
      particleVel[i].multiplyScalar(1 - 0.6 * dt);
    }
    pos.needsUpdate = true;
    particles.material.opacity = Math.max(0, particleLife);
    if (particleLife <= 0) particles.visible = false;
  }

  function resize(w, h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  return {
    renderer, scene, camera, sun, cliffMeshes, heightLine,
    burst, stepParticles, resize,
  };
}

// One mesh per part kind, cloned for every body; the game syncs mesh from body.
export function makePartMesh(kind) {
  const color = PART_COLORS[kind] ?? 0x888888;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05 });
  let geo;
  if (kind === 'beam') geo = new THREE.BoxGeometry(3, 0.3, 0.3);
  else if (kind === 'block') geo = new THREE.BoxGeometry(1, 1, 1);
  else if (kind === 'plank') geo = new THREE.BoxGeometry(2, 0.16, 1);
  else if (kind === 'ball') geo = new THREE.SphereGeometry(0.5, 20, 14);
  else if (kind === 'wheel') { geo = new THREE.CylinderGeometry(0.6, 0.6, 0.35, 20); geo.rotateX(Math.PI / 2); }
  else if (kind === 'crate') geo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
  else if (kind === 'wrecker') geo = new THREE.SphereGeometry(0.9, 20, 14);
  else geo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Ghost preview mesh: same shape, see-through, so placement is exact.
export function makeGhostMesh(kind) {
  const mesh = makePartMesh(kind);
  mesh.material = mesh.material.clone();
  mesh.material.transparent = true;
  mesh.material.opacity = 0.45;
  mesh.castShadow = false;
  return mesh;
}
