import * as THREE from 'three';

export const sharedShaderTime = { value: 0 };

/**
 * Adds gentle living breeze sway, vertical crown AO depth, and warm golden backlit
 * subsurface translucency to MeshStandardMaterial foliage (compatible with InstancedMesh).
 */
export function applyFoliageShader(
  mat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
  opts: { swayAmp?: number; crownHeight?: number; subsurface?: number; key: string },
) {
  const swayAmp = opts.swayAmp ?? 0.045;
  const crownHeight = opts.crownHeight ?? 7.5;
  const subsurface = opts.subsurface ?? 0.32;

  mat.customProgramCacheKey = () => `foliage-${opts.key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedShaderTime;
    shader.uniforms.uSwayAmp = { value: swayAmp };
    shader.uniforms.uCrownH = { value: crownHeight };
    shader.uniforms.uSubsurface = { value: subsurface };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uSwayAmp;
        varying float vCrownY;
        varying vec3 vWorldPosFol;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCrownY = position.y;
        vec4 instWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          instWp = instanceMatrix * instWp;
        #endif
        instWp = modelMatrix * instWp;
        vWorldPosFol = instWp.xyz;

        float swayMask = smoothstep(0.25, 2.2, position.y);
        float phase = uTime * 1.35 + instWp.x * 0.42 + instWp.z * 0.37;
        transformed.x += sin(phase) * uSwayAmp * swayMask;
        transformed.z += cos(phase * 0.85 + 1.1) * uSwayAmp * 0.65 * swayMask;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uCrownH;
        uniform float uSubsurface;
        varying float vCrownY;
        varying vec3 vWorldPosFol;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Rich inner-crown ambient occlusion & sunlit upper crown warmth
        float hFrac = clamp(vCrownY / max(0.5, uCrownH), 0.0, 1.0);
        float crownAO = mix(0.62, 1.08, smoothstep(0.05, 0.88, hFrac));
        diffuseColor.rgb *= crownAO;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `// Warm golden afternoon backlit leaf translucency (NaN-safe on mobile Adreno/Mali GPUs)
        vec3 sunDirW = normalize(vec3(11.5, 8.2, 9.5));
        vec3 viewDirW = normalize(cameraPosition - vWorldPosFol);
        float d = clamp(dot(-viewDirW, sunDirW), 0.0, 1.0);
        float backLight = d * d * d;
        outgoingLight += diffuseColor.rgb * vec3(1.05, 0.92, 0.45) * backLight * uSubsurface;
        #include <opaque_fragment>`,
      );
  };
  mat.needsUpdate = true;
}

/**
 * Eliminates repetitive UV grid tiling on large lawn & concrete paver surfaces
 * by blending organic dual-scale world-space tonal & roughness modulation.
 */
export function applyAntiTileGroundShader(
  mat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
  opts: { strength?: number; scale?: number; key: string },
) {
  const strength = opts.strength ?? 0.16;
  const scale = opts.scale ?? 0.18;

  mat.customProgramCacheKey = () => `ground-${opts.key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMacroStrength = { value: strength };
    shader.uniforms.uMacroScale = { value: scale };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGroundXZ;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 gWp = modelMatrix * vec4(transformed, 1.0);
        vGroundXZ = gWp.xz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uMacroStrength;
        uniform float uMacroScale;
        varying vec2 vGroundXZ;
        float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x),
                     mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float nA = gNoise(vGroundXZ * uMacroScale);
        float nB = gNoise(vGroundXZ * uMacroScale * 2.7 + vec2(5.2, 1.9));
        float macro = (nA * 0.65 + nB * 0.35) - 0.5;
        diffuseColor.rgb *= (1.0 + macro * uMacroStrength * 2.0);`,
      );
  };
  mat.needsUpdate = true;
}
