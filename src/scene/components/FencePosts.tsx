import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { brandConfig, type PostTypeId } from '@/config/brandConfig';
import type { PostLayoutItem } from '@/scene/layout';
import type { TimeOfDay } from '@/store/useConfiguratorStore';
import {
  extractMeshGeometry,
  GlbErrorBoundary,
  MODEL_PATHS,
  useAppGLTF,
} from '@/scene/models/gltfAssets';

interface FencePostsProps {
  posts: PostLayoutItem[];
  postType: PostTypeId;
  height: number;
  plinthHeight: number;
  hasLedCaps: boolean;
  timeOfDay: TimeOfDay;
  gateMovingOrOpen: boolean;
  besserMaterial: THREE.Material;
  frameMaterial: THREE.Material;
  capMaterial: THREE.Material;
  darkSteelMaterial: THREE.Material;
}

function createAddressTexture(numberText: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#16191F';
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = '#E5BC8A';
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 476, 284);

    ctx.fillStyle = '#FAF7F2';
    ctx.font = '700 164px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numberText, 256, 122);

    ctx.fillStyle = '#F5EFE6';
    ctx.font = '700 44px system-ui, -apple-system, sans-serif';
    ctx.fillText('УЛ. БРЕСТСКАЯ', 256, 248);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createAddressEmissiveTexture(numberText: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 476, 284);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 164px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numberText, 256, 122);

    ctx.fillStyle = '#EAEAEA';
    ctx.font = '700 44px system-ui, -apple-system, sans-serif';
    ctx.fillText('УЛ. БРЕСТСКАЯ', 256, 248);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const WASH_SIDES: { pos: (hw: number) => [number, number, number]; rotY: number }[] = [
  { pos: (hw) => [0, 0, hw + 0.004], rotY: 0 },
  { pos: (hw) => [0, 0, -hw - 0.004], rotY: Math.PI },
  { pos: (hw) => [-hw - 0.004, 0, 0], rotY: -Math.PI / 2 },
  { pos: (hw) => [hw + 0.004, 0, 0], rotY: Math.PI / 2 },
];

function createDownwardWashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 128);
    const vGrad = ctx.createLinearGradient(0, 0, 0, 128);
    vGrad.addColorStop(0.0, 'rgba(255, 180, 92, 0.58)');
    vGrad.addColorStop(0.26, 'rgba(255, 170, 78, 0.28)');
    vGrad.addColorStop(0.62, 'rgba(255, 162, 72, 0.07)');
    vGrad.addColorStop(1.0, 'rgba(255, 162, 72, 0.0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 64, 128);

    // Mask horizontal edges gently so cone feels natural along pillar corners
    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, 64, 0);
    hGrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    hGrad.addColorStop(0.15, 'rgba(255,255,255,1.0)');
    hGrad.addColorStop(0.85, 'rgba(255,255,255,1.0)');
    hGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, 64, 128);
    ctx.globalCompositeOperation = 'source-over';
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPlaqueHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 96);
    const grad = ctx.createRadialGradient(64, 48, 12, 64, 48, 60);
    grad.addColorStop(0.0, 'rgba(255, 178, 90, 0.55)');
    grad.addColorStop(0.62, 'rgba(255, 168, 76, 0.28)');
    grad.addColorStop(1.0, 'rgba(255, 168, 76, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 96);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* -------------------- BEACON LAMP (GLB + Fallback) -------------------- */
function BeaconLampGlb({ active, darkSteelMaterial }: { active: boolean; darkSteelMaterial: THREE.Material }) {
  const gltf = useAppGLTF(MODEL_PATHS.beaconLamp);
  const baseGeom = useMemo(() => extractMeshGeometry(gltf.scene, 'lamp_base'), [gltf.scene]);
  const domeGeom = useMemo(() => extractMeshGeometry(gltf.scene, 'lamp_dome'), [gltf.scene]);
  const lampMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    const mat = lampMatRef.current;
    if (!mat) return;
    if (!active) {
      mat.emissiveIntensity = 0.08;
      return;
    }
    const pulse = 0.5 + 0.5 * Math.sin(clock.getElapsedTime() * 8.0);
    mat.emissiveIntensity = 0.6 + pulse * 2.8;
  });

  if (!baseGeom || !domeGeom) {
    return <BeaconLampProcedural active={active} darkSteelMaterial={darkSteelMaterial} />;
  }

  return (
    <group>
      <mesh geometry={baseGeom} material={darkSteelMaterial} castShadow />
      <mesh geometry={domeGeom} castShadow>
        <meshStandardMaterial
          ref={lampMatRef}
          color="#FF9A2E"
          emissive="#FF8C1A"
          emissiveIntensity={0.08}
          toneMapped={false}
          roughness={0.22}
          metalness={0.1}
        />
      </mesh>
    </group>
  );
}

