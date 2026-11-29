import * as THREE from 'three';

export const sharedShaderTime = { value: 0 };

const SUN_DIR_LITERAL = 'normalize(vec3(14.5, 7.2, 5.2))';

/**
 * Adds gentle living breeze sway, vertical crown AO depth, sunlit warmth vs cool lower shade,
 * and NaN-safe golden backlit leaf translucency to foliage materials (compatible with InstancedMesh).
 */
export function applyFoliageShader(
  mat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
  opts: { swayAmp?: number; crownHeight?: number; subsurface?: number; isEvening?: boolean; key: string },
) {
  const swayAmp = opts.swayAmp ?? 0.045;
  const crownHeight = opts.crownHeight ?? 7.5;
  const subsurface = opts.subsurface ?? 0.32;
  const isEvening = Boolean(opts.isEvening);

  mat.customProgramCacheKey = () => `foliage-v2-${opts.key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedShaderTime;
    shader.uniforms.uSwayAmp = { value: swayAmp };
    shader.uniforms.uCrownH = { value: crownHeight };
    shader.uniforms.uSubsurface = { value: subsurface };
    shader.uniforms.uEvening = { value: isEvening ? 1.0 : 0.0 };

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
        uniform float uEvening;
        varying float vCrownY;
        varying vec3 vWorldPosFol;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Rich inner-crown ambient occlusion, cool lower shade & warm sunlit upper tips
        float hFrac = clamp(vCrownY / max(0.5, uCrownH), 0.0, 1.0);
        float grad = smoothstep(0.04, 0.86, hFrac);
        float crownAO = mix(0.56, 1.14, grad);
        vec3 shadeTint = mix(vec3(0.88, 0.94, 1.05), vec3(1.06, 1.02, 0.90), grad);
        diffuseColor.rgb *= crownAO * mix(shadeTint, vec3(0.92, 0.96, 1.06), uEvening);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `// Warm golden backlit leaf translucency (strictly NaN-safe for mobile Adreno/Mali GPUs)
        vec3 sunDirW = ${SUN_DIR_LITERAL};
        vec3 viewDirW = normalize(cameraPosition - vWorldPosFol);
        float d = clamp(dot(-viewDirW, sunDirW), 0.0, 1.0);
        float backLight = d * d * d;
        outgoingLight += diffuseColor.rgb * vec3(1.08, 0.92, 0.44) * backLight * uSubsurface;
        #include <opaque_fragment>`,
      );
  };
  mat.needsUpdate = true;
}

/**
 * Eliminates repetitive UV tiling on large lawn & paver surfaces and optionally modulates
 * MeshStandardMaterial roughness with organic dry/damp patches for sunlit & twilight sheen.
 */
export function applyAntiTileGroundShader(
  mat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
  opts: { strength?: number; scale?: number; roughnessMod?: number; dampSheen?: number; isEvening?: boolean; key: string },
) {
  const strength = opts.strength ?? 0.16;
  const scale = opts.scale ?? 0.18;
  const roughnessMod = opts.roughnessMod ?? 0.0;
  const dampSheen = opts.dampSheen ?? 0.0;
  const hasRoughMod = roughnessMod > 0 || dampSheen > 0;

  mat.customProgramCacheKey = () => `ground-v2-${opts.key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMacroStrength = { value: strength };
    shader.uniforms.uMacroScale = { value: scale };
    shader.uniforms.uRoughMod = { value: roughnessMod };
    shader.uniforms.uDampSheen = { value: dampSheen };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGroundXZ;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 gWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          gWp = instanceMatrix * gWp;
        #endif
        gWp = modelMatrix * gWp;
        vGroundXZ = gWp.xz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uMacroStrength;
        uniform float uMacroScale;
        uniform float uRoughMod;
        uniform float uDampSheen;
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

    if (hasRoughMod) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rNA = gNoise(vGroundXZ * uMacroScale * 1.45 + vec2(3.1, 7.4));
        float rNB = gNoise(vGroundXZ * uMacroScale * 3.1 + vec2(9.7, 2.3));
        float rMacro = (rNA * 0.6 + rNB * 0.4) - 0.5;
        float dampMask = smoothstep(0.50, 0.80, rNA);
        roughnessFactor = clamp(roughnessFactor + rMacro * uRoughMod - dampMask * uDampSheen, 0.18, 0.92);`,
      );
    }
  };
  mat.needsUpdate = true;
}

/**
 * Adds soft base contact grounding AO, sky Fresnel rim light, and crisp Blinn-Phong
 * grazing sunlight specular highlights to architectural fence metals & slats (InstancedMesh-safe).
 */
