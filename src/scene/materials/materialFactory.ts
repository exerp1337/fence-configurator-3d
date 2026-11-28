import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { COLOR_OPTIONS, type ColorId } from '@/config/brandConfig';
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
  onReady: (tex: THREE.Texture) => void,
  clamp = false,
) {
  loader.load(
    withBase(url),
    (tex) => {
      tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = 16;
      tex.needsUpdate = true;
      onReady(tex);
    },
    undefined,
    () => {
      // Fallback already in place
    },
  );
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

    loadTextureSafe(loader, '/textures/besser/albedo.webp', true, 1, 3, (t) => {
      sets.besser.albedo = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/besser/normal.webp', false, 1, 3, (t) => {
      sets.besser.normal = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/besser/roughness.webp', false, 1, 3, (t) => {
      sets.besser.roughness = t;
      commit();
    });

    loadTextureSafe(loader, '/textures/paver/albedo.webp', true, 2.8, 3.75, (t) => {
      sets.paver.albedo = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/paver/normal.webp', false, 2.8, 3.75, (t) => {
      sets.paver.normal = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/paver/roughness.webp', false, 2.8, 3.75, (t) => {
      sets.paver.roughness = t;
      commit();
    });

    loadTextureSafe(loader, '/textures/asphalt/albedo.webp', true, 22, 2, (t) => {
      sets.asphalt.albedo = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/asphalt/normal.webp', false, 22, 2, (t) => {
      sets.asphalt.normal = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/asphalt/roughness.webp', false, 22, 2, (t) => {
      sets.asphalt.roughness = t;
      commit();
    });

    loadTextureSafe(loader, '/textures/lawn/albedo.webp', true, 18, 18, (t) => {
      sets.lawn.albedo = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/lawn/normal.webp', false, 18, 18, (t) => {
      sets.lawn.normal = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/lawn/roughness.webp', false, 18, 18, (t) => {
      sets.lawn.roughness = t;
      commit();
    });

    loadTextureSafe(loader, '/textures/golden-oak/albedo.webp', true, 1.4, 1.4, (t) => {
      sets.goldenOak.albedo = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/golden-oak/normal.webp', false, 1.4, 1.4, (t) => {
      sets.goldenOak.normal = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/golden-oak/roughness.webp', false, 1.4, 1.4, (t) => {
      sets.goldenOak.roughness = t;
      commit();
    });

    loadTextureSafe(loader, '/textures/metal-grain/normal.webp', false, 3, 3, (t) => {
      sets.metalGrain.normal = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/metal-grain/roughness.webp', false, 3, 3, (t) => {
      sets.metalGrain.roughness = t;
      commit();
    });

    loadTextureSafe(loader, '/textures/bark/albedo.webp', true, 1, 2, (t) => {
      sets.bark.albedo = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/bark/normal.webp', false, 1, 2, (t) => {
      sets.bark.normal = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/bark/roughness.webp', false, 1, 2, (t) => {
      sets.bark.roughness = t;
      commit();
    });

    loadTextureSafe(loader, '/textures/gravel/albedo.webp', true, 2, 1, (t) => {
      sets.gravel.albedo = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/gravel/normal.webp', false, 2, 1, (t) => {
      sets.gravel.normal = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/gravel/roughness.webp', false, 2, 1, (t) => {
      sets.gravel.roughness = t;
      commit();
    });

    loadTextureSafe(loader, '/textures/pine-bark/albedo.webp', true, 1, 2, (t) => {
      sets.pineBark.albedo = t;
      commit();
    });
    loadTextureSafe(loader, '/textures/pine-bark/normal.webp', false, 1, 2, (t) => {
      sets.pineBark.normal = t;
      commit();
    });

    loadTextureSafe(
      loader,
      '/textures/foliage/deciduous_leaf.webp',
      true,
      1,
      1,
      (t) => {
        sets.foliage.deciduousLeaf = t;
        commit();
      },
      true,
    );
    loadTextureSafe(
      loader,
      '/textures/foliage/deciduous_leaf_normal.webp',
      false,
      1,
      1,
      (t) => {
        sets.foliage.deciduousLeafNormal = t;
        commit();
      },
      true,
    );
    loadTextureSafe(
      loader,
      '/textures/foliage/pine_needle.webp',
      true,
      1,
      1,
      (t) => {
        sets.foliage.pineNeedle = t;
        commit();
      },
      true,
    );
    loadTextureSafe(
      loader,
      '/textures/foliage/pine_needle_normal.webp',
      false,
      1,
      1,
      (t) => {
        sets.foliage.pineNeedleNormal = t;
        commit();
      },
      true,
    );
    loadTextureSafe(
      loader,
      '/textures/foliage/thuja_needle.webp',
      true,
      1,
      1,
      (t) => {
        sets.foliage.thujaNeedle = t;
        commit();
      },
      true,
    );
    loadTextureSafe(
      loader,
      '/textures/foliage/thuja_needle_normal.webp',
      false,
      1,
      1,
      (t) => {
        sets.foliage.thujaNeedleNormal = t;
        commit();
      },
      true,
    );

    return () => {
      mounted = false;
    };
  }, []);

  return textures;
}

