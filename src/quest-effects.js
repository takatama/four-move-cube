import * as T from "three";
import { palette } from "./studio.js";

// Shared meshes live for one renderer lifetime. Only the non-centers fade.
export function createEffects() {
  const axle = new T.Group();
  const metal = new T.MeshStandardMaterial({
    color: 0xe4c391,
    metalness: 0.48,
    roughness: 0.34,
  });
  for (let i = 0; i < 3; i++) {
    const bar = new T.Mesh(
      new T.CylinderGeometry(0.102, 0.102, 1.55, 24),
      metal,
    );
    if (i === 0) bar.rotation.z = Math.PI / 2;
    if (i === 2) bar.rotation.x = Math.PI / 2;
    axle.add(bar);
  }
  axle.add(new T.Mesh(new T.SphereGeometry(0.36, 28, 16), metal));
  const count = 144;
  const paper = new T.InstancedMesh(
    new T.PlaneGeometry(0.105, 0.18),
    new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.51 }),
    count,
  );
  paper.frustumCulled = false;
  const swatches = Object.values(palette);
  const params = Array.from({ length: count }, (_, i) => {
    paper.setColorAt(i, new T.Color(swatches[i % 6]));
    return {
      side: i % 2 ? 1 : -1,
      vx: 0.25 + Math.random() * 2.9,
      vy: 4.9 + Math.random() * 3.1,
      z: i % 3 ? 2.4 + Math.random() * 0.55 : -1.8,
      delay: Math.random() * 0.64,
      spin: Math.random() * 12 + 6,
    };
  });
  const dummy = new T.Object3D(),
    ghosts = new Map(),
    original = new WeakMap();
  function translucent(mesh, opacity) {
    if (!original.has(mesh)) original.set(mesh, mesh.material);
    // Sticker material can change on every move, body material stays fixed.
    const base = mesh.material.userData.faded
      ? original.get(mesh)
      : mesh.material;
    original.set(mesh, base);
    if (opacity === 1) {
      mesh.material = base;
      return;
    }
    if (!ghosts.has(base)) {
      const mat = base.clone();
      mat.transparent = true;
      mat.depthWrite = false;
      mat.userData.faded = true;
      ghosts.set(base, mat);
    }
    mesh.material = ghosts.get(base);
    mesh.material.opacity = opacity;
  }
  return function effect(scene, root, pieces, b = {}) {
    if (!axle.parent) {
      root.add(axle);
      scene.add(paper);
    }
    const { spread = 0, ghost = 1, party = 0 } = b;
    axle.scale.setScalar(1 + 0.82 * spread);
    axle.visible = spread > 0 || ghost < 1;
    for (const [pos, { obj }] of pieces) {
      if (pos.length === 1) {
        obj.position.multiplyScalar(1 + 0.65 * spread);
        continue;
      }
      obj.visible = spread < 1;
      obj.position.multiplyScalar(1 + 0.82 * spread);
      const opacity = (1 - spread) * ghost;
      translucent(obj, opacity);
      for (const child of obj.children)
        if (child.isMesh) translucent(child, opacity);
    }
    paper.visible = party > 0 && party < 1;
    if (!paper.visible) return;
    params.forEach(({ side, vx, vy, z, delay, spin }, i) => {
      const t = party * 2.24 - delay;
      dummy.scale.setScalar(t < 0 ? 0 : Math.min(1, (1 - party) * 7));
      dummy.position.set(
        side * (2.15 - vx * t + 0.2 * Math.sin(spin * t)),
        -1.25 + vy * t - 4.2 * t * t,
        z + 0.36 * Math.sin(t * spin * 0.35),
      );
      dummy.rotation.set(t * spin, i + t * 5, t * spin * 0.55);
      dummy.updateMatrix();
      paper.setMatrixAt(i, dummy.matrix);
    });
    paper.instanceMatrix.needsUpdate = true;
  };
}
