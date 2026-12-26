import * as THREE from 'three';
import type { DefenseSystemId, ThreatTypeId } from './types';

export interface DefenseModelRig {
  root: THREE.Group;
  yawPivot: THREE.Object3D;
  pitchPivot: THREE.Object3D | null;
  muzzleOffset: THREE.Vector3;
  tierRings: THREE.Mesh[];
  statusLight: THREE.MeshBasicMaterial;
  recoilGroup: THREE.Object3D | null;
}

export interface ThreatModelRig {
  root: THREE.Group;
  glowSprite: THREE.Sprite | null;
  propSpin: THREE.Object3D | null;
}

export interface StructureModelRig {
  root: THREE.Group;
  damageOverlays: THREE.Mesh[];
  rotatingPart: THREE.Object3D | null;
  baseColorMats: { mat: THREE.MeshStandardMaterial; origColor: number }[];
}

function makeMat(
  color: number,
  roughness = 0.65,
  metalness = 0.2,
  emissive = 0x000000,
  emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function addShadow(mesh: THREE.Mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/**
 * Builds the protected airbase structures with composite multi-part PBR silhouettes.
 */
export function buildBaseStructureModel(
  id: string,
  expansionKind?: 'ammo' | 'relay' | 'fuel_aux' | 'command_aux',
): StructureModelRig {
  const root = new THREE.Group();
  const baseColorMats: { mat: THREE.MeshStandardMaterial; origColor: number }[] = [];
  const damageOverlays: THREE.Mesh[] = [];
  let rotatingPart: THREE.Object3D | null = null;

  const track = (mat: THREE.MeshStandardMaterial, col: number) => {
    baseColorMats.push({ mat, origColor: col });
    return mat;
  };

  if (id === 'hq') {
    // Reinforced Command Bunker + Air Traffic Control Tower
    const baseMat = track(makeMat(0x5d666e, 0.86, 0.12), 0x5d666e);
    const bunker = addShadow(new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.2, 7.6), baseMat));
    bunker.position.y = 1.1;
    root.add(bunker);

    // Beveled concrete parapet roof
    const roofMat = track(makeMat(0x737d85, 0.82, 0.08), 0x737d85);
    const roof = addShadow(new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.55, 6.4), roofMat));
    roof.position.y = 2.45;
    root.add(roof);

    // Blast entrance hood
    const door = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 1.6), makeMat(0x3a434c, 0.55, 0.4)));
    door.position.set(0, 0.75, 4.3);
    root.add(door);

    // Tall control tower column (gives strong landmark height)
    const towerMat = track(makeMat(0xcfd6db, 0.62, 0.18), 0xcfd6db);
    const towerCol = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.5, 7.2, 8), towerMat));
    towerCol.position.set(2.3, 5.8, -1.2);
    root.add(towerCol);

    // Observation cab
    const cabBase = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.35, 1.65, 1.1, 8), baseMat));
    cabBase.position.set(2.3, 9.2, -1.2);
    root.add(cabBase);

    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(2.25, 2.15, 1.35, 8),
      makeMat(0x1f3d4f, 0.14, 0.82, 0x38bdf8, 0.25),
    );
    glass.position.set(2.3, 10.35, -1.2);
    root.add(glass);

    const cabRoof = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.4, 0.45, 8), makeMat(0x3d474f, 0.5, 0.45)));
    cabRoof.position.set(2.3, 11.2, -1.2);
    root.add(cabRoof);

    // Roof warning beacon + small rotating ATC radar
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    beacon.position.set(2.3, 12.15, -1.2);
    root.add(beacon);

    const dishPivot = new THREE.Group();
    dishPivot.position.set(2.3, 11.65, -1.2);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.36, 0.22), makeMat(0xe2e8f0, 0.35, 0.72));
    dishPivot.add(bar);
    root.add(dishPivot);
    rotatingPart = dishPivot;

    // Helipad ring adjacent to HQ
    const hPad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.5, 2.5, 0.12, 16),
      makeMat(0x3f474e, 0.9, 0.05),
    );
    hPad.position.set(-2.6, 2.75, 0);
    root.add(hPad);
    const hRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.1, 20),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }),
    );
    hRing.rotation.x = -Math.PI / 2;
    hRing.position.set(-2.6, 2.83, 0);
    root.add(hRing);
  } else if (id === 'hangar_n' || id === 'hangar_s') {
    // Hardened Arched Aircraft Hangar + Parked Delta-Wing Fighter Jet
    const archMat = track(makeMat(0x697477, 0.78, 0.25), 0x697477);
    const arch = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 8.6, 14, 1, false, 0, Math.PI), archMat),
    );
    arch.rotation.z = Math.PI / 2;
    arch.rotation.y = Math.PI / 2;
    arch.position.set(0, 0, -0.5);
    root.add(arch);

    // Structural concrete buttress ribs
    const ribMat = makeMat(0x4b5358, 0.85, 0.1);
    for (let i = -3.4; i <= 3.4; i += 2.25) {
      const rib = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(4.32, 4.32, 0.45, 14, 1, false, 0, Math.PI), ribMat));
      rib.rotation.z = Math.PI / 2;
      rib.rotation.y = Math.PI / 2;
      rib.position.set(0, 0, i - 0.5);
      root.add(rib);
    }

    // Dark recessed hangar door bay
    const door = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.0, 0.4), makeMat(0x1f262c, 0.7, 0.35));
    door.position.set(0, 1.5, 3.8);
    root.add(door);

    // Hazard stripe apron bar
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 0.7), makeMat(0xeab308, 0.75, 0.05));
    stripe.position.set(0, 0.06, 4.4);
    root.add(stripe);

    // Parked Fighter Jet emerging on apron
    const jet = buildFighterJet();
    jet.position.set(id === 'hangar_n' ? 1.0 : -1.0, 0.55, 5.2);
    jet.rotation.y = id === 'hangar_n' ? 0.14 : -0.14;
    root.add(jet);
  } else if (id === 'fuel') {
    // Twin Aviation Fuel Storage Tanks inside concrete containment berm
    const berm = addShadow(new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.8, 6.8), makeMat(0x6e716a, 0.92, 0.04)));
    berm.position.y = 0.4;
    root.add(berm);

    const tankMat = track(makeMat(0xd4dae0, 0.42, 0.48), 0xd4dae0);
    for (const xOff of [-2.2, 2.2]) {
      const tank = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 3.4, 18), tankMat));
      tank.position.set(xOff, 2.1, 0);
      root.add(tank);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.94, 1.94, 0.45, 18), makeMat(0xd97706, 0.55, 0.1));
      band.position.set(xOff, 2.6, 0);
      root.add(band);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.92, 0.45, 18), makeMat(0x9aa4ae, 0.45, 0.55));
      cap.position.set(xOff, 4.02, 0);
      root.add(cap);
    }
    // Connecting manifold pipe
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 4.4, 8), makeMat(0x4a5560, 0.4, 0.72));
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 1.35, 1.6);
    root.add(pipe);
  } else if (expansionKind === 'ammo') {
    // Hardened Earth-Covered Munitions Bunker (Tier 2 Expansion)
    const bunkerMat = track(makeMat(0x5c5b52, 0.9, 0.08), 0x5c5b52);
    const steelMat = makeMat(0x3a434a, 0.52, 0.45);
    const warnMat = makeMat(0xd97706, 0.55, 0.12);

    const earth = addShadow(new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.5, 6.8), bunkerMat));
    earth.position.y = 1.25;
    root.add(earth);

    const vault = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 6.2, 12, 1, false, 0, Math.PI), steelMat));
    vault.rotation.z = Math.PI / 2;
    vault.rotation.y = Math.PI / 2;
    vault.position.set(0, 1.35, -0.2);
    root.add(vault);

    const door = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.0, 0.55), steelMat));
    door.position.set(0, 1.0, 3.5);
    root.add(door);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 0.62), warnMat);
    stripe.position.set(0, 2.15, 3.52);
    root.add(stripe);

    for (const xOff of [-2.8, 2.8]) {
      const crate = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.4), makeMat(0x55624a, 0.85, 0.08)));
      crate.position.set(xOff, 0.45, 4.1);
      root.add(crate);
    }
  } else if (expansionKind === 'relay') {
    // North Early-Warning Radar & Telemetry Relay (Tier 2 Expansion)
    const baseMat = track(makeMat(0x535e66, 0.78, 0.2), 0x535e66);
    const pad = addShadow(new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.9, 6.4), baseMat));
    pad.position.y = 0.95;
    root.add(pad);

    const tower = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.15, 5.4, 6), makeMat(0x88949e, 0.38, 0.62)));
    tower.position.set(0, 4.4, 0);
    root.add(tower);

    const dishPivot = new THREE.Group();
    dishPivot.position.set(0, 7.2, 0);
    const reflector = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.75, 0.36), makeMat(0xe2e8f0, 0.36, 0.45)));
    dishPivot.add(reflector);
    const glowBar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 0.42), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    glowBar.position.y = 0.72;
    dishPivot.add(glowBar);
    root.add(dishPivot);
    rotatingPart = dishPivot;

    const dome = addShadow(new THREE.Mesh(new THREE.SphereGeometry(1.25, 14, 10), makeMat(0xdbe2e8, 0.35, 0.16)));
    dome.position.set(2.5, 2.55, 1.8);
    root.add(dome);
  } else if (expansionKind === 'fuel_aux') {
    // Reserve Aviation Fuel Tank Farm (Tier 3 Expansion)
    const berm = addShadow(new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.75, 7.0), makeMat(0x6c6e66, 0.94, 0.04)));
    berm.position.y = 0.375;
    root.add(berm);

    const tankMat = track(makeMat(0xcbd5df, 0.44, 0.46), 0xcbd5df);
    for (const [ox, oz] of [[-2.4, -1.4], [2.4, -1.4], [0, 1.6]]) {
      const tank = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 3.0, 16), tankMat));
      tank.position.set(ox, 1.85, oz);
      root.add(tank);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.68, 0.38, 16), makeMat(0xef4444, 0.5, 0.12));
      band.position.set(ox, 2.25, oz);
      root.add(band);
    }
  } else if (expansionKind === 'command_aux') {
    // Forward Tactical Annex & Comms Bunker (Tier 3 Expansion)
    const hullMat = track(makeMat(0x4b5762, 0.74, 0.24), 0x4b5762);
    const main = addShadow(new THREE.Mesh(new THREE.BoxGeometry(9.0, 2.8, 6.8), hullMat));
    main.position.y = 1.4;
    root.add(main);

    const upper = addShadow(new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 4.4), track(makeMat(0x65727d, 0.68, 0.2), 0x65727d)));
    upper.position.set(-0.6, 3.9, -0.3);
    root.add(upper);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.75, 0.2),
      makeMat(0x1f3646, 0.14, 0.85, 0x38bdf8, 0.35),
    );
    visor.position.set(-0.6, 4.15, 1.92);
    root.add(visor);

    const mastPivot = new THREE.Group();
    mastPivot.position.set(2.8, 5.2, -1.2);
    const mast = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 4.4, 8), makeMat(0x9aa4ae, 0.4, 0.7)));
    mast.position.y = -1.2;
    mastPivot.add(mast);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.26, 0.26), makeMat(0xf59e0b, 0.4, 0.3));
    bar.position.y = 1.05;
    mastPivot.add(bar);
    root.add(mastPivot);
    rotatingPart = mastPivot;
  } else {
    // Power Substation & Radar Comms Ops
    const slab = addShadow(new THREE.Mesh(new THREE.BoxGeometry(8.0, 2.6, 6.2), track(makeMat(0x5b646b, 0.8, 0.18), 0x5b646b)));
    slab.position.y = 1.3;
    root.add(slab);

    const unitMat = makeMat(0x3f4c54, 0.5, 0.58);
    for (let i = -2.2; i <= 2.2; i += 2.2) {
      const xfmr = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.8, 2.2), unitMat));
      xfmr.position.set(i, 3.2, -0.8);
      root.add(xfmr);
    }

    // Comms satellite dome
    const radome = addShadow(new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 12), makeMat(0xe5eaee, 0.36, 0.18)));
    radome.position.set(1.8, 3.6, 1.5);
    root.add(radome);

    // Tall comms mast
    const mast = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 6.2, 8), makeMat(0x9aa3ad, 0.4, 0.72)));
    mast.position.set(-2.4, 5.4, 1.6);
    root.add(mast);

    const dishPivot = new THREE.Group();
    dishPivot.position.set(-2.4, 8.2, 1.6);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.2), makeMat(0xf59e0b, 0.5, 0.3));
    dishPivot.add(arm);
    root.add(dishPivot);
    rotatingPart = dishPivot;
  }

  return { root, damageOverlays, rotatingPart, baseColorMats };
}

