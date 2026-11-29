import { Component, Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { useConfiguratorStore, type TimeOfDay } from '@/store/useConfiguratorStore';
import { computeFacadeLayout } from '@/scene/layout';
import { useFenceMaterials, useSceneTextures } from '@/scene/materials/materialFactory';
import { sharedShaderTime } from '@/scene/materials/customShaders';
import { FenceInfill } from '@/scene/components/FenceInfill';
import { FencePosts } from '@/scene/components/FencePosts';
import { GateAndWicket } from '@/scene/components/GateAndWicket';
import { EnvironmentContext } from '@/scene/components/EnvironmentContext';
import { CameraRig } from '@/scene/components/CameraRig';
import { SkyDome } from '@/scene/components/SkyDome';
import { preloadAllModels, withBase } from '@/scene/models/gltfAssets';

preloadAllModels();

class HdriErrorBoundary extends Component<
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

function ProceduralEnvironment({ timeOfDay }: { timeOfDay: TimeOfDay }) {
  const isEvening = timeOfDay === 'evening';
  return (
    <>
      <color attach="background" args={[isEvening ? '#0E1523' : '#DDE4EC']} />
      <Environment frames={1} resolution={256} environmentIntensity={isEvening ? 0.22 : 0.68}>
        <Lightformer
          form="rect"
          intensity={isEvening ? 0.6 : 2.2}
          color={isEvening ? '#6B88C8' : '#FFFDF8'}
          position={[5, 8, 6]}
          scale={[12, 8, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={isEvening ? 0.35 : 1.1}
          color={isEvening ? '#394D7A' : '#DCE8FF'}
          position={[-7, 5, -4]}
          scale={[10, 6, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={isEvening ? 0.25 : 0.8}
          color={isEvening ? '#D4804A' : '#FFFFFF'}
          position={[0, 10, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[10, 10, 1]}
        />
      </Environment>
    </>
  );
}

function SceneLighting({ timeOfDay, isMobile }: { timeOfDay: TimeOfDay; isMobile: boolean }) {
  const isEvening = timeOfDay === 'evening';
  const hdriUrl = withBase(isEvening ? '/hdri/evening.hdr' : '/hdri/day.hdr');

  useFrame((_, delta) => {
    sharedShaderTime.value += Math.min(delta, 0.05);
  });

  return (
    <>
      <color attach="background" args={[isEvening ? '#0B101D' : '#9BB5D4']} />
      <fog attach="fog" args={[isEvening ? '#0C1322' : '#CDDCEB', 26, isEvening ? 86 : 82]} />
      <SkyDome timeOfDay={timeOfDay} />

      <HdriErrorBoundary fallback={<ProceduralEnvironment timeOfDay={timeOfDay} />}>
        <Suspense fallback={<ProceduralEnvironment timeOfDay={timeOfDay} />}>
          <Environment
            key={hdriUrl}
            files={hdriUrl}
            environmentIntensity={isEvening ? 0.24 : 0.72}
          />
        </Suspense>
      </HdriErrorBoundary>

      <ambientLight intensity={isEvening ? 0.07 : 0.14} color={isEvening ? '#5A7CC4' : '#DCEBFF'} />
      <hemisphereLight
        intensity={isEvening ? 0.20 : 0.56}
        color={isEvening ? '#6B8ED8' : '#A9CEFF'}
        groundColor={isEvening ? '#171E26' : '#7A6855'}
      />

      {/* Grazing 3/4 golden cross-sun casting crisp 2K diagonal shadows onto pavers */}
      <directionalLight
        key={isMobile ? 'dir-mob' : 'dir-desk'}
        position={isEvening ? [9.5, 9.5, 7.5] : [14.5, 7.2, 5.2]}
        intensity={isEvening ? 0.34 : 3.55}
        color={isEvening ? '#86AAE8' : '#FFE8C2'}
        castShadow
        shadow-mapSize-width={isMobile ? 1024 : 2048}
        shadow-mapSize-height={isMobile ? 1024 : 2048}
        shadow-camera-near={2.0}
        shadow-camera-far={38}
        shadow-camera-left={-10.5}
        shadow-camera-right={11.5}
        shadow-camera-top={7.5}
        shadow-camera-bottom={-6.5}
        shadow-bias={-0.00025}
        shadow-normalBias={0.016}
      />

      {/* Cool sky shadow-side fill for deep architectural separation */}
      {!isEvening && (
        <directionalLight position={[-10.5, 6.2, -5.5]} intensity={0.44} color="#B8D6FF" />
      )}
    </>
  );
}

function ScreenshotController({
  composerRef,
}: {
  composerRef: MutableRefObject<{ render: (delta?: number) => void } | null>;
}) {
  const { gl, scene, camera } = useThree();
  const registerCaptureFn = useConfiguratorStore((s) => s.registerCaptureFn);

  useEffect(() => {
    const capture = (): string | null => {
      try {
        if (composerRef.current) {
          composerRef.current.render(0.016);
        } else {
          gl.render(scene, camera);
        }
        const dataUrl = gl.domElement.toDataURL('image/png');
        return dataUrl && dataUrl.length > 100 ? dataUrl : null;
      } catch {
        return null;
      }
    };
    registerCaptureFn(capture);
    return () => registerCaptureFn(null);
  }, [gl, scene, camera, composerRef, registerCaptureFn]);

  return null;
}

function ShadowMapController({ bakeKey, animating }: { bakeKey: string; animating: boolean }) {
  const { gl } = useThree();
  const animUntilRef = useRef(0);

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    const t1 = window.setTimeout(() => {
      gl.shadowMap.needsUpdate = true;
    }, 350);
    const t2 = window.setTimeout(() => {
      gl.shadowMap.needsUpdate = true;
    }, 1500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [gl, bakeKey]);

  useEffect(() => {
    animUntilRef.current = performance.now() + 2400;
  }, [animating]);

  useFrame(() => {
    if (performance.now() < animUntilRef.current) {
      gl.shadowMap.needsUpdate = true;
    }
  });

  return null;
}

function FenceAssembly({ isMobile }: { isMobile: boolean }) {
  const fenceType = useConfiguratorStore((s) => s.fenceType);
  const shtaketnikMode = useConfiguratorStore((s) => s.shtaketnikMode);
  const ranchGap = useConfiguratorStore((s) => s.ranchGap);
  const postType = useConfiguratorStore((s) => s.postType);
  const colorId = useConfiguratorStore((s) => s.colorId);
  const houseStyle = useConfiguratorStore((s) => s.houseStyle);
  const heightM = useConfiguratorStore((s) => s.heightM);
  const hasSlidingGate = useConfiguratorStore((s) => s.hasSlidingGate);
  const hasAutomation = useConfiguratorStore((s) => s.hasAutomation);
  const hasWicket = useConfiguratorStore((s) => s.hasWicket);
  const hasLedCaps = useConfiguratorStore((s) => s.hasLedCaps);
  const hasConcretePlinth = useConfiguratorStore((s) => s.hasConcretePlinth);
  const timeOfDay = useConfiguratorStore((s) => s.timeOfDay);
  const gateOpen = useConfiguratorStore((s) => s.gateOpen);
  const wicketOpen = useConfiguratorStore((s) => s.wicketOpen);

  const textures = useSceneTextures();
  const materials = useFenceMaterials(colorId, textures, timeOfDay);
  const activeInfillMaterial = fenceType === 'dpk' ? materials.dpkMaterial : materials.infillMaterial;

  const layout = useMemo(
    () => computeFacadeLayout(postType, hasWicket, hasSlidingGate, hasConcretePlinth),
    [postType, hasWicket, hasSlidingGate, hasConcretePlinth],
  );

  // Key triggers ContactShadows & directional shadowMap re-bake ONLY when geometry or lighting mode changes
  const shadowBakeKey = `${timeOfDay}-${isMobile ? 'm' : 'd'}-${fenceType}-${shtaketnikMode}-${ranchGap}-${postType}-${heightM.toFixed(1)}-${hasSlidingGate}-${hasWicket}-${hasConcretePlinth}-${gateOpen}-${wicketOpen}`;

  return (
    <group>
      <EnvironmentContext textures={textures} timeOfDay={timeOfDay} houseStyle={houseStyle} />

      <FencePosts
        posts={layout.posts}
        postType={postType}
        height={heightM}
        plinthHeight={layout.plinthHeight}
        hasLedCaps={hasLedCaps}
        timeOfDay={timeOfDay}
        gateMovingOrOpen={gateOpen}
        besserMaterial={materials.besserMaterial}
        frameMaterial={materials.frameMaterial}
        capMaterial={materials.capMaterial}
        darkSteelMaterial={materials.darkSteelMaterial}
      />

      {/* Fence spans & optional concrete plinth */}
      {layout.spans.map((span) => (
        <group key={span.id} position={[span.centerX, 0, 0]}>
          {span.hasPlinth && (
            <group>
              <mesh
                position={[0, layout.plinthHeight / 2, 0]}
                material={materials.concreteMaterial}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[span.width + 0.04, layout.plinthHeight, 0.19]} />
              </mesh>
              {/* Top concrete drip-cap coping */}
              <mesh
                position={[0, layout.plinthHeight + 0.014, 0]}
                material={materials.capMaterial}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[span.width + 0.04, 0.028, 0.22]} />
              </mesh>
            </group>
          )}

          <group position={[0, layout.plinthHeight + (span.hasPlinth ? 0.028 : 0), 0]}>
            <FenceInfill
              width={span.width}
              height={heightM}
              fenceType={fenceType}
              shtaketnikMode={shtaketnikMode}
              ranchGap={ranchGap}
              infillMaterial={activeInfillMaterial}
              frameMaterial={materials.frameMaterial}
              bottomClearance={span.hasPlinth ? 0.02 : 0.05}
            />
          </group>
        </group>
      ))}

      {/* Right facade extension bay (clears sliding gate travel at z=-0.34) + Left/Right yard returns */}
      <group position={[5.0 + (3.2) / 2, 0, 0]}>
        {hasConcretePlinth && (
          <group>
            <mesh position={[0, layout.plinthHeight / 2, 0]} material={materials.concreteMaterial} castShadow receiveShadow>
              <boxGeometry args={[3.2 - layout.postWidth + 0.04, layout.plinthHeight, 0.19]} />
            </mesh>
            <mesh position={[0, layout.plinthHeight + 0.014, 0]} material={materials.capMaterial} castShadow receiveShadow>
              <boxGeometry args={[3.2 - layout.postWidth + 0.04, 0.028, 0.22]} />
            </mesh>
          </group>
        )}
        <group position={[0, layout.plinthHeight + (hasConcretePlinth ? 0.028 : 0), 0]}>
          <FenceInfill
            width={Math.max(0.5, 3.2 - layout.postWidth)}
            height={heightM}
            fenceType={fenceType}
            shtaketnikMode={shtaketnikMode}
            ranchGap={ranchGap}
            infillMaterial={activeInfillMaterial}
            frameMaterial={materials.frameMaterial}
            bottomClearance={hasConcretePlinth ? 0.02 : 0.05}
          />
        </group>
      </group>

      {/* Right corner post at x = +8.2 */}
      <FencePosts
        posts={[{ id: 'p-right-ext', x: 8.2, hasLed: true }]}
        postType={postType}
        height={heightM}
        plinthHeight={layout.plinthHeight}
        hasLedCaps={hasLedCaps}
        timeOfDay={timeOfDay}
        gateMovingOrOpen={false}
        besserMaterial={materials.besserMaterial}
        frameMaterial={materials.frameMaterial}
        capMaterial={materials.capMaterial}
        darkSteelMaterial={materials.darkSteelMaterial}
      />

      {/* Left & Right side return bays turning back into the yard along -Z */}
      {[
        { x: -5.0, key: 'ret-left' },
        { x: 8.2, key: 'ret-right' },
      ].map((ret) => (
        <group key={ret.key} position={[ret.x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          {[1.29, 3.865].map((bayCenter, bi) => {
            const bayW = 2.58 - layout.postWidth;
            return (
              <group key={bi} position={[bayCenter, 0, 0]}>
                {hasConcretePlinth && (
                  <group>
                    <mesh position={[0, layout.plinthHeight / 2, 0]} material={materials.concreteMaterial} castShadow receiveShadow>
                      <boxGeometry args={[bayW + 0.04, layout.plinthHeight, 0.19]} />
                    </mesh>
                    <mesh position={[0, layout.plinthHeight + 0.014, 0]} material={materials.capMaterial} castShadow receiveShadow>
                      <boxGeometry args={[bayW + 0.04, 0.028, 0.22]} />
                    </mesh>
                  </group>
                )}
                <group position={[0, layout.plinthHeight + (hasConcretePlinth ? 0.028 : 0), 0]}>
                  <FenceInfill
                    width={bayW}
                    height={heightM}
                    fenceType={fenceType}
                    shtaketnikMode={shtaketnikMode}
                    ranchGap={ranchGap}
                    infillMaterial={activeInfillMaterial}
                    frameMaterial={materials.frameMaterial}
                    bottomClearance={hasConcretePlinth ? 0.02 : 0.05}
                  />
                </group>
              </group>
            );
          })}
          <FencePosts
            posts={[
              { id: `${ret.key}-mid`, x: 2.58, hasLed: false },
              { id: `${ret.key}-end`, x: 5.15, hasLed: false },
            ]}
            postType={postType}
            height={heightM}
            plinthHeight={layout.plinthHeight}
            hasLedCaps={false}
            timeOfDay={timeOfDay}
            gateMovingOrOpen={false}
            besserMaterial={materials.besserMaterial}
            frameMaterial={materials.frameMaterial}
            capMaterial={materials.capMaterial}
            darkSteelMaterial={materials.darkSteelMaterial}
          />
        </group>
      ))}

      <GateAndWicket
        layout={layout}
        height={heightM}
        fenceType={fenceType}
        shtaketnikMode={shtaketnikMode}
        ranchGap={ranchGap}
        hasAutomation={hasAutomation}
        gateOpen={gateOpen}
        wicketOpen={wicketOpen}
        infillMaterial={activeInfillMaterial}
        frameMaterial={materials.frameMaterial}
        concreteMaterial={materials.concreteMaterial}
        hardwareMaterial={materials.hardwareMaterial}
        darkSteelMaterial={materials.darkSteelMaterial}
        galvanizedMaterial={materials.galvanizedMaterial}
      />

      <ContactShadows
        key={shadowBakeKey}
        position={[0, 0.006, 0]}
        opacity={timeOfDay === 'evening' ? 0.36 : 0.52}
        scale={18}
        blur={1.45}
        far={2.6}
        frames={1}
        resolution={512}
      />
      <ShadowMapController bakeKey={shadowBakeKey} animating={gateOpen || wicketOpen} />
    </group>
  );
}

export function FenceScene() {
  const timeOfDay = useConfiguratorStore((s) => s.timeOfDay);
  const [isMobile, setIsMobile] = useState(false);
  const composerRef = useRef<{ render: (delta?: number) => void } | null>(null);
  const isEvening = timeOfDay === 'evening';

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows="percentage"
        dpr={isMobile ? [1, 1.25] : [1, 1.05]}
        camera={{ position: [0.20, 1.80, 13.8], fov: 39, near: 0.2, far: 180 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isEvening ? 1.00 : 1.05,
        }}
        style={{ width: '100%', height: '100%', touchAction: 'none' }}
      >
        <SceneLighting timeOfDay={timeOfDay} isMobile={isMobile} />
        <FenceAssembly isMobile={isMobile} />
        <CameraRig />
        <ScreenshotController composerRef={composerRef} />

        {isEvening && (
          <EffectComposer ref={composerRef as never} multisampling={0}>
            <Bloom
              mipmapBlur
              resolutionScale={0.5}
              luminanceThreshold={0.98}
              luminanceSmoothing={0.32}
              intensity={0.40}
              radius={0.60}
            />
          </EffectComposer>
        )}
      </Canvas>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: isEvening
            ? 'radial-gradient(ellipse at center, transparent 58%, rgba(4,8,18,0.42) 100%)'
            : 'radial-gradient(ellipse at center, transparent 66%, rgba(15,23,42,0.16) 100%)',
        }}
      />
    </div>
  );
}
