import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _invRoot = new THREE.Matrix4();
const _relMatrix = new THREE.Matrix4();

/**
 * Merges all static meshes inside `group` by shared material, collapsing dozens of
 * draw calls into 1 mesh per material and immediately disposing temporary geometries.
 *
 * @param {THREE.Object3D} group - Container whose descendant meshes will be merged in-place.
 * @param {object} [options]
 * @param {boolean} [options.castShadow=false]
 * @param {boolean} [options.receiveShadow=false]
 * @param {Set<THREE.BufferGeometry>} [options.preserveGeometries] - External geometries not to dispose.
 * @param {(mesh: THREE.Mesh) => boolean} [options.castShadowFilter] - Optional per-material/mesh shadow override.
 */
export function mergeGroupByMaterial(group, options = {}) {
  const {
    castShadow = false,
    receiveShadow = false,
    preserveGeometries = null,
    castShadowFilter = null
  } = options;

  group.updateMatrixWorld(true);
  _invRoot.copy(group.matrixWorld).invert();

  /** @type {Map<THREE.Material, { geos: THREE.BufferGeometry[], castShadow: boolean, receiveShadow: boolean }>} */
  const buckets = new Map();
  const originalGeos = new Set();

  group.traverse((child) => {
    if (!child.isMesh || !child.geometry || !child.material) return;
    if (Array.isArray(child.material)) return; // Skip multi-material meshes if any

    const mat = child.material;
    originalGeos.add(child.geometry);

    let g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }

    _relMatrix.multiplyMatrices(_invRoot, child.matrixWorld);
    g.applyMatrix4(_relMatrix);

    // Strip any uncommon attributes so geometries in the same material bucket always match
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName);
      }
    }

    let bucket = buckets.get(mat);
    if (!bucket) {
      const matCastsShadow = mat.transparent
        ? false
        : (castShadowFilter ? castShadowFilter(child) : castShadow);
      bucket = {
        geos: [],
        castShadow: matCastsShadow,
        receiveShadow: mat.transparent ? false : receiveShadow
      };
      buckets.set(mat, bucket);
    } else if (castShadowFilter && !mat.transparent) {
      bucket.castShadow = bucket.castShadow || castShadowFilter(child);
    }

    bucket.geos.push(g);
  });

  if (buckets.size === 0) return group;

  // Clear original unmerged hierarchy inside group
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }

  // Dispose temporary unmerged geometries that are not preserved externally
  for (const geo of originalGeos) {
    if (!preserveGeometries || !preserveGeometries.has(geo)) {
      geo.dispose();
    }
  }

  // Merge each material bucket into a single draw call
  for (const [mat, bucket] of buckets.entries()) {
    // Ensure consistent UV attribute presence across all geometries in this bucket
    const allHaveUV = bucket.geos.every((g) => Boolean(g.attributes.uv));
    if (!allHaveUV) {
      for (const g of bucket.geos) {
        if (g.attributes.uv) g.deleteAttribute('uv');
      }
    }

    const merged = bucket.geos.length === 1
      ? bucket.geos[0]
      : mergeGeometries(bucket.geos, false);

    if (bucket.geos.length > 1) {
      for (const g of bucket.geos) g.dispose();
    }

    if (!merged) continue;

    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    group.add(mesh);
  }

  return group;
}
