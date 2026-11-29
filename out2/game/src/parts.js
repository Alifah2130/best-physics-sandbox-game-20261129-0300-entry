// Part registry: every placed body, its mesh, its joints, and the undo stack.
// The registry owns adding and removing parts so the world, the scene and
// the HUD always agree about what exists.
import * as THREE from 'three';
import { makeBody } from './physics.js';
import { makePartMesh } from './scene.js';

export function createRegistry(world, scene) {
  const parts = new Map(); // body id -> { body, mesh, kind }
  const joints = []; // { constraint, a, b, line }
  const undoStack = [];
  let nextId = 1;

  function add(kind, x, y, z, angleY, quiet) {
    if (parts.size >= 220) return null;
    const body = makeBody(kind, x, y, z, angleY ?? 0);
    body.id = nextId++;
    const mesh = makePartMesh(kind);
    mesh.position.set(x, y, z);
    mesh.quaternion.copy(body.quaternion);
    scene.add(mesh);
    world.addBody(body);
    const record = { body, mesh, kind };
    parts.set(body.id, record);
    if (!quiet) undoStack.push({ type: 'add', id: body.id });
    return record;
  }

  function remove(record, quiet) {
    if (!record || !parts.has(record.body.id)) return;
    for (let i = joints.length - 1; i >= 0; i--) {
      const j = joints[i];
      if (j.a === record.body.id || j.b === record.body.id) removeJoint(i, true);
    }
    world.removeBody(record.body);
    scene.remove(record.mesh);
    record.mesh.geometry.dispose();
    record.mesh.material.dispose();
    parts.delete(record.body.id);
    if (!quiet) undoStack.push({ type: 'remove', kind: record.kind, pos: record.body.position, quat: record.body.quaternion });
  }

  function clearAll(quiet) {
    for (const record of [...parts.values()]) remove(record, true);
    for (let i = joints.length - 1; i >= 0; i--) removeJoint(i, true);
    if (!quiet) undoStack.push({ type: 'clear' });
  }

  function addJoint(bodyA, pointA, bodyB, pointB) {
    const CANNON = window.CANNON;
    const pivotA = new CANNON.Vec3(pointA.x - bodyA.position.x, pointA.y - bodyA.position.y, pointA.z - bodyA.position.z);
    const pivotB = new CANNON.Vec3(pointB.x - bodyB.position.x, pointB.y - bodyB.position.y, pointB.z - bodyB.position.z);
    const constraint = new CANNON.PointToPointConstraint(bodyA, pivotA, bodyB, pivotB, 40);
    world.addConstraint(constraint);
    const line = makeJointLine();
    scene.add(line);
    joints.push({ constraint, a: bodyA.id, b: bodyB.id, line });
    undoStack.push({ type: 'joint', index: joints.length - 1 });
    return constraint;
  }

  function removeJoint(index, quiet) {
    const j = joints[index];
    if (!j) return;
    world.removeConstraint(j.constraint);
    scene.remove(j.line);
    j.line.geometry.dispose();
    joints.splice(index, 1);
    if (!quiet) undoStack.push({ type: 'unjoint', index });
  }

  function undo() {
    const step = undoStack.pop();
    if (!step) return false;
    if (step.type === 'add') {
      const record = parts.get(step.id);
      if (record) remove(record, true);
    } else if (step.type === 'remove') {
      const p = step.pos;
      add(step.kind, p.x, p.y, p.z, 0, true);
    } else if (step.type === 'joint') {
      removeJoint(step.index, true);
    } else if (step.type === 'unjoint') {
      // Joint data is gone; nothing to restore, the parts stay.
    } else if (step.type === 'clear') {
      // Clear is not undoable; the build is gone.
    }
    return true;
  }

  function syncMeshes() {
    for (const { body, mesh } of parts.values()) {
      mesh.position.set(body.position.x, body.position.y, body.position.z);
      mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
    }
    for (const j of joints) {
      const a = parts.get(j.a);
      const b = parts.get(j.b);
      if (!a || !b) continue;
      const pos = j.line.geometry.attributes.position;
      pos.setXYZ(0, a.body.position.x, a.body.position.y, a.body.position.z);
      pos.setXYZ(1, b.body.position.x, b.body.position.y, b.body.position.z);
      pos.needsUpdate = true;
    }
  }

  function serialize() {
    return [...parts.values()].map(({ body, kind }) => ({
      kind,
      x: +body.position.x.toFixed(2),
      y: +body.position.y.toFixed(2),
      z: +body.position.z.toFixed(2),
    }));
  }

  function load(list) {
    clearAll(true);
    for (const item of list) add(item.kind, item.x, item.y, item.z, 0, true);
  }

  return {
    parts, joints, add, remove, clearAll, addJoint, removeJoint,
    undo, syncMeshes, serialize, load,
  };
}

function makeJointLine() {
  const geo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0),
  ]);
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x222222 }));
}
