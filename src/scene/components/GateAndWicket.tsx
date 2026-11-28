import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { FenceTypeId, RanchGapMode, ShtaketnikMode } from '@/config/brandConfig';
import type { FacadeLayout } from '@/scene/layout';
import { FenceInfill } from './FenceInfill';
import {
  extractMeshGeometry,
  GlbErrorBoundary,
  MODEL_PATHS,
  useAppGLTF,
} from '@/scene/models/gltfAssets';

interface GateAndWicketProps {
  layout: FacadeLayout;
  height: number;
  fenceType: FenceTypeId;
  shtaketnikMode: ShtaketnikMode;
  ranchGap: RanchGapMode;
  hasAutomation: boolean;
  gateOpen: boolean;
  wicketOpen: boolean;
  infillMaterial: THREE.Material;
  frameMaterial: THREE.Material;
  concreteMaterial: THREE.Material;
  hardwareMaterial: THREE.Material;
  darkSteelMaterial: THREE.Material;
  galvanizedMaterial: THREE.Material;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function WicketHardwareGlb({
  hardwareMaterial,
  darkSteelMaterial,
}: {
  hardwareMaterial: THREE.Material;
  darkSteelMaterial: THREE.Material;
}) {
  const gltf = useAppGLTF(MODEL_PATHS.wicketHardware);
  const cloned = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = true;
        const origName = (m.material as THREE.MeshStandardMaterial)?.name ?? '';
        m.material = origName.includes('cylinder') ? darkSteelMaterial : hardwareMaterial;
      }
    });
    return root;
  }, [gltf.scene, hardwareMaterial, darkSteelMaterial]);

  return <primitive object={cloned} />;
}

function GateMotorGlb({
  darkSteelMaterial,
  frameMaterial,
  galvanizedMaterial,
}: {
  darkSteelMaterial: THREE.Material;
  frameMaterial: THREE.Material;
  galvanizedMaterial: THREE.Material;
}) {
  const gltf = useAppGLTF(MODEL_PATHS.gateMotor);
  const cloned = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = true;
        const matName = (m.material as THREE.MeshStandardMaterial)?.name ?? '';
        if (matName.includes('steel')) m.material = galvanizedMaterial;
        else if (matName.includes('hood')) m.material = frameMaterial;
        else m.material = darkSteelMaterial;
      }
    });
    return root;
  }, [gltf.scene, darkSteelMaterial, frameMaterial, galvanizedMaterial]);

  // Rotate PI so pinion gear faces +Z toward gate gear rack
  return <primitive object={cloned} rotation={[0, Math.PI, 0]} />;
}

function GateRailGlb({
  beamCenterX,
  gateBottomY,
  totalBeamLength,
  galvanizedMaterial,
}: {
  beamCenterX: number;
  gateBottomY: number;
  totalBeamLength: number;
  galvanizedMaterial: THREE.Material;
}) {
  const gltf = useAppGLTF(MODEL_PATHS.gateRail);
  const geom = useMemo(() => extractMeshGeometry(gltf.scene), [gltf.scene]);

  if (!geom) {
    return (
      <mesh position={[beamCenterX, gateBottomY, 0]} material={galvanizedMaterial} castShadow receiveShadow>
        <boxGeometry args={[totalBeamLength, 0.072, 0.078]} />
      </mesh>
    );
  }

  return (
    <mesh
      position={[beamCenterX, gateBottomY - 0.034, 0]}
      scale={[totalBeamLength, 1, 1]}
      geometry={geom}
      material={galvanizedMaterial}
      castShadow
      receiveShadow
    />
  );
}