function BeaconLampProcedural({ active, darkSteelMaterial }: { active: boolean; darkSteelMaterial: THREE.Material }) {
  const lampMatRef = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    const mat = lampMatRef.current;
    if (!mat) return;
    if (!active) {
      mat.emissiveIntensity = 0.08;
      return;
    }
    const pulse = 0.5 + 0.5 * Math.sin(clock.getElapsedTime() * 8.0);
    mat.emissiveIntensity = 0.6 + pulse * 2.8;
  });

  return (
    <group position={[0, 0.045, 0]}>
      <mesh position={[0, -0.02, 0]} material={darkSteelMaterial} castShadow>
        <cylinderGeometry args={[0.032, 0.036, 0.04, 16]} />
      </mesh>
      <mesh position={[0, 0.028, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.028, 0.06, 16]} />
        <meshStandardMaterial
          ref={lampMatRef}
          color="#FF9A2E"
          emissive="#FF8C1A"
          emissiveIntensity={0.08}
          toneMapped={false}
          roughness={0.22}
          metalness={0.1}
        />
      </mesh>
    </group>
  );
}

/* -------------------- ADDRESS PLAQUE (GLB + Fallback) -------------------- */
function AddressPlaqueGlb({
  addressMat,
  darkSteelMaterial,
  scale = 1,
}: {
  addressMat: THREE.Material;
  darkSteelMaterial: THREE.Material;
  scale?: number;
}) {
  const gltf = useAppGLTF(MODEL_PATHS.addressPlaque);
  const cloned = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = true;
        if (m.name.includes('plaque_face')) {
          m.material = addressMat;
        } else {
          m.material = darkSteelMaterial;
        }
      }
    });
    return root;
  }, [gltf.scene, addressMat, darkSteelMaterial]);

  return <primitive object={cloned} scale={scale} />;
}

