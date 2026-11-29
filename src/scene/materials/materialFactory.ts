import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { COLOR_OPTIONS, type ColorId } from '@/config/brandConfig';
import { applyArchitecturalMetalShader, applyBesserStoneShader } from '@/scene/materials/customShaders';
import type { TimeOfDay } from '@/store/useConfiguratorStore';
import { withBase } from '@/scene/models/gltfAssets';

export interface LoadedTextureSet {
  albedo?: THREE.Texture;
  normal?: THREE.Texture;
  roughness?: THREE.Texture;
}

function createProceduralCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createFallbackTextures() {
  const besserAlbedo = createProceduralCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#8b8a86';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 2200; i++) {
        const x = (i * 73) % s;
        const y = (i * 137) % s;
        const v = 115 + ((i * 29) % 55);
        ctx.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
        ctx.fillRect(x, y, 3, 3);
      }
      ctx.strokeStyle = 'rgba(45,45,45,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.stroke();
    },
    true,
    1,
    3,
  );

  const goldenOakAlbedo = createProceduralCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#9a6434';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        const wave = Math.sin(y * 0.14) * 14 + Math.sin(y * 0.37) * 6;
        const lum = 0.5 + 0.5 * Math.sin((y + wave) * 0.25);
        const r = Math.round(118 + lum * 62);
        const g = Math.round(70 + lum * 42);
        const b = Math.round(32 + lum * 20);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(0, y, s, 2);
      }
    },
    true,
    1.5,
    1.5,
  );

  const paverAlbedo = createProceduralCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#8b8d90';
      ctx.fillRect(0, 0, s, s);
      const bw = 64;
      const bh = 32;
      for (let row = 0; row < s / bh; row++) {
        const offset = (row % 2) * (bw / 2);
        for (let col = -1; col <= s / bw; col++) {
          const shade = 128 + ((row * 19 + col * 37) % 24);
          ctx.fillStyle = `rgb(${shade},${shade},${shade - 2})`;
          ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 4, bh - 4);
        }
      }
    },
    true,
    8,
    8,
  );

  const lawnAlbedo = createProceduralCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#4a6b3d';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 2400; i++) {
        const x = (i * 97) % s;
        const y = (i * 53) % s;
        const g = 88 + ((i * 31) % 45);
        ctx.fillStyle = `rgb(${Math.round(g * 0.58)},${g},${Math.round(g * 0.45)})`;
        ctx.fillRect(x, y, 2, 4);
      }
    },
    true,
    18,
    18,
  );

  return { besserAlbedo, goldenOakAlbedo, paverAlbedo, lawnAlbedo };
}