function buildFighterJet(): THREE.Group {
  const jet = new THREE.Group();
  const hullMat = makeMat(0x64707c, 0.48, 0.55);
  const canopyMat = makeMat(0x1f3644, 0.12, 0.9, 0x38bdf8, 0.15);
  const darkMat = makeMat(0x283038, 0.55, 0.5);

  const fuselage = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.6, 6), hullMat));
  fuselage.rotation.x = Math.PI / 2;
  fuselage.scale.set(1.0, 1.0, 0.55);
  jet.add(fuselage);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 1.4);
  wingShape.lineTo(2.4, -1.2);
  wingShape.lineTo(2.2, -1.7);
  wingShape.lineTo(0, -1.1);
  wingShape.lineTo(-2.2, -1.7);
  wingShape.lineTo(-2.4, -1.2);
  wingShape.closePath();

  const wings = addShadow(
    new THREE.Mesh(
      new THREE.ExtrudeGeometry(wingShape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }),
      hullMat,
    ),
  );
  wings.rotation.x = Math.PI / 2;
  wings.position.set(0, 0.04, -0.35);
  jet.add(wings);

  const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.9, 4, 8), canopyMat);
  canopy.rotation.x = Math.PI / 2;
  canopy.position.set(0, 0.34, 0.65);
  jet.add(canopy);

  for (const s of [-0.45, 0.45]) {
    const fin = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.9), darkMat));
    fin.position.set(s, 0.48, -1.45);
    fin.rotation.z = s > 0 ? -0.32 : 0.32;
    jet.add(fin);
  }
  return jet;
}

