import * as THREE from "three";
import { BODY_TYPE_DEFAULTS, ROLE_DEFAULTS, clamp } from "./state.js?v=7";

// Deterministic PRNG for consistent crowd placement across viewports & rebuilds
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGlowTexture(hexColor) {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.28, hexColor + "cc");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// =====================================================================
// 2.5D Pop-Up Bear Cutout Texture Generator (Original 2.5D Standee Style)
// =====================================================================
const _bearTexCache = new Map();

const AUDIENCE_BEAR_COLORS = [
  "#9b6240", // キャラメルブラウン
  "#cf8a55", // ハニーブラウン
  "#f07fa6", // ストロベリーピンク
  "#5eaee8", // スカイブルー
  "#58c99d", // ミントグリーン
  "#a97de8", // ラベンダー
  "#f0c14b", // ハニーイエロー
  "#eb7260", // コーラルレッド
];

function _deriveBearShades(hex) {
  const base = new THREE.Color(hex || "#96603e");
  const light = base.clone().lerp(new THREE.Color("#ffffff"), 0.28);
  const shadow = base.clone().lerp(new THREE.Color("#180d08"), 0.28);
  const ribbon = base.clone().lerp(new THREE.Color("#ffffff"), 0.55);
  return {
    furBase: "#" + base.getHexString(),
    furLight: "#" + light.getHexString(),
    furShadow: "#" + shadow.getHexString(),
    ribbonHex: "#" + ribbon.getHexString(),
  };
}

