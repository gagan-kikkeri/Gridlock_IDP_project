import React, { useState, useRef } from 'react';
import {
  Thermometer,
  Wind,
  Wifi,
  Volume2,
  Calendar,
  ChevronRight,
  AlertTriangle,
  Navigation,
  X,
  Maximize2,
  Minimize2,
  ArrowUpRight,
  Lock,
  LogIn,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import { FACULTY_ROSTER, STUDENT_ERP, TIMETABLE_SCHEDULE } from '../data/campusData.js';

export default function RightHudPanel({
  currentRole = 'student',
  isAuthenticated = false,
  onRequireAuth,
  activeDrawer = 'none',
  onSelectDrawer,
  facultyList = FACULTY_ROSTER,
  appointments = [],
  hazardMap = {},
  nodes = {},
  onNavigateToNode,
  studentErp = STUDENT_ERP,
  timetable = TIMETABLE_SCHEDULE,
  isMobileSheetOpen = false,
  onCloseMobileSheet,
  children
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSheetExpanded, setIsSheetExpanded] = useState(false);
  const touchStartYRef = useRef(null);

  const activeHazards = Object.entries(hazardMap).filter(([_, h]) => h.isBlocked);
  const availableFaculty = facultyList.filter((f) => f.status === 'Available');

  const cieReadinessRate = React.useMemo(() => {
    const courses = studentErp?.courses || STUDENT_ERP.courses || [];
    if (!courses.length) return 88.0;
    const weighted = courses.reduce(
      (acc, c) => {
        const credit = c.credits || 3;
        const pct = ((c.cieMarks || 0) / (c.maxCie || 50)) * 100;
        return { sum: acc.sum + pct * credit, credits: acc.credits + credit };
      },
      { sum: 0, credits: 0 }
    );
    return parseFloat((weighted.sum / (weighted.credits || 1)).toFixed(1));
  }, [studentErp]);

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (cieReadinessRate / 100) * circumference;

  const facultyRate = 91.2;
  const facultyStrokeDashoffset = circumference - (facultyRate / 100) * circumference;

  const hygieneRate = Math.max(70, 100 - activeHazards.length * 12);
  const hygieneStrokeDashoffset = circumference - (hygieneRate / 100) * circumference;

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
      if (isSheetExpanded) setIsSheetExpanded(false);
      else onCloseMobileSheet?.();
    }
  };

  // Slide-over Module Drawer (ERP, Cabin, Helpdesk, Janitorial, Admin)
  if (activeDrawer !== 'none') {
    return (
      <div
        className={`fixed inset-x-0 top-0 bottom-16 lg:bottom-0 lg:inset-y-0 lg:left-auto lg:right-0 z-40 flex flex-col bg-[#181C24] border-l border-[#2A3140] shadow-2xl transition-all duration-200 ${
          isExpanded ? 'lg:w-[calc(100vw-4rem)]' : 'w-full lg:w-[660px]'
        }`}
      >
        <div className="h-14 px-4 sm:px-6 border-b border-[#2A3140] flex items-center justify-between bg-[#131720] shrink-0">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Campus Module
              </div>
              <h2 className="text-sm font-bold text-slate-100">
                {activeDrawer === 'erp' && 'Campus Academic & Financial ERP'}
                {activeDrawer === 'cabin' && 'Faculty Cabin Radar & Appointments'}
                {activeDrawer === 'grievance' && 'Classroom & Facility Helpdesk'}
                {activeDrawer === 'janitorial' && 'Janitorial Cleaning & Hazard Control'}
                {activeDrawer === 'admin' && 'Admin Studio & Route Tools'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="hidden lg:flex p-2 rounded-lg bg-[#1E232E] text-slate-300 hover:text-white border border-[#2A3140] transition"
              title={isExpanded ? 'Standard drawer width' : 'Expand full width'}
            >
              {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onSelectDrawer('none')}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-[#1E232E] text-slate-300 hover:text-white hover:bg-red-600/20 border border-[#2A3140] transition"
              title="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 no-scrollbar">{children}</div>
      </div>
    );
  }

  // Building Info HUD (Desktop right sidebar / Mobile bottom sheet)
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
        } lg:flex lg:static lg:inset-auto lg:w-[330px] lg:h-[calc(100vh-4.5rem)] lg:max-h-none lg:my-3 lg:mr-4 lg:rounded-2xl lg:border lg:border-[#2A3140] lg:bg-[#181C24] lg:shadow-lg shrink-0 min-w-0 flex-col overflow-hidden z-30 select-none transition-all duration-200`}
      >
        {/* Mobile Sheet Handle Bar */}
        <div
          className="lg:hidden flex items-center justify-between px-4 py-2 border-b border-[#2A3140] bg-[#131720] shrink-0 cursor-pointer"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onClick={() => setIsSheetExpanded((prev) => !prev)}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsSheetExpanded((prev) => !prev);
            }}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-[#1E232E]"
          >
            {isSheetExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
          <div className="flex flex-col items-center gap-1">
            <span className="w-10 h-1 rounded-full bg-[#3A4459]" />
            <span className="text-[11px] font-semibold text-slate-200">Building Info</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCloseMobileSheet?.();
            }}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#1E232E]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Desktop Header */}
        <div className="hidden lg:flex p-4 border-b border-[#2A3140] bg-[#131720] items-center justify-between shrink-0">
          <div>
            <div className="text-[11px] font-medium text-emerald-400 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Facility Overview</span>
            </div>
            <h2 className="text-sm font-bold text-slate-100 mt-0.5">Building Info</h2>
          </div>
          <span className="text-[10px] font-mono text-slate-300 bg-[#1E232E] px-2 py-1 rounded border border-[#2A3140]">
            Live
          </span>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar text-xs pb-6">
          {!isAuthenticated && (
            <div className="rounded-xl border border-[#2A3140] bg-[#1E232E] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-blue-400" />
                  Public Map Mode
                </span>
                <span className="text-[10px] font-mono text-emerald-400 bg-[#131720] px-2 py-0.5 rounded border border-[#2A3140]">
                  {Object.keys(nodes).length || 26} Points
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Floor plans, indoor routing, QR anchors, and SOS egress are public. Sign in to unlock ERP, Cabin Radar, Helpdesk, and AI Assistant.
              </p>
              <button
                type="button"
                onClick={() => onRequireAuth?.()}
                className="w-full min-h-[40px] py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In to Campus Account</span>
              </button>
            </div>
          )}

          {isAuthenticated && (
            <div className="rounded-xl border border-[#2A3140] bg-[#1E232E] p-4 relative overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                  {currentRole === 'student' && 'Academic & CIE Index'}
                  {(currentRole === 'faculty' || currentRole === 'hod') && 'Department Status'}
                  {currentRole === 'janitorial' && 'Floor Hygiene Index'}
                  {currentRole === 'admin' && 'Active Map Points'}
                </span>
                <span className="text-[10px] font-mono text-blue-400 font-semibold bg-[#131720] px-1.5 py-0.5 rounded border border-[#2A3140]">
                  {currentRole === 'student' && 'CIE Ready'}
                  {(currentRole === 'faculty' || currentRole === 'hod') && 'Normal'}
                  {currentRole === 'janitorial' && 'Monitored'}
                  {currentRole === 'admin' && `${Object.keys(nodes).length || 26} Active`}
                </span>
              </div>

              <div className="flex items-center justify-center my-3 relative">
                <svg className="w-28 h-28 transform -rotate-90">
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    className="stroke-[#131720]"
                    strokeWidth="9"
                    fill="transparent"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    stroke={
                      currentRole === 'student'
                        ? '#3B82F6'
                        : currentRole === 'janitorial'
                        ? '#D97706'
                        : '#10B981'
                    }
                    strokeWidth="9"
                    strokeDasharray={circumference}
                    strokeDashoffset={
                      currentRole === 'student'
                        ? strokeDashoffset
                        : currentRole === 'janitorial'
                        ? hygieneStrokeDashoffset
                        : facultyStrokeDashoffset
                    }
                    strokeLinecap="round"
                    fill="transparent"
                    className="transition-all duration-700 ease-out"
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-bold text-slate-100 font-mono">
                    {currentRole === 'student' && `${cieReadinessRate}%`}
                    {(currentRole === 'faculty' || currentRole === 'hod') && `${facultyRate}%`}
                    {currentRole === 'janitorial' && `${hygieneRate}%`}
                    {currentRole === 'admin' && '100%'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {currentRole === 'student' && 'CIE Avg'}
                    {(currentRole === 'faculty' || currentRole === 'hod') && 'Consults'}
                    {currentRole === 'janitorial' && 'Clear Zones'}
                    {currentRole === 'admin' && 'System Up'}
                  </span>
                </div>
              </div>

              {currentRole === 'student' && (
                <div className="space-y-1.5 pt-2 border-t border-[#2A3140]">
                  {(studentErp?.courses || STUDENT_ERP.courses).slice(0, 3).map((course) => {
                    const pct = Math.round(((course.cieMarks || 0) / (course.maxCie || 50)) * 100);
                    return (
                      <div key={course.code} className="pt-0.5">
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span className="truncate max-w-[175px]">
                            {course.subject} ({course.code})
                          </span>
                          <span
                            className={`font-semibold font-mono ${
                              pct >= 80 ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {course.cieMarks}/{course.maxCie || 50}
                          </span>
                        </div>
                        <div className="w-full bg-[#131720] h-1.5 rounded-full overflow-hidden mt-1">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 80 ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => onSelectDrawer('erp')}
                className="w-full min-h-[38px] mt-3 py-1.5 bg-[#131720] hover:bg-[#2A3140] text-blue-400 font-semibold text-[11px] rounded-lg transition flex items-center justify-center gap-1 border border-[#2A3140]"
              >
                <span>Open Complete ERP Ledger</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isAuthenticated && currentRole !== 'janitorial' && (
            <div className="rounded-xl border border-[#2A3140] bg-[#1E232E] p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                  Faculty Cabin Status
                </span>
                <span className="text-[10px] font-semibold text-emerald-400 bg-[#131720] px-2 py-0.5 rounded border border-[#2A3140]">
                  {availableFaculty.length} Available
                </span>
              </div>

              <div className="space-y-2 mt-3">
                {facultyList.slice(0, 3).map((fac) => {
                  const isAvail = fac.status === 'Available';
                  const isMeet = fac.status === 'In Meeting';

                  return (
                    <div
                      key={fac.id}
                      className="p-2.5 rounded-lg bg-[#131720] border border-[#2A3140] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            isAvail ? 'bg-emerald-500' : isMeet ? 'bg-amber-500' : 'bg-red-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-slate-100 font-semibold text-[11px] truncate">
                            {fac.name}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {fac.cabinName || fac.cabin}
                          </div>
                        </div>
                      </div>

                      {fac.cabinNodeId && (
                        <button
                          type="button"
                          onClick={() => onNavigateToNode(fac.cabinNodeId)}
                          className="min-h-[30px] px-2.5 py-1 bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white rounded text-[10px] font-semibold transition flex items-center gap-1 shrink-0"
                        >
                          <Navigation className="w-2.5 h-2.5" />
                          <span>Go</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onSelectDrawer('cabin')}
                className="w-full min-h-[38px] mt-3 py-1.5 bg-[#131720] hover:bg-[#2A3140] text-blue-400 font-semibold text-[11px] rounded-lg transition flex items-center justify-center gap-1 border border-[#2A3140]"
              >
                <span>Cabin Radar & Appointments</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Building Environment (Public) */}
          <div className="rounded-xl border border-[#2A3140] bg-[#1E232E] p-4 space-y-2.5">
            <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
              Building Environment
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg bg-[#131720] border border-[#2A3140] flex items-center gap-2">
                <Thermometer className="w-4 h-4 text-blue-400 shrink-0" />
                <div>
                  <div className="text-[10px] text-slate-400">Temp</div>
                  <div className="text-xs font-mono font-semibold text-slate-100">21.8°C</div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#131720] border border-[#2A3140] flex items-center gap-2">
                <Wind className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-[10px] text-slate-400">Air Quality</div>
                  <div className="text-xs font-mono font-semibold text-emerald-400">AQI 34</div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#131720] border border-[#2A3140] flex items-center gap-2">
                <Wifi className="w-4 h-4 text-blue-400 shrink-0" />
                <div>
                  <div className="text-[10px] text-slate-400">Wi-Fi Signal</div>
                  <div className="text-xs font-mono font-semibold text-slate-100">-46 dBm</div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#131720] border border-[#2A3140] flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-amber-500 shrink-0" />
                <div>
                  <div className="text-[10px] text-slate-400">Noise Level</div>
                  <div className="text-xs font-mono font-semibold text-slate-100">41 dB</div>
                </div>
              </div>
            </div>
          </div>

          {/* Timetable (Authenticated) & Active Detour Status (Public) */}
          <div className="space-y-2.5">
            {isAuthenticated && (
              <div className="rounded-xl border border-[#2A3140] bg-[#1E232E] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-blue-400" />
                    <span className="text-[11px] font-semibold text-slate-100">Timetable & Shifts</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectDrawer('erp')}
                    className="text-[10px] font-semibold text-blue-400 hover:text-blue-300"
                  >
                    Full Grid →
                  </button>
                </div>
                {timetable.slice(0, 2).map((slot) => (
                  <div
                    key={slot.id}
                    onClick={() => onNavigateToNode?.(slot.nodeId)}
                    className="bg-[#131720] p-2.5 rounded-lg border border-[#2A3140] text-[10px] text-slate-300 cursor-pointer hover:border-blue-500/60 transition"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-slate-100 truncate">
                        {slot.day} {slot.time} • <span className="font-mono">{slot.code}</span>
                      </span>
                      {slot.reallocationNote && (
                        <span className="rounded bg-amber-600/20 text-amber-300 px-1.5 py-0.5 text-[9px] font-semibold shrink-0">
                          {slot.reallocationNote}
                        </span>
                      )}
                    </div>
                    <div className="text-slate-400 flex items-center justify-between mt-1">
                      <span className="truncate">{slot.room}</span>
                      <span className="font-mono text-blue-400 shrink-0">Route →</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeHazards.length > 0 && (
              <div className="rounded-xl border border-amber-600/40 bg-[#1E232E] p-3">
                <div className="flex items-center gap-2 mb-1 text-amber-400 font-semibold text-[11px]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Active Cleaning Detours ({activeHazards.length})</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {activeHazards.length} corridor section(s) currently closed for wet-floor cleaning. Routing automatically diverts around them.
                </p>
                <button
                  type="button"
                  onClick={() => onSelectDrawer('janitorial')}
                  className="mt-2 text-[11px] font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1"
                >
                  <span>View Cleaning Log</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
