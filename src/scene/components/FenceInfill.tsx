import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { FenceTypeId, RanchGapMode, ShtaketnikMode } from '@/config/brandConfig';
import {
  extractMeshGeometry,
  GlbErrorBoundary,
  MODEL_PATHS,
  useAppGLTF,
} from '@/scene/models/gltfAssets';

interface FenceInfillProps {
  width: number;
  height: number;
  fenceType: FenceTypeId;
  shtaketnikMode: ShtaketnikMode;
  ranchGap: RanchGapMode;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
  bottomClearance?: number;
}

function createFallbackZLouverGeometry(width: number): THREE.BufferGeometry {
  // Note: rotateY(Math.PI / 2) maps shape X -> -Three.Z (yard) and -shape X -> +Three.Z (street)
  const shape = new THREE.Shape();
  shape.moveTo(0.026, 0.0315);
  shape.lineTo(0.026, 0.0215);
  shape.lineTo(-0.026, -0.0225);
  shape.lineTo(-0.029, -0.0225);
  shape.lineTo(-0.029, -0.0315);
  shape.lineTo(-0.0265, -0.0315);
  shape.lineTo(-0.0265, -0.0250);
  shape.lineTo(0.0285, 0.0205);
  shape.lineTo(0.0285, 0.0315);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, steps: 1 });
  geom.rotateY(Math.PI / 2);
  geom.translate(-width / 2, 0, 0);
  geom.computeVertexNormals();
  return geom;
}

function createFallbackProfnastilGeometry(width: number, height: number): THREE.BufferGeometry {
  const pitch = 0.14;
  const cols = Math.max(8, Math.round(width / pitch) * 4);
  const geom = new THREE.PlaneGeometry(width, height, cols, 2);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const phase = (((x + width / 2) / pitch) % 1 + 1) % 1;
    let z = -0.011;
    if (phase >= 0.22 && phase < 0.36) z = -0.011 + ((phase - 0.22) / 0.14) * 0.022;
    else if (phase >= 0.36 && phase < 0.64) z = 0.011;
    else if (phase >= 0.64 && phase < 0.78) z = 0.011 - ((phase - 0.64) / 0.14) * 0.022;
    pos.setZ(i, z);
  }
  geom.computeVertexNormals();
  return geom;
}

export function FenceInfill({
  width,
  height,
  fenceType,
  shtaketnikMode,
  ranchGap,
  infillMaterial,
  frameMaterial,
  bottomClearance = 0.03,
}: FenceInfillProps) {
  const effectiveH = Math.max(0.5, height - bottomClearance);

  if (fenceType === 'jalousie') {
    const fallback = (
      <JalousiePanelProcedural
        width={width}
        height={effectiveH}
        bottomY={bottomClearance}
        infillMaterial={infillMaterial}
        frameMaterial={frameMaterial}
      />
    );
    return (
      <GlbErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <JalousiePanelGlb
            width={width}
            height={effectiveH}
            bottomY={bottomClearance}
            infillMaterial={infillMaterial}
            frameMaterial={frameMaterial}
          />
        </Suspense>
      </GlbErrorBoundary>
    );
  }

  if (fenceType === 'ranch') {
    return (
      <RanchPanel
        width={width}
        height={effectiveH}
        bottomY={bottomClearance}
        ranchGap={ranchGap}
        infillMaterial={infillMaterial}
        frameMaterial={frameMaterial}
      />
    );
  }

  if (fenceType === 'dpk') {
    return (
      <DpkPanel
        width={width}
        height={effectiveH}
        bottomY={bottomClearance}
        infillMaterial={infillMaterial}
        frameMaterial={frameMaterial}
      />
    );
  }

  if (fenceType === 'shtaketnik') {
    const fallback = (
      <ShtaketnikPanelProcedural
        width={width}
        height={effectiveH}
        bottomY={bottomClearance}
        mode={shtaketnikMode}
        infillMaterial={infillMaterial}
        frameMaterial={frameMaterial}
      />
    );
    return (
      <GlbErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <ShtaketnikPanelGlb
            width={width}
            height={effectiveH}
            bottomY={bottomClearance}
            mode={shtaketnikMode}
            infillMaterial={infillMaterial}
            frameMaterial={frameMaterial}
          />
        </Suspense>
      </GlbErrorBoundary>
    );
  }

  if (fenceType === 'profnastil') {
    const fallback = (
      <ProfnastilPanelProcedural
        width={width}
        height={effectiveH}
        bottomY={bottomClearance}
        infillMaterial={infillMaterial}
        frameMaterial={frameMaterial}
      />
    );
    return (
      <GlbErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <ProfnastilPanelGlb
            width={width}
            height={effectiveH}
            bottomY={bottomClearance}
            infillMaterial={infillMaterial}
            frameMaterial={frameMaterial}
          />
        </Suspense>
      </GlbErrorBoundary>
    );
  }

  const meshFallback = (
    <Mesh3DPanelProcedural
      width={width}
      height={effectiveH}
      bottomY={bottomClearance}
      infillMaterial={infillMaterial}
      frameMaterial={frameMaterial}
    />
  );

  return (
    <GlbErrorBoundary fallback={meshFallback}>
      <Suspense fallback={meshFallback}>
        <Mesh3DPanelGlb
          width={width}
          height={effectiveH}
          bottomY={bottomClearance}
          infillMaterial={infillMaterial}
          frameMaterial={frameMaterial}
        />
      </Suspense>
    </GlbErrorBoundary>
  );
}

