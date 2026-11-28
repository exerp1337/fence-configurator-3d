import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SceneTextures } from '@/scene/materials/materialFactory';
import { applyAntiTileGroundShader, applyFoliageShader } from '@/scene/materials/customShaders';
import type { TimeOfDay } from '@/store/useConfiguratorStore';
import {
  extractMeshGeometry,
  extractMeshGeometryAndMaterial,
  GlbErrorBoundary,
  MODEL_PATHS,
  useAppGLTF,
} from '@/scene/models/gltfAssets';

interface EnvironmentContextProps {
  textures: SceneTextures;
  timeOfDay: TimeOfDay;
}

const THUJA_INSTANCES = [
  // Inside left gravel corridor (shifted slightly outward from bollard axis)
  { pos: [-4.40, 0.04, -1.65] as const, scale: 1.08, rotY: 0.3 },
  { pos: [-3.45, 0.04, -1.85] as const, scale: 0.94, rotY: 1.8 },
  { pos: [-4.35, 0.04, -4.4] as const, scale: 1.12, rotY: 2.5 },
  { pos: [-3.80, 0.04, -5.6] as const, scale: 1.02, rotY: 0.8 },
  // Inside right gravel bed & lawn
  { pos: [6.0, 0.04, -1.7] as const, scale: 1.12, rotY: 2.7 },
  { pos: [7.15, 0.04, -1.55] as const, scale: 0.98, rotY: 4.1 },
  { pos: [3.45, 0.04, -4.45] as const, scale: 1.16, rotY: 0.9 },
  { pos: [7.45, 0, -4.1] as const, scale: 1.05, rotY: 3.3 },
  // Front street-side landscaped beds (framing the entrance lawn)
  { pos: [-4.80, 0.04, 1.32] as const, scale: 0.86, rotY: 1.2 },
  { pos: [7.35, 0.04, 1.32] as const, scale: 0.88, rotY: 2.9 },
];

const BOXWOOD_INSTANCES = [
  // Pruned asymmetric organic olive-green cushions in front & yard planters
  { pos: [-3.60, 0.04, 1.28] as const, scaleXYZ: [0.98, 0.72, 0.88] as const, rotY: 0.4 },
  { pos: [-4.30, 0.04, 1.38] as const, scaleXYZ: [0.78, 0.60, 0.84] as const, rotY: 1.9 },
  { pos: [5.95, 0.04, 1.28] as const, scaleXYZ: [0.95, 0.70, 0.90] as const, rotY: 2.5 },
  { pos: [6.68, 0.04, 1.38] as const, scaleXYZ: [0.80, 0.62, 0.74] as const, rotY: 0.8 },
  { pos: [-3.90, 0.04, -3.55] as const, scaleXYZ: [1.02, 0.74, 0.92] as const, rotY: 1.3 },
  { pos: [3.65, 0.04, -3.55] as const, scaleXYZ: [0.94, 0.68, 0.88] as const, rotY: 2.8 },
];

const SHRUB_INSTANCES = [
  { pos: [-4.00, 0.04, -1.65] as const, scale: 0.55, rotY: 0.5 },
  { pos: [6.55, 0.04, -1.6] as const, scale: 0.55, rotY: 2.2 },
  { pos: [-4.00, 0.04, -4.75] as const, scale: 0.58, rotY: 1.4 },
  { pos: [3.65, 0.04, -4.75] as const, scale: 0.56, rotY: 3.6 },
  { pos: [-4.55, 0.03, 1.35] as const, scale: 0.48, rotY: 1.1 },
  { pos: [7.05, 0.03, 1.35] as const, scale: 0.50, rotY: 2.7 },
  { pos: [-4.05, 0.04, -5.65] as const, scale: 0.56, rotY: 1.5 },
  { pos: [3.75, 0.04, -5.65] as const, scale: 0.54, rotY: 3.1 },
];

const GRASS_INSTANCES = [
  { pos: [-4.40, 0.04, -1.65] as const, scale: 0.42, rotY: 0.2 },
  { pos: [-3.60, 0.04, -1.65] as const, scale: 0.4, rotY: 1.1 },
  { pos: [6.15, 0.04, -1.6] as const, scale: 0.42, rotY: 0.7 },
  { pos: [6.95, 0.04, -1.6] as const, scale: 0.42, rotY: 2.1 },
  { pos: [-3.95, 0.04, 1.32] as const, scale: 0.38, rotY: 0.4 },
  { pos: [6.3, 0.04, 1.32] as const, scale: 0.38, rotY: 2.6 },
  { pos: [-4.95, 0.01, 2.25] as const, scale: 0.44, rotY: 0.6 },
  { pos: [5.45, 0.01, 2.25] as const, scale: 0.46, rotY: 2.0 },
  { pos: [-3.95, 0.04, -5.95] as const, scale: 0.45, rotY: 1.3 },
  { pos: [3.65, 0.04, -5.95] as const, scale: 0.45, rotY: 2.9 },
];

