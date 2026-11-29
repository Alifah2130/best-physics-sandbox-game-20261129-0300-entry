// Orbit camera and mouse picking: drag empty space to orbit, scroll to zoom,
// middle-drag to pan. Raycasts against the ground plane and against part
// meshes, so tools know exactly where the player is pointing.
import * as THREE from 'three';

export function createControls(camera, canvas, onOrbitChange) {
  const target = new THREE.Vector3(0, 2.5, 0);
  let distance = 26;
  let theta = 0.6; // around Y
  let phi = 0.95; // from straight down
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  function apply() {
    const x = target.x + distance * Math.sin(phi) * Math.sin(theta);
    const y = target.y + distance * Math.cos(phi);
    const z = target.z + distance * Math.sin(phi) * Math.cos(theta);
    camera.position.set(x, y, z);
    camera.lookAt(target);
    if (onOrbitChange) onOrbitChange();
  }

  function orbit(dx, dy) {
    theta -= dx * 0.005;
    phi = Math.max(0.15, Math.min(1.45, phi - dy * 0.005));
    apply();
  }

  function zoom(delta) {
    distance = Math.max(8, Math.min(60, distance * (1 + delta * 0.001)));
    apply();
  }

  function pan(dx, dy) {
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    target.addScaledVector(right, -dx * 0.02 * distance / 26);
    target.addScaledVector(up, dy * 0.02 * distance / 26);
    target.x = Math.max(-25, Math.min(25, target.x));
    target.z = Math.max(-25, Math.min(25, target.z));
    target.y = Math.max(0.5, Math.min(15, target.y));
    apply();
  }

  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function groundPoint(event) {
    setPointer(event);
    raycaster.setFromCamera(pointer, camera);
    const hit = new THREE.Vector3();
    return raycaster.ray.intersectPlane(groundPlane, hit) ? hit : null;
  }

  function pickBody(event, meshes) {
    setPointer(event);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(meshes, false);
    return hits.length > 0 ? hits[0] : null;
  }

  function focusOn(point, dist, newTheta, newPhi) {
    target.copy(point);
    if (dist) distance = dist;
    if (newTheta !== undefined) theta = newTheta;
    if (newPhi !== undefined) phi = newPhi;
    apply();
  }

  apply();
  return { target, orbit, zoom, pan, groundPoint, pickBody, focusOn, apply };
}
