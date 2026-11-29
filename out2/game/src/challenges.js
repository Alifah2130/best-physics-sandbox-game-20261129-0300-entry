// Challenges: three goal modes on top of free play. Each one sets up its own
// arena, runs a test phase, and scores a pass or a fail. Best results persist
// in local storage so a good build is remembered.
import * as THREE from 'three';
import { setCliffsActive } from './physics.js';

const DESCRIPTIONS = {
  free: 'No goal — just build and break things.',
  bridge: 'Span the gap between the two cliffs with your own parts, then run the load test. The load crate must stay up for 3 seconds.',
  tower: 'Build a tower inside the marked square that reaches the gold line at 8 metres, then survive the quake test.',
  knockdown: 'Three wrecking balls, one stack of target crates. Flatten every target crate to the ground to win.',
};

export function createChallenges(game) {
  const { registry, world, scene, cliffs, audio, burst } = game;
  let current = 'free';
  let phase = 'idle'; // idle | building | testing | done
  let testTimer = 0;
  let loadCrate = null;
  let shotsLeft = 3;
  let targets = [];
  let quakeDone = false;

  function describe() {
    return DESCRIPTIONS[current];
  }

  function setChallenge(name) {
    resetArena();
    current = name;
    phase = 'idle';
    scene.cliffMeshes.forEach((m) => { m.visible = name === 'bridge'; });
    setCliffsActive(cliffs, name === 'bridge');
    scene.heightLine.visible = name === 'tower';
    game.ui.setChallengeText(describe(), '');
    game.ui.setResult('', '');
    if (name === 'knockdown') buildKnockdownStack();
    if (name === 'bridge') game.ui.setResult('Build across the gap, then press Test it.', '');
  }

  function resetArena() {
    registry.clearAll(true);
    loadCrate = null;
    targets = [];
    shotsLeft = 3;
    quakeDone = false;
    phase = 'idle';
  }

  function buildKnockdownStack() {
    const xs = [-2, 0, 2];
    for (const x of xs) {
      for (let level = 0; level < 3; level++) {
        const rec = registry.add('crate', x, 0.61 + level * 1.22, 0, 0, true);
        if (rec) targets.push(rec.body.id);
      }
    }
    const top = registry.add('crate', 0, 0.61 + 3 * 1.22, 0, 0, true);
    if (top) targets.push(top.body.id);
    game.ui.setResult('Stack built — drop wrecking balls on it.', '');
  }

  function start() {
    if (current === 'free') { game.ui.setResult('Pick a challenge first.', 'bad'); return; }
    if (phase === 'testing') return;
    phase = 'building';
    game.ui.setResult('Building… press Test it when ready.', '');
    game.ui.setMode(current);
  }

  function test() {
    if (current === 'free' || phase === 'testing') return;
    phase = 'testing';
    testTimer = 0;
    if (current === 'bridge') {
      loadCrate = registry.add('load', 0, 9, 0, 0, true);
      game.ui.setResult('Load test running… hold the crate up for 3 seconds.', '');
    } else if (current === 'tower') {
      quakeDone = false;
      game.tools.quake();
      game.ui.setResult('Quake test running…', '');
    } else if (current === 'knockdown') {
      game.ui.setResult('Drop wrecking balls (tool 8) — 3 shots.', '');
      game.tools.setTool('wrecker');
    }
  }

  function tick(dt) {
    if (phase !== 'testing') return;
    testTimer += dt;
    if (current === 'bridge') {
      if (!loadCrate || !registry.parts.has(loadCrate.body.id)) { fail('The load crate fell through.'); return; }
      const p = loadCrate.body.position;
      if (p.y < 2.2) { fail('The bridge gave way under the load.'); return; }
      if (testTimer >= 3) pass('Bridge held the load — 150 points.');
    } else if (current === 'tower') {
      if (testTimer > 1 && !quakeDone) { quakeDone = true; game.tools.quake(); }
      if (testTimer >= 4) {
        let top = 0;
        for (const { body } of registry.parts.values()) {
          if (body.position.y > top) top = body.position.y;
        }
        if (top >= 7.6) pass(`Tower still stands at ${top.toFixed(1)} m — 150 points.`);
        else fail(`Tower topped out at ${top.toFixed(1)} m — below the line.`);
      }
    } else if (current === 'knockdown') {
      const standing = targets.filter((id) => {
        const rec = registry.parts.get(id);
        return rec && rec.body.position.y > 1.4;
      });
      if (standing.length === 0) { pass('Every target crate flattened — 150 points.'); return; }
      if (testTimer >= 45) fail(`${standing.length} target crates still standing.`);
    }
  }

  function pass(message) {
    phase = 'done';
    game.addScore(150);
    burst(new THREE.Vector3(0, 6, 0), 120, 0xffd23e, 10);
    audio.win();
    game.ui.setResult(message, 'good');
    saveBest(current, true);
  }

  function fail(message) {
    phase = 'done';
    audio.lose();
    game.ui.setResult(message, 'bad');
  }

  function saveBest(name, won) {
    try {
      const key = 'tumbleworks-best';
      const best = JSON.parse(localStorage.getItem(key) || '{}');
      best[name] = (best[name] || 0) + (won ? 1 : 0);
      localStorage.setItem(key, JSON.stringify(best));
    } catch { /* storage unavailable; best counts are a bonus */ }
  }

  function loadBest() {
    try { return JSON.parse(localStorage.getItem('tumbleworks-best') || '{}'); } catch { return {}; }
  }

  return {
    get current() { return current; },
    get phase() { return phase; },
    get shotsLeft() { return shotsLeft; },
    describe, setChallenge, start, test, tick, resetArena, loadBest,
  };
}