const DECIDUOUS_TREES = [
  { pos: [-13.0, 0, -14.0] as const, scale: 1.15, rotY: 0.4 },
  { pos: [-8.2, 0, -17.5] as const, scale: 1.3, rotY: 1.9 },
  { pos: [-17.5, 0, -7.5] as const, scale: 1.14, rotY: 2.8 },
  { pos: [-13.5, 0, -2.0] as const, scale: 1.04, rotY: 5.1 },
  { pos: [10.8, 0, -15.0] as const, scale: 1.24, rotY: 0.9 },
  { pos: [15.5, 0, -10.5] as const, scale: 1.18, rotY: 3.6 },
  { pos: [16.0, 0, -3.0] as const, scale: 1.08, rotY: 4.5 },
  { pos: [2.2, 0, -20.0] as const, scale: 1.36, rotY: 2.2 },
  { pos: [-22.0, 0, -16.5] as const, scale: 1.28, rotY: 1.1 },
  { pos: [22.5, 0, -16.0] as const, scale: 1.24, rotY: 3.0 },
  // Dense tree screen across the suburban street
  { pos: [-15.5, 0, 19.2] as const, scale: 1.18, rotY: 1.2 },
  { pos: [-8.0, 0, 20.2] as const, scale: 1.25, rotY: 3.1 },
  { pos: [-1.0, 0, 20.0] as const, scale: 1.18, rotY: 0.6 },
  { pos: [1.5, 0, 19.6] as const, scale: 1.14, rotY: 2.1 },
  { pos: [4.2, 0, 20.4] as const, scale: 1.26, rotY: 3.9 },
  { pos: [7.2, 0, 20.2] as const, scale: 1.22, rotY: 4.4 },
  { pos: [15.2, 0, 19.5] as const, scale: 1.14, rotY: 2.5 },
  { pos: [-21.5, 0, 16.5] as const, scale: 1.2, rotY: 5.4 },
  { pos: [22.0, 0, 15.5] as const, scale: 1.16, rotY: 1.7 },
];

const PINE_TREES = [
  { pos: [-16.2, 0, -13.5] as const, scale: 1.15, rotY: 0.5 },
  { pos: [-11.5, 0, -20.5] as const, scale: 1.25, rotY: 2.1 },
  { pos: [-4.5, 0, -22.0] as const, scale: 1.2, rotY: 3.8 },
  { pos: [6.5, 0, -21.0] as const, scale: 1.28, rotY: 1.2 },
  { pos: [14.2, 0, -18.0] as const, scale: 1.18, rotY: 4.6 },
  { pos: [19.5, 0, -8.0] as const, scale: 1.12, rotY: 2.7 },
  { pos: [-20.0, 0, -3.5] as const, scale: 1.08, rotY: 0.9 },
  { pos: [20.5, 0, 2.5] as const, scale: 1.05, rotY: 5.0 },
  { pos: [-19.5, 0, 4.5] as const, scale: 1.08, rotY: 3.2 },
  // Across the street
  { pos: [-12.0, 0, 22.4] as const, scale: 1.22, rotY: 1.4 },
  { pos: [-4.5, 0, 23.0] as const, scale: 1.26, rotY: 4.1 },
  { pos: [-0.8, 0, 21.8] as const, scale: 1.20, rotY: 5.2 },
  { pos: [3.2, 0, 22.5] as const, scale: 1.20, rotY: 2.3 },
  { pos: [11.0, 0, 22.0] as const, scale: 1.22, rotY: 0.8 },
  { pos: [18.5, 0, 21.2] as const, scale: 1.15, rotY: 3.5 },
];

const HEDGE_SEGMENTS: { pos: [number, number, number]; rotY: number; scaleXYZ?: [number, number, number] }[] = [
  ...Array.from({ length: 21 }, (_, i) => ({
    pos: [-25.0 + i * 2.5, 0, 17.8] as [number, number, number],
    rotY: 0,
    scaleXYZ: [1.02, 1.24, 1.15] as [number, number, number],
  })),
  ...Array.from({ length: 8 }, (_, i) => ({
    pos: [-11.5, 0, -1.0 - i * 2.5] as [number, number, number],
    rotY: Math.PI / 2,
  })),
  ...Array.from({ length: 8 }, (_, i) => ({
    pos: [13.2, 0, -1.0 - i * 2.5] as [number, number, number],
    rotY: Math.PI / 2,
  })),
];

const BOLLARD_POSITIONS: [number, number, number][] = [
  [-2.80, 0, 2.35],
  [2.90, 0, 2.35],
  [-2.80, 0, -2.55],
  [2.90, 0, -2.55],
];

const STREET_LAMP_POSITIONS: { pos: [number, number, number]; rotY: number }[] = [
  { pos: [-10.5, 0, 16.8], rotY: Math.PI },
  { pos: [8.5, 0, 16.8], rotY: Math.PI },
  { pos: [24.0, 0, 16.8], rotY: Math.PI },
];

const GRAVEL_BED_PLACEMENTS: { pos: [number, number, number]; rotY: number; scale: [number, number, number] }[] = [
  { pos: [-4.25, 0, 1.32], rotY: 0, scale: [0.85, 1, 0.85] },
  { pos: [6.55, 0, 1.32], rotY: 0, scale: [0.95, 1, 0.85] },
  { pos: [-4.05, 0, -1.65], rotY: 0, scale: [1, 1, 1] },
  { pos: [6.55, 0, -1.6], rotY: 0, scale: [1, 1, 1] },
  { pos: [-4.05, 0, -4.85], rotY: Math.PI / 2, scale: [1.15, 1, 0.92] },
  { pos: [3.65, 0, -4.85], rotY: Math.PI / 2, scale: [1.15, 1, 0.92] },
];

function createEveningInteriorWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Calm, soft warm-linen interior lighting (no oversaturated orange)
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#EFE0C6');
    grad.addColorStop(0.45, '#C4A884');
    grad.addColorStop(1.0, '#755E45');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle sheer architectural curtain folds along left & right edges
    for (let x = 0; x < 256; x += 4) {
      const edgeMask = Math.max(0, 1 - Math.min(x, 256 - x) / 68);
      if (edgeMask > 0) {
        const fold = 0.5 + 0.5 * Math.sin(x * 0.28);
        ctx.fillStyle = `rgba(48, 34, 22, ${(0.32 * edgeMask * fold).toFixed(3)})`;
        ctx.fillRect(x, 0, 4, 256);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGroundPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(255, 180, 92, 0.85)');
    grad.addColorStop(0.42, 'rgba(255, 174, 84, 0.38)');
    grad.addColorStop(1.0, 'rgba(255, 174, 84, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactAoStripTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 16, 64);
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.0, 'rgba(15, 18, 22, 0.0)');
    grad.addColorStop(0.32, 'rgba(15, 18, 22, 0.42)');
    grad.addColorStop(0.5, 'rgba(15, 18, 22, 0.56)');
    grad.addColorStop(0.68, 'rgba(15, 18, 22, 0.42)');
    grad.addColorStop(1.0, 'rgba(15, 18, 22, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function FallbackThuja({ position, scale = 1 }: { position: readonly [number, number, number]; scale?: number }) {
  return (
    <group position={[position[0], position[1], position[2]]} scale={scale}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.09, 0.5, 8]} />
        <meshStandardMaterial color="#4A382B" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.42, 2.0, 9]} />
        <meshStandardMaterial color="#2D5233" roughness={0.85} />
      </mesh>
    </group>
  );
}

