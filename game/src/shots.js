// Screenshot scenes: deterministic setups the maker runs with ?shot=name so
// each screenshot shows the game at its best. Each scene builds its parts,
// steps the physics a fixed number of times, and freezes — so the captured
// frame is the same on every run.
import { setCliffsActive } from './physics.js';

const STEP = 1 / 60;

function stepWorld(world, count) {
  for (let i = 0; i < count; i++) world.step(STEP);
}

function bridgeParts(game) {
  const { registry } = game;
  // A beam bridge across the gap, pinned end to end.
  let prev = null;
  for (let i = 0; i < 4; i++) {
    const x = -4.5 + i * 3;
    const rec = registry.add('beam', x, 4.25, 0, 0, true);
    if (rec && prev) {
      registry.addJoint(prev.body, { x: x - 1.5, y: 4.25, z: 0 }, rec.body, { x: x - 1.5, y: 4.25, z: 0 });
    }
    prev = rec;
  }
  // Support struts leaning on the cliff edges.
  registry.add('beam', -4.2, 2.6, 0.8, 0.6, true);
  registry.add('beam', 4.2, 2.6, -0.8, -0.6, true);
}

function vehicle(game, x, y, speed) {
  const { registry } = game;
  const chassis = registry.add('beam', x, y, 0, 0, true);
  const w1 = registry.add('wheel', x - 1.0, y - 0.45, 0, 0, true);
  const w2 = registry.add('wheel', x + 1.0, y - 0.45, 0, 0, true);
  registry.add('block', x, y + 0.65, 0, 0, true);
  for (const part of [chassis, w1, w2]) {
    if (!part) continue;
    part.body.velocity.x = speed;
    part.body.velocity.y = 2.2;
    part.body.angularVelocity.z = -2;
  }
  return { chassis, w1, w2 };
}

export function applyShot(game, name) {
  const { registry, world, scene, cliffs, controls, tools } = game;
  registry.clearAll(true);
  scene.cliffMeshes.forEach((m) => { m.visible = false; });
  setCliffsActive(cliffs, false);
  scene.heightLine.visible = false;

  if (name === 'cover') {
    scene.cliffMeshes.forEach((m) => { m.visible = true; });
    setCliffsActive(cliffs, true);
    bridgeParts(game);
    vehicle(game, -2.5, 6.5, 7);
    const wrecker = registry.add('wrecker', 6, 13, -2, 0, true);
    if (wrecker) wrecker.body.velocity.set(-2, 0, 0);
    registry.add('ball', -7, 8, 2, 0, true);
    registry.add('crate', 7.5, 5.2, 1.5, 0, true);
    stepWorld(world, 42);
    controls.focusOn({ x: 0, y: 4, z: 0 }, 11, 0.9, 1.28);
    tools.setTool('wrecker');
    return true;
  }

  if (name === 'build') {
    // A tower half built, with parts stacked and one beam held mid-air.
    for (let level = 0; level < 4; level++) {
      registry.add('block', 0, 0.51 + level * 1.02, 0, 0, true);
      registry.add('block', level % 2 === 0 ? 1.05 : -1.05, 0.51 + level * 1.02, 0, 0, true);
    }
    registry.add('plank', 0, 4.7, 0, 0, true);
    registry.add('beam', 0, 5.6, 0, 0.35, true);
    const ball = registry.add('ball', -4, 0.5, 2, 0, true);
    if (ball) ball.body.velocity.x = 3;
    registry.add('wheel', 4, 0.6, -2, 0, true);
    stepWorld(world, 30);
    controls.focusOn({ x: 0, y: 3, z: 0 }, 9, 0.7, 1.25);
    tools.setTool('beam');
    return true;
  }

  if (name === 'chaos') {
    for (const x of [-2, 0, 2]) {
      for (let level = 0; level < 3; level++) {
        registry.add('crate', x, 0.61 + level * 1.22, 0, 0, true);
      }
    }
    registry.add('crate', 0, 4.3, 0, 0, true);
    game.detonateAt(0, 1.5, 0);
    for (let i = 0; i < 22; i++) {
      world.step(STEP);
      scene.stepParticles(STEP);
    }
    controls.focusOn({ x: 0, y: 2.5, z: 0 }, 10, 0.8, 1.22);
    tools.setTool('bomb');
    return true;
  }

  if (name === 'bridge') {
    scene.cliffMeshes.forEach((m) => { m.visible = true; });
    setCliffsActive(cliffs, true);
    bridgeParts(game);
    const load = registry.add('load', 0, 7.5, 0, 0, true);
    if (load) load.body.velocity.y = -1;
    vehicle(game, -6, 4.6, 3);
    stepWorld(world, 110);
    controls.focusOn({ x: 0, y: 4, z: 0 }, 12, 0.9, 1.28);
    tools.setTool('select');
    return true;
  }

  return false;
}