function GateRackInstancedGlb({
  beamCenterX,
  gateBottomY,
  totalBeamLength,
  hardwareMaterial,
}: {
  beamCenterX: number;
  gateBottomY: number;
  totalBeamLength: number;
  hardwareMaterial: THREE.Material;
}) {
  const gltf = useAppGLTF(MODEL_PATHS.gateRack);
  const geom = useMemo(() => extractMeshGeometry(gltf.scene), [gltf.scene]);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const rackLen = totalBeamLength - 0.14;
  const count = Math.max(4, Math.round(rackLen));
  const segLen = rackLen / count;

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !geom) return;
    const dummy = new THREE.Object3D();
    const startX = beamCenterX - rackLen / 2 + segLen / 2;
    for (let i = 0; i < count; i++) {
      dummy.position.set(startX + i * segLen, gateBottomY + 0.036, -0.046);
      dummy.rotation.set(0, Math.PI, 0);
      dummy.scale.set(segLen, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [geom, beamCenterX, gateBottomY, rackLen, count, segLen]);

  if (!geom) {
    return (
      <mesh position={[beamCenterX, gateBottomY + 0.05, -0.046]} material={hardwareMaterial} castShadow>
        <boxGeometry args={[rackLen, 0.026, 0.018]} />
      </mesh>
    );
  }

  return (
    <instancedMesh
      key={`rack-${count}`}
      ref={meshRef}
      args={[undefined, undefined, count]}
      geometry={geom}
      material={hardwareMaterial}
      frustumCulled={false}
      castShadow
    />
  );
}