/**
 * Builds articulated 3D defense battery models (4-10 parts each) with yaw/pitch pivots.
 */
export function buildDefenseModel(type: DefenseSystemId): DefenseModelRig {
  const root = new THREE.Group();
  const yawPivot = new THREE.Group();
  let pitchPivot: THREE.Object3D | null = null;
  let recoilGroup: THREE.Object3D | null = null;
  const muzzleOffset = new THREE.Vector3(0, 2.5, 0);

  // Shared armored octagonal pedestal base
  const pedMat = makeMat(0x414a51, 0.72, 0.38);
  const ped = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.45, 0.95, 8), pedMat));
  ped.position.y = 0.475;
  root.add(ped);

  // Tier upgrade rings around pedestal (shown progressively for Mk II / Mk III)
  const tierRings: THREE.Mesh[] = [];
  for (let t = 0; t < 2; t++) {
    const rMesh = new THREE.Mesh(
      new THREE.TorusGeometry(2.38, 0.14, 8, 24),
      new THREE.MeshStandardMaterial({
        color: t === 0 ? 0xf59e0b : 0x38bdf8,
        emissive: t === 0 ? 0xd97706 : 0x0284c7,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.75,
      }),
    );
    rMesh.rotation.x = Math.PI / 2;
    rMesh.position.y = 0.38 + t * 0.42;
    rMesh.visible = false;
    root.add(rMesh);
    tierRings.push(rMesh);
  }

  // Subtle status beacon on corner of base
  const statusLight = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.45), statusLight);
  beacon.position.set(1.65, 1.02, 1.35);
  root.add(beacon);

  yawPivot.position.y = 0.95;
  root.add(yawPivot);

  if (type === 'vigil_radar') {
    const bodyMat = makeMat(0x4f5f54, 0.65, 0.28);
    const steelMat = makeMat(0x88949e, 0.32, 0.78);
    const arrayFaceMat = makeMat(0x1f3d36, 0.35, 0.45, 0x10b981, 0.4);

    // Armored mobile generator trailer cab
    const cab = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.25, 2.2), bodyMat));
    cab.position.y = 0.625;
    yawPivot.add(cab);

    // Hydraulic mast
    const mast = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 3.0, 8), steelMat));
    mast.position.set(0, 2.5, 0);
    yawPivot.add(mast);

    // Slanted phased-array planar radar panel (AN/TPY-2 style)
    const panelBack = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 0.55), bodyMat));
    panelBack.position.set(0, 4.15, 0.25);
    panelBack.rotation.x = -0.35;
    yawPivot.add(panelBack);

    const panelFace = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.2, 0.14), arrayFaceMat);
    panelFace.position.set(0, 4.25, 0.56);
    panelFace.rotation.x = -0.35;
    yawPivot.add(panelFace);

    // Subtle green emitter bar strip at top of radar
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.22, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x34d399 }),
    );
    strip.position.set(0, 5.28, 0.18);
    strip.rotation.x = -0.35;
    yawPivot.add(strip);
    muzzleOffset.set(0, 4.5, 0);
  } else if (type === 'phalanx_ciws') {
    const domeMat = makeMat(0xe2e8f0, 0.35, 0.22);
    const gunMat = makeMat(0x2d353c, 0.32, 0.85);
    const mountMat = makeMat(0x69747c, 0.5, 0.58);

    const baseCol = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.4, 1.1, 10), mountMat));
    baseCol.position.y = 0.55;
    yawPivot.add(baseCol);

    // Iconic white tracking radome
    const radome = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 1.35, 8, 14), domeMat));
    radome.position.set(0, 2.35, -0.35);
    yawPivot.add(radome);

    // Ammo drum
    const drum = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.9, 10), gunMat));
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, 1.45, 0.35);
    yawPivot.add(drum);

    const pPivot = new THREE.Group();
    pPivot.position.set(0, 1.75, 0.45);
    yawPivot.add(pPivot);
    pitchPivot = pPivot;

    const barrelGroup = new THREE.Group();
    pPivot.add(barrelGroup);
    recoilGroup = barrelGroup;

    // Multi-barrel rotary Gatling silhouette
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const b = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.65, 6), gunMat));
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 1.3);
      barrelGroup.add(b);
    }
    const clampRing = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 8), mountMat);
    clampRing.rotation.x = Math.PI / 2;
    clampRing.position.set(0, 0, 2.2);
    barrelGroup.add(clampRing);

    muzzleOffset.set(0, 2.75, 2.7);
  } else if (type === 'talon_sam') {
    const oliveMat = makeMat(0x4c5d49, 0.66, 0.26);
    const steelMat = makeMat(0x94a3b8, 0.3, 0.78);
    const tipMat = makeMat(0x38bdf8, 0.3, 0.3, 0x0284c7, 0.35);

    const frame = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 2.4), oliveMat));
    frame.position.y = 0.5;
    yawPivot.add(frame);

    const pPivot = new THREE.Group();
    pPivot.position.set(0, 1.35, 0);
    pPivot.rotation.x = -0.45;
    yawPivot.add(pPivot);
    pitchPivot = pPivot;

    // 4-cell NASAMS canister box launcher
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const box = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 3.6), oliveMat));
        box.position.set(c === 0 ? -0.68 : 0.68, r === 0 ? -0.3 : 0.62, 0.25);
        pPivot.add(box);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.58, 0.14), tipMat);
        cap.position.set(c === 0 ? -0.68 : 0.68, r === 0 ? -0.3 : 0.62, 2.08);
        pPivot.add(cap);
      }
    }
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.9, 8), steelMat);
    hinge.rotation.z = Math.PI / 2;
    pPivot.add(hinge);
    muzzleOffset.set(0, 2.9, 1.5);
  } else if (type === 'sentinel_pac') {
    const sandMat = makeMat(0x8a8063, 0.72, 0.2);
    const darkMat = makeMat(0x3a4046, 0.5, 0.52);
    const accentMat = makeMat(0xf59e0b, 0.35, 0.25, 0xd97706, 0.35);

    const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.9, 3.6), sandMat));
    deck.position.y = 0.45;
    yawPivot.add(deck);

    // Hydraulic boom supports
    for (const x of [-1.2, 1.2]) {
      const strut = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.3, 0.35), darkMat));
      strut.position.set(x, 1.6, 0.4);
      strut.rotation.x = -0.32;
      yawPivot.add(strut);
    }

    const pPivot = new THREE.Group();
    pPivot.position.set(0, 1.2, -0.7);
    pPivot.rotation.x = -0.72; // Classic Patriot elevated angle
    yawPivot.add(pPivot);
    pitchPivot = pPivot;

    // 4 heavy long-range canisters
    const offsets = [
      [-1.05, 0.65],
      [0, 0.65],
      [1.05, 0.65],
      [0, 1.55],
    ];
    for (const [ox, oy] of offsets) {
      const tube = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.78, 4.9), sandMat));
      tube.position.set(ox, oy, 1.35);
      pPivot.add(tube);

      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.64, 0.16), accentMat);
      nose.position.set(ox, oy, 3.84);
      pPivot.add(nose);
    }
    muzzleOffset.set(0, 4.1, 1.2);
  } else if (type === 'hyperion_thaad') {
    const steelMat = makeMat(0x525d69, 0.52, 0.54);
    const tubeMat = makeMat(0xcfd6dc, 0.38, 0.42);
    const accentMat = makeMat(0xfb7185, 0.3, 0.3, 0xe11d48, 0.4);

    // Heavy armored launch cradle
    const cradle = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 4.1), steelMat));
    cradle.position.y = 0.575;
    yawPivot.add(cradle);

    const pPivot = new THREE.Group();
    pPivot.position.set(0, 1.25, -0.4);
    pPivot.rotation.x = -1.05; // Steep near-vertical exo-intercept stance
    yawPivot.add(pPivot);
    pitchPivot = pPivot;

    // 6-tube heavy cylindrical THAAD silo array
    for (let r = 0; r < 2; r++) {
      for (let c = -1; c <= 1; c++) {
        const cyl = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 5.4, 12), tubeMat));
        cyl.rotation.x = Math.PI / 2;
        cyl.position.set(c * 1.08, 0.45 + r * 0.98, 1.75);
        pPivot.add(cyl);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.22, 12), accentMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(c * 1.08, 0.45 + r * 0.98, 4.46);
        pPivot.add(cap);
      }
    }
    muzzleOffset.set(0, 5.2, 0.8);
  } else if (type === 'aegis_rail') {
    // AEGIS-RAIL Electromagnetic Hypervelocity Railgun
    const steelMat = makeMat(0x3a4754, 0.36, 0.72);
    const coilMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.6,
    });
    const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 3.8), steelMat));
    deck.position.y = 0.58;
    yawPivot.add(deck);

    const pPivot = new THREE.Group();
    pPivot.position.set(0, 1.65, -0.3);
    pPivot.rotation.x = -0.38;
    yawPivot.add(pPivot);
    pitchPivot = pPivot;

    const railGroup = new THREE.Group();
    pPivot.add(railGroup);
    recoilGroup = railGroup;

    for (const s of [-0.42, 0.42]) {
      const rail = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 5.9), steelMat));
      rail.position.set(s, 0.2, 1.9);
      railGroup.add(rail);
    }
    for (let c = 0; c < 4; c++) {
      const coil = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 0.28), coilMat);
      coil.position.set(0, 0.2, 0.5 + c * 1.15);
      railGroup.add(coil);
    }
    muzzleOffset.set(0, 2.8, 3.8);
  } else if (type === 'iron_mortar') {
    // IRON-MORTAR Dual 35mm Airburst Flak Turret (Skyranger/Gepard style)
    const oliveMat = makeMat(0x5b634e, 0.68, 0.25);
    const gunMat = makeMat(0x2d3338, 0.38, 0.78);
    const yellowMat = makeMat(0xfacc15, 0.4, 0.2);

    const turret = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 1.35, 8), oliveMat));
    turret.position.y = 0.68;
    yawPivot.add(turret);

    // Side tracking dish
    const dish = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.18, 12), yellowMat));
    dish.rotation.z = Math.PI / 2;
    dish.position.set(1.75, 1.35, 0.2);
    yawPivot.add(dish);

    const pPivot = new THREE.Group();
    pPivot.position.set(0, 1.65, 0);
    pPivot.rotation.x = -0.55;
    yawPivot.add(pPivot);
    pitchPivot = pPivot;

    const barrels = new THREE.Group();
    pPivot.add(barrels);
    recoilGroup = barrels;

    for (const s of [-0.95, 0.95]) {
      const barrel = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 3.6, 8), gunMat));
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(s, 0.2, 1.6);
      barrels.add(barrel);

      const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.35, 8), yellowMat);
      brake.rotation.x = Math.PI / 2;
      brake.position.set(s, 0.2, 3.4);
      barrels.add(brake);
    }
    muzzleOffset.set(0, 3.0, 2.8);
  } else if (type === 'storm_mlrs') {
    // STORM-MLRS Wide 12-Tube Salvo Pod (Iron Dome style)
    const khakiMat = makeMat(0x63675c, 0.72, 0.22);
    const orangeMat = makeMat(0xfb923c, 0.35, 0.25, 0xea580c, 0.35);

    const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 2.8), khakiMat));
    base.position.y = 0.5;
    yawPivot.add(base);

    const pPivot = new THREE.Group();
    pPivot.position.set(0, 1.35, -0.3);
    pPivot.rotation.x = -0.82;
    yawPivot.add(pPivot);
    pitchPivot = pPivot;

    const rack = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 3.2), khakiMat));
    rack.position.set(0, 0.8, 0.8);
    pPivot.add(rack);

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 8), orangeMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(-1.3 + c * 0.87, 0.15 + r * 0.68, 2.45);
        pPivot.add(cap);
      }
    }
    muzzleOffset.set(0, 3.7, 1.6);
  } else if (type === 'tempest_hpm') {
    // TEMPEST-HPM Wide Directional Microwave Pulse Emitter (Leonidas style)
    const bodyMat = makeMat(0x47505e, 0.52, 0.56);
    const emitterMat = new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.45,
    });

    const mast = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 2.2), bodyMat));
    mast.position.y = 0.75;
    yawPivot.add(mast);

    const dishBack = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.25, 1.5, 0.65, 6), bodyMat));
    dishBack.rotation.x = Math.PI / 2;
    dishBack.position.set(0, 2.95, 0.1);
    yawPivot.add(dishBack);

    const face = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 1.92, 0.16, 6), emitterMat);
    face.rotation.x = Math.PI / 2;
    face.position.set(0, 2.95, 0.48);
    yawPivot.add(face);
    muzzleOffset.set(0, 3.0, 0.8);
  } else {
    // HELIOS-DEW High-Energy Laser Turret
    const bodyMat = makeMat(0x6e7880, 0.42, 0.62);
    const darkMat = makeMat(0x28333b, 0.35, 0.72);
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.9,
      roughness: 0.08,
      metalness: 0.2,
    });

    const housing = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.25, 2.8), bodyMat));
    housing.position.y = 0.625;
    yawPivot.add(housing);

    // Side capacitor cooling fins
    for (const x of [-1.55, 1.55]) {
      const fin = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 2.3), darkMat));
      fin.position.set(x, 0.72, 0);
      yawPivot.add(fin);
    }

    // Swiveling optical turret yoke
    const yoke = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, 0.85, 12), darkMat));
    yoke.position.y = 1.55;
    yawPivot.add(yoke);

    const pPivot = new THREE.Group();
    pPivot.position.set(0, 2.25, 0);
    yawPivot.add(pPivot);
    pitchPivot = pPivot;

    const beamPod = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 1.9, 14), bodyMat));
    beamPod.rotation.x = Math.PI / 2;
    beamPod.position.z = 0.45;
    pPivot.add(beamPod);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 16), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 1.44;
    pPivot.add(lens);

    muzzleOffset.set(0, 3.2, 1.4);
  }

  return { root, yawPivot, pitchPivot, muzzleOffset, tierRings, statusLight, recoilGroup };
}

