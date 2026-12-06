import * as THREE from 'three';
import { DINO_ABILITIES_LIST, DINO_COLORS_LIST } from './levels';
import {
  createDinoScaleTextures,
  createHornTexture,
  createReptileEyeTexture,
} from './textures';
import type { DinoConfig } from './types';

export interface DinoRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  jaw: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  frontLeftLeg?: THREE.Group;
  frontRightLeg?: THREE.Group;
  tailBase: THREE.Group;
  tailTip: THREE.Group;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  shieldDome: THREE.Mesh;
  chargeAura: THREE.Mesh;
  roarRing: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

interface LoftRing {
  x?: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  ridgeTop?: number;
  flatBottom?: number;
}

/**
 * Builds a smooth, watertight organically sculpted 3D lofted mesh from anatomical cross-section rings.
 * UV v = 1 maps to dorsal top (+Y, dark back ridge) and v = 0 maps to ventral bottom (-Y, pale belly),
 * delivering automatic realistic reptilian counter-shading across torso, neck, skull, limbs, and tail.
 */
function createOrganicLoftGeometry(
  rings: LoftRing[],
  radialSegs = 16,
  uvRepeatU = 1.6
): THREE.BufferGeometry {
  const numRings = rings.length;
  const ringStride = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < numRings; i++) {
    const r = rings[i];
    const cx = r.x ?? 0;
    const ridgeTop = r.ridgeTop ?? 0;
    const flatBottom = r.flatBottom ?? 0;
    const u = (i / Math.max(1, numRings - 1)) * uvRepeatU;

    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const sx = Math.sin(theta);
      const cy = Math.cos(theta);

      let yOff = cy * r.ry;
      if (ridgeTop > 0 && cy > 0.55) {
        const k = (cy - 0.55) / 0.45;
        yOff += k * k * ridgeTop;
      }
      if (flatBottom > 0 && cy < 0) {
        yOff *= 1 - flatBottom * -cy;
      }

      positions.push(cx + sx * r.rx, r.y + yOff, r.z);
      // CanvasTexture has flipY=true: v=1 is top of texture (dark dorsal), v=0 is bottom (pale belly)
      uvs.push(u, (cy + 1) * 0.5);
    }
  }

  // Auto-detect winding direction along Z so normals ALWAYS face outward
  const dzTotal = rings[numRings - 1].z - rings[0].z;
  const flipWinding = dzTotal < 0;

  for (let i = 0; i < numRings - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      if (flipWinding) {
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface VerticalLimbRing {
  x?: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
}

/**
 * Builds a smooth, round 3D anatomical limb loft advancing vertically along -Y (cross-sections in XZ plane).
 * Eliminates flat ribbon artifacts and creates seamless muscular thighs, knees, shins, and ankles!
 */
function createVerticalLimbLoftGeometry(
  rings: VerticalLimbRing[],
  radialSegs = 14
): THREE.BufferGeometry {
  const numRings = rings.length;
  const stride = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < numRings; i++) {
    const r = rings[i];
    const cx = r.x ?? 0;
    const v = 0.88 - (i / Math.max(1, numRings - 1)) * 0.56;
    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const sx = Math.sin(theta);
      const cz = Math.cos(theta);
      positions.push(cx + sx * r.rx, r.y, r.z + cz * r.rz);
      uvs.push((j / radialSegs) * 1.1, v);
    }
  }

  for (let i = 0; i < numRings - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a gracefully curved tapering keratin horn, sickle claw, or thagomizer spike along a 3D curve.
 */
function createCurvedHornGeometry(
  controlPoints: THREE.Vector3[],
  baseRadius: number,
  tipRadius = 0.006,
  tubularSegs = 12,
  radialSegs = 9
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(controlPoints);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const stride = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    // Natural organic taper (stays sturdy near root, sharpens gracefully toward tip)
    const radius = baseRadius * Math.pow(1 - t, 0.82) + tipRadius * t;
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      v.copy(pt)
        .addScaledVector(N, cosA * radius)
        .addScaledVector(B, sinA * radius);
      positions.push(v.x, v.y, v.z);
      // v=0 at base (dark weathered root), v=1 at ivory tip
      uvs.push(j / radialSegs, t);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted asymmetrical kite/pentagon dorsal plate for Stegosaurus or predatory crest ridge.
 */
function createStegoPlateGeometry(width: number, height: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.34, 0);
  shape.quadraticCurveTo(-width * 0.56, height * 0.36, -width * 0.24, height * 0.78);
  shape.lineTo(0.02 * width, height);
  shape.quadraticCurveTo(width * 0.54, height * 0.56, width * 0.36, height * 0.16);
  shape.lineTo(width * 0.26, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.55,
    bevelSize: thickness * 0.45,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

/**
 * Curved feathered plume geometry (used for Raptor crest, Raptor tail fan, and Feather Jump wings).
 */
function createFeatherPlumeGeometry(width: number, length: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-width * 0.55, length * 0.35, -width * 0.32, length * 0.82);
  shape.quadraticCurveTo(-width * 0.05, length * 1.02, 0.06 * width, length);
  shape.quadraticCurveTo(width * 0.48, length * 0.72, width * 0.34, length * 0.26);
  shape.quadraticCurveTo(width * 0.14, length * 0.08, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.009);
  return geo;
}

/**
 * Concave scalloped ceratopsian frill shield for Triceratops.
 */
function createTriceratopsFrillGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.44, -0.18);
  shape.bezierCurveTo(-0.74, 0.12, -0.78, 0.58, -0.42, 0.84);
  shape.quadraticCurveTo(-0.18, 0.96, 0, 0.92);
  shape.quadraticCurveTo(0.18, 0.96, 0.42, 0.84);
  shape.bezierCurveTo(0.78, 0.58, 0.74, 0.12, 0.44, -0.18);
  shape.quadraticCurveTo(0, -0.32, -0.44, -0.18);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  geo.center();

  // Gently curve the frill backwards around the neck for authentic 3D depth
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dish = -(x * x) * 0.28 - Math.max(0, y) * 0.14;
    pos.setZ(i, z + dish);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildDinosaurRig(
  config: DinoConfig,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): DinoRig {
  const colorMeta =
    DINO_COLORS_LIST.find((c) => c.id === config.colorId) ?? DINO_COLORS_LIST[0];
  const abilityMeta =
    DINO_ABILITIES_LIST.find((a) => a.id === config.abilityId) ?? DINO_ABILITIES_LIST[0];

  const isPredator =
    config.species === 'raptor' ||
    config.species === 'trex' ||
    config.species === 'spinosaurus';
  const isQuadruped =
    config.species === 'triceratops' || config.species === 'stegosaurus';

  const {
    map: scaleMap,
    normalMap: scaleNormal,
    roughnessMap: scaleRough,
  } = createDinoScaleTextures(colorMeta, config.patternId, maxAnisotropy);
  const { map: hornMap, bumpMap: hornBump } = createHornTexture(maxAnisotropy);
  const eyeTex = createReptileEyeTexture(
    isPredator ? '#f59e0b' : '#d97706',
    isPredator
  );

  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposablesGeo.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposablesMat.push(m);
    return m;
  };

  // Multi-textured realistic reptilian hide (albedo + Sobel tangent normalMap + leathery roughness + subtle organic clearcoat)
  const skinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: scaleMap,
      normalMap: scaleNormal,
      normalScale: new THREE.Vector2(0.92, 0.92),
      roughnessMap: scaleRough,
      roughness: 0.9,
      metalness: 0.04,
      clearcoat: 0.22,
      clearcoatRoughness: 0.42,
    })
  );

  const darkRidgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: colorMeta.secondary,
      normalMap: scaleNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.68,
      metalness: 0.05,
    })
  );

  const bellyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: colorMeta.belly,
      normalMap: scaleNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.8,
      metalness: 0.02,
    })
  );

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: colorMeta.accent,
      bumpMap: hornBump,
      bumpScale: 0.03,
      roughness: 0.42,
      metalness: 0.1,
    })
  );

  const hornMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hornMap,
      bumpMap: hornBump,
      bumpScale: 0.035,
      roughness: 0.34,
      metalness: 0.08,
    })
  );

  const mouthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#7f242c',
      roughness: 0.24,
      metalness: 0.02,
    })
  );

  const nostrilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1b1410',
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  const eyeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: eyeTex,
      emissive: isPredator ? '#b45309' : '#78350f',
      emissiveIntensity: 0.24,
      roughness: 0.05,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const headGroup = new THREE.Group();
  const jaw = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  let frontLeftLeg: THREE.Group | undefined;
  let frontRightLeg: THREE.Group | undefined;
  const tailBase = new THREE.Group();
  const tailTip = new THREE.Group();

  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = !isSoftwareGl
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = !isSoftwareGl;
    return m;
  };

  /**
   * Adds realistic recessed eyes with eyelid brow rings oriented cleanly outward-forward.
   */
  const addReptileEyes = (
    parent: THREE.Group,
    xOffset: number,
    yOffset: number,
    zOffset: number,
    radius: number
  ) => {
    const eyeGeo = trackGeo(new THREE.SphereGeometry(radius, 14, 14));
    const lidGeo = trackGeo(
      new THREE.TorusGeometry(radius * 1.05, radius * 0.24, 7, 14, Math.PI * 1.35)
    );
    for (const side of [-1, 1]) {
      const socket = new THREE.Group();
      socket.position.set(side * xOffset, yOffset, zOffset);
      // Angle eye slightly forward-outward for intense predatory binocular look
      socket.rotation.y = side * (Math.PI * 0.5 - 0.28);

      const eyeball = makeMesh(eyeGeo, eyeMat, false);
      // SphereGeometry UV center (u=0.5, v=0.5) faces +X by default -> rotateY(-PI/2) faces +Z of socket!
      eyeball.rotation.y = -Math.PI * 0.5;
      socket.add(eyeball);

      // Sculpted upper reptilian eyelid / orbital rim
      const lid = makeMesh(lidGeo, darkRidgeMat, false);
      lid.rotation.z = -0.18;
      lid.position.set(0, radius * 0.14, radius * 0.12);
      socket.add(lid);

      parent.add(socket);
    }
  };

  if (
    config.species === 'raptor' ||
    config.species === 'trex' ||
    config.species === 'spinosaurus'
  ) {
    const isRex = config.species === 'trex';
    const isSpino = config.species === 'spinosaurus';
    const s = isRex ? 1.12 : isSpino ? 1.14 : 0.96;

    // 1. Seamless sculpted muscular torso + ribcage + athletic S-curved neck (facing -Z)
    bodyPivot.position.set(0, isRex || isSpino ? 1.12 : 0.94, 0);

    const torsoRings: LoftRing[] = isRex || isSpino
      ? [
          { y: 0.02 * s, z: 0.68 * s, rx: 0.18 * s, ry: 0.18 * s, ridgeTop: 0.02 },
          { y: 0.06 * s, z: 0.48 * s, rx: 0.34 * s, ry: 0.36 * s, ridgeTop: 0.04 },
          { y: 0.08 * s, z: 0.18 * s, rx: (isSpino ? 0.39 : 0.44) * s, ry: 0.44 * s, ridgeTop: 0.05 },
          { y: 0.04 * s, z: -0.16 * s, rx: (isSpino ? 0.37 : 0.42) * s, ry: 0.42 * s, ridgeTop: 0.04 },
          { y: 0.11 * s, z: -0.46 * s, rx: (isSpino ? 0.30 : 0.34) * s, ry: 0.34 * s, ridgeTop: 0.03 },
          { y: 0.26 * s, z: -0.66 * s, rx: (isSpino ? 0.22 : 0.27) * s, ry: 0.26 * s, ridgeTop: 0.03 },
          { y: 0.44 * s, z: -0.80 * s, rx: (isSpino ? 0.19 : 0.24) * s, ry: 0.23 * s, ridgeTop: 0.02 },
          { y: 0.54 * s, z: -0.86 * s, rx: 0.13 * s, ry: 0.14 * s },
        ]
      : [
          { y: 0.02 * s, z: 0.62 * s, rx: 0.14 * s, ry: 0.15 * s, ridgeTop: 0.02 },
          { y: 0.05 * s, z: 0.38 * s, rx: 0.28 * s, ry: 0.31 * s, ridgeTop: 0.03 },
          { y: 0.04 * s, z: 0.06 * s, rx: 0.34 * s, ry: 0.35 * s, ridgeTop: 0.03 },
          { y: 0.02 * s, z: -0.26 * s, rx: 0.30 * s, ry: 0.32 * s, ridgeTop: 0.03 },
          { y: 0.10 * s, z: -0.50 * s, rx: 0.20 * s, ry: 0.22 * s, ridgeTop: 0.02 },
          { y: 0.30 * s, z: -0.64 * s, rx: 0.16 * s, ry: 0.18 * s, ridgeTop: 0.02 },
          { y: 0.50 * s, z: -0.76 * s, rx: 0.14 * s, ry: 0.16 * s, ridgeTop: 0.02 },
          { y: 0.56 * s, z: -0.82 * s, rx: 0.10 * s, ry: 0.11 * s },
        ];
    const torsoGeo = trackGeo(createOrganicLoftGeometry(torsoRings, 18, 2.0));
    const torsoMesh = makeMesh(torsoGeo, skinMat);
    bodyPivot.add(torsoMesh);

    if (isSpino) {
      // Iconic Spinosaurus ribbed dorsal sail curving gracefully down the spine
      const sailShape = new THREE.Shape();
      sailShape.moveTo(-0.56 * s, 0);
      sailShape.bezierCurveTo(-0.54 * s, 0.72 * s, -0.18 * s, 0.96 * s, 0.08 * s, 0.92 * s);
      sailShape.bezierCurveTo(0.42 * s, 0.86 * s, 0.64 * s, 0.56 * s, 0.62 * s, 0);
      sailShape.closePath();

      const sailGeo = trackGeo(
        new THREE.ExtrudeGeometry(sailShape, {
          depth: 0.055 * s,
          bevelEnabled: true,
          bevelThickness: 0.024 * s,
          bevelSize: 0.02 * s,
          bevelSegments: 2,
        })
      );
      sailGeo.translate(0, 0, -0.0275 * s);
      sailGeo.rotateY(Math.PI * 0.5);
      const sailMesh = makeMesh(sailGeo, accentMat);
      sailMesh.position.set(0, 0.35 * s, 0.05 * s);
      bodyPivot.add(sailMesh);

      // Sculpted bony neural spine ribs radiating across the sail
      const ribGeo = trackGeo(new THREE.CylinderGeometry(0.016 * s, 0.028 * s, 0.86 * s, 6));
      for (let r = 0; r < 9; r++) {
        const t = r / 8;
        const archH = Math.sin(t * Math.PI) * 0.42 + 0.56;
        const rib = makeMesh(ribGeo, darkRidgeMat, false);
        rib.scale.set(1, archH, 1);
        rib.position.set(0, 0.36 * s + archH * 0.34 * s, (-0.42 + t * 0.94) * s);
        rib.rotation.x = (t - 0.5) * 0.24;
        bodyPivot.add(rib);
      }
    } else {
      // Subtle dorsal osteoderm spine nodules running down the back
      const scuteGeo = trackGeo(new THREE.ConeGeometry(0.05 * s, 0.13 * s, 6));
      const scuteCount = isRex ? 7 : 6;
      for (let i = 0; i < scuteCount; i++) {
        const t = i / (scuteCount - 1);
        const scute = makeMesh(scuteGeo, isRex ? darkRidgeMat : accentMat, false);
        scute.position.set(
          0,
          (isRex ? 0.47 : 0.35) * s - Math.abs(t - 0.45) * 0.16 * s,
          (-0.36 + t * 0.92) * s
        );
        scute.rotation.x = 0.28;
        scute.scale.set(0.75, 1.0 - Math.abs(t - 0.45) * 0.4, 1.2);
        bodyPivot.add(scute);
      }
    }

    // 2. Anatomically sculpted Theropod Skull (NO boxes!)
    headGroup.position.set(0, (isRex || isSpino ? 0.56 : 0.58) * s, (isRex || isSpino ? -0.88 : -0.82) * s);
    bodyPivot.add(headGroup);

    const skullRings: LoftRing[] = isSpino
      ? [
          { y: 0.03 * s, z: 0.14 * s, rx: 0.15 * s, ry: 0.14 * s, flatBottom: 0.35 },
          { y: 0.06 * s, z: 0.00 * s, rx: 0.21 * s, ry: 0.20 * s, ridgeTop: 0.04, flatBottom: 0.45 },
          { y: 0.05 * s, z: -0.24 * s, rx: 0.16 * s, ry: 0.16 * s, ridgeTop: 0.05, flatBottom: 0.52 },
          { y: 0.03 * s, z: -0.56 * s, rx: 0.12 * s, ry: 0.12 * s, ridgeTop: 0.04, flatBottom: 0.6 },
          { y: 0.02 * s, z: -0.86 * s, rx: 0.105 * s, ry: 0.105 * s, flatBottom: 0.62 },
          { y: 0.01 * s, z: -1.00 * s, rx: 0.075 * s, ry: 0.075 * s, flatBottom: 0.55 },
          { y: 0.00 * s, z: -1.05 * s, rx: 0.02 * s, ry: 0.02 * s },
        ]
      : isRex
      ? [
          { y: 0.04 * s, z: 0.14 * s, rx: 0.16 * s, ry: 0.15 * s, flatBottom: 0.35 },
          { y: 0.06 * s, z: 0.02 * s, rx: 0.28 * s, ry: 0.25 * s, ridgeTop: 0.03, flatBottom: 0.42 },
          { y: 0.07 * s, z: -0.18 * s, rx: 0.25 * s, ry: 0.24 * s, ridgeTop: 0.04, flatBottom: 0.5 },
          { y: 0.05 * s, z: -0.44 * s, rx: 0.20 * s, ry: 0.20 * s, ridgeTop: 0.03, flatBottom: 0.58 },
          { y: 0.03 * s, z: -0.68 * s, rx: 0.16 * s, ry: 0.16 * s, ridgeTop: 0.02, flatBottom: 0.62 },
          { y: 0.01 * s, z: -0.82 * s, rx: 0.10 * s, ry: 0.11 * s, flatBottom: 0.55 },
          { y: 0.00 * s, z: -0.87 * s, rx: 0.02 * s, ry: 0.02 * s },
        ]
      : [
          { y: 0.02 * s, z: 0.14 * s, rx: 0.12 * s, ry: 0.12 * s, flatBottom: 0.35 },
          { y: 0.05 * s, z: 0.00 * s, rx: 0.20 * s, ry: 0.19 * s, ridgeTop: 0.02, flatBottom: 0.45 },
          { y: 0.04 * s, z: -0.22 * s, rx: 0.16 * s, ry: 0.15 * s, ridgeTop: 0.02, flatBottom: 0.55 },
          { y: 0.02 * s, z: -0.50 * s, rx: 0.12 * s, ry: 0.11 * s, ridgeTop: 0.015, flatBottom: 0.62 },
          { y: 0.01 * s, z: -0.72 * s, rx: 0.075 * s, ry: 0.075 * s, flatBottom: 0.6 },
          { y: 0.00 * s, z: -0.78 * s, rx: 0.015 * s, ry: 0.018 * s },
        ];
    const skullGeo = trackGeo(createOrganicLoftGeometry(skullRings, 16, 1.3));
    const skullMesh = makeMesh(skullGeo, skinMat);
    headGroup.add(skullMesh);

    // Sculpted bony brow ridges (prominent keratinous lacrimal crests on T-Rex, sleek brows on Raptor)
    const browPts = isRex
      ? [
          new THREE.Vector3(0, 0, 0.08 * s),
          new THREE.Vector3(0.03 * s, 0.07 * s, -0.06 * s),
          new THREE.Vector3(0.01 * s, 0.03 * s, -0.24 * s),
        ]
      : [
          new THREE.Vector3(0, 0, 0.05 * s),
          new THREE.Vector3(0.015 * s, 0.04 * s, -0.08 * s),
          new THREE.Vector3(0, 0.015 * s, -0.22 * s),
        ];
    const browGeo = trackGeo(
      createCurvedHornGeometry(browPts, isRex ? 0.065 * s : 0.042 * s, 0.015 * s, 8, 7)
    );
    for (const side of [-1, 1]) {
      const brow = makeMesh(browGeo, isRex ? accentMat : darkRidgeMat, false);
      brow.position.set(
        side * (isRex ? 0.19 : 0.13) * s,
        (isRex ? 0.21 : 0.15) * s,
        -0.08 * s
      );
      brow.scale.x = side;
      headGroup.add(brow);
    }

    // Flared nostril indentations near snout tip
    const nostrilGeo = trackGeo(new THREE.SphereGeometry(0.028 * s, 8, 8));
    for (const side of [-1, 1]) {
      const nos = makeMesh(nostrilGeo, nostrilMat, false);
      nos.scale.set(0.6, 0.85, 1.5);
      nos.position.set(
        side * (isRex ? 0.10 : 0.065) * s,
        (isRex ? 0.08 : 0.05) * s,
        (isRex ? -0.68 : -0.61) * s
      );
      headGroup.add(nos);
    }

    // Realistic golden slit-pupil reptilian eyes
    addReptileEyes(
      headGroup,
      (isRex ? 0.23 : 0.165) * s,
      (isRex ? 0.11 : 0.085) * s,
      (isRex ? -0.13 : -0.11) * s,
      (isRex ? 0.064 : 0.052) * s
    );

    // Swept-back feathered crest for Velociraptor, sculpted nasal crest for Spinosaurus
    if (!isRex && !isSpino) {
      const crestGeo = trackGeo(createFeatherPlumeGeometry(0.11 * s, 0.34 * s));
      for (let i = 0; i < 5; i++) {
        const plume = makeMesh(crestGeo, i % 2 === 0 ? accentMat : darkRidgeMat, false);
        plume.position.set(
          (i % 2 === 0 ? 0 : (i === 1 ? -0.04 : 0.04)) * s,
          (0.17 - i * 0.025) * s,
          (0.02 + i * 0.06) * s
        );
        plume.rotation.x = 1.05 + i * 0.08;
        plume.rotation.y = (i % 2 === 0 ? 0 : i === 1 ? -0.22 : 0.22);
        plume.scale.setScalar(1.05 - i * 0.1);
        headGroup.add(plume);
      }
    } else if (isSpino) {
      const nasalCrestGeo = trackGeo(createStegoPlateGeometry(0.24 * s, 0.16 * s, 0.04 * s));
      nasalCrestGeo.rotateY(Math.PI * 0.5);
      const nasalCrest = makeMesh(nasalCrestGeo, accentMat, false);
      nasalCrest.position.set(0, 0.14 * s, -0.34 * s);
      headGroup.add(nasalCrest);
    }

    // Upper palate & serrated ivory fangs
    const upperToothGeo = trackGeo(
      new THREE.ConeGeometry(isRex ? 0.028 * s : 0.018 * s, isRex ? 0.115 * s : 0.075 * s, 6)
    );
    const toothCount = isSpino ? 8 : 6;
    for (let i = 0; i < toothCount; i++) {
      const t = i / (toothCount - 1);
      const tz = (isSpino ? -0.24 - t * 0.72 : isRex ? -0.24 - t * 0.50 : -0.22 - t * 0.44) * s;
      const tx = (isSpino ? 0.135 - t * 0.055 : isRex ? 0.18 - t * 0.08 : 0.115 - t * 0.055) * s;
      const toothScale = 1.0 - Math.abs(t - 0.35) * 0.45;
      for (const side of [-1, 1]) {
        const tooth = makeMesh(upperToothGeo, hornMat, false);
        tooth.position.set(side * tx, -0.065 * s, tz);
        tooth.rotation.x = Math.PI + 0.12;
        tooth.scale.setScalar(toothScale);
        headGroup.add(tooth);
      }
    }

    // Sculpted hinged lower jaw + crimson tongue + lower teeth
    jaw.position.set(0, -0.055 * s, -0.04 * s);
    headGroup.add(jaw);

    const jawRings: LoftRing[] = isSpino
      ? [
          { y: 0.005 * s, z: 0.05 * s, rx: 0.16 * s, ry: 0.085 * s },
          { y: -0.02 * s, z: -0.24 * s, rx: 0.135 * s, ry: 0.075 * s },
          { y: -0.025 * s, z: -0.56 * s, rx: 0.105 * s, ry: 0.062 * s },
          { y: -0.02 * s, z: -0.84 * s, rx: 0.082 * s, ry: 0.05 * s },
          { y: -0.015 * s, z: -0.96 * s, rx: 0.052 * s, ry: 0.036 * s },
          { y: -0.01 * s, z: -0.99 * s, rx: 0.016 * s, ry: 0.016 * s },
        ]
      : isRex
      ? [
          { y: 0.01 * s, z: 0.06 * s, rx: 0.20 * s, ry: 0.11 * s },
          { y: -0.03 * s, z: -0.18 * s, rx: 0.18 * s, ry: 0.10 * s },
          { y: -0.04 * s, z: -0.46 * s, rx: 0.14 * s, ry: 0.085 * s },
          { y: -0.03 * s, z: -0.70 * s, rx: 0.10 * s, ry: 0.065 * s },
          { y: -0.02 * s, z: -0.77 * s, rx: 0.02 * s, ry: 0.02 * s },
        ]
      : [
          { y: 0.00 * s, z: 0.04 * s, rx: 0.13 * s, ry: 0.07 * s },
          { y: -0.02 * s, z: -0.22 * s, rx: 0.11 * s, ry: 0.065 * s },
          { y: -0.02 * s, z: -0.50 * s, rx: 0.08 * s, ry: 0.05 * s },
          { y: -0.015 * s, z: -0.68 * s, rx: 0.05 * s, ry: 0.035 * s },
          { y: -0.01 * s, z: -0.72 * s, rx: 0.014 * s, ry: 0.014 * s },
        ];
    const jawGeo = trackGeo(createOrganicLoftGeometry(jawRings, 12, 1.0));
    const jawMesh = makeMesh(jawGeo, skinMat);
    jaw.add(jawMesh);

    // Sculpted tongue inside open jaw
    const tongueGeo = trackGeo(new THREE.CapsuleGeometry(0.055 * s, 0.34 * s, 4, 8));
    tongueGeo.rotateX(Math.PI * 0.5);
    const tongue = makeMesh(tongueGeo, mouthMat, false);
    tongue.scale.set(1.2, 0.45, isSpino ? 1.35 : 1.0);
    tongue.position.set(0, 0.015 * s, (isSpino ? -0.46 : -0.34) * s);
    jaw.add(tongue);

    // Lower jaw teeth
    const lowerToothCount = isSpino ? 6 : 4;
    for (let i = 0; i < lowerToothCount; i++) {
      const t = i / (lowerToothCount - 1);
      const tz = (isSpino ? -0.26 - t * 0.62 : isRex ? -0.26 - t * 0.38 : -0.24 - t * 0.34) * s;
      const tx = (isSpino ? 0.105 - t * 0.04 : isRex ? 0.14 - t * 0.06 : 0.085 - t * 0.04) * s;
      for (const side of [-1, 1]) {
        const lt = makeMesh(upperToothGeo, hornMat, false);
        lt.position.set(side * tx, 0.02 * s, tz);
        lt.scale.setScalar(0.75);
        jaw.add(lt);
      }
    }

    // 3. Sculpted Forearms with curved claws (tiny 2-claw arms on T-Rex, longer 3-claw arms on Raptor & Spinosaurus)
    const armScale = isRex ? 0.62 : isSpino ? 0.94 : 1.02;
    const upperArmGeo = trackGeo(new THREE.CapsuleGeometry(0.058 * s * armScale, 0.22 * s * armScale, 5, 10));
    const foreArmGeo = trackGeo(new THREE.CapsuleGeometry(0.042 * s * armScale, 0.24 * s * armScale, 5, 10));
    const handClawGeo = trackGeo(
      createCurvedHornGeometry(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, -0.05 * s * armScale, -0.05 * s * armScale),
          new THREE.Vector3(0, -0.12 * s * armScale, -0.04 * s * armScale),
        ],
        0.022 * s * armScale,
        0.004,
        6,
        6
      )
    );
    const armPlumeGeo = !isRex && !isSpino
      ? trackGeo(createFeatherPlumeGeometry(0.08 * s, 0.22 * s))
      : null;

    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(
        side * (isRex ? 0.33 : 0.26) * s,
        (isRex ? -0.02 : -0.06) * s,
        (isRex ? -0.42 : -0.36) * s
      );
      arm.rotation.x = 0.55;
      arm.rotation.z = side * -0.14;

      const uArm = makeMesh(upperArmGeo, skinMat);
      uArm.position.set(0, -0.10 * s * armScale, 0);
      arm.add(uArm);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.22 * s * armScale, 0);
      elbow.rotation.x = -1.15;
      arm.add(elbow);

      const fArm = makeMesh(foreArmGeo, skinMat);
      fArm.position.set(0, -0.12 * s * armScale, 0);
      elbow.add(fArm);

      if (armPlumeGeo) {
        for (let f = 0; f < 3; f++) {
          const ap = makeMesh(armPlumeGeo, accentMat, false);
          ap.position.set(side * 0.03 * s, (-0.06 - f * 0.065) * s, 0.04 * s);
          ap.rotation.x = 1.25;
          ap.rotation.y = side * 0.4;
          elbow.add(ap);
        }
      }

      const clawOffsets = isRex ? [-0.025, 0.025] : [-0.036, 0, 0.036];
      for (const cx of clawOffsets) {
        const cl = makeMesh(handClawGeo, hornMat, false);
        cl.position.set(cx * s * armScale, -0.25 * s * armScale, -0.01);
        elbow.add(cl);
      }

      bodyPivot.add(arm);
    }

    // 4. Muscular Digitigrade Avian/Theropod Hind Legs (single seamless vertical 3D loft from hip -> knee -> ankle -> 3 clawed toes!)
    const hipY = isRex || isSpino ? 1.06 : 0.92;
    const legLoftRings: VerticalLimbRing[] = [
      { y: 0.16 * s, z: 0.02 * s, rx: 0.17 * s, rz: 0.21 * s },
      { y: -0.02 * s, z: -0.02 * s, rx: 0.20 * s, rz: 0.24 * s }, // Powerful muscular hip/thigh
      { y: -0.24 * s, z: -0.11 * s, rx: 0.145 * s, rz: 0.165 * s }, // Forward knee joint
      { y: -0.44 * s, z: -0.02 * s, rx: 0.105 * s, rz: 0.12 * s }, // Muscular calf
      { y: -hipY + 0.30, z: 0.09 * s, rx: 0.075 * s, rz: 0.085 * s }, // Raised avian ankle (hock)
      { y: -hipY + 0.15, z: 0.01 * s, rx: 0.068 * s, rz: 0.072 * s }, // Metatarsal sloping down
      { y: -hipY + 0.045, z: -0.04 * s, rx: 0.082 * s, rz: 0.092 * s }, // Foot knuckle pad
    ];
    const hindLegLoftGeo = trackGeo(createVerticalLimbLoftGeometry(legLoftRings, 14));
    const toeGeo = trackGeo(new THREE.CapsuleGeometry(0.042 * s, 0.16 * s, 4, 8));
    toeGeo.rotateX(Math.PI * 0.5);

    const toeClawGeo = trackGeo(
      createCurvedHornGeometry(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.02 * s, -0.07 * s),
          new THREE.Vector3(0, -0.045 * s, -0.14 * s),
        ],
        0.03 * s,
        0.005,
        7,
        6
      )
    );

    const sickleClawGeo = !isRex && !isSpino
      ? trackGeo(
          createCurvedHornGeometry(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, 0.11 * s, -0.07 * s),
              new THREE.Vector3(0, 0.07 * s, -0.18 * s),
              new THREE.Vector3(0, -0.03 * s, -0.20 * s),
            ],
            0.032 * s,
            0.005,
            10,
            7
          )
        )
      : null;

    const buildHindLeg = (side: number, group: THREE.Group) => {
      group.position.set(side * (isRex ? 0.35 : 0.28) * s, hipY, 0.10 * s);

      const legMesh = makeMesh(hindLegLoftGeo, skinMat);
      group.add(legMesh);

      // Splayed 3-toed dinosaur foot resting flush at y = 0
      const toeAngles = [-0.28, 0, 0.28];
      const toeLens = [0.88, 1.12, 0.88];
      for (let ti = 0; ti < 3; ti++) {
        const toePivot = new THREE.Group();
        toePivot.position.set(0, -hipY + 0.048, -0.05 * s);
        toePivot.rotation.y = toeAngles[ti];

        const tMesh = makeMesh(toeGeo, darkRidgeMat);
        tMesh.position.set(0, 0, -0.11 * s * toeLens[ti]);
        tMesh.scale.set(1, 0.85, toeLens[ti]);
        toePivot.add(tMesh);

        // Iconic raised Velociraptor sickle killer-claw on inner toe!
        const isInnerToe = (side === -1 && ti === 2) || (side === 1 && ti === 0);
        if (sickleClawGeo && isInnerToe) {
          const sickle = makeMesh(sickleClawGeo, hornMat, false);
          sickle.position.set(0, 0.025, -0.17 * s);
          toePivot.add(sickle);
        } else {
          const claw = makeMesh(toeClawGeo, hornMat, false);
          claw.position.set(0, 0.01, -0.20 * s * toeLens[ti]);
          toePivot.add(claw);
        }
        group.add(toePivot);
      }

      root.add(group);
    };
    buildHindLeg(-1, leftLeg);
    buildHindLeg(1, rightLeg);

    // 5. Seamless 2-segment muscular counterbalancing tail (+ Raptor feathered tail fan!)
    tailBase.position.set(0, 0.05 * s, 0.56 * s);
    bodyPivot.add(tailBase);

    const tail1Rings: LoftRing[] = [
      { y: 0.01 * s, z: -0.08 * s, rx: (isRex ? 0.27 : 0.21) * s, ry: (isRex ? 0.28 : 0.22) * s, ridgeTop: 0.02 },
      { y: 0.02 * s, z: 0.34 * s, rx: (isRex ? 0.20 : 0.15) * s, ry: (isRex ? 0.21 : 0.16) * s, ridgeTop: 0.015 },
      { y: 0.03 * s, z: 0.78 * s, rx: (isRex ? 0.14 : 0.105) * s, ry: (isRex ? 0.15 : 0.11) * s },
      { y: 0.03 * s, z: 1.06 * s, rx: (isRex ? 0.105 : 0.08) * s, ry: (isRex ? 0.11 : 0.085) * s },
    ];
    const tail1Geo = trackGeo(createOrganicLoftGeometry(tail1Rings, 12, 1.2));
    tailBase.add(makeMesh(tail1Geo, skinMat));

    tailTip.position.set(0, 0.03 * s, 0.98 * s);
    tailBase.add(tailTip);
    const tail2Rings: LoftRing[] = [
      { y: 0, z: -0.06 * s, rx: (isRex ? 0.105 : 0.08) * s, ry: (isRex ? 0.11 : 0.085) * s },
      { y: 0.02 * s, z: 0.38 * s, rx: (isRex ? 0.07 : 0.05) * s, ry: (isRex ? 0.075 : 0.055) * s },
      { y: 0.04 * s, z: 0.84 * s, rx: (isRex ? 0.035 : 0.026) * s, ry: (isRex ? 0.04 : 0.028) * s },
      { y: 0.05 * s, z: 1.06 * s, rx: 0.008 * s, ry: 0.008 * s },
    ];
    const tail2Geo = trackGeo(createOrganicLoftGeometry(tail2Rings, 10, 1.0));
    tailTip.add(makeMesh(tail2Geo, skinMat));

    if (!isRex && !isSpino) {
      // Iconic feathered Velociraptor tail fan
      const fanGeo = trackGeo(createFeatherPlumeGeometry(0.14 * s, 0.44 * s));
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const fp = makeMesh(fanGeo, i === 1 ? accentMat : darkRidgeMat, false);
          fp.position.set(side * 0.02, 0.04 * s, (0.56 + i * 0.14) * s);
          fp.rotation.x = Math.PI * 0.5;
          fp.rotation.z = side * -(0.36 + i * 0.12);
          fp.scale.setScalar(1.0 - i * 0.14);
          tailTip.add(fp);
        }
      }
    }
  } else {
    // QUADRUPED SPECIES: Triceratops & Stegosaurus
    const isTrike = config.species === 'triceratops';
    bodyPivot.position.set(0, 0.94, 0);

    // 1. Anatomically sculpted quadruped torso (heavy shoulder hump for Trike, high-arched back for Stego!)
    const torsoRings: LoftRing[] = isTrike
      ? [
          { y: 0.02, z: 0.90, rx: 0.22, ry: 0.22, ridgeTop: 0.02 },
          { y: 0.10, z: 0.62, rx: 0.48, ry: 0.46, ridgeTop: 0.04, flatBottom: 0.15 },
          { y: 0.14, z: 0.16, rx: 0.58, ry: 0.54, ridgeTop: 0.05, flatBottom: 0.18 },
          { y: 0.16, z: -0.34, rx: 0.56, ry: 0.54, ridgeTop: 0.06, flatBottom: 0.16 },
          { y: 0.10, z: -0.74, rx: 0.42, ry: 0.42, ridgeTop: 0.03 },
          { y: 0.08, z: -0.94, rx: 0.26, ry: 0.28 },
        ]
      : [
          { y: 0.04, z: 0.90, rx: 0.20, ry: 0.22, ridgeTop: 0.04 },
          { y: 0.22, z: 0.56, rx: 0.48, ry: 0.54, ridgeTop: 0.08, flatBottom: 0.15 },
          { y: 0.28, z: 0.16, rx: 0.54, ry: 0.62, ridgeTop: 0.09, flatBottom: 0.16 },
          { y: 0.14, z: -0.30, rx: 0.45, ry: 0.48, ridgeTop: 0.07, flatBottom: 0.15 },
          { y: 0.02, z: -0.68, rx: 0.26, ry: 0.28, ridgeTop: 0.04 },
          { y: -0.02, z: -0.96, rx: 0.17, ry: 0.19, ridgeTop: 0.02 },
          { y: -0.04, z: -1.12, rx: 0.11, ry: 0.12 },
        ];

    const torsoGeo = trackGeo(createOrganicLoftGeometry(torsoRings, 18, 2.2));
    bodyPivot.add(makeMesh(torsoGeo, skinMat));

    headGroup.position.set(0, isTrike ? 0.10 : -0.04, isTrike ? -0.94 : -1.12);
    bodyPivot.add(headGroup);

    if (isTrike) {
      // Concave scalloped bony frill + rim studs
      const frillGeo = trackGeo(createTriceratopsFrillGeometry());
      const frill = makeMesh(frillGeo, skinMat);
      frill.position.set(0, 0.36, 0.14);
      frill.rotation.x = -0.44;
      headGroup.add(frill);

      // Inner accent crest arc on frill face
      const innerFrill = makeMesh(frillGeo, accentMat, false);
      innerFrill.scale.set(0.82, 0.80, 0.6);
      innerFrill.position.set(0, 0.37, 0.105);
      innerFrill.rotation.x = -0.44;
      headGroup.add(innerFrill);

      // 11 triangular epoccipital bone spikes ringing the frill perimeter
      const studGeo = trackGeo(new THREE.ConeGeometry(0.062, 0.16, 6));
      for (let i = -5; i <= 5; i++) {
        const ang = (i / 5.2) * 1.28;
        const stud = makeMesh(studGeo, hornMat, false);
        const fx = Math.sin(ang) * 0.64;
        const fy = 0.26 + Math.cos(ang) * 0.56;
        const fz = 0.22 - (fx * fx) * 0.22 - Math.cos(ang) * 0.18;
        stud.position.set(fx, fy, fz);
        stud.rotation.z = -ang;
        stud.rotation.x = -0.35;
        headGroup.add(stud);
      }

      // Sculpted broad ceratopsian skull tapering into hooked beak
      const trikeSkullRings: LoftRing[] = [
        { y: 0.04, z: 0.12, rx: 0.32, ry: 0.28 },
        { y: 0.08, z: -0.14, rx: 0.34, ry: 0.30, ridgeTop: 0.04, flatBottom: 0.35 },
        { y: 0.04, z: -0.44, rx: 0.24, ry: 0.23, ridgeTop: 0.04, flatBottom: 0.45 },
        { y: -0.03, z: -0.68, rx: 0.15, ry: 0.16, ridgeTop: 0.02, flatBottom: 0.5 },
        { y: -0.12, z: -0.82, rx: 0.06, ry: 0.08 },
        { y: -0.16, z: -0.86, rx: 0.015, ry: 0.018 },
      ];
      const trikeSkullGeo = trackGeo(createOrganicLoftGeometry(trikeSkullRings, 16, 1.3));
      headGroup.add(makeMesh(trikeSkullGeo, skinMat));

      // Hooked keratin parrot beak tip
      const beakGeo = trackGeo(
        createCurvedHornGeometry(
          [
            new THREE.Vector3(0, -0.02, -0.62),
            new THREE.Vector3(0, -0.07, -0.78),
            new THREE.Vector3(0, -0.18, -0.88),
          ],
          0.11,
          0.015,
          8,
          8
        )
      );
      headGroup.add(makeMesh(beakGeo, hornMat));

      // Hinged lower jaw beak
      jaw.position.set(0, -0.12, -0.18);
      headGroup.add(jaw);
      const trikeJawGeo = trackGeo(
        createOrganicLoftGeometry(
          [
            { y: 0, z: 0, rx: 0.20, ry: 0.10 },
            { y: -0.03, z: -0.34, rx: 0.14, ry: 0.08 },
            { y: -0.03, z: -0.58, rx: 0.06, ry: 0.05 },
          ],
          10,
          0.8
        )
      );
      jaw.add(makeMesh(trikeJawGeo, bellyMat));

      // 2 iconic gracefully curved brow horns!
      for (const side of [-1, 1]) {
        const browHornGeo = trackGeo(
          createCurvedHornGeometry(
            [
              new THREE.Vector3(side * 0.22, 0.24, -0.14),
              new THREE.Vector3(side * 0.27, 0.33, -0.44),
              new THREE.Vector3(side * 0.24, 0.39, -0.78),
              new THREE.Vector3(side * 0.19, 0.48, -1.04),
            ],
            0.088,
            0.008,
            12,
            9
          )
        );
        headGroup.add(makeMesh(browHornGeo, hornMat));
      }

      // Curved nasal horn
      const noseHornGeo = trackGeo(
        createCurvedHornGeometry(
          [
            new THREE.Vector3(0, 0.12, -0.52),
            new THREE.Vector3(0, 0.25, -0.62),
            new THREE.Vector3(0, 0.38, -0.67),
          ],
          0.072,
          0.008,
          8,
          8
        )
      );
      headGroup.add(makeMesh(noseHornGeo, hornMat));

      // Nostrils + warm herbivore eyes
      const nosGeo = trackGeo(new THREE.SphereGeometry(0.036, 8, 8));
      for (const side of [-1, 1]) {
        const n = makeMesh(nosGeo, nostrilMat, false);
        n.position.set(side * 0.15, 0.03, -0.60);
        headGroup.add(n);
      }
      addReptileEyes(headGroup, 0.30, 0.12, -0.18, 0.062);
    } else {
      // Stegosaurus: slender sculpted beaked head + iconic staggered kite-shaped dorsal plates!
      const stegoSkullRings: LoftRing[] = [
        { y: 0.02, z: 0.08, rx: 0.14, ry: 0.13 },
        { y: 0.03, z: -0.10, rx: 0.15, ry: 0.14, flatBottom: 0.4 },
        { y: 0.00, z: -0.32, rx: 0.10, ry: 0.10, flatBottom: 0.5 },
        { y: -0.04, z: -0.46, rx: 0.055, ry: 0.065 },
        { y: -0.07, z: -0.51, rx: 0.015, ry: 0.018 },
      ];
      headGroup.add(makeMesh(trackGeo(createOrganicLoftGeometry(stegoSkullRings, 12, 1.0)), skinMat));

      jaw.position.set(0, -0.05, -0.06);
      headGroup.add(jaw);
      const sJawGeo = trackGeo(
        createOrganicLoftGeometry(
          [
            { y: 0, z: 0, rx: 0.10, ry: 0.05 },
            { y: -0.01, z: -0.34, rx: 0.05, ry: 0.04 },
          ],
          8,
          0.6
        )
      );
      jaw.add(makeMesh(sJawGeo, bellyMat));
      addReptileEyes(headGroup, 0.135, 0.05, -0.15, 0.044);

      // 2 staggered rows of sculpted kite-shaped bony dorsal plates from neck to tail!
      const plateGeo = trackGeo(createStegoPlateGeometry(0.42, 0.68, 0.055));
      const plateConfigs = [
        { z: -0.82, y: 0.16, scale: 0.44 },
        { z: -0.52, y: 0.32, scale: 0.68 },
        { z: -0.18, y: 0.58, scale: 0.96 },
        { z: 0.18, y: 0.72, scale: 1.15 },
        { z: 0.52, y: 0.60, scale: 0.94 },
        { z: 0.82, y: 0.34, scale: 0.66 },
      ];
      for (let i = 0; i < plateConfigs.length; i++) {
        const pc = plateConfigs[i];
        for (const side of [-1, 1]) {
          const plate = makeMesh(plateGeo, accentMat);
          plate.scale.set(pc.scale, pc.scale, pc.scale);
          plate.position.set(
            side * 0.13,
            pc.y,
            pc.z + (side === 1 ? 0.14 : 0)
          );
          plate.rotation.y = Math.PI * 0.5;
          plate.rotation.z = side * -0.14;
          bodyPivot.add(plate);
        }
      }
    }

    // 2. Sculpted Round 3D Muscular Quadruped Legs with subtle elbow/knee bend and ringed keratin hoof-claws
    frontLeftLeg = new THREE.Group();
    frontRightLeg = new THREE.Group();

    const buildQuadLeg = (
      group: THREE.Group,
      x: number,
      z: number,
      hipHeight: number,
      isFront: boolean
    ) => {
      group.position.set(x, hipHeight, z);
      const limbGeo = trackGeo(
        createVerticalLimbLoftGeometry(
          [
            { y: 0.16, z: 0, rx: 0.20, rz: 0.24 },
            { y: -0.06, z: isFront ? 0.02 : -0.03, rx: 0.21, rz: 0.23 },
            { y: -hipHeight * 0.44, z: isFront ? 0.05 : -0.04, rx: 0.16, rz: 0.17 },
            { y: -hipHeight * 0.72, z: isFront ? 0.01 : 0.01, rx: 0.145, rz: 0.15 },
            { y: -hipHeight + 0.10, z: -0.01, rx: 0.155, rz: 0.16 },
          ],
          14
        )
      );
      group.add(makeMesh(limbGeo, skinMat));

      // Broad elephantine foot pad resting cleanly at y = 0
      const footPadGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.185, 0.14, 14));
      const pad = makeMesh(footPadGeo, darkRidgeMat);
      pad.position.set(0, -hipHeight + 0.07, -0.02);
      group.add(pad);

      // 3 blunt keratin hoof-toes around front edge
      const hoofToeGeo = trackGeo(new THREE.SphereGeometry(0.055, 8, 8));
      for (const a of [-0.46, 0, 0.46]) {
        const ht = makeMesh(hoofToeGeo, hornMat, false);
        ht.scale.set(1.0, 0.78, 1.35);
        ht.position.set(Math.sin(a) * 0.155, -hipHeight + 0.048, -0.02 - Math.cos(a) * 0.155);
        group.add(ht);
      }
      root.add(group);
    };

    const frontHipY = isTrike ? 0.86 : 0.76;
    const rearHipY = isTrike ? 0.90 : 1.02;
    buildQuadLeg(frontLeftLeg, -0.44, -0.46, frontHipY, true);
    buildQuadLeg(frontRightLeg, 0.44, -0.46, frontHipY, true);
    buildQuadLeg(leftLeg, -0.46, 0.48, rearHipY, false);
    buildQuadLeg(rightLeg, 0.46, 0.48, rearHipY, false);

    // 3. Seamless Muscular Tail (+ Curved Thagomizer Spikes for Stegosaurus!)
    tailBase.position.set(0, isTrike ? 0.06 : 0.14, 0.82);
    bodyPivot.add(tailBase);

    const qTail1Rings: LoftRing[] = [
      { y: 0.02, z: -0.08, rx: 0.28, ry: 0.28 },
      { y: -0.02, z: 0.34, rx: 0.21, ry: 0.21 },
      { y: -0.06, z: 0.78, rx: 0.14, ry: 0.14 },
      { y: -0.08, z: 0.96, rx: 0.11, ry: 0.11 },
    ];
    tailBase.add(makeMesh(trackGeo(createOrganicLoftGeometry(qTail1Rings, 12, 1.1)), skinMat));

    tailTip.position.set(0, -0.08, 0.90);
    tailBase.add(tailTip);
    const qTail2Rings: LoftRing[] = [
      { y: 0, z: -0.04, rx: 0.11, ry: 0.11 },
      { y: -0.02, z: 0.36, rx: 0.075, ry: 0.075 },
      { y: 0.0, z: 0.76, rx: 0.035, ry: 0.035 },
      { y: 0.01, z: 0.92, rx: 0.008, ry: 0.008 },
    ];
    tailTip.add(makeMesh(trackGeo(createOrganicLoftGeometry(qTail2Rings, 10, 0.9)), skinMat));

    if (!isTrike) {
      // 4 iconic long curved ivory Thagomizer tail spikes!
      for (let i = 0; i < 2; i++) {
        for (const side of [-1, 1]) {
          const thagGeo = trackGeo(
            createCurvedHornGeometry(
              [
                new THREE.Vector3(side * 0.06, 0.02, 0.30 + i * 0.26),
                new THREE.Vector3(side * 0.28, 0.10, 0.40 + i * 0.28),
                new THREE.Vector3(side * 0.48, 0.16, 0.52 + i * 0.30),
              ],
              0.048,
              0.006,
              10,
              7
            )
          );
          tailTip.add(makeMesh(thagGeo, hornMat));
        }
      }
    }
  }

  // Realistic layered prehistoric feathered wings when Salto Piumato ability is equipped!
  let leftWing: THREE.Group | undefined;
  let rightWing: THREE.Group | undefined;
  if (config.abilityId === 'doubleJump') {
    const featherGeo = trackGeo(createFeatherPlumeGeometry(0.18, 0.76));
    const wingPrimaryMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.28,
        roughness: 0.42,
        metalness: 0.08,
      })
    );
    const wingCovertMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        emissive: '#38bdf8',
        emissiveIntensity: 0.34,
        roughness: 0.36,
        metalness: 0.08,
      })
    );
    leftWing = new THREE.Group();
    rightWing = new THREE.Group();
    const shoulderX = isQuadruped ? 0.44 : 0.30;
    leftWing.position.set(-shoulderX, 0.18, -0.06);
    rightWing.position.set(shoulderX, 0.18, -0.06);

    const buildFeatheredWing = (group: THREE.Group, side: number) => {
      // 5 overlapping curved primary & secondary feathers anchored seamlessly into the shoulder
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        const plume = makeMesh(
          featherGeo,
          i < 2 ? wingCovertMat : wingPrimaryMat,
          false
        );
        plume.scale.set(0.92 - t * 0.15, 1.02 - t * 0.3, 1);
        plume.position.set(
          side * (0.04 + (1 - t) * 0.14),
          0.08 - t * 0.08,
          0.0 + t * 0.24
        );
        plume.rotation.z = side * -(Math.PI * 0.44 + t * 0.15);
        plume.rotation.x = 0.56 + t * 0.24;
        plume.rotation.y = side * -(0.2 + t * 0.12);
        group.add(plume);
      }
    };
    buildFeatheredWing(leftWing, -1);
    buildFeatheredWing(rightWing, 1);
    bodyPivot.add(leftWing, rightWing);
  }

  // Amber Shield protective dome (visible when shield ability active)
  const shieldGeo = trackGeo(new THREE.IcosahedronGeometry(1.62, 1));
  const shieldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.32,
      roughness: 0.15,
      metalness: 0.1,
      depthWrite: false,
      wireframe: false,
    })
  );
  const shieldDome = new THREE.Mesh(shieldGeo, shieldMat);
  shieldDome.position.set(0, 1.05, 0);
  shieldDome.visible = false;
  shieldDome.renderOrder = 6;
  root.add(shieldDome);

  // Armored Charge forward cone aura
  const chargeGeo = trackGeo(new THREE.ConeGeometry(1.15, 2.6, 12, 1, true));
  chargeGeo.rotateX(-Math.PI * 0.5);
  const chargeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: abilityMeta.accentHex,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const chargeAura = new THREE.Mesh(chargeGeo, chargeMat);
  chargeAura.position.set(0, 1.0, -0.78);
  chargeAura.visible = false;
  chargeAura.renderOrder = 6;
  root.add(chargeAura);

  // Seismic Roar expanding ground shockwave ring
  const roarGeo = trackGeo(new THREE.RingGeometry(0.8, 1.35, 28));
  roarGeo.rotateX(-Math.PI * 0.5);
  const roarMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const roarRing = new THREE.Mesh(roarGeo, roarMat);
  roarRing.position.set(0, 0.12, 0);
  roarRing.visible = false;
  roarRing.renderOrder = 7;
  root.add(roarRing);

  return {
    root,
    bodyPivot,
    headGroup,
    jaw,
    leftLeg,
    rightLeg,
    frontLeftLeg,
    frontRightLeg,
    tailBase,
    tailTip,
    leftWing,
    rightWing,
    shieldDome,
    chargeAura,
    roarRing,
    hitFlashMaterials: [skinMat, darkRidgeMat, bellyMat, accentMat],
    dispose: () => {
      scaleMap.dispose();
      scaleNormal.dispose();
      scaleRough.dispose();
      hornMap.dispose();
      hornBump.dispose();
      eyeTex.dispose();
      disposablesGeo.forEach((g) => g.dispose());
      disposablesMat.forEach((m) => m.dispose());
    },
  };
}
