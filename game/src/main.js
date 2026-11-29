// Boot and game loop: builds the world, wires every module together, steps
// the physics on a fixed timestep, and renders. Also owns the collision
// sounds, beam breakage, keyboard shortcuts, save/load and the score.
import * as THREE from 'three';
import { createWorld, explode, MAX_BODIES } from './physics.js';
import { createScene } from './scene.js';
import { createRegistry } from './parts.js';
import { createControls } from './controls.js';
import { createTools } from './tools.js';
import { createChallenges } from './challenges.js';
import { createUI } from './ui.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('view');
const scene = createScene(canvas);
const audio = createAudio();
const errors = [];
window.addEventListener('error', (event) => { errors.push(String(event.message)); });
window.__tumbleworks = { errors, ready: false };

let breakQueue = [];
let lastThudAt = 0;

const worldBundle = createWorld(() => {});
const world = worldBundle.world;
const registry = createRegistry(world, scene.scene);
const controls = createControls(scene.camera, canvas);
const game = {
  registry, world, scene, controls, audio,
  cliffs: worldBundle.cliffs,
  tools: null, challenges: null, ui: null,
  score: 0,
  paused: false,
  shotMode: false,
  addScore(n) {
    game.score += n;
    try {
      const best = Number(localStorage.getItem('tumbleworks-best-score') || 0);
      if (game.score > best) localStorage.setItem('tumbleworks-best-score', String(game.score));
    } catch { /* storage is a bonus */ }
  },
  detonateAt(x, y, z) {
    const centre = new THREE.Vector3(x, y, z);
    const hit = explode(world, centre, 7, 16);
    scene.burst(centre, 90, 0xff7a2d, 12);
    return hit;
  },
  burst(at, count, color, speed) { scene.burst(at, count, color, speed); },
};
game.ui = createUI(game);
game.tools = createTools(game);
game.challenges = createChallenges(game);
game.ui.bind();

// Collision sounds and breakage: attached to every body as it is added.
const baseAdd = registry.add.bind(registry);
registry.add = (kind, x, y, z, angleY, quiet) => {
  const record = baseAdd(kind, x, y, z, angleY, quiet);
  if (!record) return record;
  const body = record.body;
  body.addEventListener('collide', (event) => {
    const speed = Math.abs(event.contact.getImpactVelocityAlongNormal());
    const now = performance.now();
    if (speed > 1.2 && now - lastThudAt > 70) {
      lastThudAt = now;
      audio.thud(speed);
    }
    const def = body.userData.def;
    if (def && def.breakSpeed < 90 && speed > def.breakSpeed && !breakQueue.includes(record)) {
      breakQueue.push(record);
    }
  });
  return record;
};

function breakPart(record) {
  const p = record.body.position;
  scene.burst(new THREE.Vector3(p.x, p.y, p.z), 26, 0xf2a33c, 7);
  audio.snap();
  registry.remove(record);
  game.addScore(5);
  game.ui.toast('Beam snapped under the stress');
}

function starterScene() {
  registry.add('block', -3, 0.51, -2, 0, true);
  registry.add('block', -3, 1.53, -2, 0, true);
  registry.add('plank', -3, 2.2, -2, 0, true);
  registry.add('beam', -1.2, 0.4, -2, 0.5, true);
  registry.add('ball', 1.5, 0.5, -1, 0, true);
  registry.add('wheel', 3, 0.6, 1, 0, true);
  registry.add('crate', 4.5, 0.61, -2.5, 0, true);
  registry.add('crate', 4.5, 1.83, -2.5, 0, true);
}

function saveBuild() {
  try {
    localStorage.setItem('tumbleworks-save', JSON.stringify(registry.serialize()));
    game.ui.toast(`Build saved — ${registry.parts.size} parts`);
  } catch { game.ui.toast('Save failed: storage unavailable'); }
}

function loadBuild() {
  try {
    const raw = localStorage.getItem('tumbleworks-save');
    if (!raw) { game.ui.toast('No saved build yet'); return; }
    registry.load(JSON.parse(raw));
    game.ui.toast('Build loaded');
  } catch { game.ui.toast('Load failed'); }
}

function bestScore() {
  try { return Number(localStorage.getItem('tumbleworks-best-score') || 0); } catch { return 0; }
}

// Pointer and keyboard input.
canvas.addEventListener('pointerdown', (event) => game.tools.handlePointerDown(event));
window.addEventListener('pointermove', (event) => game.tools.handlePointerMove(event));
window.addEventListener('pointerup', (event) => game.tools.handlePointerUp(event));
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
canvas.addEventListener('wheel', (event) => { event.preventDefault(); controls.zoom(event.deltaY); }, { passive: false });

window.addEventListener('keydown', (event) => {
  if (event.target && (event.target.tagName === 'SELECT' || event.target.tagName === 'INPUT')) return;
  const key = event.key.toLowerCase();
  const toolKeys = { 1: 'select', 2: 'beam', 3: 'block', 4: 'plank', 5: 'ball', 6: 'wheel', 7: 'pin', 8: 'wrecker', 9: 'bomb', 0: 'erase' };
  if ((event.ctrlKey || event.metaKey) && key === 'z') { event.preventDefault(); registry.undo(); return; }
  if (toolKeys[event.key]) { game.tools.setTool(toolKeys[event.key]); return; }
  if (key === 'r') game.tools.rotateGhost();
  else if (key === ' ') { event.preventDefault(); game.paused = !game.paused; game.ui.toast(game.paused ? 'Paused' : 'Running'); }
  else if (key === 'q') game.tools.quake();
  else if (key === 'g') { const p = controls.target; game.tools.gust({ clientX: window.innerWidth / 2, clientY: window.innerHeight / 2 }); void p; }
  else if (key === 's') saveBuild();
  else if (key === 'l') loadBuild();
  else if (key === 'h') { const help = document.getElementById('help'); help.style.display = help.style.display === 'block' ? 'none' : 'block'; }
  else if (key === 'escape') { document.getElementById('help').style.display = 'none'; }
});

function resize() {
  scene.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

// Shot mode: a fixed scene for screenshots, frozen after its setup steps.
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) {
  game.shotMode = true;
  game.paused = true;
  applyShot(game, shotName);
  registry.syncMeshes();
} else {
  starterScene();
}

// Fixed-timestep loop.
let lastTime = performance.now();
let accumulator = 0;
let fpsEma = 60;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  fpsEma = fpsEma * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
  if (!game.paused) {
    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < 3) {
      world.step(STEP);
      accumulator -= STEP;
      steps++;
    }
    if (steps === 3) accumulator = 0;
    for (const record of breakQueue) breakPart(record);
    breakQueue = [];
    game.challenges.tick(dt);
    scene.stepParticles(dt);
  }
  registry.syncMeshes();
  scene.renderer.render(scene.scene, scene.camera);
  const mode = game.shotMode ? `Shot ${shotName}` : game.challenges.current === 'free' ? 'Free play' : game.challenges.current;
  game.ui.setStats(registry.parts.size, registry.joints.length, game.score, bestScore(), Math.round(fpsEma), mode);
}

requestAnimationFrame(frame);
window.__tumbleworks.ready = true;
window.__tumbleworks.game = game;