export function applyArchitecturalMetalShader(
  mat: THREE.MeshStandardMaterial,
  opts: { isEvening: boolean; specularStrength?: number; rimStrength?: number; key: string },
) {
  const isEvening = opts.isEvening;
  const specStr = opts.specularStrength ?? 0.36;
  const rimStr = opts.rimStrength ?? 0.24;

  mat.customProgramCacheKey = () => `arch-metal-v1-${opts.key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMetalEve = { value: isEvening ? 1.0 : 0.0 };
    shader.uniforms.uSpecStr = { value: specStr };
    shader.uniforms.uRimStr = { value: rimStr };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPosM;
        varying vec3 vSunDirVM;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 mWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mWp = instanceMatrix * mWp;
        #endif
        mWp = modelMatrix * mWp;
        vWorldPosM = mWp.xyz;
        vSunDirVM = normalize((viewMatrix * vec4(${SUN_DIR_LITERAL}, 0.0)).xyz);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uMetalEve;
        uniform float uSpecStr;
        uniform float uRimStr;
        varying vec3 vWorldPosM;
        varying vec3 vSunDirVM;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 mViewDir = normalize(vViewPosition);
        float mContactAO = mix(0.84, 1.0, smoothstep(0.0, 0.42, vWorldPosM.y));
        float mF = clamp(1.0 - clamp(dot(normal, mViewDir), 0.0, 1.0), 0.0, 1.0);
        float mF3 = mF * mF * mF;
        vec3 mRimCol = mix(vec3(0.73, 0.84, 1.0), vec3(0.42, 0.55, 0.83), uMetalEve);
        vec3 mHalf = normalize(vSunDirVM + mViewDir);
        float mNdh = clamp(dot(normal, mHalf), 0.0, 1.0);
        float mNdh2 = mNdh * mNdh;
        float mNdh4 = mNdh2 * mNdh2;
        float mNdh16 = mNdh4 * mNdh4 * mNdh4 * mNdh4;
        float mSunFacing = smoothstep(-0.05, 0.35, dot(normal, vSunDirVM));
        outgoingLight *= mContactAO;
        outgoingLight += mRimCol * mF3 * uRimStr;
        outgoingLight += vec3(1.0, 0.94, 0.83) * mNdh16 * mSunFacing * uSpecStr * (1.0 - uMetalEve * 0.85);
        #include <opaque_fragment>`,
      );
  };
  mat.needsUpdate = true;
}

/**
 * Adds ground-contact AO, subtle warm sun-facing vs cool shadow-side tonal contrast,
 * and per-course deterministic UV/tonal variation to split-face Besser blocks (InstancedMesh-safe).
 */
export function applyBesserStoneShader(
  mat: THREE.MeshStandardMaterial,
  opts: { isEvening: boolean; key: string },
) {
  const isEvening = opts.isEvening;

  mat.customProgramCacheKey = () => `besser-stone-v2-${opts.key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uStoneEve = { value: isEvening ? 1.0 : 0.0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPosB;
        varying vec3 vSunDirVB;
        varying float vBlockVar;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 bWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          bWp = instanceMatrix * bWp;
          vec4 bInstOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #else
          vec4 bInstOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        bWp = modelMatrix * bWp;
        vWorldPosB = bWp.xyz;
        vSunDirVB = normalize((viewMatrix * vec4(${SUN_DIR_LITERAL}, 0.0)).xyz);

        float bCid = floor(bInstOrigin.y * 5.2 + 0.25)
                   + floor(bInstOrigin.x * 2.0 + 20.5) * 31.0
                   + floor(bInstOrigin.z * 2.0 + 20.5) * 97.0;
        vec2 bUvShift = vec2(
          fract(sin(bCid * 127.1) * 43758.5453),
          fract(sin(bCid * 311.7) * 43758.5453)
        );
        #ifdef USE_MAP
          vMapUv += bUvShift;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv += bUvShift;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv += bUvShift;
        #endif
        vBlockVar = fract(sin(bCid * 74.7) * 43758.5453);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uStoneEve;
        varying vec3 vWorldPosB;
        varying vec3 vSunDirVB;
        varying float vBlockVar;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float bContactAO = mix(0.78, 1.0, smoothstep(0.0, 0.55, vWorldPosB.y));
        float bFace = clamp(dot(normal, vSunDirVB) * 0.5 + 0.5, 0.0, 1.0);
        vec3 bSculpt = mix(vec3(0.92, 0.96, 1.04), vec3(1.05, 1.01, 0.95), bFace);
        float bToneVar = mix(0.93, 1.07, vBlockVar);
        outgoingLight *= bContactAO * bToneVar * mix(bSculpt, vec3(0.95, 0.97, 1.02), uStoneEve);
        #include <opaque_fragment>`,
      );
  };
  mat.needsUpdate = true;
}
