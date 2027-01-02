import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

export const CUBIE_SPACING = 1.02,
  SURFACE = 0.49;
export const palette = {
  W: 0xf4f4f0,
  Y: 0xf5c83b,
  B: 0x2563c8,
  G: 0x1e9654,
  R: 0xd93d3d,
  O: 0xe87324,
};
export const cameraDistance = (aspect, demo = false, separation = 0) =>
  ((demo ? 9.8 : 11.2) + 4 * separation) / Math.min(1, aspect);
export function lightStudio(scene, renderer) {
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  scene.add(
    new T.AmbientLight(0xffffff, 1.05),
    new T.HemisphereLight(0xfffaf2, 0x262b36, 0.55),
  );
  for (const [color, power, x, y, z] of [
    [0xfffaf0, 1.35, 6, 10, 9],
    [0xdcebff, 0.45, -5, 2, 5],
    [0xffffff, 0.4, 2, 5, -6],
  ]) {
    const lamp = new T.DirectionalLight(color, power);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
}
export const bodyGeometry = () =>
  mergeVertices(new RoundedBoxGeometry(0.97, 0.97, 0.97, 2, 0.08));
export const plasticMaterial = () =>
  new T.MeshStandardMaterial({
    color: 0x141519,
    roughness: 0.44,
    metalness: 0.12,
  });
export const stickerMaterial = (hex, brightness = 1, roughness = 0.28) =>
  new T.MeshStandardMaterial({
    color: new T.Color(hex).multiplyScalar(brightness),
    roughness,
    metalness: 0.04,
  });
export function stickerGeometry() {
  const shape = new T.Shape(),
    s = 0.42,
    r = 0.13;
  shape.moveTo(-s + r, -s);
  shape.lineTo(s - r, -s);
  shape.quadraticCurveTo(s, -s, s, -s + r);
  shape.lineTo(s, s - r);
  shape.quadraticCurveTo(s, s, s - r, s);
  shape.lineTo(-s + r, s);
  shape.quadraticCurveTo(-s, s, -s, s - r);
  shape.lineTo(-s, -s + r);
  shape.quadraticCurveTo(-s, -s, -s + r, -s);
  return new T.ShapeGeometry(shape);
}
export function createDirectionTriangleGeometry() {
  const shape = new T.Shape();
  shape.moveTo(0, 0.3);
  shape.lineTo(-0.23, -0.21);
  shape.lineTo(0, -0.12);
  shape.lineTo(0.23, -0.21);
  shape.closePath();
  return new T.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
}
export const arrowMaterial = (accentHex) =>
  new T.MeshStandardMaterial({
    color: 0xffffff,
    emissive: accentHex,
    emissiveIntensity: 0.65,
    roughness: 0.22,
    transparent: true,
    opacity: 0.92,
  });

// Pull the LF edge and DLF corner out together. Shift the rest of the
// example to keep the opening and both pieces in the same frame.
export function blockOffset([x, y, z], amount) {
  const pair = x === -1 && z === 1 && y <= 0;
  // Clear the left face before sliding alongside it.
  const slide = Math.max(0, (amount - 0.35) / 0.65);
  return pair
    ? [-2.1 * amount, -0.85 * slide, -1.1 * slide]
    : [1.5 * amount, 0, 0.75 * amount];
}
