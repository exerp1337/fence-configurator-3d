import { Component, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const RAW_BASE = import.meta.env.BASE_URL || '/';
const BASE_PREFIX = RAW_BASE.endsWith('/') ? RAW_BASE.slice(0, -1) : RAW_BASE;

export function withBase(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_PREFIX}${clean}`;
}

const DRACO_PATH = `${BASE_PREFIX}/draco/`;

// Configure local offline Draco decoder path
useGLTF.setDecoderPath(DRACO_PATH);

export const MODEL_PATHS = {
  besserBlock: withBase('/models/besser_block.glb'),
  besserCap: withBase('/models/besser_cap.glb'),
  metalCap60: withBase('/models/metal_cap_60.glb'),
  metalCap80: withBase('/models/metal_cap_80.glb'),
  gateMotor: withBase('/models/gate_motor.glb'),
  gateRack: withBase('/models/gate_rack_segment.glb'),
  gateRail: withBase('/models/gate_rail_profile.glb'),
  beaconLamp: withBase('/models/beacon_lamp.glb'),
  wicketHardware: withBase('/models/wicket_hardware.glb'),
  addressPlaque: withBase('/models/address_plaque.glb'),
  louverZ: withBase('/models/louver_z.glb'),
  picketShtaketnik: withBase('/models/picket_shtaketnik.glb'),
  profnastilUnit: withBase('/models/profnastil_unit.glb'),
  mesh3dUnit: withBase('/models/mesh3d_panel_unit.glb'),
  thuja: withBase('/models/thuja.glb'),
  deciduousTree: withBase('/models/deciduous_tree.glb'),
  pineTree: withBase('/models/pine_tree.glb'),
  hedgeBlock: withBase('/models/hedge_block.glb'),
  neighborHouse: withBase('/models/neighbor_house.glb'),
  streetLamp: withBase('/models/street_lamp.glb'),
  pergolaPatio: withBase('/models/pergola_patio.glb'),
  shrub: withBase('/models/shrub.glb'),
  boxwoodSphere: withBase('/models/boxwood_sphere.glb'),
  ornamentalGrass: withBase('/models/ornamental_grass.glb'),
  gravelBed: withBase('/models/gravel_bed.glb'),
  bollardLight: withBase('/models/bollard_light.glb'),
  terraceHouse: withBase('/models/terrace_house.glb'),
  curbStone: withBase('/models/curb_stone.glb'),
} as const;

export function preloadAllModels() {
  Object.values(MODEL_PATHS).forEach((path) => {
    useGLTF.preload(path, DRACO_PATH);
  });
}

export function useAppGLTF(path: string) {
  return useGLTF(path, DRACO_PATH);
}

export function extractMeshGeometry(scene: THREE.Object3D, nameIncludes?: string): THREE.BufferGeometry | null {
  let found: THREE.BufferGeometry | null = null;
  scene.traverse((child) => {
    if (found) return;
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (!nameIncludes || mesh.name.includes(nameIncludes)) {
        found = mesh.geometry;
      }
    }
  });
  return found;
}

export function extractMeshGeometryAndMaterial(
  scene: THREE.Object3D,
  nameIncludes?: string,
): { geometry: THREE.BufferGeometry; material: THREE.Material } | null {
  let found: { geometry: THREE.BufferGeometry; material: THREE.Material } | null = null;
  scene.traverse((child) => {
    if (found) return;
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (!nameIncludes || mesh.name.includes(nameIncludes)) {
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (mat) found = { geometry: mesh.geometry, material: mat };
      }
    }
  });
  return found;
}

export class GlbErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}