function ThujasAndTopiaryInstancedGlb({ textures, isEvening }: { textures: SceneTextures; isEvening: boolean }) {
  const thujaGltf = useAppGLTF(MODEL_PATHS.thuja);
  const boxGltf = useAppGLTF(MODEL_PATHS.boxwoodSphere);

  const trunkGeom = useMemo(() => extractMeshGeometry(thujaGltf.scene, 'thuja_trunk'), [thujaGltf.scene]);
  const foliageGeom = useMemo(() => extractMeshGeometry(thujaGltf.scene, 'thuja_foliage'), [thujaGltf.scene]);
  const boxCoreGeom = useMemo(() => extractMeshGeometry(boxGltf.scene, 'boxwood_core'), [boxGltf.scene]);
  const boxFolGeom = useMemo(() => extractMeshGeometry(boxGltf.scene, 'boxwood_foliage'), [boxGltf.scene]);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const foliageRef = useRef<THREE.InstancedMesh>(null);
  const boxCoreRef = useRef<THREE.InstancedMesh>(null);
  const boxFolRef = useRef<THREE.InstancedMesh>(null);

  const barkMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#5A4535',
        map: textures.bark.albedo ?? null,
        normalMap: textures.bark.normal ?? null,
        roughness: 0.92,
      }),
    [textures.bark],
  );

  const needleTex = textures.foliage.thujaNeedle;
  const needleNor = textures.foliage.thujaNeedleNormal;
  const foliageMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: needleTex ? (isEvening ? '#6E856E' : '#AEC29E') : '#294D2F',
      map: needleTex ?? null,
      normalMap: needleNor ?? null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      alphaTest: needleTex ? 0.36 : 0.0,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.02,
    });
    applyFoliageShader(m, { swayAmp: 0.022, crownHeight: 2.5, subsurface: isEvening ? 0.0 : 0.22, key: `thuja-${isEvening}` });
    return m;
  }, [needleTex, needleNor, isEvening]);

  const boxCoreMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: isEvening ? '#152214' : '#1D331B', roughness: 0.94 }),
    [isEvening],
  );

  const boxFolMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: needleTex ? (isEvening ? '#485842' : '#8A9E72') : '#233D22',
      map: needleTex ?? null,
      normalMap: needleNor ?? null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      alphaTest: needleTex ? 0.36 : 0.0,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.02,
    });
    applyFoliageShader(m, { swayAmp: 0.01, crownHeight: 0.8, subsurface: isEvening ? 0.0 : 0.14, key: `box-${isEvening}` });
    return m;
  }, [needleTex, needleNor, isEvening]);

  const depthMat = useMemo(
    () =>
      needleTex
        ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: needleTex, alphaTest: 0.36 })
        : undefined,
    [needleTex],
  );

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    [trunkRef.current, foliageRef.current].forEach((mesh) => {
      if (!mesh) return;
      THUJA_INSTANCES.forEach((t, i) => {
        dummy.position.set(t.pos[0], t.pos[1], t.pos[2]);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });

    [boxCoreRef.current, boxFolRef.current].forEach((mesh) => {
      if (!mesh) return;
      BOXWOOD_INSTANCES.forEach((b, i) => {
        dummy.position.set(b.pos[0], b.pos[1], b.pos[2]);
        dummy.rotation.set(0, b.rotY, 0);
        dummy.scale.set(b.scaleXYZ[0], b.scaleXYZ[1], b.scaleXYZ[2]);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }, [trunkGeom, foliageGeom, boxCoreGeom, boxFolGeom]);

  return (
    <group>
      {trunkGeom && foliageGeom && (
        <>
          <instancedMesh ref={trunkRef} args={[undefined, undefined, THUJA_INSTANCES.length]} geometry={trunkGeom} material={barkMat} frustumCulled={false} castShadow />
          <instancedMesh ref={foliageRef} args={[undefined, undefined, THUJA_INSTANCES.length]} geometry={foliageGeom} material={foliageMat} customDepthMaterial={depthMat} frustumCulled={false} castShadow receiveShadow />
        </>
      )}
      {boxCoreGeom && boxFolGeom && (
        <>
          <instancedMesh ref={boxCoreRef} args={[undefined, undefined, BOXWOOD_INSTANCES.length]} geometry={boxCoreGeom} material={boxCoreMat} frustumCulled={false} castShadow />
          <instancedMesh ref={boxFolRef} args={[undefined, undefined, BOXWOOD_INSTANCES.length]} geometry={boxFolGeom} material={boxFolMat} frustumCulled={false} castShadow receiveShadow />
        </>
      )}
    </group>
  );
}

function ForestTreesInstancedGlb({ textures, isEvening }: { textures: SceneTextures; isEvening: boolean }) {
  const decGltf = useAppGLTF(MODEL_PATHS.deciduousTree);
  const pineGltf = useAppGLTF(MODEL_PATHS.pineTree);
  const hedgeGltf = useAppGLTF(MODEL_PATHS.hedgeBlock);

  const decTrunkGeom = useMemo(() => extractMeshGeometry(decGltf.scene, 'tree_trunk'), [decGltf.scene]);
  const decCanopyGeom = useMemo(() => extractMeshGeometry(decGltf.scene, 'tree_canopy'), [decGltf.scene]);
  const pineTrunkGeom = useMemo(() => extractMeshGeometry(pineGltf.scene, 'pine_trunk'), [pineGltf.scene]);
  const pineCanopyGeom = useMemo(() => extractMeshGeometry(pineGltf.scene, 'pine_canopy'), [pineGltf.scene]);
  const hedgeCoreGeom = useMemo(() => extractMeshGeometry(hedgeGltf.scene, 'hedge_core'), [hedgeGltf.scene]);
  const hedgeFolGeom = useMemo(() => extractMeshGeometry(hedgeGltf.scene, 'hedge_foliage'), [hedgeGltf.scene]);

  const decTrunkRef = useRef<THREE.InstancedMesh>(null);
  const decCanopyRef = useRef<THREE.InstancedMesh>(null);
  const pineTrunkRef = useRef<THREE.InstancedMesh>(null);
  const pineCanopyRef = useRef<THREE.InstancedMesh>(null);
  const hedgeCoreRef = useRef<THREE.InstancedMesh>(null);
  const hedgeFolRef = useRef<THREE.InstancedMesh>(null);

  const barkMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isEvening ? '#6B6056' : '#9E9082',
        map: textures.bark.albedo ?? null,
        normalMap: textures.bark.normal ?? null,
        roughnessMap: textures.bark.roughness ?? null,
        roughness: 0.92,
      }),
    [textures.bark, isEvening],
  );

  const pineBarkMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isEvening ? '#705A4A' : '#AE8E76',
        map: textures.pineBark.albedo ?? textures.bark.albedo ?? null,
        normalMap: textures.pineBark.normal ?? textures.bark.normal ?? null,
        roughness: 0.92,
      }),
    [textures.pineBark, textures.bark, isEvening],
  );

  const leafTex = textures.foliage.deciduousLeaf;
  const leafNor = textures.foliage.deciduousLeafNormal;
  // Muted dusty olive-green distant deciduous canopy + atmospheric depth compatibility
  const decCanopyMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: leafTex ? (isEvening ? '#556953' : '#899B79') : '#3B6136',
      map: leafTex ?? null,
      normalMap: leafNor ?? null,
      normalScale: new THREE.Vector2(0.85, 0.85),
      alphaTest: leafTex ? 0.36 : 0.0,
      side: THREE.DoubleSide,
      roughness: 0.68,
    });
    applyFoliageShader(m, { swayAmp: 0.065, crownHeight: 7.8, subsurface: isEvening ? 0.0 : 0.22, key: `dec-${isEvening}` });
    return m;
  }, [leafTex, leafNor, isEvening]);

  const pineTex = textures.foliage.pineNeedle;
  const pineNor = textures.foliage.pineNeedleNormal;
  const pineCanopyMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: pineTex ? (isEvening ? '#4C604E' : '#798E76') : '#284A2C',
      map: pineTex ?? null,
      normalMap: pineNor ?? null,
      normalScale: new THREE.Vector2(0.8, 0.8),
      alphaTest: pineTex ? 0.35 : 0.0,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    applyFoliageShader(m, { swayAmp: 0.05, crownHeight: 10.0, subsurface: isEvening ? 0.0 : 0.18, key: `pine-${isEvening}` });
    return m;
  }, [pineTex, pineNor, isEvening]);

  const thujaTex = textures.foliage.thujaNeedle;
  const thujaNor = textures.foliage.thujaNeedleNormal;
  const hedgeCoreMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: isEvening ? '#152316' : '#1B341D', roughness: 0.94 }),
    [isEvening],
  );
  const hedgeFolMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: thujaTex ? (isEvening ? '#5B705B' : '#AFC49E') : '#294D2F',
      map: thujaTex ?? null,
      normalMap: thujaNor ?? null,
      normalScale: new THREE.Vector2(0.7, 0.7),
      alphaTest: thujaTex ? 0.36 : 0.0,
      side: THREE.DoubleSide,
      roughness: 0.74,
    });
    applyFoliageShader(m, { swayAmp: 0.015, crownHeight: 1.7, subsurface: isEvening ? 0.0 : 0.18, key: `hedge-${isEvening}` });
    return m;
  }, [thujaTex, thujaNor, isEvening]);

  const leafDepthMat = useMemo(
    () =>
      leafTex
        ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.36 })
        : undefined,
    [leafTex],
  );
  const pineDepthMat = useMemo(
    () =>
      pineTex
        ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: pineTex, alphaTest: 0.35 })
        : undefined,
    [pineTex],
  );

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    [decTrunkRef.current, decCanopyRef.current].forEach((mesh) => {
      if (!mesh) return;
      DECIDUOUS_TREES.forEach((t, i) => {
        dummy.position.set(t.pos[0], t.pos[1], t.pos[2]);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });

    [pineTrunkRef.current, pineCanopyRef.current].forEach((mesh) => {
      if (!mesh) return;
      PINE_TREES.forEach((t, i) => {
        dummy.position.set(t.pos[0], t.pos[1], t.pos[2]);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });

    [hedgeCoreRef.current, hedgeFolRef.current].forEach((mesh) => {
      if (!mesh) return;
      HEDGE_SEGMENTS.forEach((h, i) => {
        dummy.position.set(h.pos[0], h.pos[1], h.pos[2]);
        dummy.rotation.set(0, h.rotY, 0);
        if (h.scaleXYZ) {
          dummy.scale.set(h.scaleXYZ[0], h.scaleXYZ[1], h.scaleXYZ[2]);
        } else {
          dummy.scale.set(1, 1, 1);
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }, [decTrunkGeom, decCanopyGeom, pineTrunkGeom, pineCanopyGeom, hedgeCoreGeom, hedgeFolGeom]);

  return (
    <group>
      {decTrunkGeom && decCanopyGeom && (
        <>
          <instancedMesh ref={decTrunkRef} args={[undefined, undefined, DECIDUOUS_TREES.length]} geometry={decTrunkGeom} material={barkMat} frustumCulled={false} castShadow />
          <instancedMesh ref={decCanopyRef} args={[undefined, undefined, DECIDUOUS_TREES.length]} geometry={decCanopyGeom} material={decCanopyMat} customDepthMaterial={leafDepthMat} frustumCulled={false} castShadow receiveShadow />
        </>
      )}
      {pineTrunkGeom && pineCanopyGeom && (
        <>
          <instancedMesh ref={pineTrunkRef} args={[undefined, undefined, PINE_TREES.length]} geometry={pineTrunkGeom} material={pineBarkMat} frustumCulled={false} castShadow />
          <instancedMesh ref={pineCanopyRef} args={[undefined, undefined, PINE_TREES.length]} geometry={pineCanopyGeom} material={pineCanopyMat} customDepthMaterial={pineDepthMat} frustumCulled={false} castShadow receiveShadow />
        </>
      )}
      {hedgeCoreGeom && hedgeFolGeom && (
        <>
          <instancedMesh ref={hedgeCoreRef} args={[undefined, undefined, HEDGE_SEGMENTS.length]} geometry={hedgeCoreGeom} material={hedgeCoreMat} frustumCulled={false} receiveShadow />
          <instancedMesh ref={hedgeFolRef} args={[undefined, undefined, HEDGE_SEGMENTS.length]} geometry={hedgeFolGeom} material={hedgeFolMat} frustumCulled={false} receiveShadow />
        </>
      )}
    </group>
  );
}

function ShrubsAndGrassInstancedGlb({ isEvening }: { textures: SceneTextures; isEvening: boolean }) {
  const shrubGltf = useAppGLTF(MODEL_PATHS.shrub);
  const grassGltf = useAppGLTF(MODEL_PATHS.ornamentalGrass);

  const shrubAsset = useMemo(() => extractMeshGeometryAndMaterial(shrubGltf.scene), [shrubGltf.scene]);
  const grassAsset = useMemo(() => extractMeshGeometryAndMaterial(grassGltf.scene), [grassGltf.scene]);

  const shrubRef = useRef<THREE.InstancedMesh>(null);
  const grassRef = useRef<THREE.InstancedMesh>(null);

  const shrubMat = useMemo(() => {
    if (!shrubAsset) return null;
    const cloned = shrubAsset.material.clone() as THREE.MeshStandardMaterial;
    cloned.side = THREE.DoubleSide;
    cloned.color.set(isEvening ? '#647260' : '#BCC8B0');
    cloned.roughness = 0.76;
    return cloned;
  }, [shrubAsset, isEvening]);

  const grassMat = useMemo(() => {
    if (!grassAsset) return null;
    const cloned = grassAsset.material.clone() as THREE.MeshStandardMaterial;
    cloned.side = THREE.DoubleSide;
    cloned.color.set(isEvening ? '#687362' : '#C5CCB4');
    cloned.roughness = 0.80;
    return cloned;
  }, [grassAsset, isEvening]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    if (shrubRef.current && shrubAsset) {
      SHRUB_INSTANCES.forEach((s, i) => {
        dummy.position.set(s.pos[0], s.pos[1], s.pos[2]);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        shrubRef.current!.setMatrixAt(i, dummy.matrix);
      });
      shrubRef.current.instanceMatrix.needsUpdate = true;
    }
    if (grassRef.current && grassAsset) {
      GRASS_INSTANCES.forEach((g, i) => {
        dummy.position.set(g.pos[0], g.pos[1], g.pos[2]);
        dummy.rotation.set(0, g.rotY, 0);
        dummy.scale.setScalar(g.scale);
        dummy.updateMatrix();
        grassRef.current!.setMatrixAt(i, dummy.matrix);
      });
      grassRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [shrubAsset, grassAsset]);

  return (
    <group>
      {shrubAsset && shrubMat && (
        <instancedMesh ref={shrubRef} args={[undefined, undefined, SHRUB_INSTANCES.length]} geometry={shrubAsset.geometry} material={shrubMat} frustumCulled={false} castShadow receiveShadow />
      )}
      {grassAsset && grassMat && (
        <instancedMesh ref={grassRef} args={[undefined, undefined, GRASS_INSTANCES.length]} geometry={grassAsset.geometry} material={grassMat} frustumCulled={false} castShadow receiveShadow />
      )}
    </group>
  );
}

function GravelBedsGlb({ textures, isEvening }: { textures: SceneTextures; isEvening: boolean }) {
  const gltf = useAppGLTF(MODEL_PATHS.gravelBed);
  const edgingMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2C3138', roughness: 0.55, metalness: 0.4 }), []);
  const gravelMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isEvening ? '#807E7A' : '#E2DFD7',
        map: textures.gravel.albedo ?? null,
        normalMap: textures.gravel.normal ?? null,
        roughnessMap: textures.gravel.roughness ?? null,
        roughness: 0.88,
        metalness: 0.02,
      }),
    [textures.gravel, isEvening],
  );

  const beds = useMemo(
    () =>
      GRAVEL_BED_PLACEMENTS.map(() => {
        const root = gltf.scene.clone(true);
        root.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const m = c as THREE.Mesh;
            m.receiveShadow = true;
            m.castShadow = true;
            m.material = m.name.includes('bed_gravel') ? gravelMat : edgingMat;
          }
        });
        return root;
      }),
    [gltf.scene, gravelMat, edgingMat],
  );

  return (
    <group>
      {GRAVEL_BED_PLACEMENTS.map((cfg, idx) => (
        <primitive key={idx} object={beds[idx]} position={cfg.pos} rotation={[0, cfg.rotY, 0]} scale={cfg.scale} />
      ))}
    </group>
  );
}

function BollardsAndStreetLampsGlb({ isEvening }: { isEvening: boolean }) {
  const bollardGltf = useAppGLTF(MODEL_PATHS.bollardLight);
  const lampGltf = useAppGLTF(MODEL_PATHS.streetLamp);
  const poolTex = useMemo(() => createGroundPoolTexture(), []);

  const bodyMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1E2228', roughness: 0.38, metalness: 0.68 }), []);
  const glowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isEvening ? '#FFE0B2' : '#8A8E96',
        emissive: isEvening ? '#FF9E42' : '#000000',
        emissiveIntensity: isEvening ? 1.45 : 0.0,
        toneMapped: false,
        roughness: 0.25,
      }),
    [isEvening],
  );

  const bollards = useMemo(
    () =>
      BOLLARD_POSITIONS.map(() => {
        const root = bollardGltf.scene.clone(true);
        root.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const m = c as THREE.Mesh;
            m.castShadow = true;
            m.material = m.name.includes('bollard_glow') ? glowMat : bodyMat;
          }
        });
        return root;
      }),
    [bollardGltf.scene, bodyMat, glowMat],
  );

  const lamps = useMemo(
    () =>
      STREET_LAMP_POSITIONS.map(() => {
        const root = lampGltf.scene.clone(true);
        root.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const m = c as THREE.Mesh;
            m.castShadow = true;
            m.material = m.name.includes('sl_glow') ? glowMat : bodyMat;
          }
        });
        return root;
      }),
    [lampGltf.scene, bodyMat, glowMat],
  );

  return (
    <group>
      {BOLLARD_POSITIONS.map((pos, idx) => (
        <group key={`b-${idx}`}>
          <primitive object={bollards[idx]} position={pos} />
          {isEvening && (
            <>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[pos[0], 0.009, pos[2]]} renderOrder={2}>
                <planeGeometry args={[1.65, 1.65]} />
                <meshBasicMaterial
                  map={poolTex}
                  transparent
                  opacity={0.46}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
              <pointLight position={[pos[0], 0.42, pos[2]]} color="#FFAA52" intensity={0.62} distance={2.6} decay={2} />
            </>
          )}
        </group>
      ))}
      {STREET_LAMP_POSITIONS.map((l, idx) => (
        <primitive key={`l-${idx}`} object={lamps[idx]} position={l.pos} rotation={[0, l.rotY, 0]} />
      ))}
    </group>
  );
}

