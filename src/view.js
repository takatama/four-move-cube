import { attention, lit } from "./direction.js";
import * as T from "three";

import {
  blockOffset,
  palette,
  CUBIE_SPACING,
  SURFACE,
  lightStudio,
  cameraDistance,
  plasticMaterial,
  stickerMaterial,
  bodyGeometry,
  stickerGeometry as tileGeometry,
  createDirectionTriangleGeometry,
  arrowMaterial,
} from "./studio.js";
import { stickerGeometry, moveGeometry } from "./engine/cube.js";
import { rotatePoint } from "./engine/geometry.js";
import { trace } from "./preview.js";
import { draw as fallback } from "./fallback.js";

const V = (...args) => new T.Vector3(...args);
const up = V(0, 1, 0),
  out = V(0, 0, 1);
const paint = (color, shininess = 40) =>
  new T.MeshPhongMaterial({ color, shininess, specular: 0x42444b });
function mesh(parent, shape, material, p = V()) {
  const o = new T.Mesh(shape, material);
  o.position.copy(p);
  parent.add(o);
  return o;
}
function link(parent, start, end, radius, material, tip = false) {
  const delta = end.clone().sub(start);
  const obj = mesh(
    parent,
    new T.CylinderGeometry(tip ? 0 : radius, radius, delta.length(), 20),
    material,
    start.clone().lerp(end, 0.5),
  );
  obj.quaternion.setFromUnitVectors(up, delta.normalize());
}
function pipe(parent, points, radius, material) {
  mesh(
    parent,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points),
      points.length,
      radius,
      10,
      false,
    ),
    material,
  );
}
function studio() {
  const surface = document.createElement("canvas");
  const context = surface.getContext("webgl2", {
    alpha: true,
    antialias: true,
  });
  if (!context) return null;
  const renderer = new T.WebGLRenderer({
    canvas: surface,
    context,
    alpha: true,
    antialias: true,
  });
  const scene = new T.Scene(),
    root = new T.Group(),
    camera = new T.PerspectiveCamera(36, 1, 0.1, 100);
  scene.add(root);
  lightStudio(scene, renderer);
  const plastic = plasticMaterial(),
    dark = paint(0x10152b),
    white = paint(0xffffff),
    violet = new T.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    }),
    red = paint(0xf2173c);
  const colors = {};
  for (const [id, hex] of Object.entries(palette)) {
    colors[id] = stickerMaterial(hex);
    colors[id + "+"] = stickerMaterial(hex, 1.12);
    colors[id + "~"] = stickerMaterial(hex, 0.105, 0.65);
    colors[id + "-"] = stickerMaterial(hex, 0.4, 0.49);
  }
  const body = bodyGeometry(),
    tile = tileGeometry();
  const pieces = new Map(),
    faces = [];
  for (const [i, s] of stickerGeometry.entries()) {
    if (!pieces.has(s.position)) {
      const obj = mesh(root, body, plastic, V(...s.point));
      pieces.set(s.position, { obj, point: s.point });
    }
    const obj = pieces.get(s.position).obj;
    const tileMesh = mesh(
      obj,
      tile,
      white,
      V(...s.normal).multiplyScalar(SURFACE),
    );
    tileMesh.quaternion.setFromUnitVectors(out, V(...s.normal));
    faces.push({ i, s, tileMesh });
  }
  const trackers = ["UF", "UR", "UB", "UL"].map((position) => {
    const obj = pieces.get(position).obj;
    const mark = new T.Group();
    obj.add(mark);
    mark.position.y = SURFACE + 0.016;
    for (const [radius, material] of [
      [0.24, dark],
      [0.21, white],
    ])
      mesh(
        mark,
        new T.CylinderGeometry(radius, radius, 0.027, 32),
        material,
        V(0, material === white ? 0.022 : 0, 0),
      );
    const a = V(-0.125, 0.05, 0),
      m = V(-0.036, 0.05, 0.09),
      e = V(0.125, 0.05, -0.095);
    link(mark, a, m, 0.039, dark);
    link(mark, m, e, 0.039, dark);
    return { position, mark };
  });
  const guides = new T.Group();
  root.add(guides);
  function markers(b, mode) {
    for (const { i, s, tileMesh } of faces) {
      const normal = !mode || mode.mode === "plain";
      const shade = normal
        ? ""
        : lit(mode, b, s)
          ? "+"
          : b.fullLight || b.reference?.includes(b.before.piece(s.position))
            ? ""
            : b.effects
              ? "~"
              : "-";
      tileMesh.material = colors[b.before.key[i] + shade];
    }
  }
  const delta = createDirectionTriangleGeometry(),
    arrow = arrowMaterial(0xe2e8f0);
  const arc = new T.MeshBasicMaterial({ transparent: true, depthWrite: false });
  function route(b, move) {
    guides.traverse((o) => {
      if (o.geometry && o.geometry !== delta) o.geometry.dispose();
    });
    guides.clear();
    if (b.showPath && b.preview?.blocked) {
      const p = b.preview,
        samples = trace(p),
        path = samples.map((f) => V(...f.center).multiplyScalar(CUBIE_SPACING));
      const stage = b.pathStage ?? 4;
      if (stage >= 2) pipe(guides, path, 0.049, violet);
      for (const f of stage < 3 ? [samples[0]] : [samples[0], samples.at(-1)]) {
        link(
          guides,
          V(...f.center).multiplyScalar(CUBIE_SPACING),
          V(...f.tip).multiplyScalar(CUBIE_SPACING),
          0.165,
          violet,
          true,
        );
      }
      if (stage < 2) return;
      const mid = path[24],
        dir = mid.clone().sub(path[21]).normalize();
      link(
        guides,
        mid.clone().addScaledVector(dir, -0.17),
        mid.clone().addScaledVector(dir, 0.17),
        0.14,
        violet,
        true,
      );
      if (p.blocked && stage >= 4) {
        const tip = V(...samples.at(-1).tip).multiplyScalar(CUBIE_SPACING);
        const cross = new T.Group();
        guides.add(cross);
        cross.position.copy(tip).addScaledVector(up, 0.185);
        cross.quaternion.setFromUnitVectors(out, up);
        for (const sign of [-1, 1])
          link(
            cross,
            V(-0.24, -0.24 * sign, 0),
            V(0.24, 0.24 * sign, 0),
            0.072,
            red,
          );
      }
    } else if (move && !b.noArrow) {
      const { axis, turns } = move;
      const x = b.grip ? 0 : b.token.startsWith("L") ? -1 : 1;
      const y = b.grip
        ? 0
        : b.token.startsWith("U")
          ? 1
          : b.token.includes("w")
            ? -0.5
            : -1;
      const accent = b.grip
        ? 0xd6b372
        : ["右", "Right"].includes(b.hand)
          ? 0x7dc3f0
          : ["左", "Left"].includes(b.hand)
            ? 0xeba86c
            : 0xe2e8f0;
      arrow.emissive.setHex(accent);
      arc.color.setHex(accent);
      if (b.effects && !b.grip) {
        // A chevron on each moving sticker, with its normal pointing outwards.
        const omega = V().setComponent(axis, -Math.sign(turns));
        for (const { s } of faces) {
          const normal = V(...s.normal);
          if (!move.includes(s.point) || normal.getComponent(axis)) continue;
          const forward = V().crossVectors(omega, normal);
          const right = V().crossVectors(forward, normal);
          const pos = V(...s.point)
            .multiplyScalar(CUBIE_SPACING)
            .addScaledVector(normal, 0.6);
          mesh(guides, delta, arrow, pos).quaternion.setFromRotationMatrix(
            new T.Matrix4().makeBasis(right, forward, normal),
          );
        }
        return;
      }
      const point =
        axis === 0
          ? [x * CUBIE_SPACING, 0, 1.76]
          : axis === 1
            ? [0, y * CUBIE_SPACING, 1.76]
            : [0, 1.1, 1.68];
      const path = Array.from({ length: 25 }, (_, j) =>
        V(...rotatePoint(point, axis, (j - 12) * 0.036 * Math.sign(turns))),
      );
      pipe(guides, path, 0.015, arc);
      for (const i of [4, 12, 20]) {
        const forward = path[i + 1]
          .clone()
          .sub(path[i - 1])
          .normalize();
        const normal =
          axis === 2 ? out : path[i].clone().setComponent(axis, 0).normalize();
        const right = V().crossVectors(forward, normal).normalize();
        const marker = mesh(
          guides,
          delta,
          arrow,
          path[i].clone().addScaledVector(normal, 0.018),
        );
        marker.quaternion.setFromRotationMatrix(
          new T.Matrix4().makeBasis(right, forward, normal),
        );
        marker.scale.setScalar(0.83);
      }
    }
  }
  let last, routeKey, effects;
  return (canvas, b, yaw, pitch, t, guide) => {
    const w = canvas.logicalSize || canvas.clientWidth,
      h = canvas.logicalSize || canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(3, devicePixelRatio);
    const width = Math.round(w * dpr),
      height = Math.round(h * dpr);
    if (surface.width !== width || surface.height !== height)
      renderer.setSize(width, height, false);
    camera.aspect = w / h;
    camera.position.z =
      cameraDistance(camera.aspect, b.demo) + (b.separation || 0) * 2;
    camera.updateProjectionMatrix();
    root.rotation.set(pitch, -yaw, 0, "XYZ");
    const move = b.token && moveGeometry(b.token);
    const mode = guide ? attention(b) : null;
    const key = [
      mode?.mode,
      mode?.ids,
      mode?.centers,
      mode?.daisy,
      b.reference,
      b.fullLight,
      b.goal,
      b.follow,
      b.before.key,
      b.token,
      b.hand,
      b.grip,
      b.focus,
      b.target,
      b.centers,
      b.built,
      JSON.stringify(b.spots),
      Boolean(b.effects),
      guide,
    ].join(";");
    if (last !== key) {
      markers(guide ? b : { before: b.before, focus: [] }, mode);
      last = key;
    }
    const k =
      key +
      JSON.stringify(b.showPath ? b.preview : null) +
      b.noArrow +
      ":" +
      b.pathStage;
    if (routeKey !== k) {
      route(b, move);
      routeKey = k;
    }
    const fade = Math.min(1, t / 0.28);
    guides.visible = !!guide && fade < 1;
    arrow.opacity = 0.92 * (1 - fade * fade * (3 - 2 * fade));
    arc.opacity = arrow.opacity * 0.45;
    if (move && !b.grip && t > 0 && t < 1)
      root.rotateOnAxis(
        V().setComponent(move.axis, 1),
        Math.sin(Math.PI * t) * 0.024 * Math.sign(move.turns),
      );
    const focus = mode?.id && b.before.locate(mode.id);
    for (const [position, { obj, point }] of pieces) {
      const lift =
        position === focus ||
        (b.pulseGroup && b.focus.includes(b.before.piece(position)))
          ? b.pulse || 0
          : 0;
      obj.scale.setScalar(1 + 0.095 * lift);
      obj.position
        .set(...point)
        .multiplyScalar(CUBIE_SPACING * (1 + 0.087 * lift));
      if (b.separation)
        obj.position.add(V(...blockOffset(point, b.separation)));
      obj.rotation.set(0, 0, 0);
      if (t && move?.includes(point)) {
        const axis = V().setComponent(move.axis, 1);
        obj.quaternion.setFromAxisAngle(axis, (-move.turns * t * Math.PI) / 2);
        obj.position.applyQuaternion(obj.quaternion);
      }
    }
    for (const { position, mark } of trackers) {
      mark.rotation.y = b.follow && move ? (move.turns * t * Math.PI) / 2 : 0;
      const face = position[1],
        color = b.before.sticker(position, face);
      mark.visible =
        !b.clean &&
        (b.checkMatches || b.overhead > 0.83) &&
        (b.follow
          ? b.follow.includes(color)
          : color === b.before.center(face) && (!b.token || !t));
      mark.scale.setScalar(
        b.checkMatches ? 1 : Math.max(0, ((b.overhead || 0) - 0.83) / 0.17),
      );
    }
    // A guide or a comparison may be drawn right after the Quest canvas.
    // Reuse the effect instance so its meshes and materials can be restored.
    if (b.effects) effects = b.effects;
    effects?.(scene, root, pieces, b.effects ? b : undefined);
    renderer.render(scene, camera);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(surface, 0, 0);
  };
}
let draw3d;
export function draw(canvas, b, yaw, pitch, t = 0, guide = true) {
  if (draw3d === undefined) draw3d = studio() || fallback;
  draw3d(canvas, b, yaw, pitch, t, guide);
}
