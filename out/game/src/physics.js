// Physics world: one cannon.js world, gravity, ground, and the body factory
// every part in the game is built through. Units are metres, mass in kg.
const CANNON = window.CANNON;

export const GRAVITY = -18;
export const MAX_BODIES = 220;

export function createWorld(onCollide) {
  const world = new CANNON.World();
  world.gravity.set(0, GRAVITY, 0);
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = true;
  world.solver.iterations = 12;
  world.defaultContactMaterial.friction = 0.45;
  world.defaultContactMaterial.restitution = 0.12;

  const groundBody = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
  groundBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
  groundBody.userData = { kind: 'ground' };
  world.addBody(groundBody);

  // Two cliff slabs for the bridge trial live in the world as static bodies
  // so a bridge can rest on them; they are far apart and out of the way in
  // free play. They are toggled visible by the challenge code.
  const cliffMaterial = new CANNON.Material('cliff');
  const cliffs = [];
  for (const side of [-1, 1]) {
    const slab = new CANNON.Body({ mass: 0, material: cliffMaterial });
    slab.addShape(new CANNON.Box(new CANNON.Vec3(4, 1, 3)));
    slab.position.set(side * 8, 3, 0);
    slab.userData = { kind: 'cliff' };
    slab.collisionResponse = 0;
    world.addBody(slab);
    cliffs.push(slab);
  }
  world.addEventListener('postStep', () => onCollide(world));
  return { world, groundBody, cliffs };
}

export function setCliffsActive(cliffs, active) {
  for (const slab of cliffs) slab.collisionResponse = active ? 1 : 0;
}

// Shape catalog: half extents for boxes, radius for spheres and wheels.
export const PART_DEFS = {
  beam:   { label: 'Beam',   shape: 'box',    half: [1.5, 0.15, 0.15], mass: 2.0, breakSpeed: 9 },
  block:  { label: 'Block',  shape: 'box',    half: [0.5, 0.5, 0.5],   mass: 3.0, breakSpeed: 14 },
  plank:  { label: 'Plank',  shape: 'box',    half: [1.0, 0.08, 0.5],  mass: 1.5, breakSpeed: 9 },
  ball:   { label: 'Ball',   shape: 'sphere', radius: 0.5,             mass: 2.0, breakSpeed: 99 },
  wheel:  { label: 'Wheel',  shape: 'cylinder', radius: 0.6, height: 0.35, mass: 4.0, breakSpeed: 99 },
  crate:  { label: 'Crate',  shape: 'box',    half: [0.6, 0.6, 0.6],   mass: 5.0, breakSpeed: 14 },
  wrecker:{ label: 'Wrecker', shape: 'sphere', radius: 0.9,            mass: 30.0, breakSpeed: 99 },
  load:   { label: 'Load',   shape: 'box',    half: [0.7, 0.7, 0.7],   mass: 9.0, breakSpeed: 99 },
};

export function makeBody(kind, x, y, z, angleY) {
  const def = PART_DEFS[kind];
  const body = new CANNON.Body({ mass: def.mass });
  if (def.shape === 'box') {
    body.addShape(new CANNON.Box(new CANNON.Vec3(def.half[0], def.half[1], def.half[2])));
  } else if (def.shape === 'sphere') {
    body.addShape(new CANNON.Sphere(def.radius));
  } else {
    // Cannon cylinders point along Y; turn the axle to Z so the wheel rolls on X.
    body.addShape(new CANNON.Cylinder(def.radius, def.radius, def.height, 14));
    body.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
  }
  body.position.set(x, y, z);
  if (angleY) {
    const spin = new CANNON.Quaternion();
    spin.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), angleY);
    body.quaternion = spin.mult(body.quaternion);
  }
  body.allowSleep = true;
  body.sleepSpeedLimit = 0.25;
  body.sleepTimeLimit = 0.6;
  body.userData = { kind, def, born: performance.now() };
  return body;
}

// Radial explosion: shove every dynamic body away from the blast centre.
export function explode(world, centre, radius, power) {
  const hit = [];
  for (const body of world.bodies) {
    if (body.mass === 0) continue;
    const dx = body.position.x - centre.x;
    const dy = body.position.y - centre.y;
    const dz = body.position.z - centre.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist > radius || dist < 0.001) continue;
    const fall = 1 - dist / radius;
    const push = power * fall;
    body.wakeUp();
    body.velocity.x += (dx / dist) * push;
    body.velocity.y += (dy / dist) * push + push * 0.55;
    body.velocity.z += (dz / dist) * push;
    body.angularVelocity.x += (Math.random() - 0.5) * 6;
    body.angularVelocity.z += (Math.random() - 0.5) * 6;
    hit.push(body);
  }
  return hit.length;
}

export function shakeGround(world, strength) {
  for (const body of world.bodies) {
    if (body.mass === 0 || body.position.y > 0.4) continue;
    body.wakeUp();
    body.velocity.x += (Math.random() - 0.5) * strength;
    body.velocity.z += (Math.random() - 0.5) * strength;
    body.velocity.y += Math.random() * strength * 0.4;
  }
}