function loadTextureSafe(
  loader: THREE.TextureLoader,
  url: string,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  clamp = false,
  anisotropy = 4,
): Promise<THREE.Texture | null> {
  return new Promise((resolve) => {
    loader.load(
      withBase(url),
      (tex) => {
        tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = anisotropy;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(null),
    );
  });
}

export interface SceneTextures {
  besser: LoadedTextureSet;
  paver: LoadedTextureSet;
  asphalt: LoadedTextureSet;
  lawn: LoadedTextureSet;
  goldenOak: LoadedTextureSet;
  metalGrain: LoadedTextureSet;
  bark: LoadedTextureSet;
  pineBark: LoadedTextureSet;
  gravel: LoadedTextureSet;
  foliage: {
    deciduousLeaf?: THREE.Texture;
    deciduousLeafNormal?: THREE.Texture;
    pineNeedle?: THREE.Texture;
    pineNeedleNormal?: THREE.Texture;
    thujaNeedle?: THREE.Texture;
    thujaNeedleNormal?: THREE.Texture;
  };
}

export function useSceneTextures(): SceneTextures {
  const [textures, setTextures] = useState<SceneTextures>(() => {
    const fb = createFallbackTextures();
    return {
      besser: { albedo: fb.besserAlbedo },
      paver: { albedo: fb.paverAlbedo },
      asphalt: {},
      lawn: { albedo: fb.lawnAlbedo },
      goldenOak: { albedo: fb.goldenOakAlbedo },
      metalGrain: {},
      bark: {},
      pineBark: {},
      gravel: {},
      foliage: {},
    };
  });

  useEffect(() => {
    let mounted = true;
    const loader = new THREE.TextureLoader();

    const sets: SceneTextures = {
      besser: { ...textures.besser },
      paver: { ...textures.paver },
      asphalt: { ...textures.asphalt },
      lawn: { ...textures.lawn },
      goldenOak: { ...textures.goldenOak },
      metalGrain: { ...textures.metalGrain },
      bark: { ...textures.bark },
      pineBark: { ...textures.pineBark },
      gravel: { ...textures.gravel },
      foliage: { ...textures.foliage },
    };

    const commit = () => {
      if (mounted) {
        setTextures({
          besser: { ...sets.besser },
          paver: { ...sets.paver },
          asphalt: { ...sets.asphalt },
          lawn: { ...sets.lawn },
          goldenOak: { ...sets.goldenOak },
          metalGrain: { ...sets.metalGrain },
          bark: { ...sets.bark },
          pineBark: { ...sets.pineBark },
          gravel: { ...sets.gravel },
          foliage: { ...sets.foliage },
        });
      }
    };

    // Batch texture updates into 2 clean commits (foliage/hero first, then remaining ground/props)
    // to avoid 34 separate React re-renders & shader recompiles on startup/mobile.
    const loadAndSet = (
      url: string,
      isColor: boolean,
      rx: number,
      ry: number,
      assign: (t: THREE.Texture) => void,
      clamp = false,
      anisotropy = 4,
    ) =>
      loadTextureSafe(loader, url, isColor, rx, ry, clamp, anisotropy).then((t) => {
        if (t) assign(t);
      });

    Promise.all([
      loadAndSet('/textures/foliage/deciduous_leaf.webp', true, 1, 1, (t) => (sets.foliage.deciduousLeaf = t), true),
      loadAndSet('/textures/foliage/deciduous_leaf_normal.webp', false, 1, 1, (t) => (sets.foliage.deciduousLeafNormal = t), true),
      loadAndSet('/textures/foliage/pine_needle.webp', true, 1, 1, (t) => (sets.foliage.pineNeedle = t), true),
      loadAndSet('/textures/foliage/pine_needle_normal.webp', false, 1, 1, (t) => (sets.foliage.pineNeedleNormal = t), true),
      loadAndSet('/textures/foliage/thuja_needle.webp', true, 1, 1, (t) => (sets.foliage.thujaNeedle = t), true),
      loadAndSet('/textures/foliage/thuja_needle_normal.webp', false, 1, 1, (t) => (sets.foliage.thujaNeedleNormal = t), true),
      loadAndSet('/textures/besser/albedo.webp', true, 1, 1, (t) => (sets.besser.albedo = t), false, 8),
      loadAndSet('/textures/besser/normal.webp', false, 1, 1, (t) => (sets.besser.normal = t), false, 8),
      loadAndSet('/textures/besser/roughness.webp', false, 1, 1, (t) => (sets.besser.roughness = t), false, 8),
      loadAndSet('/textures/paver/albedo.webp', true, 1, 1, (t) => (sets.paver.albedo = t), false, 8),
      loadAndSet('/textures/paver/normal.webp', false, 1, 1, (t) => (sets.paver.normal = t), false, 8),
      loadAndSet('/textures/paver/roughness.webp', false, 1, 1, (t) => (sets.paver.roughness = t), false, 8),
    ]).then(() => {
      commit();
      Promise.all([
        loadAndSet('/textures/asphalt/albedo.webp', true, 22, 2, (t) => (sets.asphalt.albedo = t)),
        loadAndSet('/textures/asphalt/normal.webp', false, 22, 2, (t) => (sets.asphalt.normal = t)),
        loadAndSet('/textures/asphalt/roughness.webp', false, 22, 2, (t) => (sets.asphalt.roughness = t)),
        loadAndSet('/textures/lawn/albedo.webp', true, 18, 18, (t) => (sets.lawn.albedo = t)),
        loadAndSet('/textures/lawn/normal.webp', false, 18, 18, (t) => (sets.lawn.normal = t)),
        loadAndSet('/textures/lawn/roughness.webp', false, 18, 18, (t) => (sets.lawn.roughness = t)),
        loadAndSet('/textures/golden-oak/albedo.webp', true, 1.4, 1.4, (t) => (sets.goldenOak.albedo = t)),
        loadAndSet('/textures/golden-oak/normal.webp', false, 1.4, 1.4, (t) => (sets.goldenOak.normal = t)),
        loadAndSet('/textures/golden-oak/roughness.webp', false, 1.4, 1.4, (t) => (sets.goldenOak.roughness = t)),
        loadAndSet('/textures/metal-grain/normal.webp', false, 3, 3, (t) => (sets.metalGrain.normal = t)),
        loadAndSet('/textures/metal-grain/roughness.webp', false, 3, 3, (t) => (sets.metalGrain.roughness = t)),
        loadAndSet('/textures/bark/albedo.webp', true, 1, 2, (t) => (sets.bark.albedo = t)),
        loadAndSet('/textures/bark/normal.webp', false, 1, 2, (t) => (sets.bark.normal = t)),
        loadAndSet('/textures/bark/roughness.webp', false, 1, 2, (t) => (sets.bark.roughness = t)),
        loadAndSet('/textures/gravel/albedo.webp', true, 2, 1, (t) => (sets.gravel.albedo = t)),
        loadAndSet('/textures/gravel/normal.webp', false, 2, 1, (t) => (sets.gravel.normal = t)),
        loadAndSet('/textures/gravel/roughness.webp', false, 2, 1, (t) => (sets.gravel.roughness = t)),
        loadAndSet('/textures/pine-bark/albedo.webp', true, 1, 2, (t) => (sets.pineBark.albedo = t)),
        loadAndSet('/textures/pine-bark/normal.webp', false, 1, 2, (t) => (sets.pineBark.normal = t)),
      ]).then(commit);
    });

    return () => {
      mounted = false;
    };
  }, []);

  return textures;
}

export function useFenceMaterials(colorId: ColorId, textures: SceneTextures, timeOfDay: TimeOfDay = 'day') {
  const colorMeta = COLOR_OPTIONS.find((c) => c.id === colorId) ?? COLOR_OPTIONS[0];
  const isEvening = timeOfDay === 'evening';

  const bundle = useMemo(() => {
    const isWood = Boolean(colorMeta.isWoodTexture);

    const infillMaterial = isWood
      ? new THREE.MeshStandardMaterial({
          map: textures.goldenOak.albedo ?? null,
          normalMap: textures.goldenOak.normal ?? null,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughnessMap: textures.goldenOak.roughness ?? null,
          roughness: 0.40,
          metalness: 0.14,
          envMapIntensity: isEvening ? 0.85 : 1.30,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          color: colorMeta.hex,
          normalMap: textures.metalGrain.normal ?? null,
          normalScale: new THREE.Vector2(0.28, 0.28),
          roughnessMap: textures.metalGrain.roughness ?? null,
          roughness: 0.36,
          metalness: 0.48,
          envMapIntensity: isEvening ? 0.85 : 1.30,
          side: THREE.DoubleSide,
        });
    applyArchitecturalMetalShader(infillMaterial, {
      isEvening,
      specularStrength: isWood ? 0.22 : 0.42,
      rimStrength: isWood ? 0.16 : 0.28,
      key: `infill-${isEvening}-${isWood}`,
    });

    const frameMaterial = new THREE.MeshStandardMaterial({
      color: isWood ? '#3D2718' : colorMeta.secondaryHex,
      normalMap: textures.metalGrain.normal ?? null,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.38,
      metalness: 0.54,
      envMapIntensity: isEvening ? 0.85 : 1.25,
    });
    applyArchitecturalMetalShader(frameMaterial, {
      isEvening,
      specularStrength: 0.36,
      rimStrength: 0.24,
      key: `frame-${isEvening}`,
    });

    const dpkMaterial = isWood
      ? new THREE.MeshStandardMaterial({
          map: textures.goldenOak.albedo ?? null,
          normalMap: textures.goldenOak.normal ?? null,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: textures.goldenOak.roughness ?? null,
          roughness: 0.78,
          metalness: 0.04,
          envMapIntensity: isEvening ? 0.52 : 0.65,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          color: colorMeta.hex,
          normalMap: textures.goldenOak.normal ?? null,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: textures.goldenOak.roughness ?? null,
          roughness: 0.78,
          metalness: 0.04,
          envMapIntensity: isEvening ? 0.52 : 0.65,
          side: THREE.DoubleSide,
        });

    const besserMaterial = new THREE.MeshStandardMaterial({
      color: '#DEDCD7',
      map: textures.besser.albedo ?? null,
      normalMap: textures.besser.normal ?? null,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.besser.roughness ?? null,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: isEvening ? 0.48 : 0.68,
    });
    applyBesserStoneShader(besserMaterial, { isEvening, key: `besser-${isEvening}` });

    const concreteMaterial = new THREE.MeshStandardMaterial({
      color: '#797C80',
      normalMap: textures.besser.normal ?? null,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.82,
      metalness: 0.04,
      envMapIntensity: isEvening ? 0.45 : 0.65,
    });

    const capMaterial = new THREE.MeshStandardMaterial({
      color: isWood ? '#443B35' : '#32363C',
      roughness: 0.42,
      metalness: 0.38,
      envMapIntensity: isEvening ? 0.80 : 1.15,
    });
    applyArchitecturalMetalShader(capMaterial, {
      isEvening,
      specularStrength: 0.26,
      rimStrength: 0.18,
      key: `cap-${isEvening}`,
    });

    const hardwareMaterial = new THREE.MeshStandardMaterial({
      color: '#C8CED6',
      roughness: 0.18,
      metalness: 0.92,
      envMapIntensity: 1.55,
    });

    const darkSteelMaterial = new THREE.MeshStandardMaterial({
      color: '#22262B',
      roughness: 0.42,
      metalness: 0.68,
      envMapIntensity: isEvening ? 0.75 : 1.0,
    });

    const galvanizedMaterial = new THREE.MeshStandardMaterial({
      color: '#A7B0BA',
      roughness: 0.26,
      metalness: 0.86,
      envMapIntensity: 1.35,
    });

    return {
      infillMaterial,
      dpkMaterial,
      frameMaterial,
      besserMaterial,
      concreteMaterial,
      capMaterial,
      hardwareMaterial,
      darkSteelMaterial,
      galvanizedMaterial,
    };
  }, [colorMeta, textures, isEvening]);

  useEffect(() => {
    return () => {
      Object.values(bundle).forEach((mat) => mat.dispose());
    };
  }, [bundle]);

  return bundle;
}
