// Build tools: the toolbar's state, the ghost preview that follows the
// mouse, placement with grid snap, dragging bodies, pinning joints, erasing,
// and the chaos tools (wrecker, bomb, wind).
import * as THREE from 'three';
import { makeGhostMesh } from './scene.js';
import { explode, shakeGround } from './physics.js';

export const TOOL_DEFS = {
  select: { label: 'Move', key: '1' },
  beam: { label: 'Beam', key: '2' },
  block: { label: 'Block', key: '3' },
  plank: { label: 'Plank', key: '4' },
  ball: { label: 'Ball', key: '5' },
  wheel: { label: 'Wheel', key: '6' },
  pin: { label: 'Pin joint', key: '7' },
  wrecker: { label: 'Wrecker', key: '8' },
  bomb: { label: 'Bomb', key: '9' },
  erase: { label: 'Erase', key: '0' },
};

const PLACE_KINDS = ['beam', 'block', 'plank', 'ball', 'wheel'];
const REST_HEIGHT = { beam: 0.16, block: 0.51, plank: 0.09, ball: 0.5, wheel: 0.6, crate: 0.61, wrecker: 0.9, load: 0.71 };

export function createTools(game) {
  const { registry, world, scene, controls, audio, burst } = game;
  let tool = 'select';
  let ghost = null;
  let ghostAngle = 0;
  let pinFirst = null; // { record, point }
  let dragConstraint = null;
  let dragBody = null;
  let mouseDownAt = null;
  let orbiting = false;
  let panning = false;
  let lastX = 0;
  let lastY = 0;

  function setTool(name) {
    tool = name;
    pinFirst = null;
    clearGhost();
    document.querySelectorAll('#toolbar [data-tool]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === name);
    });
    if (PLACE_KINDS.includes(name)) showGhost(name);
    game.ui.setMode(tool);
  }

  function clearGhost() {
    if (ghost) { scene.scene.remove(ghost); ghost = null; }
  }

  function showGhost(kind) {
    clearGhost();
    ghost = makeGhostMesh(kind);
    ghost.visible = false;
    scene.scene.add(ghost);
  }

  function snap(v) { return Math.round(v * 2) / 2; }

  function ghostPosition(event) {
    const point = controls.groundPoint(event);
    if (!point) return null;
    return new THREE.Vector3(snap(point.x), 0, snap(point.z));
  }

  function placeAt(event) {
    const pos = ghostPosition(event);
    if (!pos) return;
    const kind = tool;
    const y = REST_HEIGHT[kind] ?? 0.5;
    const record = registry.add(kind, pos.x, y, pos.z, ghostAngle);
    if (record) {
      audio.place();
      burst(new THREE.Vector3(pos.x, y, pos.z), 8, 0xffffff, 2);
      game.ui.toast(`${kind} placed — ${registry.parts.size} parts`);
    }
  }

  function dropWrecker(event) {
    const pos = ghostPosition(event);
    if (!pos) return;
    const record = registry.add('wrecker', pos.x, 14, pos.z, 0);
    if (record) { audio.whoosh(); game.ui.toast('Wrecking ball incoming'); }
  }

  function detonate(event) {
    const pos = ghostPosition(event);
    if (!pos) return;
    const centre = new THREE.Vector3(pos.x, 1.2, pos.z);
    const hit = explode(world, centre, 7, 16);
    burst(centre, 90, 0xff7a2d, 12);
    audio.boom();
    game.ui.toast(`Boom — ${hit} parts thrown`);
    game.addScore(Math.min(hit, 10));
  }

  function gust(event) {
    const pos = ghostPosition(event);
    if (!pos) return;
    for (const { body } of registry.parts.values()) {
      if (body.mass === 0) continue;
      const dx = body.position.x - pos.x;
      const dz = body.position.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 9) continue;
      body.wakeUp();
      body.velocity.x += (dx / Math.max(1, dist)) * 7 + 4;
      body.velocity.z += (dz / Math.max(1, dist)) * 7;
      body.velocity.y += 2;
    }
    burst(new THREE.Vector3(pos.x, 2, pos.z), 40, 0xbfe3f0, 9);
    audio.whoosh();
    game.ui.toast('Wind gust');
  }

  function pickRecord(event) {
    const meshes = [...registry.parts.values()].map((r) => r.mesh);
    const hit = controls.pickBody(event, meshes);
    if (!hit) return null;
    const record = [...registry.parts.values()].find((r) => r.mesh === hit.object);
    return record ? { record, point: hit.point } : null;
  }

  function startDrag(event, record, point) {
    const CANNON = window.CANNON;
    dragBody = record.body;
    const pivot = new CANNON.Vec3(point.x - record.body.position.x, point.y - record.body.position.y, point.z - record.body.position.z);
    const mouseBody = new CANNON.Body({ mass: 0 });
    mouseBody.addShape(new CANNON.Sphere(0.05));
    mouseBody.position.set(point.x, point.y, point.z);
    mouseBody.userData = { kind: 'mouse' };
    world.addBody(mouseBody);
    dragConstraint = new CANNON.PointToPointConstraint(record.body, pivot, mouseBody, new CANNON.Vec3(0, 0, 0), 30);
    world.addConstraint(dragConstraint);
    dragConstraint.mouseBody = mouseBody;
    record.body.wakeUp();
  }

  function moveDrag(event) {
    if (!dragConstraint) return;
    const point = controls.groundPoint(event);
    if (!point) return;
    const mouseBody = dragConstraint.mouseBody;
    mouseBody.position.set(point.x, Math.max(1.2, point.y + 2.5), point.z);
    mouseBody.velocity.set(0, 0, 0);
  }

  function endDrag() {
    if (!dragConstraint) return;
    world.removeConstraint(dragConstraint);
    world.removeBody(dragConstraint.mouseBody);
    dragConstraint = null;
    dragBody = null;
  }

  function handlePointerDown(event) {
    audio.unlock();
    lastX = event.clientX;
    lastY = event.clientY;
    mouseDownAt = { x: event.clientX, y: event.clientY };
    if (event.button === 1 || (event.button === 0 && event.shiftKey)) { panning = true; return; }
    if (event.button === 2) { orbiting = true; return; }
    if (event.button !== 0) return;
    if (tool === 'select') {
      const picked = pickRecord(event);
      if (picked) startDrag(event, picked.record, picked.point);
      else orbiting = true;
    }
  }

  function handlePointerMove(event) {
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    if (panning) { controls.pan(dx, dy); return; }
    if (orbiting) { controls.orbit(dx, dy); return; }
    if (dragConstraint) { moveDrag(event); return; }
    if (ghost) {
      const pos = ghostPosition(event);
      if (pos) {
        ghost.visible = true;
        const kind = tool;
        ghost.position.set(pos.x, REST_HEIGHT[kind] ?? 0.5, pos.z);
        ghost.rotation.y = ghostAngle;
      } else ghost.visible = false;
    }
  }

  function handlePointerUp(event) {
    const moved = mouseDownAt ? Math.hypot(event.clientX - mouseDownAt.x, event.clientY - mouseDownAt.y) : 99;
    const wasOrbiting = orbiting;
    const wasPanning = panning;
    orbiting = false;
    panning = false;
    if (dragConstraint) { endDrag(); mouseDownAt = null; return; }
    if (event.button !== 0 || moved > 6 || wasOrbiting || wasPanning) { mouseDownAt = null; return; }
    mouseDownAt = null;
    if (PLACE_KINDS.includes(tool)) placeAt(event);
    else if (tool === 'wrecker') dropWrecker(event);
    else if (tool === 'bomb') detonate(event);
    else if (tool === 'wind') gust(event);
    else if (tool === 'erase') {
      const picked = pickRecord(event);
      if (picked) { registry.remove(picked.record); audio.click(); }
    } else if (tool === 'pin') {
      const picked = pickRecord(event);
      if (!picked) return;
      if (!pinFirst) {
        pinFirst = picked;
        game.ui.toast('Pin: now click the second part');
        audio.click();
      } else {
        if (picked.record !== pinFirst.record) {
          registry.addJoint(pinFirst.record.body, pinFirst.point, picked.record.body, picked.point);
          audio.place();
          game.ui.toast('Pinned together');
        }
        pinFirst = null;
      }
    }
  }

  function rotateGhost() {
    ghostAngle += Math.PI / 4;
    if (ghost) ghost.rotation.y = ghostAngle;
  }

  function quake() {
    shakeGround(world, 6);
    burst(new THREE.Vector3(0, 0.5, 0), 60, 0xd8c9ae, 6);
    audio.boom();
    game.ui.toast('Quake!');
  }

  return {
    get tool() { return tool; },
    setTool, rotateGhost, quake, gust,
    handlePointerDown, handlePointerMove, handlePointerUp,
  };
}
