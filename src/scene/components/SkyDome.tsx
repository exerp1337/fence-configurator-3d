import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TimeOfDay } from '@/store/useConfiguratorStore';
import { withBase } from '@/scene/models/gltfAssets';

const VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uDayPano;
  uniform sampler2D uEvePano;
  uniform float uHasDayTex;
  uniform float uHasEveTex;
  uniform float uEvening;
  uniform float uAzimuthOffset;
  varying vec3 vDir;

  const float PI = 3.14159265359;

  vec2 dirToEquirect(vec3 d) {
    float phi = atan(d.z, d.x) + uAzimuthOffset;
    float u = fract(phi / (2.0 * PI) + 0.5);
    float v = clamp(asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5, 0.002, 0.998);
    return vec2(u, v);
  }

  void main() {
    vec3 dir = normalize(vDir);
    vec2 uv = dirToEquirect(dir);

    // Fallback sky gradients until 2K WebP finishes loading
    float y = clamp(dir.y, 0.0, 1.0);
    vec3 fbDay = mix(vec3(0.78, 0.85, 0.93), vec3(0.24, 0.49, 0.82), pow(y, 0.55));
    vec3 fbEve = mix(vec3(0.18, 0.16, 0.25), vec3(0.03, 0.05, 0.12), pow(y, 0.5));

    vec3 col;
    if (uEvening < 0.01) {
      vec3 dayCol = uHasDayTex > 0.5 ? texture2D(uDayPano, uv).rgb : fbDay;
      col = (dayCol * dayCol) * 1.18;
    } else if (uEvening > 0.99) {
      vec3 eveCol = uHasEveTex > 0.5 ? texture2D(uEvePano, uv).rgb : fbEve;
      col = (eveCol * eveCol) * 1.14;
    } else {
      vec3 dayCol = uHasDayTex > 0.5 ? texture2D(uDayPano, uv).rgb : fbDay;
      vec3 eveCol = uHasEveTex > 0.5 ? texture2D(uEvePano, uv).rgb : fbEve;
      dayCol = (dayCol * dayCol) * 1.18;
      eveCol = (eveCol * eveCol) * 1.14;
      col = mix(dayCol, eveCol, uEvening);
    }

    // Subtle analytical golden Mie sun-scatter halo aligned with daytime key sun direction (NaN-safe)
    float sunAlign = clamp(dot(dir, normalize(vec3(14.5, 7.2, 5.2))), 0.0, 1.0);
    float sa2 = sunAlign * sunAlign;
    float sa8 = (sa2 * sa2) * (sa2 * sa2);
    float mieGlow = (sa2 * 0.16 + sa8 * 0.52) * (1.0 - uEvening);
    col += vec3(1.0, 0.88, 0.68) * mieGlow;

    // Subtle horizon atmospheric perspective blend so 3D ground meets panorama seamlessly
    vec3 horizonHaze = mix(vec3(0.56, 0.66, 0.78), vec3(0.05, 0.07, 0.13), uEvening);
    float hazeBand = exp(-abs(dir.y + 0.01) * 18.0) * 0.28;
    col = mix(col, horizonHaze, hazeBand);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function SkyDome({ timeOfDay }: { timeOfDay: TimeOfDay }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uDayPano: { value: new THREE.Texture() },
      uEvePano: { value: new THREE.Texture() },
      uHasDayTex: { value: 0.0 },
      uHasEveTex: { value: 0.0 },
      uEvening: { value: timeOfDay === 'evening' ? 1.0 : 0.0 },
      // Align sunlit clouds & distant village treeline nicely behind house & across street
      uAzimuthOffset: { value: 0.85 },
    }),
    [],
  );

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    loader.load(withBase('/textures/backdrop/day_sky_pano.webp'), (tex) => {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      if (matRef.current) {
        matRef.current.uniforms.uDayPano.value = tex;
        matRef.current.uniforms.uHasDayTex.value = 1.0;
      }
    });
    loader.load(withBase('/textures/backdrop/evening_sky_pano.webp'), (tex) => {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      if (matRef.current) {
        matRef.current.uniforms.uEvePano.value = tex;
        matRef.current.uniforms.uHasEveTex.value = 1.0;
      }
    });
  }, []);

  useFrame((_, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    const target = timeOfDay === 'evening' ? 1.0 : 0.0;
    mat.uniforms.uEvening.value = THREE.MathUtils.lerp(
      mat.uniforms.uEvening.value,
      target,
      Math.min(1, delta * 5),
    );
  });

  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[105, 48, 28]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={VERT}
        fragmentShader={FRAG}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  );
}