/**
 * Builds distinct silhouettes for each enemy missile/drone threat archetype.
 */
export function buildThreatModel(type: ThreatTypeId, glowTex: THREE.Texture): ThreatModelRig {
  const root = new THREE.Group();
  let glowSprite: THREE.Sprite | null = null;
  let propSpin: THREE.Object3D | null = null;

  const addPlume = (color: number, size: number, zBack: number) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.92,
      }),
    );
    sp.scale.set(size, size, 1);
    sp.position.set(0, 0, zBack);
    root.add(sp);
    glowSprite = sp;
  };

  if (type === 'shaheen_drone') {
    // Delta-wing loitering munition
    const bodyMat = makeMat(0xc8c2aa, 0.6, 0.15);
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 1.4);
    wingShape.lineTo(1.55, -0.95);
    wingShape.lineTo(0, -0.7);
    wingShape.lineTo(-1.55, -0.95);
    wingShape.closePath();

    const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape, { depth: 0.16, bevelEnabled: false }), bodyMat);
    wing.rotation.x = Math.PI / 2;
    root.add(wing);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 6), makeMat(0x2d3238, 0.5, 0.4));
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 1.25;
    root.add(tip);

    const prop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.12), makeMat(0x111519, 0.4, 0.6));
    prop.position.z = -1.05;
    root.add(prop);
    propSpin = prop;
    addPlume(0xeab308, 1.15, -1.25);
  } else if (type === 'kalibr_cruise') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 3.0, 10), makeMat(0x475569, 0.45, 0.6));
    body.rotation.x = Math.PI / 2;
    root.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.85, 10), makeMat(0xf97316, 0.4, 0.35));
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 1.9;
    root.add(nose);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.52), makeMat(0x64748b, 0.45, 0.55));
    wings.position.z = 0.2;
    root.add(wings);
    addPlume(0xff8c24, 2.2, -1.85);
  } else if (type === 'khan_supersonic') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 3.6, 10), makeMat(0x2b333a, 0.32, 0.72));
    body.rotation.x = Math.PI / 2;
    root.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.25, 10), makeMat(0xef4444, 0.3, 0.4, 0x991b1b, 0.3));
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 2.4;
    root.add(nose);
    const fins = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.85), makeMat(0x475569, 0.35, 0.65));
    fins.position.z = -1.2;
    root.add(fins);
    addPlume(0xff4e22, 3.2, -2.25);
  } else if (type === 'iskandar_ballistic') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 4.4, 12), makeMat(0xd6dadd, 0.38, 0.5));
    body.rotation.x = Math.PI / 2;
    root.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.5, 12), makeMat(0xdc2626, 0.32, 0.35));
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 2.95;
    root.add(nose);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.55, 12), makeMat(0x1f2933, 0.5, 0.4));
    band.rotation.x = Math.PI / 2;
    band.position.z = -0.9;
    root.add(band);
    addPlume(0xffa63a, 4.1, -2.65);
  } else if (type === 'cerberus_mirv') {
    // Heavy multi-warhead ballistic bus
    const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 5.1, 12), makeMat(0x3f464e, 0.35, 0.65));
    bus.rotation.x = Math.PI / 2;
    root.add(bus);
    const shroud = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.0, 12), makeMat(0xe11d48, 0.28, 0.35, 0x9f1239, 0.35));
    shroud.rotation.x = Math.PI / 2;
    shroud.position.z = 3.55;
    root.add(shroud);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 1.1), makeMat(0x1f2428, 0.45, 0.6));
      fin.position.set(Math.cos(a) * 0.95, Math.sin(a) * 0.95, -2.0);
      fin.rotation.z = a + Math.PI / 2;
      root.add(fin);
    }
    addPlume(0xff3355, 5.4, -3.2);
  } else if (type === 'enemy_fighter') {
    const enemyRig = buildEnemyFighterJet(glowTex);
    root.add(enemyRig.root);
    glowSprite = enemyRig.burners[0] ?? null;
  } else {
    // AVANGARD-H Hypersonic Boost-Glide Vehicle (sleek glowing wedge)
    const wedge = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 4.5, 4),
      makeMat(0x1f252b, 0.22, 0.85, 0xff5722, 0.45),
    );
    wedge.rotation.x = Math.PI / 2;
    wedge.scale.set(1.35, 1.0, 0.42);
    root.add(wedge);
    const glowTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 1.4, 4),
      new THREE.MeshBasicMaterial({ color: 0xffd089 }),
    );
    glowTip.rotation.x = Math.PI / 2;
    glowTip.position.z = 1.9;
    root.add(glowTip);
    addPlume(0xff7722, 4.8, -2.6);
  }

  return { root, glowSprite, propSpin };
}

