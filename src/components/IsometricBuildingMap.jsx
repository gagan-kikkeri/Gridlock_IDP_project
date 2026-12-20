import React, { useState, useMemo, useRef } from 'react';
import {
  SPATIAL_NODES,
  GRAPH_EDGES,
  FLOOR_ROOMS
} from '../data/campusData.js';
import {
  Layers,
  Compass,
  Eye,
  Maximize2,
  Minimize2,
  RotateCcw,
  MapPin,
  Flag,
  ArrowUpDown,
  AlertTriangle,
  Search,
  QrCode,
  ShieldAlert,
  Box
} from 'lucide-react';

export default function IsometricBuildingMap({
  activeFloor = 0,
  onFloorChange,
  startNodeId,
  targetNodeId,
  onSelectNode,
  activeRoute,
  hazardMap = {},
  isSosActive = false,
  isAccessibleMode = false,
  nodes = SPATIAL_NODES,
  edges = GRAPH_EDGES,
  mapLayers = {
    accessibility: true,
    cleaning: true,
    wifi: true,
    qr: true,
    emergency: true
  },
  onOpenMobileSearch,
  onOpenScanner,
  onTriggerSos,
  hasMobileMiniBar = false
}) {
  const [viewMode, setViewMode] = useState('3d'); // '3d' | '2d'
  const [explodedSpacing, setExplodedSpacing] = useState(210);
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 0, y: -15 });
  const [hoveredEntity, setHoveredEntity] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const pinchStateRef = useRef({ active: false, startDist: 0, startZoom: 0.92 });

  const SVG_WIDTH = 1100;
  const SVG_HEIGHT = 760;
  const CENTER_X = SVG_WIDTH / 2;
  const CENTER_Y = SVG_HEIGHT / 2 + 45;

  const projectIso = (x, y, floor = 0, h = 0) => {
    if (viewMode === '2d') {
      const scale2D = 0.95;
      const offsetX = (SVG_WIDTH - 1000 * scale2D) / 2;
      const offsetY = (SVG_HEIGHT - 600 * scale2D) / 2;
      return {
        px: offsetX + x * scale2D,
        py: offsetY + y * scale2D
      };
    }

    const u = (x - 500) * 0.94;
    const v = (y - 320) * 0.94;
    const cos30 = 0.866;
    const sin30 = 0.5;
    const tilt = 0.62;

    const isoX = CENTER_X + (u - v) * cos30;
    const isoYBase = CENTER_Y + (u + v) * sin30 * tilt;
    const floorElevation = floor * explodedSpacing;
    const prismHeight = h * 0.85;

    return {
      px: isoX,
      py: isoYBase - floorElevation - prismHeight
    };
  };

  // Mouse pan & wheel zoom
  const handleMouseDown = (e) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e) => {
    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleWheel = (e) => {
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setZoom((prev) => Math.min(1.8, Math.max(0.6, Number((prev + delta).toFixed(2)))));
  };

  // Touch drag & pinch-to-zoom for mobile viewports
  const handleTouchStart = (e) => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      pinchStateRef.current.active = false;
      setIsDragging(true);
      setDragStart({ x: t.clientX - pan.x, y: t.clientY - pan.y });
    } else if (e.touches.length === 2) {
      setIsDragging(false);
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStateRef.current = {
        active: true,
        startDist: Math.hypot(dx, dy) || 1,
        startZoom: zoom
      };
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 1 && isDragging && !pinchStateRef.current.active) {
      const t = e.touches[0];
      setPan({
        x: t.clientX - dragStart.x,
        y: t.clientY - dragStart.y
      });
    } else if (e.touches.length === 2 && pinchStateRef.current.active) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchStateRef.current.startDist;
      const nextZoom = Math.min(1.8, Math.max(0.6, pinchStateRef.current.startZoom * ratio));
      setZoom(Number(nextZoom.toFixed(2)));
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    pinchStateRef.current.active = false;
  };

  const generatePrismFaces = (room, floor) => {
    const H = viewMode === '2d' ? 0 : 24;
    const { x, y, w, h } = room;

    const p0 = projectIso(x, y, floor, 0);
    const p1 = projectIso(x + w, y, floor, 0);
    const p2 = projectIso(x + w, y + h, floor, 0);
    const p3 = projectIso(x, y + h, floor, 0);

    const t0 = projectIso(x, y, floor, H);
    const t1 = projectIso(x + w, y, floor, H);
    const t2 = projectIso(x + w, y + h, floor, H);
    const t3 = projectIso(x, y + h, floor, H);

    const frontFace = `${p3.px},${p3.py} ${p2.px},${p2.py} ${t2.px},${t2.py} ${t3.px},${t3.py}`;
    const rightFace = `${p2.px},${p2.py} ${p1.px},${p1.py} ${t1.px},${t1.py} ${t2.px},${t2.py}`;
    const topFace = `${t0.px},${t0.py} ${t1.px},${t1.py} ${t2.px},${t2.py} ${t3.px},${t3.py}`;
    const center = projectIso(x + w / 2, y + h / 2, floor, H + 4);

    // Architectural door threshold along corridor-facing wall
    let doorLine = null;
    if (y < 230) {
      const d1 = projectIso(x + w * 0.42, y + h, floor, 1);
      const d2 = projectIso(x + w * 0.58, y + h, floor, 1);
      doorLine = { x1: d1.px, y1: d1.py, x2: d2.px, y2: d2.py };
    } else if (y > 370) {
      const d1 = projectIso(x + w * 0.42, y, floor, 1);
      const d2 = projectIso(x + w * 0.58, y, floor, 1);
      doorLine = { x1: d1.px, y1: d1.py, x2: d2.px, y2: d2.py };
    } else if (x < 110) {
      const d1 = projectIso(x + w, y + h * 0.4, floor, 1);
      const d2 = projectIso(x + w, y + h * 0.6, floor, 1);
      doorLine = { x1: d1.px, y1: d1.py, x2: d2.px, y2: d2.py };
    }

    return { frontFace, rightFace, topFace, center, doorLine };
  };

  // Architectural floorplate with concrete slab edge thickness
  const generateFloorSlab = (floor) => {
    const xMin = 35;
    const xMax = 985;
    const yMin = 60;
    const yMax = 580;

    if (viewMode === '2d') {
      const p0 = projectIso(xMin, yMin, floor, 0);
      const p1 = projectIso(xMax, yMin, floor, 0);
      const p2 = projectIso(xMax, yMax, floor, 0);
      const p3 = projectIso(xMin, yMax, floor, 0);
      return {
        topPoly: `${p0.px},${p0.py} ${p1.px},${p1.py} ${p2.px},${p2.py} ${p3.px},${p3.py}`,
        frontEdge: null,
        rightEdge: null
      };
    }

    const topZ = 0;
    const botZ = -12;
    const t0 = projectIso(xMin, yMin, floor, topZ);
    const t1 = projectIso(xMax, yMin, floor, topZ);
    const t2 = projectIso(xMax, yMax, floor, topZ);
    const t3 = projectIso(xMin, yMax, floor, topZ);

    const b1 = projectIso(xMax, yMin, floor, botZ);
    const b2 = projectIso(xMax, yMax, floor, botZ);
    const b3 = projectIso(xMin, yMax, floor, botZ);

    return {
      topPoly: `${t0.px},${t0.py} ${t1.px},${t1.py} ${t2.px},${t2.py} ${t3.px},${t3.py}`,
      frontEdge: `${t3.px},${t3.py} ${t2.px},${t2.py} ${b2.px},${b2.py} ${b3.px},${b3.py}`,
      rightEdge: `${t2.px},${t2.py} ${t1.px},${t1.py} ${b1.px},${b1.py} ${b2.px},${b2.py}`
    };
  };

  // Structural architectural column grid points
  const columnGridPoints = useMemo(() => {
    const xs = [55, 300, 505, 730, 965];
    const ys = [78, 320, 562];
    const pts = [];
    xs.forEach((cx) => {
      ys.forEach((cy) => {
        pts.push({ x: cx, y: cy });
      });
    });
    return pts;
  }, []);

  // Wayfinding path segments with directional chevron geometry
  const routePolylines = useMemo(() => {
    if (!activeRoute || !activeRoute.path || activeRoute.path.length < 2) return [];

    const segments = [];
    const pathNodes = activeRoute.path.map((id) => nodes[id]).filter(Boolean);

    for (let i = 0; i < pathNodes.length - 1; i++) {
      const u = pathNodes[i];
      const v = pathNodes[i + 1];
      const pU = projectIso(u.x, u.y, u.floor, 14);
      const pV = projectIso(v.x, v.y, v.floor, 14);
      const isVertical = u.floor !== v.floor;

      const mx = (pU.px + pV.px) / 2;
      const my = (pU.py + pV.py) / 2;
      const angle = (Math.atan2(pV.py - pU.py, pV.px - pU.px) * 180) / Math.PI;
      const len = Math.hypot(pV.px - pU.px, pV.py - pU.py);

      segments.push({
        id: `seg-${i}`,
        x1: pU.px,
        y1: pU.py,
        x2: pV.px,
        y2: pV.py,
        mx,
        my,
        angle,
        showChevron: len > 28,
        isVertical
      });
    }

    return segments;
  }, [activeRoute, nodes, viewMode, explodedSpacing]);

  const floorsToRender = viewMode === '2d' ? [activeFloor] : [0, 1];
  const getRoomPalette = (room, isHovered) => {
    if (room.id.includes('AI') || room.id.includes('SYS') || room.id.includes('IOT')) {
      return {
        roof: isHovered ? '#253247' : '#1B2434',
        front: '#131924',
        right: '#171E2B',
        stroke: isHovered ? '#60A5FA' : '#3B82F6'
      };
    }
    if (room.id.includes('HOD') || room.id.includes('FACULTY')) {
      return {
        roof: isHovered ? '#2E2A25' : '#22201E',
        front: '#171615',
        right: '#1C1B19',
        stroke: isHovered ? '#F59E0B' : '#D97706'
      };
    }
    if (room.id.includes('LH') || room.id.includes('SEMINAR')) {
      return {
        roof: isHovered ? '#2D2922' : '#211F1B',
        front: '#161513',
        right: '#1B1A17',
        stroke: isHovered ? '#F59E0B' : '#B45309'
      };
    }
    if (room.id.includes('LIBRARY') || room.id.includes('ASSEMBLY')) {
      return {
        roof: isHovered ? '#1B302A' : '#162622',
        front: '#111C19',
        right: '#14211D',
        stroke: isHovered ? '#34D399' : '#10B981'
      };
    }
    if (room.id.includes('FIRE')) {
      return {
        roof: isHovered ? '#361D20' : '#28171A',
        front: '#1C1214',
        right: '#221517',
        stroke: '#EF4444'
      };
    }
    return {
      roof: isHovered ? '#262D3B' : '#1D222D',
      front: '#141820',
      right: '#191E28',
      stroke: isHovered ? '#94A3B8' : '#475569'
    };
  };

  const hideSecondaryLabels = zoom < 0.74;

  return (
    <div
      className="relative flex-1 w-full h-full blueprint-grid overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* MOBILE TOP BAR: Floating Search Pill + Compact Floor/2D-3D/Compass Stack (< lg) */}
      <div
        className="lg:hidden absolute top-3 inset-x-3 z-20 flex items-start justify-between gap-2 pointer-events-none"
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onOpenMobileSearch?.()}
          className="pointer-events-auto flex-1 min-h-[44px] flex items-center gap-2.5 rounded-xl bg-[#181C24] border border-[#2A3140] px-3.5 py-2 text-left shadow-lg active:bg-[#1E232E] transition"
        >
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-xs text-slate-300 truncate">
            Search room, lab, cabin, or QR...
          </span>
        </button>

        <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
          {/* GF / 1F Floor Pill */}
          <div className="flex rounded-xl bg-[#181C24] border border-[#2A3140] p-0.5 shadow-lg">
            {[0, 1].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onFloorChange?.(f)}
                className={`min-w-[40px] min-h-[36px] px-2.5 rounded-lg font-mono text-[11px] font-bold transition ${
                  activeFloor === f
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {f === 0 ? 'GF' : '1F'}
              </button>
            ))}
          </div>

          {/* 2D / 3D Switch & North Badge */}
          <div className="flex items-center gap-1.5">
            <div className="flex rounded-xl bg-[#181C24] border border-[#2A3140] p-0.5 shadow-lg">
              {['3d', '2d'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`min-w-[36px] min-h-[34px] px-2 rounded-lg text-[11px] font-bold uppercase transition ${
                    viewMode === mode
                      ? 'bg-[#2A3140] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <div
              className="min-w-[36px] min-h-[36px] rounded-xl bg-[#181C24] border border-[#2A3140] flex items-center justify-center px-2 shadow-lg"
              title="North is Up"
            >
              <span className="font-mono text-[11px] font-bold text-slate-200">N↑</span>
            </div>
          </div>
        </div>
      </div>

      {/* MOBILE BOTTOM-RIGHT THUMB-ZONE FABS: Scan QR + SOS (< lg) */}
      <div
        className={`lg:hidden fixed right-3 z-20 flex flex-col items-end gap-2 transition-all ${
          hasMobileMiniBar ? 'bottom-[136px]' : 'bottom-[78px]'
        }`}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onTriggerSos?.()}
          className="min-h-[42px] px-3.5 rounded-full bg-[#181C24] border border-red-500/50 text-red-400 hover:bg-red-600 hover:text-white text-xs font-bold flex items-center gap-1.5 shadow-lg transition"
          title="Emergency Exit"
        >
          <ShieldAlert className="w-4 h-4" />
          <span>SOS</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenScanner?.()}
          className="min-h-[46px] px-4 rounded-full bg-blue-600 hover:bg-blue-500 text-white border border-blue-400/40 text-xs font-bold flex items-center gap-2 shadow-lg transition"
          title="Scan QR Waypoint"
        >
          <QrCode className="w-4 h-4" />
          <span>Scan QR</span>
        </button>
      </div>

      {/* DESKTOP TOP VIEWPORT HEADER & 2D/3D SWITCHER (lg:) */}
      <div
        className="hidden lg:flex absolute top-4 left-1/2 -translate-x-1/2 z-20 items-center gap-2.5 whitespace-nowrap"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 rounded-xl bg-[#181C24] border border-[#2A3140] px-3.5 py-1.5 shadow-md whitespace-nowrap">
          <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
          <span className="text-xs font-semibold text-slate-100">
            {viewMode === '3d' ? '3D Building Cutaway' : '2D Floor Plan'}
          </span>
          <span className="text-[10px] font-mono text-slate-300 bg-[#1E232E] px-2 py-0.5 rounded border border-[#2A3140]">
            BMSIT Apex Block
          </span>
        </div>

        <div className="flex rounded-xl bg-[#181C24] border border-[#2A3140] p-0.5 shadow-md whitespace-nowrap">
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition ${
              viewMode === '3d'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('2d')}
            className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition ${
              viewMode === '2d'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>2D Plan</span>
          </button>
        </div>
      </div>

      {/* DESKTOP BOTTOM-RIGHT CAMERA & FLOOR SEPARATION CONTROLS (lg:) */}
      <div
        className="hidden lg:flex absolute bottom-5 right-5 z-20 flex-col items-end gap-2"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {viewMode === '3d' && (
          <div className="flex items-center gap-3 rounded-xl bg-[#181C24] border border-[#2A3140] px-3.5 py-2 shadow-md">
            <span className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span>Floor Spacing</span>
            </span>
            <input
              type="range"
              min="0"
              max="320"
              value={explodedSpacing}
              onChange={(e) => setExplodedSpacing(parseInt(e.target.value, 10))}
              className="w-24 h-1.5 bg-[#2A3140] rounded-lg appearance-none cursor-pointer accent-blue-500"
              title="Adjust vertical floor separation"
            />
            <span className="text-[10px] font-mono text-slate-300 min-w-8 text-right">
              {explodedSpacing}px
            </span>
          </div>
        )}

        <div className="flex items-center gap-1 rounded-xl bg-[#181C24] border border-[#2A3140] p-1 shadow-md">
          <button
            type="button"
            onClick={() => setZoom((prev) => Math.min(prev + 0.15, 1.8))}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#1E232E] transition"
            title="Zoom In"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((prev) => Math.max(prev - 0.15, 0.6))}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#1E232E] transition"
            title="Zoom Out"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(0.92);
              setPan({ x: 0, y: -15 });
              setExplodedSpacing(210);
            }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#1E232E] transition"
            title="Reset View"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* DESKTOP BOTTOM-LEFT NORTH COMPASS ROSE (lg:) */}
      <div
        className="hidden lg:flex absolute bottom-5 left-5 z-20 items-center gap-2.5 rounded-xl bg-[#181C24] border border-[#2A3140] px-3 py-2 shadow-md select-none"
        title="Orientation: North is Up (-Y)"
      >
        <div className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#2A3140] bg-[#131720]">
          <span className="absolute -top-1 text-[9px] font-bold text-blue-400">N</span>
          <span className="absolute -bottom-1 text-[8px] font-semibold text-slate-500">S</span>
          <span className="absolute -left-0.5 text-[8px] font-semibold text-slate-500">W</span>
          <span className="absolute -right-0.5 text-[8px] font-semibold text-slate-500">E</span>
          <Compass className="h-4 w-4 text-slate-300" />
        </div>
        <div className="leading-tight">
          <div className="text-[11px] font-semibold text-slate-100">
            North ↑
          </div>
          <div className="text-[10px] font-mono text-slate-400">
            0° Grid Up
          </div>
        </div>
      </div>

      {/* MAIN ARCHITECTURAL SVG CANVAS */}
      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        className="w-full h-full"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
          transition: isDragging ? 'none' : 'transform 0.14s ease-out'
        }}
      >
        <defs>
          <linearGradient id="elevator-glass-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#1E293B" stopOpacity="0.32" />
          </linearGradient>
        </defs>

        {/* 1. VERTICAL CORES IN 3D (Steel/Glass Elevator Core & Stair Flight) */}
        {viewMode === '3d' && (
          <g className="vertical-cores-3d">
            {(() => {
              const liftW = 55;
              const liftH = 55;
              const b1 = projectIso(520 + liftW, 390, 0, 0);
              const b2 = projectIso(520 + liftW, 390 + liftH, 0, 0);
              const b3 = projectIso(520, 390 + liftH, 0, 0);

              const t1 = projectIso(520 + liftW, 390, 1, 24);
              const t2 = projectIso(520 + liftW, 390 + liftH, 1, 24);
              const t3 = projectIso(520, 390 + liftH, 1, 24);

              const cabCenter = projectIso(520 + liftW / 2, 390 + liftH / 2, 0.5, 0);

              return (
                <g className="elevator-shaft">
                  <polygon
                    points={`${b3.px},${b3.py} ${b2.px},${b2.py} ${t2.px},${t2.py} ${t3.px},${t3.py}`}
                    fill="url(#elevator-glass-grad)"
                    stroke="#64748B"
                    strokeWidth="1.2"
                  />
                  <polygon
                    points={`${b2.px},${b2.py} ${b1.px},${b1.py} ${t1.px},${t1.py} ${t2.px},${t2.py}`}
                    fill="url(#elevator-glass-grad)"
                    stroke="#64748B"
                    strokeWidth="1.2"
                  />
                  {/* Steel vertical guide rails */}
                  <line x1={b2.px} y1={b2.py} x2={t2.px} y2={t2.py} stroke="#94A3B8" strokeWidth="1.5" />
                  <g transform={`translate(${cabCenter.px}, ${cabCenter.py})`}>
                    <rect
                      x="-16"
                      y="-13"
                      width="32"
                      height="26"
                      rx="4"
                      fill="#1E232E"
                      stroke="#64748B"
                      strokeWidth="1.5"
                    />
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-200" x="-7" y="-7" />
                    {isAccessibleMode && (
                      <circle cx="12" cy="-9" r="4" fill="#10B981" stroke="#0E1116" strokeWidth="1" />
                    )}
                  </g>
                </g>
              );
            })()}

            {(() => {
              const b0 = projectIso(420, 390, 0, 0);
              const b2 = projectIso(475, 445, 0, 0);
              const t0 = projectIso(420, 390, 1, 24);
              const t2 = projectIso(475, 445, 1, 24);

              return (
                <g className="staircase-flight" opacity={isAccessibleMode ? 0.25 : 0.7}>
                  <line x1={b0.px} y1={b0.py} x2={t0.px} y2={t0.py} stroke="#475569" strokeWidth="1.5" strokeDasharray="4 3" />
                  <line x1={b2.px} y1={b2.py} x2={t2.px} y2={t2.py} stroke="#475569" strokeWidth="1.5" strokeDasharray="4 3" />
                </g>
              );
            })()}
          </g>
        )}

        {/* 2. MULTI-FLOOR ARCHITECTURAL SLABS, WALLS, TREADS & CORRIDORS */}
        {floorsToRender.map((floor) => {
          const floorRooms = FLOOR_ROOMS[floor] || [];
          const slab = generateFloorSlab(floor);

          return (
            <g key={`floor-group-${floor}`} className={`floor-layer-${floor}`}>
              {/* Concrete Floorplate with Slab Thickness */}
              <g className="floor-slab">
                {slab.frontEdge && (
                  <polygon points={slab.frontEdge} fill="#141821" stroke="#262D3C" strokeWidth="1" />
                )}
                {slab.rightEdge && (
                  <polygon points={slab.rightEdge} fill="#191E2A" stroke="#262D3C" strokeWidth="1" />
                )}
                <polygon
                  points={slab.topPoly}
                  fill={floor === 0 ? '#151922' : '#181D27'}
                  fillOpacity={viewMode === '3d' ? 0.92 : 1}
                  stroke="#2D3648"
                  strokeWidth="1.5"
                />

                {/* Structural Column Grid Markers */}
                {columnGridPoints.map((pt, idx) => {
                  const cp = projectIso(pt.x, pt.y, floor, 0);
                  return (
                    <g key={`col-${floor}-${idx}`} opacity="0.45">
                      <rect
                        x={cp.px - 2.5}
                        y={cp.py - 2.5}
                        width="5"
                        height="5"
                        fill="#475569"
                      />
                    </g>
                  );
                })}

                {/* Floor Level Stamp */}
                {(() => {
                  const stampPos = projectIso(55, 558, floor, 0);
                  return (
                    <text
                      x={stampPos.px}
                      y={stampPos.py}
                      fill="#94A3B8"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="600"
                      letterSpacing="0.8"
                    >
                      {floor === 0 ? 'GROUND FLOOR (0.0m)' : 'FIRST FLOOR (+4.2m)'}
                    </text>
                  );
                })()}
              </g>

              {/* Baseline Hallway Corridors & Wet-Floor Hazards */}
              {edges
                .filter((e) => {
                  const u = nodes[e.u];
                  const v = nodes[e.v];
                  return u && v && u.floor === floor && v.floor === floor && !e.isVertical;
                })
                .map((edge) => {
                  const u = nodes[edge.u];
                  const v = nodes[edge.v];
                  const pU = projectIso(u.x, u.y, floor, 2);
                  const pV = projectIso(v.x, v.y, floor, 2);
                  const isBlocked = hazardMap[edge.id]?.isBlocked;

                  return (
                    <g key={edge.id} className="corridor-path">
                      <line
                        x1={pU.px}
                        y1={pU.py}
                        x2={pV.px}
                        y2={pV.py}
                        stroke={isBlocked ? '#EF4444' : '#2C3444'}
                        strokeWidth={isBlocked ? 4 : 2.5}
                        strokeDasharray={isBlocked ? '5 4' : undefined}
                        strokeLinecap="round"
                      />
                      {isBlocked && mapLayers.cleaning && (
                        <g transform={`translate(${(pU.px + pV.px) / 2}, ${(pU.py + pV.py) / 2})`}>
                          <circle r="9.5" fill="#EF4444" stroke="#0E1116" strokeWidth="1.5" />
                          <AlertTriangle className="w-3 h-3 text-white" x="-6" y="-6" />
                        </g>
                      )}
                    </g>
                  );
                })}

              {/* Architectural Rooms (Walls, Doors, Stair Treads, Elevator Core) */}
              {floorRooms.map((room) => {
                const { frontFace, rightFace, topFace, center, doorLine } = generatePrismFaces(room, floor);
                const isHovered = hoveredEntity === room.id;
                const palette = getRoomPalette(room, isHovered);
                const isStairRoom = room.id.includes('STAIR');
                const isLiftRoom = room.id.includes('LIFT');
                const isSecondary = room.id.includes('RESTROOM') || room.id.includes('ASSEMBLY');

                return (
                  <g
                    key={room.id}
                    className="room-prism cursor-pointer"
                    onMouseEnter={() => setHoveredEntity(room.id)}
                    onMouseLeave={() => setHoveredEntity(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      const matchedNode = Object.values(nodes).find(
                        (n) =>
                          n.floor === floor &&
                          Math.abs(n.x - (room.x + room.w / 2)) < 85 &&
                          Math.abs(n.y - (room.y + room.h / 2)) < 85
                      );
                      if (matchedNode) {
                        onSelectNode(matchedNode.id);
                      }
                    }}
                  >
                    {viewMode === '3d' && frontFace && (
                      <polygon
                        points={frontFace}
                        fill={palette.front}
                        stroke={palette.stroke}
                        strokeWidth="1"
                        strokeOpacity="0.5"
                      />
                    )}

                    {viewMode === '3d' && rightFace && (
                      <polygon
                        points={rightFace}
                        fill={palette.right}
                        stroke={palette.stroke}
                        strokeWidth="1"
                        strokeOpacity="0.55"
                      />
                    )}

                    <polygon
                      points={topFace}
                      fill={palette.roof}
                      stroke={palette.stroke}
                      strokeWidth={isHovered ? 2 : 1.25}
                      className="transition-colors duration-150"
                    />

                    {/* Door Opening Break on Corridor Wall */}
                    {doorLine && (
                      <line
                        x1={doorLine.x1}
                        y1={doorLine.y1}
                        x2={doorLine.x2}
                        y2={doorLine.y2}
                        stroke="#0E1116"
                        strokeWidth="3.5"
                        strokeLinecap="butt"
                      />
                    )}

                    {/* Stairwell Parallel Treads */}
                    {isStairRoom &&
                      [0.2, 0.35, 0.5, 0.65, 0.8].map((t, idx) => {
                        const zOff = viewMode === '2d' ? 1 : 24;
                        const s1 = projectIso(room.x + 8, room.y + room.h * t, floor, zOff);
                        const s2 = projectIso(room.x + room.w - 8, room.y + room.h * t, floor, zOff);
                        return (
                          <line
                            key={`tread-${idx}`}
                            x1={s1.px}
                            y1={s1.py}
                            x2={s2.px}
                            y2={s2.py}
                            stroke="#64748B"
                            strokeWidth="1.2"
                          />
                        );
                      })}

                    {/* Elevator Steel Cab Cross-Frame */}
                    {isLiftRoom &&
                      (() => {
                        const zOff = viewMode === '2d' ? 1 : 24;
                        const c1 = projectIso(room.x + 8, room.y + 8, floor, zOff);
                        const c2 = projectIso(room.x + room.w - 8, room.y + room.h - 8, floor, zOff);
                        const c3 = projectIso(room.x + room.w - 8, room.y + 8, floor, zOff);
                        const c4 = projectIso(room.x + 8, room.y + room.h - 8, floor, zOff);
                        return (
                          <g opacity="0.65">
                            <line x1={c1.px} y1={c1.py} x2={c2.px} y2={c2.py} stroke="#94A3B8" strokeWidth="1" />
                            <line x1={c3.px} y1={c3.py} x2={c4.px} y2={c4.py} stroke="#94A3B8" strokeWidth="1" />
                          </g>
                        );
                      })()}

                    {/* Legible Room Label Pill */}
                    {!(hideSecondaryLabels && isSecondary) && (
                      <g transform={`translate(${center.px}, ${center.py})`} className="pointer-events-none">
                        <rect
                          x="-48"
                          y="-11"
                          width="96"
                          height="19"
                          rx="4"
                          fill="#131720"
                          stroke={isHovered ? palette.stroke : '#2A3140'}
                          strokeWidth="1"
                        />
                        <text
                          x="0"
                          y="1.5"
                          textAnchor="middle"
                          fill="#E6EDF3"
                          fontSize="9"
                          fontWeight="600"
                        >
                          {room.label.length > 15 ? `${room.label.slice(0, 14)}…` : room.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Waypoint Nodes, QR Markers, Origin & Destination Pins */}
              {Object.values(nodes)
                .filter((n) => n.floor === floor)
                .map((node) => {
                  const p = projectIso(node.x, node.y, floor, 14);
                  const isStart = node.id === startNodeId;
                  const isTarget = node.id === targetNodeId;

                  return (
                    <g
                      key={node.id}
                      className="spatial-node-anchor cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectNode(node.id);
                      }}
                    >
                      {isStart && (
                        <g transform={`translate(${p.px}, ${p.py - 11})`}>
                          <circle r="11" fill="#3B82F6" opacity="0.22" />
                          <circle r="7.5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2" />
                          <MapPin className="w-3.5 h-3.5 text-white" x="-7" y="-7" />
                        </g>
                      )}

                      {isTarget && (
                        <g transform={`translate(${p.px}, ${p.py - 11})`}>
                          <circle r="11" fill={isSosActive ? '#EF4444' : '#10B981'} opacity="0.22" />
                          <circle
                            r="7.5"
                            fill={isSosActive ? '#DC2626' : '#059669'}
                            stroke="#FFFFFF"
                            strokeWidth="2"
                          />
                          <Flag className="w-3.5 h-3.5 text-white" x="-7" y="-7" />
                        </g>
                      )}

                      {mapLayers.qr && !isStart && !isTarget && (
                        <circle
                          cx={p.px}
                          cy={p.py}
                          r="2.8"
                          fill="#60A5FA"
                          fillOpacity="0.75"
                          stroke="#1E293B"
                          strokeWidth="1"
                        />
                      )}
                    </g>
                  );
                })}
            </g>
          );
        })}

        {/* 3. SOLID APPLE-MAPS STYLE WAYFINDING ROUTE + DIRECTIONAL CHEVRONS */}
        {routePolylines.length > 0 && (
          <g className="active-route-trajectory-3d">
            {routePolylines.map((seg) => {
              const strokeColor = isSosActive ? '#EF4444' : '#3B82F6';
              const casingColor = isSosActive ? '#7F1D1D' : '#1E3A8A';

              return (
                <g key={seg.id}>
                  <line
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={casingColor}
                    strokeWidth="7"
                    strokeLinecap="round"
                    opacity="0.45"
                  />
                  <line
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={strokeColor}
                    strokeWidth="3.8"
                    strokeLinecap="round"
                    strokeDasharray={seg.isVertical ? '5 4' : undefined}
                  />
                  {seg.showChevron && !seg.isVertical && (
                    <g transform={`translate(${seg.mx}, ${seg.my}) rotate(${seg.angle})`}>
                      <polyline
                        points="-3,-3 2.5,0 -3,3"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        )}
      </svg>
    </div>
  );
}