function NeighborCottagesAndPergolaGlb({ isEvening }: { isEvening: boolean }) {
  const houseGltf = useAppGLTF(MODEL_PATHS.neighborHouse);
  const pergolaGltf = useAppGLTF(MODEL_PATHS.pergolaPatio);

  const winMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isEvening ? '#C7B090' : '#1E2A36',
        emissive: isEvening ? '#C89860' : '#000000',
        emissiveIntensity: isEvening ? 0.38 : 0.0,
        toneMapped: false,
        roughness: isEvening ? 0.35 : 0.08,
        metalness: isEvening ? 0.08 : 0.45,
        envMapIntensity: 1.4,
      }),
    [isEvening],
  );

  const placements = useMemo(
    () => [
      { pos: [-24.5, 0, -14.5] as const, rotY: 0.08, scale: 0.95 },
      { pos: [26.5, 0, -13.5] as const, rotY: -0.1, scale: 0.98 },
    ],
    [],
  );

  const houses = useMemo(
    () =>
      placements.map(() => {
        const root = houseGltf.scene.clone(true);
        root.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const m = c as THREE.Mesh;
            m.receiveShadow = true;
            if (m.name.includes('nh_window')) {
              m.material = winMat;
            }
          }
        });
        return root;
      }),
    [houseGltf.scene, placements, winMat],
  );

  const pergola = useMemo(() => {
    const root = pergolaGltf.scene.clone(true);
    root.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    return root;
  }, [pergolaGltf.scene]);

  return (
    <group>
      {placements.map((p, idx) => (
        <primitive key={idx} object={houses[idx]} position={[p.pos[0], p.pos[1], p.pos[2]]} rotation={[0, p.rotY, 0]} scale={p.scale} />
      ))}
      <primitive object={pergola} position={[5.9, 0, -8.8]} />
    </group>
  );
}

