import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useConfiguratorStore, type CameraPreset } from '@/store/useConfiguratorStore';

const PRESET_POSITIONS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  street: {
    pos: [0.2, 1.8, 13.8],
    target: [0.05, 1.15, -0.3],
  },
  angle: {
    pos: [-6.3, 1.16, 6.2],
    target: [0.55, 1.38, -2.2],
  },
  yard: {
    pos: [-2.5, 1.82, -7.6],
    target: [1.35, 0.96, -0.28],
  },
};

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const cameraPreset = useConfiguratorStore((s) => s.cameraPreset);
  const cameraTriggerId = useConfiguratorStore((s) => s.cameraTriggerId);

  const isAnimatingRef = useRef(false);
  const desiredPosRef = useRef(new THREE.Vector3(...PRESET_POSITIONS.street.pos));
  const desiredTargetRef = useRef(new THREE.Vector3(...PRESET_POSITIONS.street.target));

  useEffect(() => {
    const preset = PRESET_POSITIONS[cameraPreset];
    const aspect = size.width / Math.max(1, size.height);
    const posVec = new THREE.Vector3(...preset.pos);
    const targetVec = new THREE.Vector3(...preset.target);
    if (aspect < 1.05 && cameraPreset !== 'angle') {
      const pullScale = Math.min(1.22, 1.08 / Math.max(0.82, aspect));
      posVec.sub(targetVec).multiplyScalar(pullScale).add(targetVec);
    }
    desiredPosRef.current.copy(posVec);
    desiredTargetRef.current.copy(targetVec);
    isAnimatingRef.current = true;
  }, [cameraPreset, cameraTriggerId, size.width, size.height]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (isAnimatingRef.current) {
      const alpha = 1 - Math.exp(-5.2 * Math.min(delta, 0.05));
      camera.position.lerp(desiredPosRef.current, alpha);
      controls.target.lerp(desiredTargetRef.current, alpha);

      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.03 &&
        controls.target.distanceTo(desiredTargetRef.current) < 0.03
      ) {
        camera.position.copy(desiredPosRef.current);
        controls.target.copy(desiredTargetRef.current);
        isAnimatingRef.current = false;
      }
    }
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.075}
      minDistance={5.2}
      maxDistance={18.0}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI / 2 - 0.04}
      onStart={() => {
        isAnimatingRef.current = false;
      }}
    />
  );
}