function makeBear25DTexture({ furHex = "#96603e", accentHex = "#ff4d6d", role = "Vocal", bodyType = "standard", isBack = false, isAudience = false, seated = false }) {
  const key = `bear|${furHex}|${accentHex}|${role}|${bodyType}|${isBack ? "B" : "F"}|${isAudience ? "A" : "M"}|${seated ? "S" : "T"}`;
  if (_bearTexCache.has(key)) return _bearTexCache.get(key);

  const W = 512;
  const H = 640;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");

  const bt = BODY_TYPE_DEFAULTS[bodyType] || BODY_TYPE_DEFAULTS.standard;
  const bw = clamp(bt.torsoW, 0.82, 1.32);
  const cx = W * 0.5;

  const headY = seated ? 230 : 196;
  const headRx = 114 * (0.94 + (bw - 1) * 0.25);
  const headRy = 100;
  const earOffsetX = headRx * 0.72;
  const earY = headY - headRy * 0.74;
  const earR = 38;
  const bodyY = seated ? 445 : 418;
  const bodyRx = 96 * bw;
  const bodyRy = seated ? 128 : 136;
  const armY = seated ? 402 : 382;
  const legY = seated ? 555 : 558;
  const legOffX = 48 * Math.max(0.9, bw * 0.92);

  const { furBase, furLight, furShadow, ribbonHex } = _deriveBearShades(furHex);
  const inkCol = "#201410";
  const creamCol = "#fdf1e0";
  const bowtieCol = isAudience ? ribbonHex : "#fff7ea";

  const traceSilhouette = () => {
    ctx.beginPath();
    ctx.moveTo(cx - earOffsetX + earR, earY);
    ctx.arc(cx - earOffsetX, earY, earR, 0, Math.PI * 2);
    ctx.moveTo(cx + earOffsetX + earR, earY);
    ctx.arc(cx + earOffsetX, earY, earR, 0, Math.PI * 2);
    ctx.moveTo(cx + headRx, headY);
    ctx.ellipse(cx, headY, headRx, headRy, 0, 0, Math.PI * 2);
    const armRx = 38 * Math.max(0.9, bw * 0.92);
    const armRy = 72;
    ctx.moveTo(cx - bodyRx - 10 + armRx, armY);
    ctx.ellipse(cx - bodyRx - 10, armY, armRx, armRy, 0.32, 0, Math.PI * 2);
    ctx.moveTo(cx + bodyRx + 10 + armRx, armY);
    ctx.ellipse(cx + bodyRx + 10, armY, armRx, armRy, -0.32, 0, Math.PI * 2);
    if (!seated) {
      ctx.moveTo(cx - legOffX + 38, legY);
      ctx.ellipse(cx - legOffX, legY, 38, 62, 0.08, 0, Math.PI * 2);
      ctx.moveTo(cx + legOffX + 38, legY);
      ctx.ellipse(cx + legOffX, legY, 38, 62, -0.08, 0, Math.PI * 2);
    }
    ctx.moveTo(cx + bodyRx, bodyY);
    ctx.ellipse(cx, bodyY, bodyRx, bodyRy, 0, 0, Math.PI * 2);
  };

  // 1. Crisp 2.5D white die-cut standee border + bold comic outline
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  traceSilhouette();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 30;
  ctx.stroke();
  ctx.strokeStyle = inkCol;
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.restore();

  // Helper: fill a plush brown 2.5D cel-shaded shape with soft highlight & crisp comic ink
  const fillBrownShape = (drawPathFn) => {
    ctx.save();
    drawPathFn();
    const g = ctx.createLinearGradient(cx - 120, 100, cx + 120, 560);
    g.addColorStop(0, furLight);
    g.addColorStop(0.45, furBase);
    g.addColorStop(1, furShadow);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
  };

  // 2. Round Brown Bear Ears
  fillBrownShape(() => {
    ctx.beginPath();
    ctx.arc(cx - earOffsetX, earY, earR, 0, Math.PI * 2);
  });
  fillBrownShape(() => {
    ctx.beginPath();
    ctx.arc(cx + earOffsetX, earY, earR, 0, Math.PI * 2);
  });
  if (!isBack) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + side * earOffsetX, earY + 2, earR * 0.50, 0, Math.PI * 2);
      ctx.fillStyle = creamCol;
      ctx.fill();
    }
  }

  // 3. Standing Legs + Cute Paw Pads
  if (!seated) {
    fillBrownShape(() => {
      ctx.beginPath();
      ctx.ellipse(cx - legOffX, legY, 37, 60, 0.08, 0, Math.PI * 2);
    });
    fillBrownShape(() => {
      ctx.beginPath();
      ctx.ellipse(cx + legOffX, legY, 37, 60, -0.08, 0, Math.PI * 2);
    });
    if (!isBack) {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + side * legOffX, legY + 22, 18, 22, 0, 0, Math.PI * 2);
        ctx.fillStyle = creamCol;
        ctx.fill();
      }
    }
  }

  // 4. Arms
  const armRx = 36 * Math.max(0.9, bw * 0.92);
  fillBrownShape(() => {
    ctx.beginPath();
    ctx.ellipse(cx - bodyRx - 8, armY, armRx, 70, 0.32, 0, Math.PI * 2);
  });
  fillBrownShape(() => {
    ctx.beginPath();
    ctx.ellipse(cx + bodyRx + 8, armY, armRx, 70, -0.32, 0, Math.PI * 2);
  });

  // 5. Torso
  fillBrownShape(() => {
    ctx.beginPath();
    ctx.ellipse(cx, bodyY, bodyRx, bodyRy, 0, 0, Math.PI * 2);
  });

  if (!isBack) {
    // Soft cream tummy oval
    ctx.beginPath();
    ctx.ellipse(cx, bodyY + 18, bodyRx * 0.58, bodyRy * 0.54, 0, 0, Math.PI * 2);
    ctx.fillStyle = creamCol;
    ctx.fill();
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Accent concert bowtie / scarf at neck
    const neckY = headY + headRy - 4;
    ctx.beginPath();
    ctx.moveTo(cx, neckY);
    ctx.lineTo(cx - 46, neckY - 20);
    ctx.lineTo(cx - 42, neckY + 24);
    ctx.closePath();
    ctx.moveTo(cx, neckY);
    ctx.lineTo(cx + 46, neckY - 20);
    ctx.lineTo(cx + 42, neckY + 24);
    ctx.closePath();
    ctx.fillStyle = bowtieCol;
    ctx.fill();
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, neckY + 2, 13, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();
    ctx.stroke();
  } else {
    // Back view: crisp vest patch + cute round bear tail!
    ctx.beginPath();
    ctx.roundRect(cx - 54, bodyY - 56, 108, 74, 18);
    ctx.fillStyle = "#1c2233";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 5;
    ctx.stroke();

    if (!isAudience) {
      ctx.font = "900 34px 'Yu Gothic UI', system-ui, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ROLE_DEFAULTS[role]?.short || "★", cx, bodyY - 18);
    }

    // Fluffy round brown bear tail
    fillBrownShape(() => {
      ctx.beginPath();
      ctx.arc(cx, bodyY + bodyRy * 0.52, 26, 0, Math.PI * 2);
    });
  }

  // 6. Head
  fillBrownShape(() => {
    ctx.beginPath();
    ctx.ellipse(cx, headY, headRx, headRy, 0, 0, Math.PI * 2);
  });

  // 7. Cute Symmetrical Cheerful Brown Bear Face (Front only!)
  if (!isBack) {
    // Cream muzzle oval
    const snoutY = headY + 34;
    ctx.beginPath();
    ctx.ellipse(cx, snoutY, 50, 35, 0, 0, Math.PI * 2);
    ctx.fillStyle = creamCol;
    ctx.fill();
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Cute symmetrical glossy dark eyes + double anime highlights + rosy cheeks
    for (const side of [-1, 1]) {
      const ex = cx + side * 52;
      ctx.beginPath();
      ctx.ellipse(ex, headY - 8, 13, 17, 0, 0, Math.PI * 2);
      ctx.fillStyle = inkCol;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex - 4, headY - 14, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 4, headY - 2, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      // Rosy blush
      ctx.beginPath();
      ctx.ellipse(cx + side * 74, headY + 18, 15, 8.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 118, 136, 0.45)";
      ctx.fill();
    }

    // Glossy bear nose
    ctx.beginPath();
    ctx.ellipse(cx, snoutY - 14, 16, 11, 0, 0, Math.PI * 2);
    ctx.fillStyle = inkCol;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - 4, snoutY - 17, 5, 3, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fill();

    // Cheerful symmetrical bear smile ("ω" mouth + happy open smile!)
    ctx.beginPath();
    ctx.moveTo(cx, snoutY - 3);
    ctx.lineTo(cx, snoutY + 8);
    ctx.moveTo(cx - 26, snoutY + 9);
    ctx.quadraticCurveTo(cx - 13, snoutY + 21, cx, snoutY + 8);
    ctx.quadraticCurveTo(cx + 13, snoutY + 21, cx + 26, snoutY + 9);
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.stroke();

    if (!isAudience && role === "Vocal") {
      // Singing open mouth for Vocal bear
      ctx.beginPath();
      ctx.ellipse(cx, snoutY + 16, 12, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#e05a6d";
      ctx.fill();
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // 8. Illustrated 2.5D Band Instrument Props (Front Band Members only)
    if (!isAudience) {
      if (role === "Guitar" || role === "Bass") {
        ctx.save();
        ctx.translate(cx, bodyY + 12);
        ctx.rotate(-0.42);
        ctx.fillStyle = "#d9b482";
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(10, -14, role === "Bass" ? 175 : 145, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.ellipse(-42, 0, 62, 46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fff8ee";
        ctx.beginPath();
        ctx.ellipse(-28, 8, 22, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (role === "Vocal") {
        ctx.save();
        ctx.translate(cx + 58, headY + 95);
        ctx.rotate(-0.35);
        ctx.fillStyle = "#2b3040";
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(-11, 0, 22, 68, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.arc(0, -6, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (role === "Drums") {
        ctx.save();
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 14;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - 75, bodyY + 35);
        ctx.lineTo(cx + 55, bodyY - 50);
        ctx.moveTo(cx + 75, bodyY + 35);
        ctx.lineTo(cx - 55, bodyY - 50);
        ctx.stroke();
        ctx.strokeStyle = "#f2cf8d";
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _bearTexCache.set(key, tex);
  return tex;
}

function createBear25DMember(member, stageY, excludeBody) {
  // Reuse the real 3D stage instruments from createRoundedMember (excludeBody=true builds only the 3D instruments!)
  const base = createRoundedMember(member, stageY, true);
  const group = base.group;

  if (excludeBody) {
    return { group, labelLocalY: 1.85 };
  }

  const isSeated = member.role === "Drums";
  const standH = (isSeated ? member.height * 0.84 : member.height) * 1.02;
  const standW = standH * (512 / 640);
  const yCenter = isSeated ? standH * 0.5 + 0.16 : standH * 0.5;

  const frontTex = makeBear25DTexture({
    furHex: member.color,
    accentHex: member.color,
    role: member.role,
    bodyType: member.bodyType,
    isBack: false,
    isAudience: false,
    seated: isSeated,
  });
  const backTex = makeBear25DTexture({
    furHex: member.color,
    accentHex: member.color,
    role: member.role,
    bodyType: member.bodyType,
    isBack: true,
    isAudience: false,
    seated: isSeated,
  });

  const geo = new THREE.PlaneGeometry(standW, standH);
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    alphaTest: 0.45,
    roughness: 0.35,
    metalness: 0.05,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: frontTex,
    emissiveIntensity: 0.22,
  });
  const backMat = new THREE.MeshStandardMaterial({
    map: backTex,
    alphaTest: 0.45,
    roughness: 0.38,
    metalness: 0.05,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: backTex,
    emissiveIntensity: 0.18,
  });

  // Layered 2.5D cardboard/acrylic cutout standee (front + back planes spaced slightly apart for authentic 2.5D thickness!)
  const frontPlane = new THREE.Mesh(geo, frontMat);
  frontPlane.position.set(0, yCenter, 0.022);
  group.add(frontPlane);

  const backPlane = new THREE.Mesh(geo, backMat);
  backPlane.position.set(0, yCenter, -0.022);
  backPlane.rotation.y = Math.PI;
  group.add(backPlane);

  // Sleek acrylic-standee pedestal disc on the stage floor
  const accentColor = new THREE.Color(member.color);
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.39, 0.035, 24),
    new THREE.MeshStandardMaterial({ color: 0x161b2a, roughness: 0.3, metalness: 0.5 })
  );
  ped.position.y = 0.018;
  group.add(ped);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.39, 24),
    new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.038;
  group.add(ring);

  return { group, labelLocalY: yCenter + standH * 0.5 + 0.18 };
}

function createRoundedMember(member, stageY, excludeBody) {
  const group = new THREE.Group();
  group.position.set(member.x, stageY, member.z);
  group.rotation.y = (member.facingDeg * Math.PI) / 180;

  const scale = member.height / 1.72;
  const bt = BODY_TYPE_DEFAULTS[member.bodyType] || BODY_TYPE_DEFAULTS.standard;
  const tw = bt.torsoW;
  const td = bt.torsoD;
  const limb = bt.limb;
  const headS = bt.head;

  const accentColor = new THREE.Color(member.color);
  const jacketColor = accentColor.clone().lerp(new THREE.Color("#242636"), 0.25);
  const sleeveColor = jacketColor.clone().multiplyScalar(0.92);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xeec8ac, roughness: 0.65, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x26222e, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x242a3a, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1b1d26, roughness: 0.7 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.55, metalness: 0.08 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: sleeveColor, roughness: 0.58 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xb0bac8, roughness: 0.35, metalness: 0.75 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.25 });

  // Helper to place a capsule between two local points
  const addLimb = (p0, p1, radius, mat) => {
    const v0 = new THREE.Vector3(...p0);
    const v1 = new THREE.Vector3(...p1);
    const dir = new THREE.Vector3().subVectors(v1, v0);
    const len = dir.length();
    const cylLen = Math.max(0.01, len - radius * 2);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, cylLen, 6, 12), mat);
    mesh.position.copy(v0).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(mesh);
  };

  // Instruments & role gear (kept visible in FPS for Drums/Keyboard/Vocal stand)
  if (member.role === "Vocal") {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.03, 14), new THREE.MeshStandardMaterial({ color: 0x2d3038, roughness: 0.6 }));
    base.position.set(0, 0.015, 0.56);
    group.add(base);
    addLimb([0, 0.03, 0.56], [0, 1.32 * scale, 0.56], 0.014, metalMat);
    addLimb([0, 1.32 * scale, 0.56], [0, 1.36 * scale, 0.44], 0.012, metalMat);
    if (!excludeBody) {
      const mic = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), metalMat);
      mic.position.set(0, 1.36 * scale, 0.44);
      group.add(mic);
    }
  } else if (member.role === "Guitar" || member.role === "Bass") {
    if (!excludeBody) {
      const gz = 0.16 + 0.09 * td;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.22, 6, 12), accentMat);
      body.position.set(0.06, 0.96 * scale, gz);
      body.rotation.z = -1.25;
      body.scale.set(1, 1, 0.36);
      group.add(body);
      const neckLen = member.role === "Bass" ? 0.66 : 0.52;
      addLimb([0.16, 1.0 * scale, gz], [0.16 + neckLen * 0.92, 1.0 * scale + neckLen * 0.38, gz + 0.03], 0.022, new THREE.MeshStandardMaterial({ color: 0xd8b88c, roughness: 0.5 }));
    }
  } else if (member.role === "Drums") {
    const rug = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.02, 1.75), new THREE.MeshStandardMaterial({ color: 0x2a2230, roughness: 0.9 }));
    rug.position.set(0, 0.01, 0.25);
    group.add(rug);

    const headMat = new THREE.MeshStandardMaterial({ color: 0xeeece4, roughness: 0.6 });
    const kick = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.46, 18), [accentMat, headMat, headMat]);
    kick.rotation.x = Math.PI * 0.5;
    kick.position.set(0, 0.34, 0.58);
    group.add(kick);

    const drums = [
      [-0.34, 0.68, 0.32, 0.19, 0.14, metalMat],
      [-0.18, 0.80, 0.56, 0.16, 0.20, accentMat],
      [0.20, 0.78, 0.56, 0.18, 0.22, accentMat],
      [0.50, 0.42, 0.28, 0.22, 0.38, accentMat],
    ];
    for (const [dx, dy, dz, r, h, mat] of drums) {
      const dm = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), [mat, headMat, headMat]);
      dm.position.set(dx, dy, dz);
      group.add(dm);
    }

    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6be4c, roughness: 0.28, metalness: 0.8 });
    for (const [cx, cy, cz, cr] of [
      [-0.62, 1.02, 0.35, 0.21],
      [-0.52, 1.32, 0.68, 0.24],
      [0.64, 1.24, 0.58, 0.27],
    ]) {
      addLimb([cx, 0, cz], [cx, cy, cz], 0.012, metalMat);
      const cym = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 1.03, 0.016, 18), goldMat);
      cym.position.set(cx, cy, cz);
      group.add(cym);
    }
  } else if (member.role === "Keyboard") {
    const kb = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.10, 0.34), new THREE.MeshStandardMaterial({ color: 0x20222a, roughness: 0.45 }));
    kb.position.set(0, 0.90, 0.44);
    group.add(kb);
    const keys = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.025, 0.15), new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.3 }));
    keys.position.set(0, 0.96, 0.40);
    group.add(keys);
    addLimb([-0.42, 0, 0.44], [0.42, 0.86, 0.44], 0.02, metalMat);
    addLimb([0.42, 0, 0.44], [-0.42, 0.86, 0.44], 0.02, metalMat);
  }

  if (excludeBody) {
    return { group, labelLocalY: 1.9 };
  }

  const isSeated = member.role === "Drums";
  const yHip = (isSeated ? 0.58 : 0.82) * scale;
  const yShoulder = yHip + 0.50 * scale;
  const headY = yShoulder + 0.21 * scale;

  // Rounded Legs + Shoes
  const legOff = 0.105 * Math.max(0.88, tw);
  const legR = 0.078 * limb;
  for (const side of [-legOff, legOff]) {
    if (isSeated) {
      addLimb([side, yHip, 0], [side, yHip - 0.06 * scale, 0.26], legR, pantsMat);
      addLimb([side, yHip - 0.06 * scale, 0.26], [side, 0.07, 0.30], legR * 0.9, pantsMat);
    } else {
      addLimb([side, yHip, 0], [side * 1.06, 0.07, 0], legR, pantsMat);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.075 * limb, 10, 8), shoeMat);
      shoe.position.set(side * 1.06, 0.055, 0.05);
      shoe.scale.set(0.95, 0.72, 1.35);
      group.add(shoe);
    }
  }

  // Smooth Rounded Torso scaled by bodyType
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.34 * scale, 8, 16), jacketMat);
  torso.position.set(0, yHip + 0.26 * scale, 0);
  torso.scale.set(tw * 1.12, 1.0, td * 0.88);
  group.add(torso);

  // Rounded Shoulder Bar
  const shOff = 0.115 * tw;
  const shR = 0.105 * Math.max(0.85, (tw + td) * 0.5);
  addLimb([-shOff, yShoulder - 0.03 * scale, 0], [shOff, yShoulder - 0.03 * scale, 0], shR, jacketMat);

  if (member.bodyType === "sturdy") {
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.175 * td, 14, 12), jacketMat);
    belly.position.set(0, yHip + 0.17 * scale, 0.035);
    belly.scale.set(1.1, 0.95, 0.98);
    group.add(belly);
  }

  // Neck
  addLimb([0, yShoulder + 0.01 * scale, 0], [0, headY - 0.08 * scale, 0], 0.052 * headS, skinMat);

  // Posed Rounded Arms + Hands
  const armX = shOff + shR * 0.72;
  const armR = 0.058 * limb;
  let lHa = [-armX * 1.05, yHip + 0.04 * scale, 0.10];
  let rHa = [armX * 1.05, yHip + 0.04 * scale, 0.10];
  if (member.role === "Vocal") {
    rHa = [armX * 0.42, yShoulder - 0.06 * scale, 0.32];
  } else if (member.role === "Guitar" || member.role === "Bass") {
    lHa = [-0.02, yHip + 0.12 * scale, 0.24];
    rHa = [0.40, yHip + 0.28 * scale, 0.24];
  } else if (member.role === "Drums" || member.role === "Keyboard") {
    lHa = [-0.24, yHip + 0.16 * scale, 0.34];
    rHa = [0.24, yHip + 0.16 * scale, 0.34];
  }
  addLimb([-armX, yShoulder - 0.04 * scale, 0], lHa, armR, sleeveMat);
  addLimb([armX, yShoulder - 0.04 * scale, 0], rHa, armR, sleeveMat);

  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.054 * limb, 10, 8), skinMat);
  lHand.position.set(...lHa);
  group.add(lHand);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.054 * limb, 10, 8), skinMat);
  rHand.position.set(...rHa);
  group.add(rHand);

  // Rounded Head Sphere + Rear/Top Hair Dome
  const headR = 0.132 * headS;
  const head = new THREE.Mesh(new THREE.SphereGeometry(headR, 16, 14), skinMat);
  head.position.set(0, headY, 0);
  group.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.045, 16, 14), hairMat);
  hair.position.set(0, headY + 0.03 * headS, -0.028 * headS);
  group.add(hair);

  // Colored floor ring under member
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28 * Math.max(0.9, tw * 0.9), 0.36 * Math.max(0.9, tw * 0.9), 24),
    new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.015;
  group.add(ring);

  return { group, labelLocalY: headY + 0.36 };
}