function CurbsInstancedGlb() {
  const gltf = useAppGLTF(MODEL_PATHS.curbStone);
  const geom = useMemo(() => extractMeshGeometry(gltf.scene), [gltf.scene]);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8C9096', roughness: 0.8 }), []);

  const items = useMemo(() => {
    const arr: { pos: [number, number, number]; rotY: number; scaleY?: number }[] = [];
    // Inside yard driveway & walkway curbs
    for (let z = -0.7; z >= -8.7; z -= 1.0) {
      arr.push({ pos: [2.72, 0, z], rotY: 0 });
      arr.push({ pos: [-2.6, 0, z], rotY: 0 });
    }
    // Front entrance driveway & walkway curbs (z = +0.6 .. +6.8) separating pavers from front lawns!
    for (let z = 0.65; z <= 6.75; z += 1.0) {
      arr.push({ pos: [-2.62, 0, z], rotY: 0 });
      arr.push({ pos: [2.72, 0, z], rotY: 0 });
    }
    // Sidewalk inner edge curbs along front lawns (z = +7.15)
    for (let x = -14; x <= 16; x += 1.0) {
      if (x < -2.7 || x > 2.8) {
        arr.push({ pos: [x, 0, 7.15], rotY: Math.PI / 2 });
      }
    }
    // Asphalt road curbs (z = +8.8 and z = +15.2) + flush dropped driveway apron sill
    for (let x = -28; x <= 28; x += 1.0) {
      if (x < -2.6 || x > 2.8) {
        arr.push({ pos: [x, 0, 8.8], rotY: Math.PI / 2 });
      }
      arr.push({ pos: [x, 0, 15.2], rotY: Math.PI / 2 });
    }
    for (let x = -2; x <= 2; x += 1) {
      arr.push({ pos: [x, 0, 8.81], rotY: Math.PI / 2, scaleY: 0.24 });
    }
    return arr;
  }, []);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !geom) return;
    const dummy = new THREE.Object3D();
    items.forEach((it, i) => {
      dummy.position.set(it.pos[0], it.pos[1], it.pos[2]);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(1, it.scaleY ?? 1, 0.99);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [geom, items]);

  if (!geom) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, items.length]}
      geometry={geom}
      material={mat}
      frustumCulled={false}
      receiveShadow
      castShadow
    />
  );
}

