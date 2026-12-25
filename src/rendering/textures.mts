import type * as Three from 'three';
import type { WallFinish } from '../domain/domain-types';
/** Deterministic locally generated textures. No remote images, GPU render
 * passes, environment maps or normal-map allocations in the live editor. */
export function materialCanvas(finish: WallFinish, { size = 256 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw Error('Canvas 2D context unavailable');
  ctx.scale(size / 256, size / 256);
  ctx.fillStyle = finish.color;
  ctx.fillRect(0, 0, 256, 256);
  let seed = 127;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const stroke = (color: string, width: number, x: number, y: number, x2: number, y2: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const m = finish.material;
  if (['oak', 'laminate', 'woodgrain'].includes(m)) {
    if (m !== 'woodgrain') {
      const n = m === 'oak' ? 6 : 8;
      for (let i = 0; i < n; i++) {
        const y = (i * 256) / n;
        const plank = ctx.createLinearGradient(0, y, 0, y + 256 / n);
        plank.addColorStop(0, '#00000016');
        plank.addColorStop(0.13, '#ffffff14');
        plank.addColorStop(0.85, rand() < 0.5 ? '#00000013' : '#ffffff17');
        plank.addColorStop(1, '#00000013');
        ctx.fillStyle = plank;
        ctx.fillRect(0, y, 256, 256 / n);
        stroke('#36271965', 0.7, 0, y, 256, y);
        stroke('#ffffff40', 0.5, 0, y + 1, 256, y + 1);
        const x = (i * 83 + 40) % 256;
        stroke('#36271966', 0.8, x, y, x, y + 256 / n);
      }
    }
    for (let i = 0; i < 440; i++) {
      const y = rand() * 256,
        x = rand() * 256,
        dx = 25 + rand() * 150;
      ctx.strokeStyle = i % 3 ? '#3f2a1623' : '#ffffff2c';
      ctx.lineWidth = 0.18 + rand() * 0.62;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(
        x + dx * 0.33,
        y + rand() * 3 - 1.5,
        x + dx * 0.66,
        y - rand() * 3,
        x + dx,
        y,
      );
      ctx.stroke();
    }
    if (m !== 'laminate')
      for (let i = 0; i < 5; i++) {
        const x = 20 + rand() * 216,
          y = 15 + rand() * 226;
        for (let j = 1; j < 5; j++) {
          ctx.strokeStyle = '#4b311e26';
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.ellipse(x, y, j * 4, j * 1.6, 0.12, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
  } else if (m === 'tile' || m === 'brick') {
    const n = m === 'tile' ? 2 : 5,
      columns = m === 'tile' ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const y = (i * 256) / n;
      for (let j = -1; j < columns; j++) {
        const x = ((j + (m === 'brick' && i % 2 ? 0.5 : 0)) * 256) / columns;
        ctx.fillStyle = rand() < 0.5 ? '#0000000d' : '#ffffff12';
        ctx.fillRect(x + 1.5, y + 1.5, 256 / columns - 3, 256 / n - 3);
        stroke('#00000060', 2, x, y, x + 256 / columns, y);
        stroke('#00000060', 2, x, y, x, y + 256 / n);
        stroke('#ffffff35', 1, x + 1.5, y + 1.5, x + 256 / columns - 1, y + 1.5);
      }
    }
    if (m === 'brick')
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = rand() < 0.5 ? '#ffffff16' : '#00000015';
        ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1);
      }
  } else if (m === 'marble') {
    for (let i = 0; i < 22; i++) {
      const y = rand() * 360 - 60;
      ctx.strokeStyle = i % 4 ? '#77756b24' : '#625e5970';
      ctx.lineWidth = 0.35 + rand() * 1.7;
      ctx.beginPath();
      ctx.moveTo(-20, y);
      ctx.bezierCurveTo(55, y - 70, 140, y + 90, 276, y - 35);
      ctx.stroke();
      if (i % 3 === 0) {
        ctx.strokeStyle = '#ffffff45';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(10, y + 6);
        ctx.bezierCurveTo(55, y - 64, 155, y + 87, 235, y - 16);
        ctx.stroke();
      }
    }
  } else if (['concrete', 'plaster', 'carpet', 'weave', 'leather'].includes(m)) {
    if (m === 'weave' || m === 'carpet') {
      for (let i = 0; i < 256; i += 3) {
        stroke('#ffffff28', 0.8, i, 0, i, 256);
        stroke('#00000025', 0.8, i + 1, 0, i + 1, 256);
        stroke('#ffffff20', 0.8, 0, i, 256, i);
        stroke('#0000001c', 0.8, 0, i + 1, 256, i + 1);
      }
    }
    const count = m === 'carpet' ? 3000 : m === 'weave' ? 1200 : 1800;
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = rand() < 0.5 ? '#ffffff18' : '#00000017';
      ctx.fillRect(
        rand() * 256,
        rand() * 256,
        m === 'carpet' ? 1 : 1 + rand() * 2,
        m === 'carpet' ? 2 : 1 + rand() * 2,
      );
    }
    if (m === 'leather')
      for (let i = 0; i < 230; i++) {
        const x = rand() * 256,
          y = rand() * 256;
        ctx.strokeStyle = '#392b251b';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 2 + rand() * 4, y + 1);
        ctx.lineTo(x + 6, y - 2);
        ctx.stroke();
      }
    if (m === 'concrete' || m === 'plaster')
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = rand() < 0.5 ? '#ffffff09' : '#00000009';
        ctx.beginPath();
        ctx.ellipse(
          rand() * 256,
          rand() * 256,
          3 + rand() * 13,
          2 + rand() * 8,
          rand() * Math.PI,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
  } else if (m === 'brushed') {
    for (let i = 0; i < 256; i++) {
      stroke(rand() < 0.5 ? '#ffffff35' : '#00000024', 0.5, 0, i, 256, i);
    }
    for (let i = 0; i < 80; i++) {
      const y = rand() * 256,
        x = rand() * 256;
      stroke('#ffffff38', 0.4, x, y, x + rand() * 85, y);
    }
  } else if (['glass', 'ceramic', 'satin', 'plastic'].includes(m)) {
    const gradient = ctx.createLinearGradient(0, 0, 256, 256);
    gradient.addColorStop(0, '#ffffff55');
    gradient.addColorStop(0.38, '#ffffff05');
    gradient.addColorStop(0.8, '#00000016');
    gradient.addColorStop(1, '#ffffff28');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  return c;
}
export function materialTexture(THREE: typeof Three, finish: WallFinish, _wall = false) {
  void _wall; // Retain the legacy caller signature.
  if (['paint', 'satin', 'glass', 'ceramic', 'plastic'].includes(finish.material)) return null;
  const map = new THREE.CanvasTexture(materialCanvas(finish));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