export interface FighterJetRig {
  root: THREE.Group;
  burners: THREE.Sprite[];
}

/**
 * Active airborne stealth interceptor jet (VIPER-F22 style) with twin canted tail fins,
 * beveled delta wings, dark glass canopy, and twin glowing afterburner plumes.
 */
export function buildActiveFighterJet(glowTex: THREE.Texture): FighterJetRig {
  const root = new THREE.Group();
  const hullMat = makeMat(0x5d6975, 0.44, 0.6);
  const darkMat = makeMat(0x283038, 0.48, 0.65);
  const canopyMat = makeMat(0x193142, 0.1, 0.92, 0x38bdf8, 0.25);

  // Sleek chined fuselage
  const fuselage = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.62, 5.6, 6), hullMat));
  fuselage.rotation.x = Math.PI / 2;
  fuselage.scale.set(1.25, 1.0, 0.48);
  fuselage.position.z = 0.6;
  root.add(fuselage);

  const rearBody = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.48, 2.8), hullMat));
  rearBody.position.set(0, 0, -1.1);
  root.add(rearBody);

  // Main clipped delta wings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 1.45);
  wingShape.lineTo(3.45, -1.15);
  wingShape.lineTo(3.25, -1.75);
  wingShape.lineTo(0, -1.0);
  wingShape.lineTo(-3.25, -1.75);
  wingShape.lineTo(-3.45, -1.15);
  wingShape.closePath();

  const wings = addShadow(
    new THREE.Mesh(
      new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.02,
        bevelSegments: 1,
      }),
      hullMat,
    ),
  );
  wings.rotation.x = Math.PI / 2;
  wings.position.set(0, 0.04, -0.35);
  root.add(wings);

  // Horizontal stabilators
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0.4);
  tailShape.lineTo(1.7, -0.8);
  tailShape.lineTo(1.5, -1.2);
  tailShape.lineTo(0, -0.6);
  tailShape.lineTo(-1.5, -1.2);
  tailShape.lineTo(-1.7, -0.8);
  tailShape.closePath();
  const hTail = new THREE.Mesh(new THREE.ExtrudeGeometry(tailShape, { depth: 0.1, bevelEnabled: false }), darkMat);
  hTail.rotation.x = Math.PI / 2;
  hTail.position.set(0, 0.05, -2.0);
  root.add(hTail);

  // Twin canted vertical tail fins
  for (const side of [-0.62, 0.62]) {
    const fin = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 1.25), darkMat));
    fin.position.set(side, 0.56, -1.95);
    fin.rotation.z = side > 0 ? -0.36 : 0.36;
    root.add(fin);
  }

  // Gold-tinted stealth cockpit canopy
  const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.15, 4, 8), canopyMat);
  canopy.rotation.x = Math.PI / 2;
  canopy.position.set(0, 0.34, 0.85);
  root.add(canopy);

  // Twin jet exhaust nozzles & additive afterburners
  const burners: THREE.Sprite[] = [];
  for (const side of [-0.46, 0.46]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.55, 10), darkMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side, 0, -2.55);
    root.add(nozzle);

    const flame = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffaa38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.9,
      }),
    );
    flame.scale.set(1.4, 1.4, 1);
    flame.position.set(side, 0, -3.1);
    root.add(flame);
    burners.push(flame);
  }

  return { root, burners };
}