function TerraceHouseGlb({ windowGlowMat, isEvening }: { windowGlowMat: THREE.Material; isEvening: boolean }) {
  const gltf = useAppGLTF(MODEL_PATHS.terraceHouse);

  const cloned = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = true;
        if (m.name.includes('window_glass')) {
          m.material = windowGlowMat;
          m.castShadow = false;
        } else if (m.material) {
          const orig = Array.isArray(m.material) ? m.material[0] : m.material;
          if (orig && (orig as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const mat = (orig as THREE.MeshStandardMaterial).clone();
            const matName = orig.name ?? '';
            if (matName.includes('house_plaster')) {
              mat.color.set(isEvening ? '#5C6575' : '#DBD7D0');
              mat.envMapIntensity = isEvening ? 0.28 : 0.72;
              mat.roughness = isEvening ? 0.9 : 0.84;
            } else if (matName.includes('house_roof')) {
              if (isEvening) {
                mat.color.set('#181C24');
                mat.envMapIntensity = 0.28;
              }
            } else if (matName.includes('house_timber')) {
              if (isEvening) {
                mat.color.multiplyScalar(0.68);
                mat.envMapIntensity = 0.32;
              }
            } else if (isEvening) {
              mat.envMapIntensity = 0.35;
            }
            m.material = mat;
          }
        }
      }
    });
    return root;
  }, [gltf.scene, windowGlowMat, isEvening]);

  return (
    <group position={[-0.6, 0, -10.8]}>
      <primitive object={cloned} />
      {isEvening && (
        <pointLight position={[0.8, 1.75, 2.3]} color="#E0A86E" intensity={0.55} distance={6.0} decay={2} />
      )}
    </group>
  );
}

function makeScaledPaverMaterial(
  paver: SceneTextures['paver'],
  isEvening: boolean,
  repeatX: number,
  repeatY: number,
  key: string,
): THREE.MeshStandardMaterial {
  const cloneTex = (tex?: THREE.Texture) => {
    if (!tex) return null;
    const c = tex.clone();
    c.repeat.set(repeatX, repeatY);
    c.anisotropy = 16;
    c.needsUpdate = true;
    return c;
  };
  const m = new THREE.MeshStandardMaterial({
    color: isEvening ? '#828B99' : '#CAD4E0',
    map: cloneTex(paver.albedo),
    normalMap: cloneTex(paver.normal),
    normalScale: new THREE.Vector2(1.55, 1.55),
    roughnessMap: cloneTex(paver.roughness),
    roughness: isEvening ? 0.68 : 0.74,
    metalness: 0.05,
  });
  applyAntiTileGroundShader(m, { strength: 0.10, scale: 0.28, key: `paver-${key}-${isEvening}` });
  return m;
}

function ContactAoStrips() {
  const aoTex = useMemo(() => createContactAoStripTexture(), []);
  const aoMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: aoTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    [aoTex],
  );

  return (
    <group renderOrder={1}>
      {/* Main fence facade plinth & pillar contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.6, 0.007, 0]} material={aoMat}>
        <planeGeometry args={[14.0, 0.56]} />
      </mesh>
      {/* Left & right yard return contact shadows */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-5.0, 0.007, -2.6]} material={aoMat}>
        <planeGeometry args={[5.4, 0.56]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[8.2, 0.007, -2.6]} material={aoMat}>
        <planeGeometry args={[5.4, 0.56]} />
      </mesh>
      {/* Driveway & walkway curb contact grounding */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-2.62, 0.007, -0.82]} material={aoMat}>
        <planeGeometry args={[16.0, 0.34]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[2.72, 0.007, -0.82]} material={aoMat}>
        <planeGeometry args={[16.0, 0.34]} />
      </mesh>
      {/* Sidewalk & road curb contact grounding */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.007, 7.15]} material={aoMat}>
        <planeGeometry args={[32.0, 0.36]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.007, 8.8]} material={aoMat}>
        <planeGeometry args={[56.0, 0.36]} />
      </mesh>
    </group>
  );
}

