import * as THREE from "three";

/**
 * Coordinate helpers for model transforms.
 *
 * 3MF is Z-up (printer space); the Three.js scene is Y-up after the plate
 * group is rotated -90° about X. A 3MF point (x,y,z) maps to three (x, z, -y).
 *
 * 3MF transform strings are 12 numbers in COLUMN-MAJOR order:
 *   [m00 m10 m20 m01 m11 m21 m02 m12 m22 m03 m13 m23]
 * i.e. three rotation columns followed by a translation column (m03,m13,m23).
 * All user transforms are authored in 3MF space so they serialize back into
 * the 3MF unchanged.
 */

export function identity12(): number[] {
  return [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
}

/** 12-number column-major 3x4 (3MF) -> THREE.Matrix4 */
export function mat12To4(m12: number[]): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  m.set(
    m12[0], m12[3], m12[6], m12[9],
    m12[1], m12[4], m12[7], m12[10],
    m12[2], m12[5], m12[8], m12[11],
    0, 0, 0, 1
  );
  return m;
}

/** THREE.Matrix4 -> 12-number column-major 3x4 (3MF layout) */
export function mat4To12(m: THREE.Matrix4): number[] {
  const e = m.elements;
  return [
    e[0], e[1], e[2], // col0 (x axis)
    e[4], e[5], e[6], // col1 (y axis)
    e[8], e[9], e[10], // col2 (z axis)
    e[12], e[13], e[14], // translation
  ];
}

const R = new THREE.Matrix4().makeRotationX(-Math.PI / 2); // 3MF -> three
const Ri = new THREE.Matrix4().makeRotationX(Math.PI / 2); // three -> 3MF

/** Conjugate a three-space matrix into 3MF space: Ri * M * R */
export function threeTo3mf(m4: THREE.Matrix4): number[] {
  const out = new THREE.Matrix4().multiplyMatrices(Ri, m4).multiply(R);
  return mat4To12(out);
}

/** Final placement in three space = R * (user12 * base12) */
export function finalToThree(user12: number[], base12: number[]): THREE.Matrix4 {
  const u = mat12To4(user12);
  const b = mat12To4(base12);
  const final = new THREE.Matrix4().multiplyMatrices(u, b);
  return new THREE.Matrix4().multiplyMatrices(R, final);
}

export function translation12(x: number, y: number, z: number): number[] {
  return [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z];
}

export function multiply12(a: number[], b: number[]): number[] {
  return mat4To12(mat12To4(a).multiply(mat12To4(b)));
}

/** Mirror matrix about a 3MF-space X coordinate (flip X axis) */
export function mirrorX12(cx: number): number[] {
  // T(c) * S(-1,1,1) * T(-c) = diag(-1,1,1) with translation 2cx on X
  return [-1, 0, 0, 0, 1, 0, 0, 0, 1, 2 * cx, 0, 0];
}
