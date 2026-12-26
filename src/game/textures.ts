import * as THREE from 'three';

export interface ProceduralTextureSet {
  terrainAlbedo: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  runwayAlbedo: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.Texture[] = [];
  const register = (tex: THREE.CanvasTexture, isColor: boolean, repeat = 1) => {
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    if (repeat > 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
    }
    created.push(tex);
    return tex;
  };

  // 1. Arid olive-ochre military terrain albedo
  const terrCanvas = document.createElement('canvas');
  terrCanvas.width = 512;
  terrCanvas.height = 512;
  const tctx = terrCanvas.getContext('2d')!;
  tctx.fillStyle = '#5c614f';
  tctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = hash2D(i, 1.3) * 512;
    const y = hash2D(i, 7.1) * 512;
    const r = 6 + hash2D(i, 3.7) * 24;
    const tone = hash2D(i, 9.2);
    tctx.fillStyle =
      tone < 0.34
        ? 'rgba(108, 102, 78, 0.2)'
        : tone < 0.68
          ? 'rgba(68, 75, 58, 0.22)'
          : 'rgba(128, 114, 86, 0.14)';
    // Wrap seamlessly across tile edges so mountain ridges show zero seams
    for (const ox of [-512, 0, 512]) {
      for (const oy of [-512, 0, 512]) {
        const px = x + ox;
        const py = y + oy;
        if (px + r < 0 || px - r > 512 || py + r < 0 || py - r > 512) continue;
        tctx.beginPath();
        tctx.arc(px, py, r, 0, Math.PI * 2);
        tctx.fill();
      }
    }
  }
  const terrainAlbedo = register(new THREE.CanvasTexture(terrCanvas), true, 10);

  // 2. Terrain micro-relief bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = hash2D(i, 2.9) * 256;
    const y = hash2D(i, 5.4) * 256;
    const r = 1.5 + hash2D(i, 8.8) * 6;
    const v = Math.floor(90 + hash2D(i, 4.1) * 85);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }
  const terrainBump = register(new THREE.CanvasTexture(bumpCanvas), false, 14);

  // 3. Detailed Asphalt Runway Texture with threshold markings, centerline, tire skids
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 1024;
  rCanvas.height = 256;
  const rctx = rCanvas.getContext('2d')!;
  rctx.fillStyle = '#2b3137';
  rctx.fillRect(0, 0, 1024, 256);

  // Asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = hash2D(i, 11.4) * 1024;
    const y = hash2D(i, 17.8) * 256;
    const a = 0.04 + hash2D(i, 23.1) * 0.07;
    rctx.fillStyle = hash2D(i, 3.3) > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    rctx.fillRect(x, y, 2, 2);
  }
  // Subtle rubber tire skid marks in touchdown zones
  const drawSkids = (xStart: number, xEnd: number) => {
    for (let i = 0; i < 24; i++) {
      const y = 92 + hash2D(i + xStart, 41.2) * 72;
      rctx.fillStyle = 'rgba(10, 12, 15, 0.25)';
      rctx.fillRect(xStart, y, xEnd - xStart, 2 + hash2D(i, 5.5) * 3);
    }
  };
  drawSkids(130, 310);
  drawSkids(714, 894);

  // Crisp edge lines (amber-white shoulder)
  rctx.fillStyle = '#d8dee4';
  rctx.fillRect(16, 14, 992, 6);
  rctx.fillRect(16, 236, 992, 6);

  // Threshold piano keys (left & right)
  for (let k = 0; k < 6; k++) {
    const y = 34 + k * 33;
    rctx.fillStyle = '#e6edf2';
    rctx.fillRect(28, y, 64, 18);
    rctx.fillRect(932, y, 64, 18);
  }
  // Runway numbers "09" / "27"
  rctx.fillStyle = '#e6edf2';
  rctx.font = 'bold 42px "Chakra Petch", sans-serif';
  rctx.textAlign = 'center';
  rctx.textBaseline = 'middle';
  rctx.save();
  rctx.translate(136, 128);
  rctx.fillText('09', 0, 0);
  rctx.restore();
  rctx.save();
  rctx.translate(888, 128);
  rctx.fillText('27', 0, 0);
  rctx.restore();

  // Dashed centerline
  rctx.fillStyle = '#f2c14e';
  for (let x = 185; x < 840; x += 68) {
    rctx.fillRect(x, 124, 38, 8);
  }
  // Aiming point blocks
  rctx.fillStyle = '#dce4ea';
  rctx.fillRect(240, 56, 70, 22);
  rctx.fillRect(240, 178, 70, 22);
  rctx.fillRect(714, 56, 70, 22);
  rctx.fillRect(714, 178, 70, 22);

  const runwayAlbedo = register(new THREE.CanvasTexture(rCanvas), true, 1);

  // 4. Reinforced concrete pad / apron texture
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 256;
  cCanvas.height = 256;
  const cctx = cCanvas.getContext('2d')!;
  cctx.fillStyle = '#6c7378';
  cctx.fillRect(0, 0, 256, 256);
  cctx.strokeStyle = 'rgba(28, 34, 39, 0.35)';
  cctx.lineWidth = 3;
  cctx.strokeRect(4, 4, 248, 248);
  cctx.beginPath();
  cctx.moveTo(128, 0);
  cctx.lineTo(128, 256);
  cctx.moveTo(0, 128);
  cctx.lineTo(256, 128);
  cctx.stroke();
  for (let i = 0; i < 1200; i++) {
    const x = hash2D(i, 61.2) * 256;
    const y = hash2D(i, 37.9) * 256;
    cctx.fillStyle =
      hash2D(i, 12.1) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    cctx.fillRect(x, y, 2, 2);
  }
  const concreteAlbedo = register(new THREE.CanvasTexture(cCanvas), true, 1);

  // 5. Soft additive glow sprite (explosions, rocket plumes, flashes)
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 128;
  gCanvas.height = 128;
  const gctx = gCanvas.getContext('2d')!;
  const grad = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 232, 165, 0.85)');
  grad.addColorStop(0.62, 'rgba(255, 122, 34, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 128);
  const softGlow = register(new THREE.CanvasTexture(gCanvas), true, 1);

  // 6. Soft radial contact shadow disc
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 128;
  sCanvas.height = 128;
  const sctx = sCanvas.getContext('2d')!;
  const sgrad = sctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sgrad.addColorStop(0, 'rgba(8, 12, 15, 0.65)');
  sgrad.addColorStop(0.55, 'rgba(8, 12, 15, 0.30)');
  sgrad.addColorStop(1, 'rgba(8, 12, 15, 0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = register(new THREE.CanvasTexture(sCanvas), true, 1);

  // 7. Billowing smoke puff sprite
  const smCanvas = document.createElement('canvas');
  smCanvas.width = 128;
  smCanvas.height = 128;
  const smctx = smCanvas.getContext('2d')!;
  const smGrad = smctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  smGrad.addColorStop(0, 'rgba(220, 224, 228, 0.88)');
  smGrad.addColorStop(0.55, 'rgba(170, 176, 182, 0.5)');
  smGrad.addColorStop(1, 'rgba(120, 124, 128, 0)');
  smctx.fillStyle = smGrad;
  smctx.fillRect(0, 0, 128, 128);
  const smokePuff = register(new THREE.CanvasTexture(smCanvas), true, 1);

  return {
    terrainAlbedo,
    terrainBump,
    runwayAlbedo,
    concreteAlbedo,
    softGlow,
    contactShadow,
    smokePuff,
    dispose: () => {
      created.forEach((tex) => tex.dispose());
    },
  };
}