export function useFenceMaterials(colorId: ColorId, textures: SceneTextures) {
  const colorMeta = COLOR_OPTIONS.find((c) => c.id === colorId) ?? COLOR_OPTIONS[0];

  return useMemo(() => {
    const isWood = Boolean(colorMeta.isWoodTexture);

    const infillMaterial = isWood
      ? new THREE.MeshStandardMaterial({
          map: textures.goldenOak.albedo ?? null,
          normalMap: textures.goldenOak.normal ?? null,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughnessMap: textures.goldenOak.roughness ?? null,
          roughness: 0.48,
          metalness: 0.14,
          envMapIntensity: 0.9,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          color: colorMeta.hex,
          normalMap: textures.metalGrain.normal ?? null,
          normalScale: new THREE.Vector2(0.28, 0.28),
          roughnessMap: textures.metalGrain.roughness ?? null,
          roughness: 0.44,
          metalness: 0.42,
          envMapIntensity: 1.05,
          side: THREE.DoubleSide,
        });

    const frameMaterial = new THREE.MeshStandardMaterial({
      color: isWood ? '#3D2718' : colorMeta.secondaryHex,
      normalMap: textures.metalGrain.normal ?? null,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.46,
      metalness: 0.48,
      envMapIntensity: 1.0,
    });

    const besserMaterial = new THREE.MeshStandardMaterial({
      color: '#B5B2AB',
      map: textures.besser.albedo ?? null,
      normalMap: textures.besser.normal ?? null,
      normalScale: new THREE.Vector2(1.32, 1.32),
      roughnessMap: textures.besser.roughness ?? null,
      roughness: 0.88,
      metalness: 0.03,
      envMapIntensity: 0.65,
    });

    const concreteMaterial = new THREE.MeshStandardMaterial({
      color: '#797C80',
      normalMap: textures.besser.normal ?? null,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.82,
      metalness: 0.04,
      envMapIntensity: 0.6,
    });

    const capMaterial = new THREE.MeshStandardMaterial({
      color: isWood ? '#443B35' : '#32363C',
      roughness: 0.55,
      metalness: 0.3,
      envMapIntensity: 0.85,
    });

    const hardwareMaterial = new THREE.MeshStandardMaterial({
      color: '#C8CED6',
      roughness: 0.26,
      metalness: 0.88,
      envMapIntensity: 1.25,
    });

    const darkSteelMaterial = new THREE.MeshStandardMaterial({
      color: '#22262B',
      roughness: 0.48,
      metalness: 0.65,
      envMapIntensity: 0.9,
    });

    const galvanizedMaterial = new THREE.MeshStandardMaterial({
      color: '#A7B0BA',
      roughness: 0.34,
      metalness: 0.8,
      envMapIntensity: 1.1,
    });

    return {
      infillMaterial,
      frameMaterial,
      besserMaterial,
      concreteMaterial,
      capMaterial,
      hardwareMaterial,
      darkSteelMaterial,
      galvanizedMaterial,
    };
  }, [colorMeta, textures]);
}