/* -------------------- JALOUSIE (Blender GLB + Fallback) -------------------- */
function JalousiePanelGlb({
  width,
  height,
  bottomY,
  infillMaterial,
  frameMaterial,
}: {
  width: number;
  height: number;
  bottomY: number;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  const gltf = useAppGLTF(MODEL_PATHS.louverZ);
  const geom = useMemo(() => extractMeshGeometry(gltf.scene), [gltf.scene]);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const innerW = Math.max(0.2, width - 0.04);
  const step = 0.067;
  const count = Math.max(5, Math.floor((height - 0.05) / step));

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !geom) return;
    const dummy = new THREE.Object3D();
    const startY = bottomY + 0.042;
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, startY + i * step, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(innerW, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [geom, count, bottomY, innerW]);

  if (!geom) {
    return (
      <JalousiePanelProcedural
        width={width}
        height={height}
        bottomY={bottomY}
        infillMaterial={infillMaterial}
        frameMaterial={frameMaterial}
      />
    );
  }

  return (
    <group>
      <mesh position={[-width / 2 + 0.015, bottomY + height / 2, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[0.03, height, 0.064]} />
      </mesh>
      <mesh position={[width / 2 - 0.015, bottomY + height / 2, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[0.03, height, 0.064]} />
      </mesh>
      <mesh position={[0, bottomY + height - 0.015, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.03, 0.068]} />
      </mesh>
      <instancedMesh
        key={`jal-glb-${count}`}
        ref={meshRef}
        args={[undefined, undefined, count]}
        geometry={geom}
        material={infillMaterial}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
    </group>
  );
}

function JalousiePanelProcedural({
  width,
  height,
  bottomY,
  infillMaterial,
  frameMaterial,
}: {
  width: number;
  height: number;
  bottomY: number;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const innerW = Math.max(0.2, width - 0.04);
  const step = 0.067;
  const count = Math.max(5, Math.floor((height - 0.05) / step));
  const geom = useMemo(() => createFallbackZLouverGeometry(innerW), [innerW]);
  useLayoutEffect(() => () => geom.dispose(), [geom]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const startY = bottomY + 0.042;
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, startY + i * step, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [geom, count, bottomY]);

  return (
    <group>
      <mesh position={[-width / 2 + 0.015, bottomY + height / 2, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[0.03, height, 0.064]} />
      </mesh>
      <mesh position={[width / 2 - 0.015, bottomY + height / 2, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[0.03, height, 0.064]} />
      </mesh>
      <mesh position={[0, bottomY + height - 0.015, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.03, 0.068]} />
      </mesh>
      <instancedMesh
        key={`jal-proc-${count}`}
        ref={meshRef}
        args={[undefined, undefined, count]}
        geometry={geom}
        material={infillMaterial}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/* -------------------- RANCH -------------------- */
function RanchPanel({
  width,
  height,
  bottomY,
  ranchGap,
  infillMaterial,
  frameMaterial,
}: {
  width: number;
  height: number;
  bottomY: number;
  ranchGap: RanchGapMode;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const plankH = 0.132;
  const gap = ranchGap === 'tight' ? 0.022 : ranchGap === 'wide' ? 0.075 : 0.045;
  const step = plankH + gap;
  const count = Math.max(3, Math.floor((height - 0.04) / step));
  const innerW = Math.max(0.2, width - 0.03);

  const geom = useMemo(() => new THREE.BoxGeometry(innerW, plankH, 0.024), [innerW]);
  useLayoutEffect(() => () => geom.dispose(), [geom]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const totalUsed = count * plankH + (count - 1) * gap;
    const startY = bottomY + Math.max(0.03, (height - totalUsed) / 2) + plankH / 2;
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, startY + i * step, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [geom, count, bottomY, height, step, gap]);

  return (
    <group>
      <mesh position={[-width / 2 + 0.014, bottomY + height / 2, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[0.028, height, 0.044]} />
      </mesh>
      <mesh position={[width / 2 - 0.014, bottomY + height / 2, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[0.028, height, 0.044]} />
      </mesh>
      <instancedMesh
        key={`ranch-${count}`}
        ref={meshRef}
        args={[undefined, undefined, count]}
        geometry={geom}
        material={infillMaterial}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/* -------------------- DPK (WPC COMPOSITE BOARDS) -------------------- */
function DpkPanel({
  width,
  height,
  bottomY,
  infillMaterial,
  frameMaterial,
}: {
  width: number;
  height: number;
  bottomY: number;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const plankH = 0.145;
  const gap = 0.005;
  const step = plankH + gap;
  const innerH = Math.max(0.4, height - 0.052);
  const count = Math.max(3, Math.floor(innerH / step));
  const innerW = Math.max(0.2, width - 0.04);

  const geom = useMemo(() => new THREE.BoxGeometry(innerW, plankH, 0.024), [innerW]);
  useLayoutEffect(() => () => geom.dispose(), [geom]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const totalUsed = count * plankH + (count - 1) * gap;
    const startY = bottomY + 0.024 + Math.max(0, (innerH - totalUsed) / 2) + plankH / 2;
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, startY + i * step, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [geom, count, bottomY, innerH, step]);

  return (
    <group>
      {/* Side metal U-channels */}
      <mesh position={[-width / 2 + 0.015, bottomY + height / 2, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[0.03, height, 0.046]} />
      </mesh>
      <mesh position={[width / 2 - 0.015, bottomY + height / 2, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[0.03, height, 0.046]} />
      </mesh>
      {/* Top finishing trim & bottom starter rail */}
      <mesh position={[0, bottomY + height - 0.014, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.028, 0.052]} />
      </mesh>
      <mesh position={[0, bottomY + 0.012, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.024, 0.048]} />
      </mesh>
      {/* Recessed tongue-and-groove shadow core keeping 5 mm reveals opaque */}
      <mesh position={[0, bottomY + height / 2, 0]} material={frameMaterial}>
        <boxGeometry args={[innerW, Math.max(0.2, height - 0.04), 0.008]} />
      </mesh>
      <instancedMesh
        key={`dpk-${count}`}
        ref={meshRef}
        args={[undefined, undefined, count]}
        geometry={geom}
        material={infillMaterial}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/* -------------------- SHTAKETNIK (Blender GLB + Fallback) -------------------- */
function ShtaketnikPanelGlb({
  width,
  height,
  bottomY,
  mode,
  infillMaterial,
  frameMaterial,
}: {
  width: number;
  height: number;
  bottomY: number;
  mode: ShtaketnikMode;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  const gltf = useAppGLTF(MODEL_PATHS.picketShtaketnik);
  const geom = useMemo(() => extractMeshGeometry(gltf.scene), [gltf.scene]);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const step = mode === 'chess' ? 0.072 : 0.148;
  const innerW = Math.max(0.3, width - 0.06);
  const count = Math.max(3, Math.floor(innerW / step) + 1);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !geom) return;
    const dummy = new THREE.Object3D();
    const totalSpan = (count - 1) * step;
    const startX = -totalSpan / 2;
    for (let i = 0; i < count; i++) {
      const zOffset = mode === 'chess' ? (i % 2 === 0 ? 0.025 : -0.025) : 0.021;
      dummy.position.set(startX + i * step, bottomY + height / 2, zOffset);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, height, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [geom, count, step, mode, bottomY, height]);

  if (!geom) {
    return (
      <ShtaketnikPanelProcedural
        width={width}
        height={height}
        bottomY={bottomY}
        mode={mode}
        infillMaterial={infillMaterial}
        frameMaterial={frameMaterial}
      />
    );
  }

  return (
    <group>
      <mesh position={[0, bottomY + height * 0.22, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.036, 0.024]} />
      </mesh>
      <mesh position={[0, bottomY + height * 0.78, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.036, 0.024]} />
      </mesh>
      <instancedMesh
        key={`sht-glb-${count}-${mode}`}
        ref={meshRef}
        args={[undefined, undefined, count]}
        geometry={geom}
        material={infillMaterial}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
    </group>
  );
}

function ShtaketnikPanelProcedural({
  width,
  height,
  bottomY,
  mode,
  infillMaterial,
  frameMaterial,
}: {
  width: number;
  height: number;
  bottomY: number;
  mode: ShtaketnikMode;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const step = mode === 'chess' ? 0.072 : 0.148;
  const innerW = Math.max(0.3, width - 0.06);
  const count = Math.max(3, Math.floor(innerW / step) + 1);

  const geom = useMemo(() => {
    const shape = new THREE.Shape();
    const hw = 0.056;
    const hh = height / 2;
    shape.moveTo(-hw, -hh);
    shape.lineTo(hw, -hh);
    shape.lineTo(hw, hh - 0.035);
    shape.quadraticCurveTo(0, hh + 0.015, -hw, hh - 0.035);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: false });
    g.translate(0, 0, -0.007);
    g.computeVertexNormals();
    return g;
  }, [height]);
  useLayoutEffect(() => () => geom.dispose(), [geom]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const totalSpan = (count - 1) * step;
    const startX = -totalSpan / 2;
    for (let i = 0; i < count; i++) {
      const zOffset = mode === 'chess' ? (i % 2 === 0 ? 0.026 : -0.026) : 0.022;
      dummy.position.set(startX + i * step, bottomY + height / 2, zOffset);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [geom, count, step, mode, bottomY, height]);

  return (
    <group>
      <mesh position={[0, bottomY + height * 0.22, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.036, 0.024]} />
      </mesh>
      <mesh position={[0, bottomY + height * 0.78, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.036, 0.024]} />
      </mesh>
      <instancedMesh
        key={`sht-proc-${count}-${mode}`}
        ref={meshRef}
        args={[undefined, undefined, count]}
        geometry={geom}
        material={infillMaterial}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/* -------------------- PROFNASTIL (Blender GLB + Fallback) -------------------- */
function ProfnastilPanelGlb({
  width,
  height,
  bottomY,
  infillMaterial,
  frameMaterial,
}: {
  width: number;
  height: number;
  bottomY: number;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  const gltf = useAppGLTF(MODEL_PATHS.profnastilUnit);
  const geom = useMemo(() => extractMeshGeometry(gltf.scene), [gltf.scene]);

  if (!geom) {
    return (
      <ProfnastilPanelProcedural
        width={width}
        height={height}
        bottomY={bottomY}
        infillMaterial={infillMaterial}
        frameMaterial={frameMaterial}
      />
    );
  }

  return (
    <group>
      <mesh
        position={[0, bottomY + height / 2, 0]}
        scale={[width - 0.01, height - 0.02, 1]}
        geometry={geom}
        material={infillMaterial}
        castShadow
        receiveShadow
      />
      <mesh position={[0, bottomY + height - 0.01, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.026, 0.034]} />
      </mesh>
      <mesh position={[0, bottomY + height * 0.25, -0.022]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.038, 0.024]} />
      </mesh>
      <mesh position={[0, bottomY + height * 0.75, -0.022]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.038, 0.024]} />
      </mesh>
    </group>
  );
}

function ProfnastilPanelProcedural({
  width,
  height,
  bottomY,
  infillMaterial,
  frameMaterial,
}: {
  width: number;
  height: number;
  bottomY: number;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  const geom = useMemo(() => createFallbackProfnastilGeometry(width - 0.01, height - 0.02), [width, height]);
  useLayoutEffect(() => () => geom.dispose(), [geom]);

  return (
    <group>
      <mesh position={[0, bottomY + height / 2, 0]} geometry={geom} material={infillMaterial} castShadow receiveShadow />
      <mesh position={[0, bottomY + height - 0.01, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.026, 0.034]} />
      </mesh>
      <mesh position={[0, bottomY + height * 0.25, -0.024]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.038, 0.024]} />
      </mesh>
      <mesh position={[0, bottomY + height * 0.75, -0.024]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[width, 0.038, 0.024]} />
      </mesh>
    </group>
  );
}

/* -------------------- 3D MESH (Blender GLB + Fallback) -------------------- */
function Mesh3DPanelGlb({
  width,
  height,
  bottomY,
  infillMaterial,
  frameMaterial,
}: {
  width: number;
  height: number;
  bottomY: number;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  const gltf = useAppGLTF(MODEL_PATHS.mesh3dUnit);
  const geom = useMemo(() => extractMeshGeometry(gltf.scene), [gltf.scene]);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const cols = Math.max(1, Math.round(width));
  const segW = (width - 0.02) / cols;

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !geom) return;
    const dummy = new THREE.Object3D();
    const startX = -((cols - 1) * segW) / 2;
    for (let i = 0; i < cols; i++) {
      dummy.position.set(startX + i * segW, bottomY + 0.01, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(segW, height - 0.02, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [geom, cols, segW, bottomY, height]);

  if (!geom) {
    return (
      <Mesh3DPanelProcedural
        width={width}
        height={height}
        bottomY={bottomY}
        infillMaterial={infillMaterial}
        frameMaterial={frameMaterial}
      />
    );
  }

  return (
    <group>
      <instancedMesh
        key={`m3d-glb-${cols}`}
        ref={meshRef}
        args={[undefined, undefined, cols]}
        geometry={geom}
        material={infillMaterial}
        frustumCulled={false}
        castShadow
      />
      {[0.2, 0.5, 0.8].map((frac) => (
        <group key={frac}>
          <mesh position={[-width / 2 + 0.012, bottomY + height * frac, 0]} material={frameMaterial}>
            <boxGeometry args={[0.026, 0.028, 0.028]} />
          </mesh>
          <mesh position={[width / 2 - 0.012, bottomY + height * frac, 0]} material={frameMaterial}>
            <boxGeometry args={[0.026, 0.028, 0.028]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Mesh3DPanelProcedural({
  width,
  height,
  bottomY,
  infillMaterial,
  frameMaterial,
}: {
  width: number;
  height: number;
  bottomY: number;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  const vRef = useRef<THREE.InstancedMesh>(null);
  const hRef = useRef<THREE.InstancedMesh>(null);
  const vStep = 0.062;
  const vCount = Math.max(8, Math.floor((width - 0.06) / vStep) + 1);
  const hStep = 0.18;
  const hCount = Math.max(5, Math.floor((height - 0.06) / hStep) + 1);

  const vGeom = useMemo(() => new THREE.CylinderGeometry(0.0026, 0.0026, height - 0.02, 5), [height]);
  const hGeom = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.0028, 0.0028, width - 0.02, 5);
    g.rotateZ(Math.PI / 2);
    return g;
  }, [width]);

  useLayoutEffect(() => () => {
    vGeom.dispose();
    hGeom.dispose();
  }, [vGeom, hGeom]);

  useLayoutEffect(() => {
    const vMesh = vRef.current;
    if (vMesh) {
      const dummy = new THREE.Object3D();
      const startX = -((vCount - 1) * vStep) / 2;
      for (let i = 0; i < vCount; i++) {
        dummy.position.set(startX + i * vStep, bottomY + height / 2, 0);
        dummy.updateMatrix();
        vMesh.setMatrixAt(i, dummy.matrix);
      }
      vMesh.instanceMatrix.needsUpdate = true;
    }
    const hMesh = hRef.current;
    if (hMesh) {
      const dummy = new THREE.Object3D();
      const startY = bottomY + Math.max(0.03, (height - (hCount - 1) * hStep) / 2);
      for (let i = 0; i < hCount; i++) {
        dummy.position.set(0, startY + i * hStep, 0.004);
        dummy.updateMatrix();
        hMesh.setMatrixAt(i, dummy.matrix);
      }
      hMesh.instanceMatrix.needsUpdate = true;
    }
  }, [vGeom, hGeom, vCount, hCount, bottomY, height]);

  return (
    <group>
      <instancedMesh key={`m3dv-${vCount}`} ref={vRef} args={[undefined, undefined, vCount]} geometry={vGeom} material={infillMaterial} frustumCulled={false} />
      <instancedMesh key={`m3dh-${hCount}`} ref={hRef} args={[undefined, undefined, hCount]} geometry={hGeom} material={infillMaterial} frustumCulled={false} />
      {[0.2, 0.5, 0.8].map((frac) => (
        <group key={frac}>
          <mesh position={[-width / 2 + 0.012, bottomY + height * frac, 0]} material={frameMaterial}>
            <boxGeometry args={[0.026, 0.028, 0.028]} />
          </mesh>
          <mesh position={[width / 2 - 0.012, bottomY + height * frac, 0]} material={frameMaterial}>
            <boxGeometry args={[0.026, 0.028, 0.028]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