export function GateAndWicket({
  layout,
  height,
  fenceType,
  shtaketnikMode,
  ranchGap,
  hasAutomation,
  gateOpen,
  wicketOpen,
  infillMaterial,
  frameMaterial,
  concreteMaterial,
  hardwareMaterial,
  darkSteelMaterial,
  galvanizedMaterial,
}: GateAndWicketProps) {
  const gateGroupRef = useRef<THREE.Group>(null);
  const wicketGroupRef = useRef<THREE.Group>(null);
  const gateProgRef = useRef(0);
  const wicketProgRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    const gateTarget = gateOpen ? 1 : 0;
    if (Math.abs(gateProgRef.current - gateTarget) > 0.0005) {
      const dir = gateTarget > gateProgRef.current ? 1 : -1;
      gateProgRef.current = THREE.MathUtils.clamp(gateProgRef.current + dir * dt * 0.55, 0, 1);
    } else {
      gateProgRef.current = gateTarget;
    }
    if (gateGroupRef.current) {
      gateGroupRef.current.position.x = easeInOutCubic(gateProgRef.current) * 3.95;
    }

    const wicketTarget = wicketOpen ? 1 : 0;
    if (Math.abs(wicketProgRef.current - wicketTarget) > 0.0005) {
      const dir = wicketTarget > wicketProgRef.current ? 1 : -1;
      wicketProgRef.current = THREE.MathUtils.clamp(wicketProgRef.current + dir * dt * 1.15, 0, 1);
    } else {
      wicketProgRef.current = wicketTarget;
    }
    if (wicketGroupRef.current) {
      wicketGroupRef.current.rotation.y = easeInOutCubic(wicketProgRef.current) * 0.68;
    }
  });

  const gateCenterX = (layout.gate.openingLeftX + layout.gate.openingRightX) / 2;
  const leafWidth = layout.gate.openingWidth + 0.18;
  const tailLength = 1.48;
  const totalBeamLength = leafWidth + tailLength;
  const beamCenterX = gateCenterX + tailLength / 2;
  const gateHeight = height + layout.plinthHeight - 0.06;
  const gateBottomY = 0.075;
  const wicketHeight = height + layout.plinthHeight - 0.06;

  const hardwareFallback = (
    <group>
      <mesh material={hardwareMaterial}>
        <boxGeometry args={[0.036, 0.16, 0.056]} />
      </mesh>
      <mesh position={[-0.042, 0.032, 0.042]} material={hardwareMaterial} castShadow>
        <boxGeometry args={[0.11, 0.018, 0.016]} />
      </mesh>
      <mesh position={[-0.042, 0.032, -0.042]} material={hardwareMaterial} castShadow>
        <boxGeometry args={[0.11, 0.018, 0.016]} />
      </mesh>
    </group>
  );

  const motorFallback = (
    <mesh position={[0, 0.12, 0]} material={darkSteelMaterial} castShadow>
      <boxGeometry args={[0.26, 0.24, 0.18]} />
    </mesh>
  );

  const railFallback = (
    <mesh position={[beamCenterX, gateBottomY, 0]} material={galvanizedMaterial} castShadow receiveShadow>
      <boxGeometry args={[totalBeamLength, 0.072, 0.078]} />
    </mesh>
  );

  const rackFallback = (
    <mesh position={[beamCenterX, gateBottomY + 0.05, -0.046]} material={hardwareMaterial} castShadow>
      <boxGeometry args={[totalBeamLength - 0.14, 0.026, 0.018]} />
    </mesh>
  );

  return (
    <group>
      {/* ---------------- WICKET DOOR (1.0m) ---------------- */}
      {layout.wicket.enabled && (
        <group position={[layout.wicket.hingeX, 0.05, 0]}>
          <group ref={wicketGroupRef}>
            <mesh position={[0.008, wicketHeight * 0.2, 0]} material={hardwareMaterial}>
              <cylinderGeometry args={[0.012, 0.012, 0.07, 10]} />
            </mesh>
            <mesh position={[0.008, wicketHeight * 0.8, 0]} material={hardwareMaterial}>
              <cylinderGeometry args={[0.012, 0.012, 0.07, 10]} />
            </mesh>

            <group position={[layout.wicket.width / 2, 0, 0]}>
              <mesh position={[-layout.wicket.width / 2 + 0.022, wicketHeight / 2, 0]} material={frameMaterial} castShadow>
                <boxGeometry args={[0.044, wicketHeight, 0.048]} />
              </mesh>
              <mesh position={[layout.wicket.width / 2 - 0.022, wicketHeight / 2, 0]} material={frameMaterial} castShadow>
                <boxGeometry args={[0.044, wicketHeight, 0.048]} />
              </mesh>
              <mesh position={[0, 0.022, 0]} material={frameMaterial} castShadow>
                <boxGeometry args={[layout.wicket.width, 0.044, 0.048]} />
              </mesh>
              <mesh position={[0, wicketHeight - 0.022, 0]} material={frameMaterial} castShadow>
                <boxGeometry args={[layout.wicket.width, 0.044, 0.048]} />
              </mesh>

              <FenceInfill
                width={layout.wicket.width - 0.088}
                height={wicketHeight - 0.088}
                fenceType={fenceType}
                shtaketnikMode={shtaketnikMode}
                ranchGap={ranchGap}
                infillMaterial={infillMaterial}
                frameMaterial={frameMaterial}
                bottomClearance={0.044}
              />

              <group position={[layout.wicket.width / 2 - 0.055, Math.min(1.04, wicketHeight * 0.56), 0]}>
                <GlbErrorBoundary fallback={hardwareFallback}>
                  <Suspense fallback={hardwareFallback}>
                    <WicketHardwareGlb hardwareMaterial={hardwareMaterial} darkSteelMaterial={darkSteelMaterial} />
                  </Suspense>
                </GlbErrorBoundary>
              </group>
            </group>
          </group>
        </group>
      )}

      {/* ---------------- SLIDING GATE (4.0m) ---------------- */}
      {layout.gate.enabled && (
        <group>
          <group position={[layout.gate.openingRightX + 0.85, 0, layout.gate.leafZ]}>
            <mesh position={[0, 0.015, 0]} material={concreteMaterial} receiveShadow>
              <boxGeometry args={[1.65, 0.03, 0.44]} />
            </mesh>
            <mesh position={[-0.55, 0.055, 0]} material={galvanizedMaterial} castShadow>
              <boxGeometry args={[0.24, 0.06, 0.11]} />
            </mesh>
            <mesh position={[0.55, 0.055, 0]} material={galvanizedMaterial} castShadow>
              <boxGeometry args={[0.24, 0.06, 0.11]} />
            </mesh>

            {hasAutomation && (
              <group position={[-0.02, 0.03, -0.155]}>
                <GlbErrorBoundary fallback={motorFallback}>
                  <Suspense fallback={motorFallback}>
                    <GateMotorGlb
                      darkSteelMaterial={darkSteelMaterial}
                      frameMaterial={frameMaterial}
                      galvanizedMaterial={galvanizedMaterial}
                    />
                  </Suspense>
                </GlbErrorBoundary>
              </group>
            )}
          </group>

          <mesh
            position={[layout.gate.openingRightX + 0.08, gateBottomY + gateHeight - 0.08, layout.gate.leafZ / 2]}
            material={darkSteelMaterial}
            castShadow
          >
            <boxGeometry args={[0.08, 0.05, Math.abs(layout.gate.leafZ) + 0.08]} />
          </mesh>

          <mesh
            position={[layout.gate.openingLeftX - 0.02, gateBottomY + 0.12, layout.gate.leafZ / 2]}
            material={darkSteelMaterial}
          >
            <boxGeometry args={[0.05, 0.14, Math.abs(layout.gate.leafZ) + 0.06]} />
          </mesh>

          <group ref={gateGroupRef} position={[0, 0, layout.gate.leafZ]}>
            <GlbErrorBoundary fallback={railFallback}>
              <Suspense fallback={railFallback}>
                <GateRailGlb
                  beamCenterX={beamCenterX}
                  gateBottomY={gateBottomY}
                  totalBeamLength={totalBeamLength}
                  galvanizedMaterial={galvanizedMaterial}
                />
              </Suspense>
            </GlbErrorBoundary>

            <GlbErrorBoundary fallback={rackFallback}>
              <Suspense fallback={rackFallback}>
                <GateRackInstancedGlb
                  beamCenterX={beamCenterX}
                  gateBottomY={gateBottomY}
                  totalBeamLength={totalBeamLength}
                  hardwareMaterial={hardwareMaterial}
                />
              </Suspense>
            </GlbErrorBoundary>

            <group position={[gateCenterX, gateBottomY + 0.036, 0]}>
              <mesh position={[-leafWidth / 2 + 0.03, gateHeight / 2, 0]} material={frameMaterial} castShadow>
                <boxGeometry args={[0.06, gateHeight, 0.06]} />
              </mesh>
              <mesh position={[leafWidth / 2 - 0.03, gateHeight / 2, 0]} material={frameMaterial} castShadow>
                <boxGeometry args={[0.06, gateHeight, 0.06]} />
              </mesh>
              <mesh position={[0, gateHeight / 2, 0]} material={frameMaterial} castShadow>
                <boxGeometry args={[0.045, gateHeight, 0.055]} />
              </mesh>
              <mesh position={[0, 0.028, 0]} material={frameMaterial} castShadow>
                <boxGeometry args={[leafWidth, 0.056, 0.06]} />
              </mesh>
              <mesh position={[0, gateHeight - 0.028, 0]} material={frameMaterial} castShadow>
                <boxGeometry args={[leafWidth, 0.056, 0.06]} />
              </mesh>

              <group position={[-leafWidth / 4 + 0.008, 0, 0]}>
                <FenceInfill
                  width={leafWidth / 2 - 0.095}
                  height={gateHeight - 0.11}
                  fenceType={fenceType}
                  shtaketnikMode={shtaketnikMode}
                  ranchGap={ranchGap}
                  infillMaterial={infillMaterial}
                  frameMaterial={frameMaterial}
                  bottomClearance={0.056}
                />
              </group>
              <group position={[leafWidth / 4 - 0.008, 0, 0]}>
                <FenceInfill
                  width={leafWidth / 2 - 0.095}
                  height={gateHeight - 0.11}
                  fenceType={fenceType}
                  shtaketnikMode={shtaketnikMode}
                  ranchGap={ranchGap}
                  infillMaterial={infillMaterial}
                  frameMaterial={frameMaterial}
                  bottomClearance={0.056}
                />
              </group>
            </group>

            <group position={[gateCenterX + leafWidth / 2, gateBottomY + 0.036, 0]}>
              <mesh
                position={[tailLength / 2 - 0.02, gateHeight * 0.42, 0]}
                rotation={[0, 0, -Math.atan2(gateHeight * 0.82, tailLength)]}
                material={frameMaterial}
                castShadow
              >
                <boxGeometry args={[Math.hypot(tailLength, gateHeight * 0.82), 0.045, 0.05]} />
              </mesh>
              <mesh position={[tailLength - 0.03, 0.09, 0]} material={frameMaterial} castShadow>
                <boxGeometry args={[0.045, 0.18, 0.05]} />
              </mesh>
            </group>
          </group>
        </group>
      )}
    </group>
  );
}
