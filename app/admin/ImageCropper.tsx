'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

type Props = { file: File; ratio: number; title: string; onCancel: () => void; onSave: (file: File) => void };
export default function ImageCropper({ file, ratio, title, onCancel, onSave }: Props) {
  const [src, setSrc] = useState('');
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const start = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file); setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const dimensions = useMemo(() => {
    if (!frame.current) return { width: 320, height: 320 / ratio };
    const width = Math.min(frame.current.clientWidth || 320, 560);
    return { width, height: width / ratio };
  }, [ratio, src]);
  const imageStyle = useMemo(() => {
    const w = dimensions.width, h = dimensions.height;
    return { width: '100%', height: '100%', objectFit: 'cover' as const, transform: `scale(${zoom}) translate(${offset.x / zoom}px,${offset.y / zoom}px)`, transformOrigin: 'center', userSelect: 'none' as const, pointerEvents: 'none' as const };
  }, [dimensions, zoom, offset]);
  function pointerDown(e: React.PointerEvent) {
    setDragging(true); start.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function pointerMove(e: React.PointerEvent) {
    if (!dragging) return;
    setOffset({ x: start.current.ox + e.clientX - start.current.x, y: start.current.oy + e.clientY - start.current.y });
  }
  function save() {
    if (!src) return;
    setBusy(true); setError('');
    const image = new Image();
    image.onload = () => {
      const outRatio = ratio;
      const viewWidth = frame.current?.clientWidth || 560;
      const viewHeight = viewWidth / outRatio;
      const baseScale = Math.max(viewWidth / image.naturalWidth, viewHeight / image.naturalHeight);
      const scale = baseScale * zoom;
      const cropW = viewWidth / scale, cropH = viewHeight / scale;
      const centerX = image.naturalWidth / 2 - offset.x / scale;
      const centerY = image.naturalHeight / 2 - offset.y / scale;
      const sx = Math.max(0, Math.min(image.naturalWidth - cropW, centerX - cropW / 2));
      const sy = Math.max(0, Math.min(image.naturalHeight - cropH, centerY - cropH / 2));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(1600); canvas.height = Math.round(1600 / outRatio);
      const ctx = canvas.getContext('2d');
      if (!ctx) { setError('Browser tidak mendukung proses crop.'); setBusy(false); return; }
      ctx.drawImage(image, sx, sy, cropW, cropH, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) { setError('Failed to create the cropped image.'); setBusy(false); return; }
        onSave(new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' }));
      }, 'image/webp', .88);
    };
    image.onerror = () => { setError('Photo tidak dapat dibaca.'); setBusy(false); };
    image.src = src;
  }
  return <div className="round-crop-backdrop" role="dialog" aria-modal="true" aria-label="Crop photo">
    <div className="round-crop-dialog">
      <div className="round-crop-head"><div><b>Crop Photo</b><small>{title} · rasio {ratio === 3.2 ? '3.2:1 (banner)' : ratio === 2.2 ? '2.2:1 (wide card)' : ratio === 1.85 ? '1.85:1 (archive card)' : ratio === 1.35 ? '1.35:1 (card)' : ratio === 2 ? '2:1' : ratio === 1.5 ? '3:2' : ratio === 0.78 ? '0.78:1 (portrait)' : ratio === 7/4 ? '7:4' : ratio < 0.5 ? 'live homepage card' : '4:3'}</small></div><button type="button" onClick={onCancel} aria-label="Close">×</button></div>
      <div ref={frame} className="round-crop-frame" style={{ aspectRatio: String(ratio) }} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)}>
        {src && <img src={src} alt="Preview crop" style={imageStyle}/>}
        <span className="round-crop-guide"/>
      </div>
      <p className="round-crop-help">Geser foto untuk mengatur posisi. Gunakan slider untuk zoom.</p>
      <label className="round-crop-zoom">ZOOM <input type="range" min="1" max="3" step=".01" value={zoom} onChange={(e) => setZoom(Number(e.target.value))}/><b>{Math.round(zoom * 100)}%</b></label>
      {error && <p className="round-message error">{error}</p>}
      <div className="round-crop-actions"><button type="button" onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }}>Reset Crop</button><button type="button" onClick={onCancel}>Cancel</button><button type="button" disabled={busy || !src} onClick={save}>{busy ? 'Processing...' : 'Save Photo'}</button></div>
    </div>
  </div>;
}