function createEquipmentMesh(eq, floorY, ceilingH, accentGlowHex, smokeNodes) {
  const g = new THREE.Group();
  g.position.set(eq.x, floorY, eq.z);
  g.rotation.y = (eq.facingDeg * Math.PI) / 180;
  const sc = clamp(eq.scale, 0.55, 2.0);
  g.scale.setScalar(sc);

  const darkCab = new THREE.MeshStandardMaterial({ color: 0x1c1f28, roughness: 0.72, metalness: 0.18 });
  const midCab = new THREE.MeshStandardMaterial({ color: 0x262b38, roughness: 0.65, metalness: 0.22 });
  const grillMat = new THREE.MeshStandardMaterial({ color: 0x3a4052, roughness: 0.85, metalness: 0.3 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b6, roughness: 0.35, metalness: 0.78 });
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(accentGlowHex) });

  const et = eq.equipType;
  if (et === "pa_speaker") {
    const sub = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.0, 0.78), darkCab);
    sub.position.y = 0.5;
    g.add(sub);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.92, 0.66), midCab);
    top.position.y = 1.48;
    g.add(top);
    const gr = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.76, 0.03), grillMat);
    gr.position.set(0, 1.48, 0.34);
    g.add(gr);
  } else if (et === "monitor") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.30, 0.38), darkCab);
    body.position.y = 0.15;
    body.rotation.x = -0.32;
    g.add(body);
    const gr = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.19, 0.02), grillMat);
    gr.position.set(0, 0.19, 0.19);
    gr.rotation.x = -0.32;
    g.add(gr);
  } else if (et === "guitar_amp") {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.88, 0.38), darkCab);
    cab.position.y = 0.44;
    g.add(cab);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.30, 0.32), midCab);
    head.position.y = 1.04;
    g.add(head);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.025), new THREE.MeshStandardMaterial({ color: 0xd7ac44, roughness: 0.35, metalness: 0.7 }));
    panel.position.set(0, 1.00, 0.17);
    g.add(panel);
  } else if (et === "bass_amp") {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.70, 1.24, 0.46), darkCab);
    cab.position.y = 0.62;
    g.add(cab);
    const gr = new THREE.Mesh(new THREE.BoxGeometry(0.60, 1.04, 0.025), grillMat);
    gr.position.set(0, 0.60, 0.24);
    g.add(gr);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.22, 0.36), midCab);
    head.position.y = 1.36;
    g.add(head);
  } else if (et === "mic_stand") {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.035, 14), darkCab);
    base.position.y = 0.018;
    g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 1.44, 8), metalMat);
    pole.position.y = 0.72;
    g.add(pole);
    const mic = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), metalMat);
    mic.position.set(0, 1.48, 0.12);
    g.add(mic);
  } else if (et === "dj_booth") {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.04, 0.70), darkCab);
    desk.position.y = 0.52;
    g.add(desk);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.57, 0.05, 0.72), glowMat);
    trim.position.y = 1.03;
    g.add(trim);
    const jogMat = new THREE.MeshBasicMaterial({ color: 0xb06eff });
    for (const sx of [-0.36, 0.36]) {
      const jog = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 18), jogMat);
      jog.position.set(sx, 1.08, 0);
      g.add(jog);
    }
  } else if (et === "smoke_machine") {
    const unit = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.50), midCab);
    unit.position.y = 0.14;
    g.add(unit);
    const noz = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.05), glowMat);
    noz.position.set(0, 0.16, 0.26);
    g.add(noz);

    const hazeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(accentGlowHex).lerp(new THREE.Color("#dbeafe"), 0.55),
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.38 + i * 0.24, 12, 10), hazeMat);
      puff.position.set((i - 1) * 0.12, 0.42 + i * 0.45, 0.65 + i * 0.55);
      g.add(puff);
      smokeNodes.push({ mesh: puff, baseY: puff.position.y, phase: i * 1.7 + eq.id });
    }
  } else if (et === "truss_pillar") {
    const towerH = Math.max(2.0, Math.min((ceilingH - floorY - 0.35) / sc, 3.4));
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.10, 0.65), darkCab);
    base.position.y = 0.05;
    g.add(base);
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, towerH, 0.28), metalMat);
    col.position.y = towerH * 0.5;
    g.add(col);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.26), darkCab);
    lamp.position.y = towerH + 0.11;
    g.add(lamp);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), glowMat);
    lens.position.set(0, towerH + 0.11, 0.13);
    g.add(lens);
  }
  return g;
}

// =====================================================================
// Interactive Three.js 3D Concert Viewport (Mouse + Touch)
// =====================================================================
export class ConcertViewport3D {
  constructor(mountEl, labelsEl, hudEl, title) {
    this.mountEl = mountEl;
    this.labelsEl = labelsEl;
    this.hudEl = hudEl;
    this.title = title;
    this.subtitle = "";

    this.state = null;
    this.excludeMemberId = null;
    this.cameraClearanceXZ = null;

    this.options = {
      showSpotlights: true,
      showAudience: true,
      showLabels: true,
      effectPenlight: true,
      effectJump: false,
      effectWave: false,
    };

    this.camMode = "fps"; // fps | orbit
    this.camPos = new THREE.Vector3(7, 1.65, 13);
    this.camTarget = new THREE.Vector3(7, 1.8, 3);
    this.yaw = Math.PI;
    this.pitch = 0.05;
    this.orbitDist = 14;
    this.fov = 58;
    this.defaultCam = null;

    this.memberLabels = []; // { el, worldPos }
    this.lightstickMesh = null;
    this.armMesh = null;
    this.lightstickData = [];
    this.audienceAnim = null; // Stores InstancedMeshes & base transforms for jump/wave animation!
    this.smokeNodes = [];

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.mountEl.prepend(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.fov, 1.6, 0.12, 220);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.mountEl);

