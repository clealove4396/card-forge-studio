import React, { useEffect, useRef, useState } from 'react';
import {
  Eraser,
  ImagePlus,
  Paintbrush,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { GlassButton } from './LiquidGlass';

interface ArtSketchPadProps {
  initialDataUrl?: string;
  onChange: (jpegDataUrl: string) => void;
  onClose: () => void;
}

const CANVAS_W = 480;
const CANVAS_H = 304;

const SWATCHES = [
  '#f8fafc',
  '#f472b6',
  '#fb7185',
  '#fbbf24',
  '#34d399',
  '#38bdf8',
  '#c084fc',
  '#1e293b',
];

const BG_PRESETS = [
  { label: '深夜', color: '#161320' },
  { label: '羊皮', color: '#f3ead8' },
  { label: '纯白', color: '#ffffff' },
];

export const ArtSketchPad: React.FC<ArtSketchPadProps> = ({
  initialDataUrl,
  onChange,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState('#f472b6');
  const [size, setSize] = useState(4);
  const [bgColor, setBgColor] = useState('#161320');
  const [drawing, setDrawing] = useState(false);

  const historyRef = useRef<ImageData[]>([]);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const pushHistory = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyRef.current = [
      ...historyRef.current.slice(-19),
      ctx.getImageData(0, 0, CANVAS_W, CANVAS_H),
    ];
  };

  const commitToCard = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Same compressed JPEG base64 format as the compatible JSON
    const jpeg = canvas.toDataURL('image/jpeg', 0.82);
    onChange(jpeg);
  };

  // Initialize canvas with existing card art or clean background
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (initialDataUrl) {
      const img = new Image();
      img.onload = () => {
        // Cover-fit image cleanly into the 480x304 art canvas
        const scale = Math.max(CANVAS_W / img.width, CANVAS_H / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (CANVAS_W - w) / 2, (CANVAS_H - h) / 2, w, h);
        historyRef.current = [ctx.getImageData(0, 0, CANVAS_W, CANVAS_H)];
      };
      img.src = initialDataUrl;
    } else {
      historyRef.current = [ctx.getImageData(0, 0, CANVAS_W, CANVAS_H)];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Support Ctrl+V pasting screenshots/images directly onto the sketch pad
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) drawImageFileToCanvas(blob);
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drawImageFileToCanvas = (file: Blob) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        pushHistory();
        const scale = Math.max(CANVAS_W / img.width, CANVAS_H / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (CANVAS_W - w) / 2, (CANVAS_H - h) / 2, w, h);
        commitToCard();
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pushHistory();
    const pt = getPos(e);
    lastPtRef.current = pt;
    setDrawing(true);

    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (tool === 'eraser' ? size * 2.2 : size) / 2, 0, Math.PI * 2);
    ctx.fillStyle = tool === 'eraser' ? bgColor : color;
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing || !lastPtRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getPos(e);

    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = tool === 'eraser' ? bgColor : color;
    ctx.lineWidth = tool === 'eraser' ? size * 2.2 : size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!drawing) return;
    setDrawing(false);
    lastPtRef.current = null;
    commitToCard();
  };

  const handleUndo = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || historyRef.current.length <= 1) return;
    const prev = historyRef.current.pop();
    if (prev) {
      ctx.putImageData(prev, 0, 0);
      commitToCard();
    }
  };

  const handleClear = (newBg?: string) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    pushHistory();
    const fill = newBg ?? bgColor;
    if (newBg) setBgColor(newBg);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    commitToCard();
  };

  return (
    <div className="p-3 rounded-2xl bg-black/35 border border-pink-300/20 space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between text-[11px] text-pink-200/75">
        <span className="font-medium">手绘草图板（支持 Ctrl+V 贴图 · 实时保存）</span>
        <button
          onClick={onClose}
          className="text-pink-200/50 hover:text-white cursor-pointer"
          title="收起画板"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Drawing Canvas */}
      <div className="rounded-xl overflow-hidden border border-pink-200/15 bg-[#161320]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-auto block cursor-crosshair touch-none"
        />
      </div>

      {/* Tools Row */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1">
          <GlassButton
            size="xs"
            variant={tool === 'pen' ? 'primary' : 'default'}
            onClick={() => setTool('pen')}
          >
            <Paintbrush className="w-3 h-3" />
          </GlassButton>
          <GlassButton
            size="xs"
            variant={tool === 'eraser' ? 'primary' : 'default'}
            onClick={() => setTool('eraser')}
          >
            <Eraser className="w-3 h-3" />
          </GlassButton>
          <input
            type="range"
            min={1}
            max={20}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="w-16 accent-pink-400 cursor-pointer ml-1"
            title={`画笔粗细: ${size}px`}
          />
        </div>

        <div className="flex items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) drawImageFileToCanvas(f);
              e.target.value = '';
            }}
          />
          <GlassButton
            size="xs"
            onClick={() => fileInputRef.current?.click()}
            title="导入本地图片作为底图"
          >
            <ImagePlus className="w-3 h-3" />
            贴图
          </GlassButton>
          <GlassButton size="xs" onClick={handleUndo} title="撤销上一笔">
            <Undo2 className="w-3 h-3" />
          </GlassButton>
          <GlassButton size="xs" onClick={() => handleClear()} title="清空画布">
            <Trash2 className="w-3 h-3" />
          </GlassButton>
        </div>
      </div>

      {/* Swatches + Background presets */}
      <div className="flex items-center justify-between flex-wrap gap-2 pt-0.5">
        <div className="flex items-center gap-1.5">
          {SWATCHES.map((c) => (
            <button
              key={c}
              onClick={() => {
                setColor(c);
                setTool('pen');
              }}
              className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                color === c && tool === 'pen'
                  ? 'scale-125 ring-2 ring-pink-300'
                  : 'opacity-80 hover:opacity-100'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          <input
            type="color"
            value={color}
            onChange={(e) => {
              setColor(e.target.value);
              setTool('pen');
            }}
            className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
            title="自定义画笔颜色"
          />
        </div>

        <div className="flex items-center gap-1 text-[10px] text-pink-200/60">
          <span>底色:</span>
          {BG_PRESETS.map((bg) => (
            <button
              key={bg.label}
              onClick={() => handleClear(bg.color)}
              className="px-1.5 py-0.5 rounded-full bg-white/[0.06] hover:bg-pink-400/20 cursor-pointer"
            >
              {bg.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
