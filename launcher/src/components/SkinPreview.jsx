import React, { useEffect, useRef, useState } from 'react';
import * as skinview3d from 'skinview3d';

export function SkinFace({ skinUrl, size = 40, className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!skinUrl) return;
    const img = new Image();
    img.onload = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 8, 8, 8, 8, 0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 40, 8, 8, 8, 0, 0, canvas.width, canvas.height);
    };
    img.src = skinUrl;
  }, [skinUrl]);

  if (!skinUrl) return null;
  return (
    <canvas
      ref={ref}
      width={64}
      height={64}
      style={{ width: size, height: size }}
      className={`pixelated ${className}`}
    />
  );
}

// Create a clean built-in Steve-like fallback texture (64x64) so the 3D viewer always works offline
function createDefaultSkinDataUrl() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  // Head
  ctx.fillStyle = '#c9a68b';
  ctx.fillRect(0, 8, 32, 8);
  ctx.fillRect(8, 0, 16, 8);
  // Hair
  ctx.fillStyle = '#2d1e4a';
  ctx.fillRect(8, 0, 8, 8);
  ctx.fillRect(0, 8, 32, 2);
  ctx.fillRect(16, 8, 16, 5);
  // Eyes
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(9, 12, 2, 1);
  ctx.fillRect(13, 12, 2, 1);
  ctx.fillStyle = '#7c3aed';
  ctx.fillRect(10, 12, 1, 1);
  ctx.fillRect(13, 12, 1, 1);
  // Torso (violet hoodie)
  ctx.fillStyle = '#5b21b6';
  ctx.fillRect(16, 20, 24, 12);
  ctx.fillRect(20, 16, 16, 4);
  // Arms
  ctx.fillStyle = '#6d28d9';
  ctx.fillRect(40, 20, 16, 9);
  ctx.fillRect(32, 52, 16, 9);
  ctx.fillStyle = '#c9a68b';
  ctx.fillRect(40, 29, 16, 3);
  ctx.fillRect(32, 61, 16, 3);
  // Legs
  ctx.fillStyle = '#1e1b2e';
  ctx.fillRect(0, 20, 16, 12);
  ctx.fillRect(16, 52, 16, 12);
  // Shoes
  ctx.fillStyle = '#a855f7';
  ctx.fillRect(0, 30, 16, 2);
  ctx.fillRect(16, 62, 16, 2);
  return c.toDataURL('image/png');
}

export default function SkinPreview({ skinUrl, model = 'classic' }) {
  const canvasRef = useRef(null);
  const viewerRef = useRef(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [walking, setWalking] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const viewer = new skinview3d.SkinViewer({
      canvas,
      width: 240,
      height: 310,
      skin: skinUrl || createDefaultSkinDataUrl(),
      model: model === 'slim' ? 'slim' : 'default',
    });

    viewer.controls.enableRotate = true;
    viewer.controls.enableZoom = true;
    viewer.controls.enablePan = false;
    viewer.autoRotate = autoRotate;
    viewer.autoRotateSpeed = 0.8;
    viewer.camera.position.set(0, 6, 46);
    viewer.playerObject.rotation.y = 0.35;

    const walkAnim = new skinview3d.WalkingAnimation();
    walkAnim.speed = 0.65;
    viewer.animation = walking ? walkAnim : new skinview3d.IdleAnimation();

    viewerRef.current = viewer;

    return () => {
      viewer.dispose();
      viewerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update skin texture & model dynamically
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.loadSkin(skinUrl || createDefaultSkinDataUrl(), {
      model: model === 'slim' ? 'slim' : 'default',
    });
  }, [skinUrl, model]);

  // Update autoRotate toggle
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.autoRotate = autoRotate;
  }, [autoRotate]);

  // Update walking vs idle animation
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (walking) {
      const w = new skinview3d.WalkingAnimation();
      w.speed = 0.65;
      viewer.animation = w;
    } else {
      viewer.animation = new skinview3d.IdleAnimation();
    }
  }, [walking]);

  const setView = (angleRad) => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.autoRotate = false;
    setAutoRotate(false);
    viewer.camera.position.set(Math.sin(angleRad) * 46, 6, Math.cos(angleRad) * 46);
    viewer.camera.lookAt(0, 0, 0);
    viewer.controls.update();
  };

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="relative flex items-center justify-center rounded-2xl bg-void-950/55 p-2 ring-1 ring-violet-300/15">
        <canvas
          ref={canvasRef}
          className="cursor-grab active:cursor-grabbing rounded-xl"
          title="Sichqoncha bilan ushlab 360° aylantiring!"
        />
        <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-void-950/75 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200 backdrop-blur-md">
          360° aylantiring
        </span>
      </div>

      {/* Quick Camera Angles (Front / Side / Back) */}
      <div className="flex flex-wrap justify-center gap-1.5">
        <button
          type="button"
          onClick={() => setView(0)}
          className="rounded-lg bg-white/5 px-2.5 py-1 text-[10px] font-bold text-slate-300 hover:bg-violet-500/25 hover:text-white"
        >
          Oldi
        </button>
        <button
          type="button"
          onClick={() => setView(Math.PI / 2)}
          className="rounded-lg bg-white/5 px-2.5 py-1 text-[10px] font-bold text-slate-300 hover:bg-violet-500/25 hover:text-white"
        >
          O&apos;ng
        </button>
        <button
          type="button"
          onClick={() => setView(Math.PI)}
          className="rounded-lg bg-white/5 px-2.5 py-1 text-[10px] font-bold text-slate-300 hover:bg-violet-500/25 hover:text-white"
        >
          Orqasi
        </button>
        <button
          type="button"
          onClick={() => setView(-Math.PI / 2)}
          className="rounded-lg bg-white/5 px-2.5 py-1 text-[10px] font-bold text-slate-300 hover:bg-violet-500/25 hover:text-white"
        >
          Chap
        </button>
      </div>

      {/* Walk & Auto-Rotate Toggles */}
      <div className="flex w-full gap-2">
        <button
          type="button"
          onClick={() => setWalking((v) => !v)}
          className={`flex-1 rounded-lg py-1.5 text-[10px] font-bold transition ${
            walking ? 'bg-violet-600/80 text-white' : 'bg-white/5 text-slate-400 hover:text-white'
          }`}
        >
          {walking ? 'Yurish: Yoqilgan' : 'Yurish: O\'chiq'}
        </button>
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className={`flex-1 rounded-lg py-1.5 text-[10px] font-bold transition ${
            autoRotate ? 'bg-fuchsia-600/80 text-white' : 'bg-white/5 text-slate-400 hover:text-white'
          }`}
        >
          {autoRotate ? 'Aylanish: Yoqilgan' : 'Avto-aylanish'}
        </button>
      </div>
    </div>
  );
}