    this._bindControls();
    this.resize();
  }

  resize() {
    const w = Math.max(100, this.mountEl.clientWidth);
    const h = Math.max(100, this.mountEl.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  setScene(state, excludeMemberId = null, cameraClearanceXZ = null) {
    this.state = state;
    this.excludeMemberId = excludeMemberId;
    this.cameraClearanceXZ = cameraClearanceXZ;
    this.rebuildScene();
  }

  configureCamera(mode, posArr, lookArr, fov = 58, saveDefault = true) {
    this.camMode = mode;
    this.camPos.set(...posArr);
    this.camTarget.set(...lookArr);
    const dx = lookArr[0] - posArr[0];
    const dy = lookArr[1] - posArr[1];
    const dz = lookArr[2] - posArr[2];
    const horiz = Math.hypot(dx, dz);
    this.orbitDist = Math.max(1.0, Math.sqrt(dx * dx + dy * dy + dz * dz));
    this.yaw = Math.atan2(dx, dz);
    this.pitch = clamp(Math.atan2(dy, Math.max(1e-4, horiz)), -1.42, 1.42);
    this.fov = fov;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();

    if (saveDefault) {
      this.defaultCam = {
        mode: this.camMode,
        pos: this.camPos.clone(),
        target: this.camTarget.clone(),
        yaw: this.yaw,
        pitch: this.pitch,
        orbitDist: this.orbitDist,
        fov: this.fov,
      };
    }
    this._applyCameraTransform();
    this.rebuildScene();
  }

  setCameraMode(mode) {
    if (this.camMode === mode) return;
    if (mode === "orbit" && this.state) {
      const v = this.state.venue;
      this.camTarget.set(v.width * 0.5, v.stageHeight + 1.0, v.depth * 0.45);
      this.orbitDist = Math.max(v.width, v.depth) * 0.95;
      this.yaw = Math.PI * 0.78;
      this.pitch = -0.45;
      this.camMode = "orbit";
    } else if (this.defaultCam) {
      this.camMode = "fps";
      this.camPos.copy(this.defaultCam.pos);
      this.yaw = this.defaultCam.yaw;
      this.pitch = this.defaultCam.pitch;
    }
    this._applyCameraTransform();
    this.rebuildScene();
  }

  resetView() {
    if (!this.defaultCam) return;
    this.camMode = this.defaultCam.mode;
    this.camPos.copy(this.defaultCam.pos);
    this.camTarget.copy(this.defaultCam.target);
    this.yaw = this.defaultCam.yaw;
    this.pitch = this.defaultCam.pitch;
    this.orbitDist = this.defaultCam.orbitDist;
    this.fov = this.defaultCam.fov;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this._applyCameraTransform();
    this.rebuildScene();
  }

  _getForwardRight() {
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    const fwd = new THREE.Vector3(sy * cp, sp, cy * cp).normalize();
    const right = new THREE.Vector3(-cy, 0, sy).normalize();
    return { fwd, right };
  }

  _applyCameraTransform() {
    const { fwd } = this._getForwardRight();
    if (this.camMode === "orbit") {
      this.camera.position.copy(this.camTarget).addScaledVector(fwd, -this.orbitDist);
      this.camera.lookAt(this.camTarget);
    } else {
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camPos.clone().add(fwd));
    }
    const p = this.camera.position;
    const modeLbl = this.camMode === "fps" ? "一人称目線" : "俯瞰オービット";
    this.hudEl.textContent = `${this.title} | ${modeLbl} (${p.x.toFixed(1)}m, ${p.y.toFixed(1)}m, ${p.z.toFixed(1)}m)`;
  }

  _bindControls() {
    const el = this.renderer.domElement;
    el.addEventListener("contextmenu", (e) => e.preventDefault());

    const activePointers = new Map();
    let prevCenter = null;
    let prevPinchDist = null;
    let lastTapTime = 0;

    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });

      if (activePointers.size === 1) {
        const now = performance.now();
        if (now - lastTapTime < 280) {
          this.resetView();
          lastTapTime = 0;
        } else {
          lastTapTime = now;
        }
      }
      prevCenter = null;
      prevPinchDist = null;
    });

    el.addEventListener("pointermove", (e) => {
      if (!activePointers.has(e.pointerId)) return;
      e.preventDefault();
      const prev = activePointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: prev.button });

      if (activePointers.size === 1) {
        const isPan = prev.button === 2 || prev.button === 1 || e.shiftKey;
        if (!isPan) {
          const sens = 0.0055;
          if (this.camMode === "fps") {
            this.yaw += dx * sens;
            this.pitch = clamp(this.pitch + dy * sens, -1.35, 1.35);
          } else {
            this.yaw += dx * sens * 1.15;
            this.pitch = clamp(this.pitch - dy * sens, -1.45, 0.45);
          }
        } else {
          this._panHorizontal(dx, dy);
        }
        this._applyCameraTransform();
      } else if (activePointers.size === 2) {
        // Two-finger pinch zoom + pan on smartphone/tablet!
        const pts = [...activePointers.values()];
        const cx = (pts[0].x + pts[1].x) * 0.5;
        const cy = (pts[0].y + pts[1].y) * 0.5;
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (prevCenter && prevPinchDist) {
          const panDx = cx - prevCenter.x;
          const panDy = cy - prevCenter.y;
          this._panHorizontal(panDx, panDy);
          const pinchDelta = dist - prevPinchDist;
          this._dolly(pinchDelta * 0.015);
          this._applyCameraTransform();
        }
        prevCenter = { x: cx, y: cy };
        prevPinchDist = dist;
      }
    });

    const release = (e) => {
      activePointers.delete(e.pointerId);
      prevCenter = null;
      prevPinchDist = null;
    };
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);

    el.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const steps = -Math.sign(e.deltaY);
        if (e.ctrlKey && this.camMode === "fps") {
          this.fov = clamp(this.fov - steps * 3.5, 28, 92);
          this.camera.fov = this.fov;
          this.camera.updateProjectionMatrix();
        } else {
          this._dolly(steps * 0.9);
        }
        this._applyCameraTransform();
      },
      { passive: false }
    );
  }

  _panHorizontal(dx, dy) {
    const { fwd, right } = this._getForwardRight();
    const fwdXZ = new THREE.Vector3(fwd.x, 0, fwd.z).normalize();
    const moveScale = this.camMode === "fps" ? 0.025 : Math.max(0.02, this.orbitDist * 0.0024);
    const mx = (-right.x * dx + fwdXZ.x * dy) * moveScale;
    const mz = (-right.z * dx + fwdXZ.z * dy) * moveScale;
    if (this.camMode === "fps") {
      this.camPos.x += mx;
      this.camPos.z += mz;
      if (this.state) {
        this.camPos.x = clamp(this.camPos.x, 0.4, this.state.venue.width - 0.4);
        this.camPos.z = clamp(this.camPos.z, 0.4, this.state.venue.depth - 0.4);
      }
    } else {
      this.camTarget.x += mx;
      this.camTarget.z += mz;
    }
  }

  _dolly(amount) {
    if (this.camMode === "orbit") {
      this.orbitDist = clamp(this.orbitDist * Math.pow(0.88, amount), 2.5, 95);
    } else {
      const { fwd } = this._getForwardRight();
      const fwdXZ = new THREE.Vector3(fwd.x, 0, fwd.z).normalize();
      this.camPos.addScaledVector(fwdXZ, amount);
      if (this.state) {
        this.camPos.x = clamp(this.camPos.x, 0.4, this.state.venue.width - 0.4);
        this.camPos.z = clamp(this.camPos.z, 0.4, this.state.venue.depth - 0.4);
      }
    }
  }

  rebuildScene() {
    // Clear existing scene objects & DOM labels
    while (this.scene.children.length > 0) {
      this.scene.remove(this.scene.children[0]);
    }
    this.labelsEl.innerHTML = "";
    this.memberLabels = [];
    this.lightstickMesh = null;
    this.armMesh = null;
    this.lightstickData = [];
    this.audienceAnim = null;
    this.smokeNodes = [];

    if (!this.state) return;
    const st = this.state;
    const v = st.venue;
    const theme = st.theme;
    const w = v.width;
    const d = v.depth;
    const h = v.height;
    const sh = v.stageHeight;

    this.scene.background = new THREE.Color(theme.skyTop);
    this.scene.fog = new THREE.FogExp2(new THREE.Color(theme.skyTop), theme.bright ? 0.005 : 0.015);

    // Base Lighting
    this.scene.add(new THREE.AmbientLight(0xdce8ff, theme.ambient));
    const hemi = new THREE.HemisphereLight(0xaecbff, 0x262838, theme.bright ? 0.8 : 0.45);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, theme.bright ? 0.9 : 0.55);
    dir.position.set(w * 0.6, h * 1.4, d * 0.4);
    this.scene.add(dir);

    // ---------------- Room Shell (inward-facing walls for cutaway orbit!) ----------------
    const floorMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.floorColor), roughness: 0.88, metalness: 0.05 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    floor.rotation.x = -Math.PI * 0.5;
    floor.position.set(w * 0.5, 0, d * 0.5);
    this.scene.add(floor);

    const grid = new THREE.GridHelper(Math.max(w, d), Math.max(8, Math.round(Math.max(w, d) / 2)), 0x3a4a6b, 0x24304a);
    grid.position.set(w * 0.5, 0.012, d * 0.5);
    grid.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    this.scene.add(grid);

    const wallMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.wallColor), roughness: 0.9, side: THREE.FrontSide });
    const ceilMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.wallColor).multiplyScalar(0.68), roughness: 0.95, side: THREE.FrontSide });

    // Ceiling (faces -Y)
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilMat);
    ceil.rotation.x = Math.PI * 0.5;
    ceil.position.set(w * 0.5, h, d * 0.5);
    this.scene.add(ceil);

    // Stage Back Wall at z = 0 (faces +Z)
    const backStageWall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    backStageWall.position.set(w * 0.5, h * 0.5, 0);
    this.scene.add(backStageWall);

    // Glowing Stage Backdrop Banner
    const bW = Math.max(2, w * 0.8);
    const bH = Math.max(1.4, h * 0.55);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(bW, bH),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(theme.wallColor).lerp(new THREE.Color(theme.stageEdgeGlow), 0.25),
        emissive: new THREE.Color(theme.stageEdgeGlow),
        emissiveIntensity: 0.08,
        roughness: 0.7,
      })
    );
    banner.position.set(w * 0.5, Math.min(h - bH * 0.5 - 0.3, sh + bH * 0.5 + 0.5), 0.05);
    this.scene.add(banner);

    // Rear Audience Wall at z = d (faces -Z)
    const rearWall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    rearWall.rotation.y = Math.PI;
    rearWall.position.set(w * 0.5, h * 0.5, d);
    this.scene.add(rearWall);

    // EXIT sign + door on rear audience wall
    const doorW = Math.min(2.4, w * 0.22);
    const doorH = Math.min(2.3, h * 0.55);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(doorW, doorH), new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.8 }));
    door.rotation.y = Math.PI;
    door.position.set(w * 0.5, doorH * 0.5, d - 0.04);
    this.scene.add(door);
    const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.30), new THREE.MeshBasicMaterial({ color: 0x28e173 }));
    exitSign.rotation.y = Math.PI;
    exitSign.position.set(w * 0.5, doorH + 0.32, d - 0.05);
    this.scene.add(exitSign);

    // Side Walls (x=0 faces +X, x=w faces -X)
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wallMat);
    leftWall.rotation.y = Math.PI * 0.5;
    leftWall.position.set(0, h * 0.5, d * 0.5);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wallMat);
    rightWall.rotation.y = -Math.PI * 0.5;
    rightWall.position.set(w, h * 0.5, d * 0.5);
    this.scene.add(rightWall);

    // ---------------- Custom Extruded 3D Stage Platform ----------------
    const stagePoly = st.getStagePolygon();
    const shape = new THREE.Shape();
    stagePoly.forEach(([px, pz], i) => {
      // Shape is in XY, then rotated -90° around X so (x, y) -> (x, 0, -y)
      if (i === 0) shape.moveTo(px, -pz);
      else shape.lineTo(px, -pz);
    });
    shape.closePath();

    if (sh > 0.02) {
      const geo = new THREE.ExtrudeGeometry(shape, { depth: sh, bevelEnabled: false });
      geo.rotateX(-Math.PI * 0.5);
      const stageTopMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.stageColor), roughness: 0.65, metalness: 0.12 });
      const stageSideMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.stageColor).multiplyScalar(0.55), roughness: 0.85 });
      const stageMesh = new THREE.Mesh(geo, [stageTopMat, stageSideMat]);
      this.scene.add(stageMesh);
    }

    // Neon LED strip along stage boundary edge
    const bPts = st.getBoundaryPolyline(28);
    const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.stageEdgeGlow) });
    for (let i = 0; i < bPts.length - 1; i++) {
      const [x0, z0] = bPts[i];
      const [x1, z1] = bPts[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 1e-4) continue;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.06), ledMat);
      strip.position.set((x0 + x1) * 0.5, Math.max(0.03, sh - 0.02), (z0 + z1) * 0.5);
      strip.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      this.scene.add(strip);
    }

    // ---------------- Overhead Trusses & User Spotlights ----------------
    const trussY = Math.max(sh + 2.4, h - 0.72);
    const frontTrussZ = clamp(st.boundary.baseDepth - 0.35, 1.5, d - 1.5);
    const rearTrussZ = Math.max(0.8, st.boundary.baseDepth * 0.28);
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x8c96a8, roughness: 0.38, metalness: 0.78 });

    for (const tz of [frontTrussZ, rearTrussZ]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.22, 0.22), trussMat);
      bar.position.set(w * 0.5, trussY, tz);
      this.scene.add(bar);
    }

    const lampHousingMat = new THREE.MeshStandardMaterial({ color: 0x1e2028, roughness: 0.6, metalness: 0.4 });
    const realSpotBudget = 6; // Keep shader count super fast on mobile GPUs!
    st.spotlights.forEach((sp, idx) => {
      const ly = trussY - 0.2;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.28), lampHousingMat);
      housing.position.set(sp.x, ly, sp.z);
      this.scene.add(housing);

      const spColor = new THREE.Color(sp.color);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: spColor }));
      lens.position.set(sp.x, ly - 0.1, sp.z);
      this.scene.add(lens);

      if (this.options.showSpotlights) {
        // Soft halo sprite around lamp
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: makeGlowTexture(sp.color),
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        sprite.position.set(sp.x, ly - 0.1, sp.z);
        const hs = 1.15 * Math.max(0.5, sp.intensity);
        sprite.scale.set(hs, hs, 1);
        this.scene.add(sprite);

        const targetY = st.isOnStage(sp.targetX, sp.targetZ) ? sh : 0;
        const topV = new THREE.Vector3(sp.x, ly - 0.1, sp.z);
        const botV = new THREE.Vector3(sp.targetX, targetY + 0.02, sp.targetZ);
        const beamVec = new THREE.Vector3().subVectors(botV, topV);
        const beamLen = Math.max(0.5, beamVec.length());

        // Volumetric translucent cone
        const coneGeo = new THREE.ConeGeometry(Math.max(0.45, sp.spread), beamLen, 20, 1, true);
        const coneMat = new THREE.MeshBasicMaterial({
          color: spColor,
          transparent: true,
          opacity: clamp((theme.bright ? 0.07 : 0.14) * sp.intensity, 0.03, 0.24),
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.copy(topV).addScaledVector(beamVec, 0.5);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), beamVec.clone().normalize());
        this.scene.add(cone);

        // Floor light pool
        const pool = new THREE.Mesh(
          new THREE.CircleGeometry(Math.max(0.45, sp.spread) * 0.9, 24),
          new THREE.MeshBasicMaterial({
            color: spColor,
            transparent: true,
            opacity: clamp(0.24 * sp.intensity, 0.05, 0.35),
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        pool.rotation.x = -Math.PI * 0.5;
        pool.position.set(sp.targetX, targetY + 0.022, sp.targetZ);
        this.scene.add(pool);

        // Actual Three.js SpotLight for real stage/member illumination
        if (idx < realSpotBudget) {
          const light = new THREE.SpotLight(spColor, 18 * sp.intensity, beamLen * 2.2, Math.atan2(sp.spread, beamLen) * 1.35, 0.65, 1.3);
          light.position.copy(topV);
          light.target.position.copy(botV);
          this.scene.add(light);
          this.scene.add(light.target);
        }
      }
    });

    // ---------------- User-placed Equipment ----------------
    for (const eq of st.equipment) {
      const eqY = st.isOnStage(eq.x, eq.z) ? sh : 0;
      this.scene.add(createEquipmentMesh(eq, eqY, h, theme.stageEdgeGlow, this.smokeNodes));
    }

    // Rear FOH mixing desk if deep enough
    if (d - st.maxStageDepth() > 6.0) {
      const fohZ = d - 2.1;
      const fohW = Math.min(3.2, w * 0.26);
      const desk = new THREE.Mesh(new THREE.BoxGeometry(fohW, 1.04, 1.1), new THREE.MeshStandardMaterial({ color: 0x20242e, roughness: 0.7 }));
      desk.position.set(w * 0.5, 0.52, fohZ);
      this.scene.add(desk);
      const scr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.05), new THREE.MeshBasicMaterial({ color: 0x3aaaf0 }));
      scr.position.set(w * 0.5, 1.24, fohZ - 0.25);
      this.scene.add(scr);
    }

    // ---------------- Band Members (Human rounded 3D OR 2.5D Pop-Up Bear!) ----------------
    const isBear25D = v.characterStyle === "bear25d";
    const effExclude = this.camMode === "fps" ? this.excludeMemberId : null;
    for (const m of st.members) {
      const excludeBody = effExclude !== null && m.id === effExclude;
      const { group, labelLocalY } = isBear25D
        ? createBear25DMember(m, sh, excludeBody)
        : createRoundedMember(m, sh, excludeBody);
      this.scene.add(group);

      if (!excludeBody && this.options.showLabels) {
        const tag = document.createElement("div");
        tag.className = "member-tag-3d";
        tag.textContent = m.name;
        tag.style.borderColor = m.color;
        this.labelsEl.appendChild(tag);
        this.memberLabels.push({ el: tag, worldPos: new THREE.Vector3(m.x, sh + labelLocalY, m.z) });
      }
    }

    // ---------------- Rounded 3D Audience Crowd (Standing packed OR Seated neat rows!) ----------------
    if (this.options.showAudience) {
      const seed = Math.round(w * 100) * 997 + Math.round(d * 100) * 31 + Math.round(st.boundary.baseDepth * 10);
      const rng = mulberry32(seed);
      const density = clamp(v.audienceDensity, 0, 1);
      const isSeatedMode = v.audienceMode === "seated";

      const hasFOH = d - st.maxStageDepth() > 6.0;
      const fohHalfW = Math.min(3.2, w * 0.26) * 0.5 + 0.35;
      const fohMinZ = d - 2.85;
      const fohMaxZ = d - 1.35;
      const effClear = this.camMode === "fps" ? this.cameraClearanceXZ : null;

      const shirtColors = [0x2e344a, 0x403046, 0x2a3e4e, 0x4a363a, 0x363e48, 0x4e425c].map((c) => new THREE.Color(c));
      const hairColors = [0x201e28, 0x302622, 0x1a1c24, 0x3e2e26].map((c) => new THREE.Color(c));
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0bca0, roughness: 0.7 });
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
      const hairMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 });

      if (isSeatedMode) {
        // ---- SEATED MODE: Perfectly aligned concert rows with center/side aisles + chairs ----
        const audArea = Math.max(1, st.audienceArea());
        let seatSpacingX = 0.58;
        let rowSpacingZ = 0.94;
        const maxSeats = 1400;
        const estSeats = audArea / (seatSpacingX * rowSpacingZ);
        if (estSeats > maxSeats) {
          const s = Math.sqrt(estSeats / maxSeats);
          seatSpacingX *= s;
          rowSpacingZ *= s;
        }

        const aisleCenters = [];
        const aisleHalfW = 0.62;
        if (w >= 20.0) {
          aisleCenters.push(w * 0.33, w * 0.67);
        } else if (w >= 9.0) {
          aisleCenters.push(w * 0.5);
        }

        const seats = [];
        const minZAll = Math.max(0.8, Math.min(...st.getBoundaryPolyline().map((p) => p[1])) + 0.85);
        const sideMargin = Math.max(0.65, Math.min(1.1, w * 0.06));
        const usableW = Math.max(1.0, w - sideMargin * 2);
        const colCount = Math.max(1, Math.floor(usableW / seatSpacingX));
        const startX = (w - (colCount - 1) * seatSpacingX) * 0.5;

        for (let gz = minZAll; gz <= d - 0.72; gz += rowSpacingZ) {
          for (let ci = 0; ci < colCount; ci++) {
            const sx = startX + ci * seatSpacingX;
            if (aisleCenters.some((ac) => Math.abs(sx - ac) < aisleHalfW)) continue;
            const frontZ = st.depthAtX(sx) + 0.72;
            if (gz < frontZ) continue;
            if (hasFOH && Math.abs(sx - w * 0.5) < fohHalfW && gz >= fohMinZ && gz <= fohMaxZ) continue;

            const depthFrac = clamp((gz - frontZ) / Math.max(1, d - frontZ), 0, 1);
            const centerDist = Math.abs(sx - w * 0.5) / Math.max(1, w * 0.5);
            const priority = depthFrac * 0.65 + centerDist * 0.22 + rng() * 0.13;

            let blockedByCamera = false;
            if (effClear) {
              const dx = sx - effClear[0];
              const dz = gz - effClear[1];
              if (dx * dx + dz * dz < 0.78 * 0.78) blockedByCamera = true;
            }

            seats.push({
              x: sx,
              z: gz,
              priority,
              blockedByCamera,
              ph: 1.56 + rng() * 0.20,
              bw: 0.92 + rng() * 0.16,
              shirtIdx: Math.floor(rng() * 6),
              hairIdx: Math.floor(rng() * 4),
              hasStick: this.options.effectPenlight && rng() < 0.36,
              stickSide: rng() < 0.5 ? 1 : -1,
              stickUseTheme: rng() < 0.62,
              phase: rng() * Math.PI * 2,
              speed: 2.5 + rng() * 1.4,
            });
          }
        }

        // Render ALL aligned chairs (even unoccupied ones!) via InstancedMesh
        if (seats.length > 0) {
          const cushionMat = new THREE.MeshStandardMaterial({
            color: 0x9b2c3d,
            emissive: 0x26080e,
            emissiveIntensity: 0.45,
            roughness: 0.68,
            metalness: 0.1,
          });
          const frameMat = new THREE.MeshStandardMaterial({ color: 0x7b88a1, roughness: 0.38, metalness: 0.72 });
          const seatPadGeo = new THREE.BoxGeometry(0.46, 0.06, 0.44);
          const backGeo = new THREE.BoxGeometry(0.46, 0.48, 0.06);
          const baseGeo = new THREE.BoxGeometry(0.44, 0.42, 0.05);

          const seatPadIM = new THREE.InstancedMesh(seatPadGeo, cushionMat, seats.length);
          const backIM = new THREE.InstancedMesh(backGeo, cushionMat, seats.length);
          const frameIM = new THREE.InstancedMesh(baseGeo, frameMat, seats.length);
          seatPadIM.frustumCulled = false;
          backIM.frustumCulled = false;
          frameIM.frustumCulled = false;
          const dummy = new THREE.Object3D();

          seats.forEach((s, i) => {
            // Seat cushion at y = 0.44m
            dummy.position.set(s.x, 0.44, s.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            seatPadIM.setMatrixAt(i, dummy.matrix);

            // Backrest behind seated person (+Z side, facing stage -Z)
            dummy.position.set(s.x, 0.69, s.z + 0.20);
            dummy.rotation.set(0.12, 0, 0);
            dummy.updateMatrix();
            backIM.setMatrixAt(i, dummy.matrix);

            // Support leg frame
            dummy.position.set(s.x, 0.21, s.z + 0.16);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            frameIM.setMatrixAt(i, dummy.matrix);
          });

          seatPadIM.instanceMatrix.needsUpdate = true;
          backIM.instanceMatrix.needsUpdate = true;
          frameIM.instanceMatrix.needsUpdate = true;
          this.scene.add(seatPadIM, backIM, frameIM);

          // Seated audience members filling density% of chairs (front/center first)
          if (density > 0.01) {
            const occupiable = seats.filter((s) => !s.blockedByCamera).sort((a, b) => a.priority - b.priority);
            const occCount = density >= 0.995 ? occupiable.length : Math.max(1, Math.round(occupiable.length * density));
            const seatedCrowd = occupiable.slice(0, occCount);

            if (seatedCrowd.length > 0) {
              const stickPeople = seatedCrowd.filter((c) => c.hasStick);
              const armGeo = new THREE.CapsuleGeometry(0.044, 0.30, 4, 8);
              const stickGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.30, 6);
              const armIM = stickPeople.length > 0 ? new THREE.InstancedMesh(armGeo, bodyMat, stickPeople.length) : null;
              const stickIM =
                stickPeople.length > 0
                  ? new THREE.InstancedMesh(stickGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), stickPeople.length)
                  : null;
              if (armIM) armIM.frustumCulled = false;
              if (stickIM) stickIM.frustumCulled = false;

              if (isBear25D) {
                // 2.5D Seated Pop-Up Bear Audience Standees in random vibrant colors!
                const cardGeo = new THREE.PlaneGeometry(0.76, 0.95);
                const buckets = AUDIENCE_BEAR_COLORS.map((hex) => ({ hex, items: [] }));
                seatedCrowd.forEach((c, i) => {
                  const colIdx = Math.floor(((c.phase * 13.7 + i * 3.1) % 1) * AUDIENCE_BEAR_COLORS.length);
                  const bIdx = Math.abs(colIdx) % AUDIENCE_BEAR_COLORS.length;
                  buckets[bIdx].items.push({ c, i, hex: buckets[bIdx].hex });
                });

                const animBuckets = [];
                let stickIdx = 0;
                for (const bucket of buckets) {
                  if (bucket.items.length === 0) continue;
                  const bearFrontTex = makeBear25DTexture({ furHex: bucket.hex, accentHex: bucket.hex, isBack: false, isAudience: true, seated: true });
                  const bearBackTex = makeBear25DTexture({ furHex: bucket.hex, accentHex: bucket.hex, isBack: true, isAudience: true, seated: true });
                  const cardFrontMat = new THREE.MeshStandardMaterial({
                    map: bearFrontTex,
                    alphaTest: 0.45,
                    roughness: 0.4,
                    emissive: new THREE.Color(0xffffff),
                    emissiveMap: bearFrontTex,
                    emissiveIntensity: 0.22,
                  });
                  const cardBackMat = new THREE.MeshStandardMaterial({
                    map: bearBackTex,
                    alphaTest: 0.45,
                    roughness: 0.42,
                    emissive: new THREE.Color(0xffffff),
                    emissiveMap: bearBackTex,
                    emissiveIntensity: 0.18,
                  });
                  const frontIM = new THREE.InstancedMesh(cardGeo, cardFrontMat, bucket.items.length);
                  const backIM2 = new THREE.InstancedMesh(cardGeo, cardBackMat, bucket.items.length);
                  frontIM.frustumCulled = false;
                  backIM2.frustumCulled = false;

                  const animItems = [];
                  bucket.items.forEach(({ c, i, hex }, localIdx) => {
                    const sc = c.ph / 1.66;
                    const cy = 0.44 + 0.46 * sc;
                    dummy.position.set(c.x, cy, c.z - 0.015);
                    dummy.rotation.set(0, Math.PI, 0);
                    dummy.scale.set(sc * c.bw, sc, 1);
                    dummy.updateMatrix();
                    frontIM.setMatrixAt(localIdx, dummy.matrix);

                    dummy.position.set(c.x, cy, c.z + 0.015);
                    dummy.rotation.set(0, 0, 0);
                    dummy.updateMatrix();
                    backIM2.setMatrixAt(localIdx, dummy.matrix);

                    animItems.push({ x: c.x, z: c.z, cy, sx: sc * c.bw, sy: sc, phase: c.phase });

                    if (c.hasStick && armIM && stickIM) {
                      const side = c.stickSide * 0.26 * c.bw;
                      const stickHex = c.stickUseTheme ? theme.glowstickColor : theme.spotColors[i % theme.spotColors.length];
                      armIM.setColorAt(stickIdx, new THREE.Color(hex));
                      stickIM.setColorAt(stickIdx, new THREE.Color(stickHex));
                      this.lightstickData.push({ px: c.x + side, py: 0.90 * sc, pz: c.z - 0.05, phase: c.phase, speed: c.speed });
                      stickIdx++;
                    }
                  });
                  frontIM.instanceMatrix.needsUpdate = true;
                  backIM2.instanceMatrix.needsUpdate = true;
                  this.scene.add(frontIM, backIM2);
                  animBuckets.push({ frontIM, backIM: backIM2, items: animItems });
                }

                this.audienceAnim = {
                  mode: "seated_bear_buckets",
                  venueW: w,
                  buckets: animBuckets,
                };
              } else {
                const torsoGeo = new THREE.CapsuleGeometry(0.16, 0.36, 4, 10);
                const lapGeo = new THREE.CapsuleGeometry(0.145, 0.26, 4, 8);
                const headGeo = new THREE.SphereGeometry(0.122, 10, 8);
                const hairGeo = new THREE.SphereGeometry(0.128, 10, 8);

                const torsoIM = new THREE.InstancedMesh(torsoGeo, bodyMat, seatedCrowd.length);
                const lapIM = new THREE.InstancedMesh(lapGeo, new THREE.MeshStandardMaterial({ color: 0x222838, roughness: 0.86 }), seatedCrowd.length);
                const headIM = new THREE.InstancedMesh(headGeo, skinMat, seatedCrowd.length);
                const hairIM = new THREE.InstancedMesh(hairGeo, hairMat, seatedCrowd.length);
                torsoIM.frustumCulled = false;
                lapIM.frustumCulled = false;
                headIM.frustumCulled = false;
                hairIM.frustumCulled = false;

                let stickIdx = 0;
                seatedCrowd.forEach((c, i) => {
                  const sitScale = c.ph / 1.68;
                  const shY = 0.46 + 0.52 * sitScale;
                  const headY = shY + 0.19 * sitScale;

                  dummy.position.set(c.x, 0.46 + 0.28 * sitScale, c.z + 0.03);
                  dummy.rotation.set(0, 0, 0);
                  dummy.scale.set(c.bw * 1.18, sitScale, c.bw * 0.80);
                  dummy.updateMatrix();
                  torsoIM.setMatrixAt(i, dummy.matrix);
                  torsoIM.setColorAt(i, shirtColors[c.shirtIdx]);

                  dummy.position.set(c.x, 0.50, c.z - 0.12);
                  dummy.rotation.set(Math.PI * 0.5, 0, 0);
                  dummy.scale.set(c.bw * 1.12, 1.0, 0.72);
                  dummy.updateMatrix();
                  lapIM.setMatrixAt(i, dummy.matrix);

                  dummy.position.set(c.x, headY, c.z + 0.01);
                  dummy.rotation.set(0, 0, 0);
                  dummy.scale.set(1, 1, 1);
                  dummy.updateMatrix();
                  headIM.setMatrixAt(i, dummy.matrix);

                  dummy.position.set(c.x, headY + 0.025, c.z + 0.044);
                  dummy.updateMatrix();
                  hairIM.setMatrixAt(i, dummy.matrix);
                  hairIM.setColorAt(i, hairColors[c.hairIdx]);

                  if (c.hasStick && armIM && stickIM) {
                    const side = c.stickSide * 0.20 * c.bw;
                    const stickHex = c.stickUseTheme ? theme.glowstickColor : theme.spotColors[i % theme.spotColors.length];
                    armIM.setColorAt(stickIdx, shirtColors[c.shirtIdx]);
                    stickIM.setColorAt(stickIdx, new THREE.Color(stickHex));
                    this.lightstickData.push({ px: c.x + side, py: shY - 0.02, pz: c.z - 0.04, phase: c.phase, speed: c.speed });
                    stickIdx++;
                  }
                });

                torsoIM.instanceMatrix.needsUpdate = true;
                if (torsoIM.instanceColor) torsoIM.instanceColor.needsUpdate = true;
                lapIM.instanceMatrix.needsUpdate = true;
                headIM.instanceMatrix.needsUpdate = true;
                hairIM.instanceMatrix.needsUpdate = true;
                if (hairIM.instanceColor) hairIM.instanceColor.needsUpdate = true;
                this.scene.add(torsoIM, lapIM, headIM, hairIM);

                this.audienceAnim = {
                  mode: "seated_human",
                  venueW: w,
                  torsoIM,
                  headIM,
                  hairIM,
                  items: seatedCrowd.map((c) => {
                    const sitScale = c.ph / 1.68;
                    const shY = 0.46 + 0.52 * sitScale;
                    const headY = shY + 0.19 * sitScale;
                    return {
                      x: c.x,
                      z: c.z,
                      torsoY: 0.46 + 0.28 * sitScale,
                      torsoSX: c.bw * 1.18,
                      torsoSY: sitScale,
                      torsoSZ: c.bw * 0.80,
                      headY,
                      phase: c.phase,
                    };
                  }),
                };
              }

              if (armIM && stickIM) {
                if (armIM.instanceColor) armIM.instanceColor.needsUpdate = true;
                if (stickIM.instanceColor) stickIM.instanceColor.needsUpdate = true;
                this.armMesh = armIM;
                this.lightstickMesh = stickIM;
                this._updateLightstickInstances(0);
                this.scene.add(armIM, stickIM);
              }
            }
          }
        }
      } else if (density > 0.01) {
        // ---- STANDING MODE: Shoulder-to-shoulder staggered packed crowd at 100% ----
        const audArea = Math.max(1, st.audienceArea());
        let spacingX = 0.49;
        let spacingZ = 0.47;
        const maxInstances = 1800;
        const estSlots = audArea / (spacingX * spacingZ);
        let sizeBoost = 1.0;
        if (estSlots > maxInstances) {
          const scaleUp = Math.sqrt(estSlots / maxInstances);
          spacingX *= scaleUp;
          spacingZ *= scaleUp;
          sizeBoost = Math.min(1.45, Math.sqrt(scaleUp));
        }

        const candidates = [];
        let rowIdx = 0;
        const minZAll = Math.max(0.8, Math.min(...st.getBoundaryPolyline().map((p) => p[1])) + 0.52);
        for (let gz = minZAll; gz <= d - 0.46; gz += spacingZ) {
          const xOffset = (rowIdx % 2) * (spacingX * 0.5);
          for (let gx = 0.36 + xOffset; gx <= w - 0.36; gx += spacingX) {
            const jx = (rng() - 0.5) * spacingX * 0.22;
            const jz = (rng() - 0.5) * spacingZ * 0.22;
            const ax = clamp(gx + jx, 0.32, w - 0.32);
            const az = clamp(gz + jz, 0.5, d - 0.4);
            const frontZ = st.depthAtX(ax) + 0.48;
            if (az < frontZ) continue;
            if (hasFOH && Math.abs(ax - w * 0.5) < fohHalfW && az >= fohMinZ && az <= fohMaxZ) continue;

            if (effClear) {
              const dx = ax - effClear[0];
              const dz = az - effClear[1];
              const distSq = dx * dx + dz * dz;
              const clearR = density >= 0.9 ? 0.92 : 1.55;
              if (distSq < clearR * clearR) continue;
              if (density < 0.9 && dz > -2.4 && dz < 0 && Math.abs(dx) < 0.95) continue;
            }

            const depthFrac = clamp((az - frontZ) / Math.max(1, d - frontZ), 0, 1);
            const priority = depthFrac * 0.62 + rng() * 0.38;
            candidates.push({
              ax,
              az,
              priority,
              ph: 1.54 + rng() * 0.24,
              bw: (0.94 + rng() * 0.20) * sizeBoost,
              shirtIdx: Math.floor(rng() * 6),
              hairIdx: Math.floor(rng() * 4),
              hasStick: this.options.effectPenlight && rng() < 0.42,
              stickSide: rng() < 0.5 ? 1 : -1,
              stickUseTheme: rng() < 0.6,
              phase: rng() * Math.PI * 2,
              speed: 2.8 + rng() * 1.8,
            });
          }
          rowIdx++;
        }

        candidates.sort((a, b) => a.priority - b.priority);
        const keepCount = density >= 0.995 ? candidates.length : Math.max(1, Math.round(candidates.length * density));
        const crowd = candidates.slice(0, keepCount);

        if (crowd.length > 0) {
          const stickCandidates = crowd.filter((c) => c.hasStick);
          const armGeo = new THREE.CapsuleGeometry(0.048, 0.34, 4, 8);
          const stickGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6);
          const armIM = stickCandidates.length > 0 ? new THREE.InstancedMesh(armGeo, bodyMat, stickCandidates.length) : null;
          const stickIM =
            stickCandidates.length > 0
              ? new THREE.InstancedMesh(stickGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), stickCandidates.length)
              : null;
          if (armIM) armIM.frustumCulled = false;
          if (stickIM) stickIM.frustumCulled = false;

          const dummy = new THREE.Object3D();
          let stickIdx = 0;

          if (isBear25D) {
            // 2.5D Standing Pop-Up Bear Audience Standees in random vibrant colors!
            const cardGeo = new THREE.PlaneGeometry(1.18, 1.48);
            const buckets = AUDIENCE_BEAR_COLORS.map((hex) => ({ hex, items: [] }));
            crowd.forEach((c, i) => {
              const colIdx = Math.floor(((c.phase * 13.7 + i * 3.1) % 1) * AUDIENCE_BEAR_COLORS.length);
              const bIdx = Math.abs(colIdx) % AUDIENCE_BEAR_COLORS.length;
              buckets[bIdx].items.push({ c, i, hex: buckets[bIdx].hex });
            });

            const animBuckets = [];
            for (const bucket of buckets) {
              if (bucket.items.length === 0) continue;
              const bearFrontTex = makeBear25DTexture({ furHex: bucket.hex, accentHex: bucket.hex, isBack: false, isAudience: true, seated: false });
              const bearBackTex = makeBear25DTexture({ furHex: bucket.hex, accentHex: bucket.hex, isBack: true, isAudience: true, seated: false });
              const cardFrontMat = new THREE.MeshStandardMaterial({
                map: bearFrontTex,
                alphaTest: 0.45,
                roughness: 0.4,
                emissive: new THREE.Color(0xffffff),
                emissiveMap: bearFrontTex,
                emissiveIntensity: 0.22,
              });
              const cardBackMat = new THREE.MeshStandardMaterial({
                map: bearBackTex,
                alphaTest: 0.45,
                roughness: 0.42,
                emissive: new THREE.Color(0xffffff),
                emissiveMap: bearBackTex,
                emissiveIntensity: 0.18,
              });
              const frontIM = new THREE.InstancedMesh(cardGeo, cardFrontMat, bucket.items.length);
              const backIM2 = new THREE.InstancedMesh(cardGeo, cardBackMat, bucket.items.length);
              frontIM.frustumCulled = false;
              backIM2.frustumCulled = false;

              const animItems = [];
              bucket.items.forEach(({ c, i, hex }, localIdx) => {
                const hScale = c.ph / 1.56;
                const cy = 0.74 * hScale;
                dummy.position.set(c.ax, cy, c.az - 0.015);
                dummy.rotation.set(0, Math.PI, 0);
                dummy.scale.set(hScale * c.bw * 0.92, hScale, 1);
                dummy.updateMatrix();
                frontIM.setMatrixAt(localIdx, dummy.matrix);

                dummy.position.set(c.ax, cy, c.az + 0.015);
                dummy.rotation.set(0, 0, 0);
                dummy.updateMatrix();
                backIM2.setMatrixAt(localIdx, dummy.matrix);

                animItems.push({ x: c.ax, z: c.az, cy, sx: hScale * c.bw * 0.92, sy: hScale, phase: c.phase });

                if (c.hasStick && armIM && stickIM) {
                  const side = c.stickSide * 0.26 * c.bw;
                  const stickHex = c.stickUseTheme ? theme.glowstickColor : theme.spotColors[i % theme.spotColors.length];
                  armIM.setColorAt(stickIdx, new THREE.Color(hex));
                  stickIM.setColorAt(stickIdx, new THREE.Color(stickHex));
                  this.lightstickData.push({ px: c.ax + side, py: c.ph - 0.36, pz: c.az - 0.05, phase: c.phase, speed: c.speed });
                  stickIdx++;
                }
              });
              frontIM.instanceMatrix.needsUpdate = true;
              backIM2.instanceMatrix.needsUpdate = true;
              this.scene.add(frontIM, backIM2);
              animBuckets.push({ frontIM, backIM: backIM2, items: animItems });
            }

            this.audienceAnim = {
              mode: "standing_bear_buckets",
              venueW: w,
              buckets: animBuckets,
            };
          } else {
            const bodyGeo = new THREE.CapsuleGeometry(0.175, 0.96, 4, 10);
            const headGeo = new THREE.SphereGeometry(0.125, 10, 8);
            const hairGeo = new THREE.SphereGeometry(0.132, 10, 8);

            const bodyIM = new THREE.InstancedMesh(bodyGeo, bodyMat, crowd.length);
            const headIM = new THREE.InstancedMesh(headGeo, skinMat, crowd.length);
            const hairIM = new THREE.InstancedMesh(hairGeo, hairMat, crowd.length);
            bodyIM.frustumCulled = false;
            headIM.frustumCulled = false;
            hairIM.frustumCulled = false;

            crowd.forEach((c, i) => {
              dummy.position.set(c.ax, (c.ph - 0.3) * 0.5, c.az);
              dummy.rotation.set(0, 0, 0);
              dummy.scale.set(c.bw * 1.24, (c.ph - 0.3) / 1.28, c.bw * 0.84);
              dummy.updateMatrix();
              bodyIM.setMatrixAt(i, dummy.matrix);
              bodyIM.setColorAt(i, shirtColors[c.shirtIdx]);

              dummy.position.set(c.ax, c.ph - 0.13, c.az - 0.012);
              dummy.scale.setScalar(sizeBoost > 1.1 ? 1.08 : 1.0);
              dummy.updateMatrix();
              headIM.setMatrixAt(i, dummy.matrix);

              dummy.position.set(c.ax, c.ph - 0.105, c.az + 0.022);
              dummy.updateMatrix();
              hairIM.setMatrixAt(i, dummy.matrix);
              hairIM.setColorAt(i, hairColors[c.hairIdx]);

              if (c.hasStick && armIM && stickIM) {
                const side = c.stickSide * 0.22 * c.bw;
                const px = c.ax + side;
                const py = c.ph - 0.36;
                const pz = c.az - 0.02;
                const stickHex = c.stickUseTheme ? theme.glowstickColor : theme.spotColors[i % theme.spotColors.length];
                armIM.setColorAt(stickIdx, shirtColors[c.shirtIdx]);
                stickIM.setColorAt(stickIdx, new THREE.Color(stickHex));
                this.lightstickData.push({ px, py, pz, phase: c.phase, speed: c.speed });
                stickIdx++;
              }
            });

            bodyIM.instanceMatrix.needsUpdate = true;
            if (bodyIM.instanceColor) bodyIM.instanceColor.needsUpdate = true;
            headIM.instanceMatrix.needsUpdate = true;
            hairIM.instanceMatrix.needsUpdate = true;
            if (hairIM.instanceColor) hairIM.instanceColor.needsUpdate = true;
            this.scene.add(bodyIM, headIM, hairIM);

            this.audienceAnim = {
              mode: "standing_human",
              venueW: w,
              bodyIM,
              headIM,
              hairIM,
              items: crowd.map((c) => ({
                x: c.ax,
                z: c.az,
                bodyY: (c.ph - 0.3) * 0.5,
                bodySX: c.bw * 1.24,
                bodySY: (c.ph - 0.3) / 1.28,
                bodySZ: c.bw * 0.84,
                headY: c.ph - 0.13,
                headS: sizeBoost > 1.1 ? 1.08 : 1.0,
                phase: c.phase,
              })),
            };
          }

          if (armIM && stickIM) {
            if (armIM.instanceColor) armIM.instanceColor.needsUpdate = true;
            if (stickIM.instanceColor) stickIM.instanceColor.needsUpdate = true;
            this.armMesh = armIM;
            this.lightstickMesh = stickIM;
            this._updateLightstickInstances(0);
            this.scene.add(armIM, stickIM);
          }
        }
      }
    }

    this._applyCameraTransform();
  }

  _computeBounceY(x, phase, isSeated, timeSec) {
    let dy = 0;
    if (this.options.effectJump) {
      const jumpH = isSeated ? 0.15 : 0.34;
      dy += Math.abs(Math.sin(timeSec * 6.4 + phase * 0.25)) * jumpH;
    }
    if (this.options.effectWave && this.state) {
      const u = x / Math.max(1, this.state.venue.width);
      const crest = ((timeSec * 0.48) % 1.45) - 0.22;
      const dist = (u - crest) / 0.15;
      const waveAmp = Math.exp(-dist * dist);
      dy += waveAmp * (isSeated ? 0.34 : 0.42);
    }
    return Math.min(0.62, dy);
  }

  resetAudiencePose() {
    this._updateAudienceMotion(0, true);
    this._updateLightstickInstances(0, true);
  }

  _updateAudienceMotion(timeSec, forceRest = false) {
    const anim = this.audienceAnim;
    if (!anim) return;
    const active = !forceRest && (this.options.effectJump || this.options.effectWave);
    if (!active && !forceRest) return;

    const dummy = new THREE.Object3D();
    const isSeated = anim.mode.startsWith("seated");

    if (anim.mode === "standing_bear_buckets" || anim.mode === "seated_bear_buckets") {
      for (const b of anim.buckets) {
        for (let i = 0; i < b.items.length; i++) {
          const it = b.items[i];
          const dy = active ? this._computeBounceY(it.x, it.phase, isSeated, timeSec) : 0;
          dummy.position.set(it.x, it.cy + dy, it.z - 0.015);
          dummy.rotation.set(0, Math.PI, 0);
          dummy.scale.set(it.sx, it.sy, 1);
          dummy.updateMatrix();
          b.frontIM.setMatrixAt(i, dummy.matrix);

          dummy.position.set(it.x, it.cy + dy, it.z + 0.015);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          b.backIM.setMatrixAt(i, dummy.matrix);
        }
        b.frontIM.instanceMatrix.needsUpdate = true;
        b.backIM.instanceMatrix.needsUpdate = true;
      }
    } else if (anim.mode === "standing_human") {
      for (let i = 0; i < anim.items.length; i++) {
        const it = anim.items[i];
        const dy = active ? this._computeBounceY(it.x, it.phase, false, timeSec) : 0;
        dummy.position.set(it.x, it.bodyY + dy, it.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(it.bodySX, it.bodySY, it.bodySZ);
        dummy.updateMatrix();
        anim.bodyIM.setMatrixAt(i, dummy.matrix);

        dummy.position.set(it.x, it.headY + dy, it.z - 0.012);
        dummy.scale.setScalar(it.headS);
        dummy.updateMatrix();
        anim.headIM.setMatrixAt(i, dummy.matrix);

        dummy.position.set(it.x, it.headY + 0.025 + dy, it.z + 0.022);
        dummy.updateMatrix();
        anim.hairIM.setMatrixAt(i, dummy.matrix);
      }
      anim.bodyIM.instanceMatrix.needsUpdate = true;
      anim.headIM.instanceMatrix.needsUpdate = true;
      anim.hairIM.instanceMatrix.needsUpdate = true;
    } else if (anim.mode === "seated_human") {
      for (let i = 0; i < anim.items.length; i++) {
        const it = anim.items[i];
        const dy = active ? this._computeBounceY(it.x, it.phase, true, timeSec) : 0;
        dummy.position.set(it.x, it.torsoY + dy, it.z + 0.03);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(it.torsoSX, it.torsoSY, it.torsoSZ);
        dummy.updateMatrix();
        anim.torsoIM.setMatrixAt(i, dummy.matrix);

        dummy.position.set(it.x, it.headY + dy, it.z + 0.01);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        anim.headIM.setMatrixAt(i, dummy.matrix);

        dummy.position.set(it.x, it.headY + 0.025 + dy, it.z + 0.044);
        dummy.updateMatrix();
        anim.hairIM.setMatrixAt(i, dummy.matrix);
      }
      anim.torsoIM.instanceMatrix.needsUpdate = true;
      anim.headIM.instanceMatrix.needsUpdate = true;
      anim.hairIM.instanceMatrix.needsUpdate = true;
    }
  }

  _updateLightstickInstances(timeSec, forceRest = false) {
    if (!this.armMesh || !this.lightstickMesh || this.lightstickData.length === 0) return;
    const isSeated = this.state?.venue.audienceMode === "seated";
    const hasBounce = !forceRest && (this.options.effectJump || this.options.effectWave);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < this.lightstickData.length; i++) {
      const d = this.lightstickData[i];
      const sway = !forceRest && this.options.effectPenlight ? Math.sin(timeSec * d.speed + d.phase) * 0.28 : 0;
      const dy = hasBounce ? this._computeBounceY(d.px, d.phase, isSeated, timeSec) : 0;
      const sinS = Math.sin(sway);
      const cosS = Math.cos(sway);

      dummy.position.set(d.px - sinS * 0.22, d.py + cosS * 0.22 + dy, d.pz - 0.05);
      dummy.rotation.set(-0.2, 0, sway);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      this.armMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(d.px - sinS * 0.52, d.py + cosS * 0.52 + dy, d.pz - 0.10);
      dummy.rotation.set(-0.1, 0, sway);
      dummy.updateMatrix();
      this.lightstickMesh.setMatrixAt(i, dummy.matrix);
    }
    this.armMesh.instanceMatrix.needsUpdate = true;
    this.lightstickMesh.instanceMatrix.needsUpdate = true;
  }

  renderFrame(timeSec) {
    if (this.options.effectJump || this.options.effectWave) {
      this._updateAudienceMotion(timeSec, false);
    }
    if (this.options.effectPenlight || this.options.effectJump || this.options.effectWave) {
      this._updateLightstickInstances(timeSec, false);
    }
    for (const sn of this.smokeNodes) {
      sn.mesh.position.y = sn.baseY + Math.sin(timeSec * 0.9 + sn.phase) * 0.12;
    }
    this.renderer.render(this.scene, this.camera);
    this._updateProjectedLabels();
  }

  _updateProjectedLabels() {
    if (!this.options.showLabels || this.memberLabels.length === 0) return;
    const w = this.mountEl.clientWidth;
    const h = this.mountEl.clientHeight;
    const tmp = new THREE.Vector3();
    for (const item of this.memberLabels) {
      tmp.copy(item.worldPos).project(this.camera);
      if (tmp.z > 1 || tmp.z < -1) {
        item.el.style.display = "none";
        continue;
      }
      const sx = (tmp.x * 0.5 + 0.5) * w;
      const sy = (-tmp.y * 0.5 + 0.5) * h;
      if (sx < -40 || sx > w + 40 || sy < -20 || sy > h + 20) {
        item.el.style.display = "none";
      } else {
        item.el.style.display = "block";
        item.el.style.left = `${sx}px`;
        item.el.style.top = `${sy}px`;
      }
    }
  }

  downloadPNG(filename) {
    this.renderer.render(this.scene, this.camera);
    const link = document.createElement("a");
    link.download = filename;
    link.href = this.renderer.domElement.toDataURL("image/png");
    link.click();
  }
}
