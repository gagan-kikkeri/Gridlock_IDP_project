import React, { useState, useMemo, useRef, useEffect } from 'react';
import { SPATIAL_NODES } from '../data/campusData.js';
import {
  Search,
  Layers,
  Navigation,
  MapPin,
  Flag,
  RotateCw,
  Footprints,
  Clock,
  AlertTriangle,
  Wifi,
  Accessibility,
  QrCode,
  Flame,
  ArrowRight,
  Compass,
  ChevronUp,
  ChevronDown,
  X
} from 'lucide-react';

export default function LeftHudPanel({
  currentRole = 'student',
  isAuthenticated = false,
  activeFloor = 0,
  onFloorChange,
  startNodeId,
  targetNodeId,
  onSelectStart,
  onSelectTarget,
  activeRoute,
  isAccessibleMode = false,
  onToggleAccessibleMode,
  mapLayers = {},
  onToggleMapLayer,
  nodes = SPATIAL_NODES,
  onOpenScanner,
  lastScannedNodeId = null,
  isMobileSheetOpen = false,
  onCloseMobileSheet,
  expandDirectionsTrigger = 0
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showDirections, setShowDirections] = useState(false);
  const [isSheetExpanded, setIsSheetExpanded] = useState(false);
  const touchStartYRef = useRef(null);

  useEffect(() => {
    if (expandDirectionsTrigger > 0) {
      setShowDirections(true);
    }
  }, [expandDirectionsTrigger]);

  const allNodesList = Object.values(nodes);

  const filteredNodes = useMemo(() => {
    return allNodesList.filter((n) => {
      const matchesSearch =
        !searchQuery.trim() ||
        n.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.qr.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (n.description && n.description.toLowerCase().includes(searchQuery.toLowerCase()));

      let matchesCat = true;
      if (selectedCategory === 'labs') matchesCat = n.type === 'lab';
      else if (selectedCategory === 'cabins')
        matchesCat = n.type === 'office' || n.id.includes('HOD') || n.id.includes('FACULTY');
      else if (selectedCategory === 'classrooms')
        matchesCat = n.type === 'classroom' || n.type === 'hall';
      else if (selectedCategory === 'amenities')
        matchesCat = n.type === 'amenity' || n.type === 'lobby';
      else if (selectedCategory === 'emergency')
        matchesCat = n.type === 'emergency' || n.type === 'exit';

      return matchesSearch && matchesCat;
    });
  }, [allNodesList, searchQuery, selectedCategory]);

  const targetNode = nodes[targetNodeId];

  const categories = [
    { id: 'all', label: 'All' },
    { id: 'labs', label: 'Labs' },
    { id: 'cabins', label: 'Cabins' },
    { id: 'classrooms', label: 'Classrooms' },
    { id: 'amenities', label: 'Amenities' },
    { id: 'emergency', label: 'Safety' }
  ];

  const handleTouchStart = (e) => {
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (touchStartYRef.current === null) return;
    const deltaY = e.changedTouches[0].clientY - touchStartYRef.current;
    touchStartYRef.current = null;

    if (deltaY < -40) {
      setIsSheetExpanded(true);
    } else if (deltaY > 45) {
      if (isSheetExpanded) {
        setIsSheetExpanded(false);
      } else {
        onCloseMobileSheet?.();
      }
    }
  };

  return (
    <>
      {isMobileSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/55"
          onClick={() => onCloseMobileSheet?.()}
        />
      )}

      <aside
        className={`${
          isMobileSheetOpen
            ? `flex fixed inset-x-0 bottom-16 z-40 rounded-t-2xl border-t border-x border-[#2A3140] bg-[#181C24] shadow-2xl ${
                isSheetExpanded ? 'h-[75dvh]' : 'h-[54dvh]'
              } max-h-[75dvh]`
            : 'hidden'
        } lg:flex lg:static lg:inset-auto lg:w-[340px] lg:h-[calc(100vh-4.5rem)] lg:max-h-none lg:my-3 lg:ml-4 lg:rounded-2xl lg:border lg:border-[#2A3140] lg:bg-[#181C24] lg:shadow-lg shrink-0 min-w-0 flex-col overflow-hidden z-30 select-none transition-all duration-200`}
      >
        {/* Mobile Bottom Sheet Handle Bar (< lg) */}
        <div
          className="lg:hidden flex items-center justify-between px-4 py-2 border-b border-[#2A3140] bg-[#131720] shrink-0 cursor-pointer"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onClick={() => setIsSheetExpanded((prev) => !prev)}
        >
          <div className="flex items-center gap-2 min-w-[40px]">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsSheetExpanded((prev) => !prev);
              }}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-[#1E232E]"
              title={isSheetExpanded ? 'Collapse sheet' : 'Expand sheet'}
            >
              {isSheetExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="w-10 h-1 rounded-full bg-[#3A4459]" />
            <span className="text-[11px] font-semibold text-slate-200">
              Building Navigator
            </span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCloseMobileSheet?.();
            }}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#1E232E]"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Desktop Panel Header (lg:) */}
        <div className="hidden lg:flex p-4 border-b border-[#2A3140] bg-[#131720] items-center justify-between shrink-0">
          <div>
            <div className="text-[11px] font-medium text-blue-400 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Wayfinding</span>
            </div>
            <h2 className="text-sm font-bold text-slate-100 mt-0.5">
              Building Navigator
            </h2>
          </div>
          <span className="rounded-lg bg-[#1E232E] px-2.5 py-1 text-[10px] font-mono font-semibold text-slate-300 border border-[#2A3140] uppercase">
            {isAuthenticated ? currentRole : 'Guest'}
          </span>
        </div>

        {/* Scrollable Navigator Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar text-xs pb-6">
          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search room, lab, cabin, or QR..."
              className="w-full min-h-[40px] bg-[#131720] border border-[#2A3140] rounded-xl pl-9 pr-8 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[28px] min-h-[28px] flex items-center justify-center text-slate-400 hover:text-white text-xs"
              >
                ✕
              </button>
            )}

            {searchQuery.trim().length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 max-h-52 overflow-y-auto bg-[#181C24] border border-[#2A3140] rounded-xl shadow-xl z-50 divide-y divide-[#2A3140]">
                {filteredNodes.length > 0 ? (
                  filteredNodes.map((n) => (
                    <button
                      type="button"
                      key={n.id}
                      onClick={() => {
                        onSelectTarget(n.id);
                        onFloorChange(n.floor);
                        setSearchQuery('');
                      }}
                      className="w-full min-h-[44px] text-left p-2.5 hover:bg-[#1E232E] text-slate-200 hover:text-white transition flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-xs">{n.label}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {n.qr} • {n.floor === 0 ? 'GF' : '1F'}
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-blue-400" />
                    </button>
                  ))
                ) : (
                  <div className="p-3 text-[11px] text-slate-400 text-center">
                    No matching rooms or facilities found
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Floor Selector */}
          <div className="rounded-xl border border-[#2A3140] bg-[#1E232E] p-3">
            <div className="text-[11px] font-medium text-slate-400 mb-2 flex items-center justify-between">
              <span>Floor</span>
              <span className="font-mono text-slate-300 font-semibold">
                {activeFloor === 0 ? '0.0m' : '+4.2m'}
              </span>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => onFloorChange(1)}
                className={`w-full min-h-[44px] flex items-center justify-between p-2 rounded-lg border transition ${
                  activeFloor === 1
                    ? 'bg-[#131720] border-blue-500'
                    : 'bg-[#181C24] border-[#2A3140] hover:border-slate-500'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-7 h-7 rounded-md font-mono font-bold text-xs flex items-center justify-center ${
                      activeFloor === 1 ? 'bg-blue-600 text-white' : 'bg-[#2A3140] text-slate-300'
                    }`}
                  >
                    1F
                  </span>
                  <div className="text-left">
                    <div className="font-semibold text-slate-100 text-xs">First Floor (+4.2m)</div>
                    <div className="text-[10px] text-slate-400 truncate max-w-[175px]">
                      HOD Suite, Faculty, LH 101/102, Library
                    </div>
                  </div>
                </div>
                {targetNode && targetNode.floor === 1 && (
                  <Flag className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onFloorChange(0)}
                className={`w-full min-h-[44px] flex items-center justify-between p-2 rounded-lg border transition ${
                  activeFloor === 0
                    ? 'bg-[#131720] border-blue-500'
                    : 'bg-[#181C24] border-[#2A3140] hover:border-slate-500'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-7 h-7 rounded-md font-mono font-bold text-xs flex items-center justify-center ${
                      activeFloor === 0 ? 'bg-blue-600 text-white' : 'bg-[#2A3140] text-slate-300'
                    }`}
                  >
                    GF
                  </span>
                  <div className="text-left">
                    <div className="font-semibold text-slate-100 text-xs">Ground Floor (0.0m)</div>
                    <div className="text-[10px] text-slate-400 truncate max-w-[175px]">
                      Entrance, AI & ML Lab, Systems, Seminar
                    </div>
                  </div>
                </div>
                {targetNode && targetNode.floor === 0 && (
                  <Flag className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                )}
              </button>
            </div>
          </div>

          {/* Map Layers */}
          <div className="rounded-xl border border-[#2A3140] bg-[#1E232E] p-3 space-y-2.5">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span>Map Layers</span>
            </div>

            <div className="flex items-center justify-between text-xs min-h-[32px]">
              <div className="flex items-center gap-2">
                <Accessibility className={`w-4 h-4 ${isAccessibleMode ? 'text-blue-400' : 'text-slate-400'}`} />
                <span className={isAccessibleMode ? 'text-slate-100 font-semibold' : 'text-slate-300'}>
                  Accessible Route (Lift & Ramps)
                </span>
              </div>
              <button
                type="button"
                onClick={onToggleAccessibleMode}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-150 ${
                  isAccessibleMode ? 'bg-blue-600' : 'bg-[#2A3140]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 mt-0.5 transform rounded-full bg-white transition duration-150 ${
                    isAccessibleMode ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs min-h-[32px]">
              <div className="flex items-center gap-2">
                <AlertTriangle className={`w-4 h-4 ${mapLayers.cleaning ? 'text-amber-500' : 'text-slate-400'}`} />
                <span className={mapLayers.cleaning ? 'text-slate-100 font-medium' : 'text-slate-300'}>
                  Wet-Floor Detours
                </span>
              </div>
              <button
                type="button"
                onClick={() => onToggleMapLayer('cleaning')}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-150 ${
                  mapLayers.cleaning ? 'bg-amber-600' : 'bg-[#2A3140]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 mt-0.5 transform rounded-full bg-white transition duration-150 ${
                    mapLayers.cleaning ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs min-h-[32px]">
              <div className="flex items-center gap-2">
                <Wifi className={`w-4 h-4 ${mapLayers.wifi ? 'text-blue-400' : 'text-slate-400'}`} />
                <span className={mapLayers.wifi ? 'text-slate-100 font-medium' : 'text-slate-300'}>
                  Wi-Fi Coverage
                </span>
              </div>
              <button
                type="button"
                onClick={() => onToggleMapLayer('wifi')}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-150 ${
                  mapLayers.wifi ? 'bg-blue-600' : 'bg-[#2A3140]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 mt-0.5 transform rounded-full bg-white transition duration-150 ${
                    mapLayers.wifi ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs min-h-[32px]">
              <div className="flex items-center gap-2">
                <QrCode className={`w-4 h-4 ${mapLayers.qr ? 'text-blue-400' : 'text-slate-400'}`} />
                <span className={mapLayers.qr ? 'text-slate-100 font-medium' : 'text-slate-300'}>
                  QR Waypoints
                </span>
              </div>
              <button
                type="button"
                onClick={() => onToggleMapLayer('qr')}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-150 ${
                  mapLayers.qr ? 'bg-blue-600' : 'bg-[#2A3140]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 mt-0.5 transform rounded-full bg-white transition duration-150 ${
                    mapLayers.qr ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs min-h-[32px]">
              <div className="flex items-center gap-2">
                <Flame className={`w-4 h-4 ${mapLayers.emergency ? 'text-red-500' : 'text-slate-400'}`} />
                <span className={mapLayers.emergency ? 'text-slate-100 font-medium' : 'text-slate-300'}>
                  Emergency Exits
                </span>
              </div>
              <button
                type="button"
                onClick={() => onToggleMapLayer('emergency')}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-150 ${
                  mapLayers.emergency ? 'bg-red-600' : 'bg-[#2A3140]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 mt-0.5 transform rounded-full bg-white transition duration-150 ${
                    mapLayers.emergency ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Quick Category Filters */}
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-400 mb-1.5">
              Categories
            </div>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {categories.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    selectedCategory === c.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#1E232E] border border-[#2A3140] text-slate-300 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Route Calculator & Turn-by-Turn Directions */}
          <div className="rounded-xl border border-[#2A3140] bg-[#1E232E] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-blue-400" />
                Directions
              </span>
              <button
                type="button"
                onClick={onOpenScanner}
                className="min-h-[32px] px-2 rounded-lg text-[11px] font-semibold text-blue-400 hover:bg-[#131720] flex items-center gap-1"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Scan QR</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-blue-600/20 text-blue-400 flex items-center justify-center shrink-0">
                <MapPin className="w-3.5 h-3.5" />
              </div>
              <select
                value={startNodeId || ''}
                onChange={(e) => onSelectStart(e.target.value)}
                className="w-full min-h-[38px] bg-[#131720] border border-[#2A3140] rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="" disabled>Select origin...</option>
                {allNodesList.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label} ({n.qr}) - {n.floor === 0 ? 'GF' : '1F'}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex items-center justify-center">
              <div className="w-full h-px bg-[#2A3140]" />
              <button
                type="button"
                onClick={() => {
                  const temp = startNodeId;
                  onSelectStart(targetNodeId);
                  onSelectTarget(temp);
                }}
                className="absolute min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full bg-[#131720] border border-[#2A3140] text-slate-300 hover:text-white"
                title="Swap Origin and Destination"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-emerald-600/20 text-emerald-400 flex items-center justify-center shrink-0">
                <Flag className="w-3.5 h-3.5" />
              </div>
              <select
                value={targetNodeId || ''}
                onChange={(e) => onSelectTarget(e.target.value)}
                className="w-full min-h-[38px] bg-[#131720] border border-[#2A3140] rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="" disabled>Select destination...</option>
                {allNodesList.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label} ({n.qr}) - {n.floor === 0 ? 'GF' : '1F'}
                  </option>
                ))}
              </select>
            </div>

            {activeRoute && activeRoute.success && (
              <div className="pt-2.5 border-t border-[#2A3140] space-y-2.5">
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-[#131720] border border-[#2A3140]">
                    <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                      <Footprints className="w-3 h-3 text-blue-400" /> Distance
                    </div>
                    <div className="text-sm font-mono font-bold text-slate-100 mt-0.5">
                      {activeRoute.totalDistance}m
                    </div>
                  </div>

                  <div className="p-2 rounded-lg bg-[#131720] border border-[#2A3140]">
                    <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                      <Clock className="w-3 h-3 text-emerald-400" /> Est. Time
                    </div>
                    <div className="text-sm font-mono font-bold text-emerald-400 mt-0.5">
                      {Math.floor(activeRoute.estimatedSeconds / 60)}m {activeRoute.estimatedSeconds % 60}s
                    </div>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#131720] border border-[#2A3140] text-slate-200 text-[11px] flex items-center gap-2">
                  <Compass className="w-4 h-4 text-blue-400 shrink-0" />
                  <div className="leading-snug">
                    <div className="font-semibold text-slate-100">
                      Facing North • Head {activeRoute.initialHeading || 'East'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {lastScannedNodeId === startNodeId
                        ? `QR Locked: ${activeRoute.firstLegInstruction || 'Proceed along marked corridor.'}`
                        : activeRoute.firstLegInstruction || 'Follow highlighted blue route.'}
                    </div>
                  </div>
                </div>

                {activeRoute.detoured && (
                  <div className="p-2 rounded-lg bg-amber-600/15 border border-amber-600/40 text-amber-200 text-[11px] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Detour active: avoids wet-floor cleaning areas.</span>
                  </div>
                )}

                {(activeRoute.isAccessible || isAccessibleMode) && (
                  <div className="p-2 rounded-lg bg-blue-600/15 border border-blue-500/40 text-blue-200 text-[11px] flex items-center gap-2">
                    <Accessibility className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>Step-free route via Passenger Elevator 1.</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowDirections(!showDirections)}
                  className="w-full min-h-[36px] text-center text-[11px] font-semibold text-blue-400 hover:text-blue-300"
                >
                  {showDirections
                    ? 'Hide Turn-by-Turn Steps ▲'
                    : `Show Turn-by-Turn Steps (${activeRoute.directions?.length || 0}) ▼`}
                </button>

                {showDirections && (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {activeRoute.directions?.map((step, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded-lg bg-[#131720] border border-[#2A3140] text-[11px] text-slate-200 flex items-start gap-2"
                      >
                        <span className="w-4 h-4 rounded-full bg-blue-600/20 text-blue-300 font-mono font-bold flex items-center justify-center shrink-0 text-[9px] mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