/**
 * Hostile CRIMSON-29 aggressor fighter jet (dark slate hull, crimson wingtips/canopy, red afterburners).
 */
export function buildEnemyFighterJet(glowTex: THREE.Texture): FighterJetRig {
  const root = new THREE.Group();
  const hullMat = makeMat(0x282d33, 0.4, 0.62);
  const crimsonMat = makeMat(0x991b1b, 0.36, 0.42, 0xdc2626, 0.32);
  const canopyMat = makeMat(0x450a0a, 0.14, 0.88, 0xef4444, 0.52);

  const fuselage = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.6, 5.8, 6), hullMat));
  fuselage.rotation.x = Math.PI / 2;
  fuselage.scale.set(1.18, 1.0, 0.48);
  fuselage.position.z = 0.65;
  root.add(fuselage);

  const noseTip = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.4, 6), crimsonMat);
  noseTip.rotation.x = Math.PI / 2;
  noseTip.position.z = 3.05;
  root.add(noseTip);

  const rearBody = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.46, 2.7), hullMat));
  rearBody.position.set(0, 0, -1.15);
  root.add(rearBody);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 1.55);
  wingShape.lineTo(3.65, -0.95);
  wingShape.lineTo(3.45, -1.55);
  wingShape.lineTo(0, -0.9);
  wingShape.lineTo(-3.45, -1.55);
  wingShape.lineTo(-3.65, -0.95);
  wingShape.closePath();

  const wings = addShadow(
    new THREE.Mesh(
      new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.13,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.02,
        bevelSegments: 1,
      }),
      hullMat,
    ),
  );
  wings.rotation.x = Math.PI / 2;
  wings.position.set(0, 0.04, -0.3);
  root.add(wings);

  // Crimson aggressor wing stripes for instant silhouette distinction
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.72), crimsonMat);
    stripe.position.set(side * 2.55, 0.08, -1.05);
    root.add(stripe);
  }

  for (const side of [-0.65, 0.65]) {
    const fin = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.25, 1.3), crimsonMat));
    fin.position.set(side, 0.6, -1.95);
    fin.rotation.z = side > 0 ? -0.32 : 0.32;
    root.add(fin);
  }

  const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.15, 4, 8), canopyMat);
  canopy.rotation.x = Math.PI / 2;
  canopy.position.set(0, 0.34, 0.85);
  root.add(canopy);

  const burners: THREE.Sprite[] = [];
  for (const side of [-0.46, 0.46]) {
    const flame = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xff3b30,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.94,
      }),
    );
    flame.scale.set(1.9, 1.9, 1);
    flame.position.set(side, 0, -3.05);
    root.add(flame);
    burners.push(flame);
  }

  return { root, burners };
}