export function EnvironmentContext({ textures, timeOfDay }: EnvironmentContextProps) {
  const isEvening = timeOfDay === 'evening';

  const paverDrivewayMat = useMemo(
    () => makeScaledPaverMaterial(textures.paver, isEvening, 2.8, 3.75, 'front'),
    [textures.paver, isEvening],
  );
  const paverSidewalkMat = useMemo(
    () => makeScaledPaverMaterial(textures.paver, isEvening, 25.0, 0.86, 'sidewalk'),
    [textures.paver, isEvening],
  );
  const paverYardDriveMat = useMemo(
    () => makeScaledPaverMaterial(textures.paver, isEvening, 2.3, 4.8, 'yard-drive'),
    [textures.paver, isEvening],
  );
  const paverWalkwayMat = useMemo(
    () => makeScaledPaverMaterial(textures.paver, isEvening, 0.6, 4.35, 'walkway'),
    [textures.paver, isEvening],
  );

  const asphaltMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: isEvening ? '#40454E' : '#5E636B',
      map: textures.asphalt.albedo ?? null,
      normalMap: textures.asphalt.normal ?? null,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: textures.asphalt.roughness ?? null,
      roughness: 0.86,
      metalness: 0.03,
    });
    applyAntiTileGroundShader(m, { strength: 0.12, scale: 0.15, key: `asphalt-${isEvening}` });
    return m;
  }, [textures.asphalt, isEvening]);

  const lawnMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: isEvening ? '#3A4D34' : '#789662',
      map: textures.lawn.albedo ?? null,
      normalMap: textures.lawn.normal ?? null,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: textures.lawn.roughness ?? null,
      roughness: 0.90,
      metalness: 0.0,
    });
    applyAntiTileGroundShader(m, { strength: 0.18, scale: 0.14, key: `lawn-${isEvening}` });
    return m;
  }, [textures.lawn, isEvening]);

  const eveWindowTex = useMemo(() => createEveningInteriorWindowTexture(), []);

  const windowGlowMat = useMemo(
    () =>
      isEvening
        ? new THREE.MeshStandardMaterial({
            map: eveWindowTex,
            emissiveMap: eveWindowTex,
            emissive: new THREE.Color('#E2B986'),
            emissiveIntensity: 0.72,
            toneMapped: false,
            roughness: 0.22,
            metalness: 0.08,
          })
        : new THREE.MeshStandardMaterial({
            color: '#192634',
            roughness: 0.06,
            metalness: 0.32,
            envMapIntensity: 2.3,
          }),
    [isEvening, eveWindowTex],
  );

  const fallbackThujas = (
    <>
      {THUJA_INSTANCES.map((t, idx) => (
        <FallbackThuja key={idx} position={t.pos} scale={t.scale} />
      ))}
    </>
  );

  return (
    <group>
      {/* Continuous manicured lawn ground plane (with anti-tiling macro cloud dapple) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} material={lawnMat} receiveShadow>
        <planeGeometry args={[200, 200]} />
      </mesh>

      {/* Suburban Asphalt Road (z = +8.8 .. +15.2) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 12.0]} material={asphaltMat} receiveShadow>
        <planeGeometry args={[150, 6.4]} />
      </mesh>

      {/* Architectural Front Sidewalk along road curb (z = +7.15 .. +8.8) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 7.98]} material={paverSidewalkMat} receiveShadow>
        <planeGeometry args={[48, 1.66]} />
      </mesh>

      {/* Zoned Front Entrance Driveway + Wicket Walkway (x = -2.62 .. +2.72, z = 0 .. +7.16)
          Leaves lush emerald front lawns on the left (x < -2.62) & right (x > +2.72)! */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.05, 0.005, 3.58]} material={paverDrivewayMat} receiveShadow>
        <planeGeometry args={[5.34, 7.2]} />
      </mesh>

      {/* Inside yard driveway */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.5, 0.004, -4.6]} material={paverYardDriveMat} receiveShadow>
        <planeGeometry args={[4.4, 9.2]} />
      </mesh>

      {/* Inside walkway from wicket */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2.0, 0.004, -4.2]} material={paverWalkwayMat} receiveShadow>
        <planeGeometry args={[1.15, 8.4]} />
      </mesh>

      {/* Grounded contact AO strips along fence plinths and curbs */}
      <ContactAoStrips />

      {/* Beveled street, sidewalk & driveway curb stones */}
      <GlbErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <CurbsInstancedGlb />
        </Suspense>
      </GlbErrorBoundary>

      {/* Landscaped gravel beds + architectural bollards + street lamps */}
      <GlbErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <GravelBedsGlb textures={textures} isEvening={isEvening} />
          <BollardsAndStreetLampsGlb isEvening={isEvening} />
        </Suspense>
      </GlbErrorBoundary>

      {/* Full 360° Botanical Landscaping: Thujas, Boxwood Topiary, Shrubs, Grass, Pines & Trees */}
      <GlbErrorBoundary fallback={fallbackThujas}>
        <Suspense fallback={fallbackThujas}>
          <ThujasAndTopiaryInstancedGlb textures={textures} isEvening={isEvening} />
          <ShrubsAndGrassInstancedGlb textures={textures} isEvening={isEvening} />
          <ForestTreesInstancedGlb textures={textures} isEvening={isEvening} />
        </Suspense>
      </GlbErrorBoundary>

      {/* Main Modern Terrace House + Pergola + Rear Side Cottages */}
      <GlbErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <TerraceHouseGlb windowGlowMat={windowGlowMat} isEvening={isEvening} />
          <NeighborCottagesAndPergolaGlb isEvening={isEvening} />
        </Suspense>
      </GlbErrorBoundary>
    </group>
  );
}