/* -------------------- BESSER STACKED BLOCKS (InstancedMesh GLB) -------------------- */
function BesserColumnsInstanced({
  posts,
  postHeight,
  besserMaterial,
}: {
  posts: PostLayoutItem[];
  postHeight: number;
  besserMaterial: THREE.Material;
}) {
  const gltf = useAppGLTF(MODEL_PATHS.besserBlock);
  const geom = useMemo(() => extractMeshGeometry(gltf.scene), [gltf.scene]);
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const courses = Math.max(4, Math.round(postHeight / 0.19));
  const blockScaleY = postHeight / (courses * 0.19);
  const totalInstances = posts.length * courses;

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !geom) return;
    const dummy = new THREE.Object3D();
    let idx = 0;
    posts.forEach((post, pIdx) => {
      for (let c = 0; c < courses; c++) {
        dummy.position.set(post.x, c * 0.19 * blockScaleY, 0);
        // Rotate each stacked course across all 4 faces for natural stone variety
        dummy.rotation.set(0, ((c + pIdx * 3) % 4) * (Math.PI / 2), 0);
        dummy.scale.set(1, blockScaleY, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx++, dummy.matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [geom, posts, courses, blockScaleY]);

  if (!geom) {
    return (
      <>
        {posts.map((post) => (
          <mesh key={post.id} position={[post.x, postHeight / 2, 0]} material={besserMaterial} castShadow receiveShadow>
            <boxGeometry args={[0.38, postHeight, 0.38]} />
          </mesh>
        ))}
      </>
    );
  }

  return (
    <instancedMesh
      key={`besser-${totalInstances}`}
      ref={meshRef}
      args={[undefined, undefined, totalInstances]}
      geometry={geom}
      material={besserMaterial}
      frustumCulled={false}
      castShadow
      receiveShadow
    />
  );
}

/* -------------------- CAPS (GLB + Fallback) -------------------- */
function PostCapGlb({
  postType,
  hasLedCaps,
  capMaterial,
  ledMaterial,
}: {
  postType: PostTypeId;
  hasLedCaps: boolean;
  capMaterial: THREE.Material;
  ledMaterial: THREE.Material;
}) {
  const modelPath =
    postType === 'besser'
      ? MODEL_PATHS.besserCap
      : postType === 'metal80'
        ? MODEL_PATHS.metalCap80
        : MODEL_PATHS.metalCap60;

  const gltf = useAppGLTF(modelPath);
  const capGeom = useMemo(() => extractMeshGeometry(gltf.scene, 'cap'), [gltf.scene]);
  const ledGeom = useMemo(() => extractMeshGeometry(gltf.scene, 'led_diffuser'), [gltf.scene]);

  if (!capGeom) return null;

  return (
    <group>
      <mesh geometry={capGeom} material={capMaterial} castShadow receiveShadow />
      {hasLedCaps && ledGeom && <mesh geometry={ledGeom} material={ledMaterial} />}
    </group>
  );
}

export function FencePosts({
  posts,
  postType,
  height,
  plinthHeight,
  hasLedCaps,
  timeOfDay,
  gateMovingOrOpen,
  besserMaterial,
  frameMaterial,
  capMaterial,
  darkSteelMaterial,
}: FencePostsProps) {
  const isBesser = postType === 'besser';
  const width = isBesser ? 0.38 : postType === 'metal80' ? 0.08 : 0.06;
  const postHeight = height + plinthHeight + (isBesser ? 0.09 : 0.04);
  const isEvening = timeOfDay === 'evening';

  const addressTex = useMemo(() => createAddressTexture(brandConfig.addressPlaqueText), []);
  const addressEmissiveTex = useMemo(() => createAddressEmissiveTexture(brandConfig.addressPlaqueText), []);
  const washTex = useMemo(() => createDownwardWashTexture(), []);
  const haloTex = useMemo(() => createPlaqueHaloTexture(), []);

  const ledMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isEvening && hasLedCaps ? '#FFE4BD' : '#D8D4CE',
        emissive: '#FF9E3D',
        emissiveIntensity: isEvening && hasLedCaps ? 1.85 : 0.0,
        toneMapped: false,
        roughness: 0.32,
      }),
    [isEvening, hasLedCaps],
  );

  const washGeom = useMemo(() => new THREE.PlaneGeometry(0.35, 0.78), []);
  const washMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: washTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    [washTex],
  );

  useEffect(() => {
    return () => {
      washGeom.dispose();
      washMat.dispose();
    };
  }, [washGeom, washMat]);

  const halfW = width / 2;
  const litPosts =
    isEvening && hasLedCaps
      ? posts.filter(
          (p) => p.hasLed && (p.id === 'p-left-inner' || p.id === 'p-gate-left' || p.id === 'p-gate-right'),
        )
      : [];

  const addressMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: addressTex,
        emissiveMap: addressEmissiveTex,
        emissive: isEvening && hasLedCaps ? new THREE.Color('#FFCF91') : new THREE.Color('#000000'),
        emissiveIntensity: isEvening && hasLedCaps ? 1.25 : 0.0,
        toneMapped: false,
        roughness: 0.35,
        metalness: 0.25,
      }),
    [addressTex, addressEmissiveTex, isEvening, hasLedCaps],
  );

  const besserFallback = (
    <>
      {posts.map((post) => (
        <mesh key={post.id} position={[post.x, postHeight / 2, 0]} material={besserMaterial} castShadow receiveShadow>
          <boxGeometry args={[width, postHeight, width]} />
        </mesh>
      ))}
    </>
  );

  return (
    <group>
      {/* Columns */}
      {isBesser ? (
        <GlbErrorBoundary fallback={besserFallback}>
          <Suspense fallback={besserFallback}>
            <BesserColumnsInstanced posts={posts} postHeight={postHeight} besserMaterial={besserMaterial} />
          </Suspense>
        </GlbErrorBoundary>
      ) : (
        posts.map((post) => (
          <mesh key={post.id} position={[post.x, postHeight / 2, 0]} material={frameMaterial} castShadow receiveShadow>
            <boxGeometry args={[width, postHeight, width]} />
          </mesh>
        ))
      )}

      {/* Localized warm 2700K under-cap point lights on key entrance posts (<= 3 total for high FPS) */}
      {litPosts.map((p) => (
        <pointLight
          key={`led-pt-${p.id}`}
          position={[p.x, postHeight - 0.18, halfW + 0.2]}
          color="#FFA648"
          intensity={1.15}
          distance={3.6}
          decay={2.0}
        />
      ))}

      {/* Caps, LEDs, Plaques, Lights & Beacon */}
      {posts.map((post) => {
        const topY = postHeight;
        const showWarmLight = isEvening && hasLedCaps && post.hasLed;

        const capFallback = (
          <group>
            <mesh position={[0, 0.018, 0]} material={capMaterial} castShadow receiveShadow>
              <boxGeometry args={[width + (isBesser ? 0.05 : 0.012), 0.032, width + (isBesser ? 0.05 : 0.012)]} />
            </mesh>
            {hasLedCaps && (
              <mesh position={[0, -0.002, 0]} material={ledMaterial}>
                <boxGeometry args={[width + (isBesser ? 0.022 : 0.004), 0.008, width + (isBesser ? 0.022 : 0.004)]} />
              </mesh>
            )}
          </group>
        );

        const beaconFallback = <BeaconLampProcedural active={gateMovingOrOpen} darkSteelMaterial={darkSteelMaterial} />;
        const plaqueScale = isBesser ? 1.38 : 0.95;
        const plaqueFallback = (
          <mesh material={addressMat} castShadow>
            <boxGeometry args={[0.255 * plaqueScale, 0.165 * plaqueScale, 0.014]} />
          </mesh>
        );

        return (
          <group key={post.id} position={[post.x, 0, 0]}>
            <group position={[0, topY, 0]}>
              <GlbErrorBoundary fallback={capFallback}>
                <Suspense fallback={capFallback}>
                  <PostCapGlb
                    postType={postType}
                    hasLedCaps={hasLedCaps}
                    capMaterial={capMaterial}
                    ledMaterial={ledMaterial}
                  />
                </Suspense>
              </GlbErrorBoundary>
            </group>

            {isBesser && showWarmLight && (
              <group position={[0, topY - 0.39, 0]} renderOrder={2}>
                {WASH_SIDES.map((side, si) => (
                  <mesh
                    key={si}
                    position={side.pos(halfW)}
                    rotation={[0, side.rotY, 0]}
                    geometry={washGeom}
                    material={washMat}
                  />
                ))}
              </group>
            )}

            {isBesser && post.isAddressPost && (
              <group position={[0, Math.min(1.52, postHeight * 0.70), width / 2 + 0.006]}>
                {isEvening && hasLedCaps && (
                  <mesh position={[0, 0, -0.003]} renderOrder={2}>
                    <planeGeometry args={[0.40 * (plaqueScale / 1.38), 0.27 * (plaqueScale / 1.38)]} />
                    <meshBasicMaterial
                      map={haloTex}
                      transparent
                      depthWrite={false}
                      blending={THREE.AdditiveBlending}
                    />
                  </mesh>
                )}
                <GlbErrorBoundary fallback={plaqueFallback}>
                  <Suspense fallback={plaqueFallback}>
                    <AddressPlaqueGlb
                      addressMat={addressMat}
                      darkSteelMaterial={darkSteelMaterial}
                      scale={plaqueScale}
                    />
                  </Suspense>
                </GlbErrorBoundary>
              </group>
            )}

            {post.isBeaconPost && (
              <group position={[0, topY + (isBesser ? 0.068 : 0.024), 0]}>
                <GlbErrorBoundary fallback={beaconFallback}>
                  <Suspense fallback={beaconFallback}>
                    <BeaconLampGlb active={gateMovingOrOpen} darkSteelMaterial={darkSteelMaterial} />
                  </Suspense>
                </GlbErrorBoundary>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}