/**
 * Defilade-style earthen/sandbag HESCO blast wall segments ringing a concrete defense pad.
 */
export function buildHescoBerm(radius: number): THREE.Group {
  const group = new THREE.Group();
  const bagMat = makeMat(0x8c7e62, 0.96, 0.0);
  const sandCapMat = makeMat(0x6e654f, 0.98, 0.0);
  bagMat.envMapIntensity = 0.14;
  sandCapMat.envMapIntensity = 0.12;

  const segments = 6;
  for (let i = 0; i < segments; i++) {
    // Leave 2 open entry gaps so vehicles can access the pad
    if (i === 0 || i === 3) continue;
    const angle = (i / segments) * Math.PI * 2;
    const bx = Math.cos(angle) * radius;
    const bz = Math.sin(angle) * radius;

    const wall = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 0.95), bagMat));
    wall.position.set(bx, 0.575, bz);
    wall.rotation.y = -angle + Math.PI / 2;
    group.add(wall);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 0.72), sandCapMat);
    cap.position.set(bx, 1.22, bz);
    cap.rotation.y = -angle + Math.PI / 2;
    group.add(cap);
  }
  return group;
}

/**
 * Armored 6x6 military support truck adding authentic Defilade RTS ground scale.
 */
export function buildSupplyTruck(): THREE.Group {
  const truck = new THREE.Group();
  const oliveMat = makeMat(0x4c5842, 0.78, 0.18);
  const canvasMat = makeMat(0x666b52, 0.92, 0.04);
  const tireMat = makeMat(0x1f2224, 0.9, 0.1);
  const glassMat = makeMat(0x233845, 0.18, 0.75);

  const chassis = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 3.6), tireMat));
  chassis.position.y = 0.45;
  truck.add(chassis);

  const cab = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 1.25), oliveMat));
  cab.position.set(0, 1.05, 1.1);
  truck.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.42, 0.1), glassMat);
  windshield.position.set(0, 1.25, 1.72);
  truck.add(windshield);

  const cargo = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.25, 2.25), canvasMat));
  cargo.position.set(0, 1.22, -0.68);
  truck.add(cargo);

  for (const z of [-1.25, -0.15, 1.2]) {
    for (const x of [-0.78, 0.78]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 8), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.32, z);
      truck.add(wheel);
    }
  }
  return truck;
}
