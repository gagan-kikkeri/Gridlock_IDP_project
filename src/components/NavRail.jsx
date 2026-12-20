import React from 'react';
import { 
  Navigation, 
  GraduationCap, 
  Users, 
  Wrench, 
  AlertTriangle, 
  Cpu, 
  QrCode, 
  ShieldAlert, 
  Accessibility, 
  Sparkles,
  ChevronRight,
  Settings,
  HelpCircle,
  LogOut,
  LogIn,
  Lock,
  User
} from 'lucide-react';

export default function NavRail({
  currentRole = 'student',
  currentUser = null,
  canSwitchRoles = false,
  onRoleChange,
  onOpenLogin,
  onLogout,
  activeDrawer = 'none', // 'none' (pure 3d map), 'erp', 'cabin', 'grievance', 'janitorial', 'admin'
  onSelectDrawer,
  onOpenScanner,
  onTriggerSos,
  isAccessibleMode = false,
  onToggleAccessibleMode,
  onOpenAiCopilot
}) {
  const isAuthenticated = Boolean(currentUser);
  const roles = [
    { id: 'student', label: 'Student', initials: 'GP', name: 'Gagan N Prasad', color: 'from-blue-600 to-indigo-600' },
    { id: 'faculty', label: 'Faculty', initials: 'RK', name: 'Prof. Rajesh K', color: 'from-indigo-600 to-purple-600' },
    { id: 'hod', label: 'HOD', initials: 'HK', name: 'Dr. Harish Kumar N', color: 'from-purple-600 to-pink-600' },
    { id: 'janitorial', label: 'Janitor', initials: 'RM', name: 'Ramesh M', color: 'from-amber-600 to-orange-600' },
    { id: 'admin', label: 'Admin', initials: 'SA', name: 'SuperAdmin', color: 'from-emerald-600 to-teal-600' }
  ];

  const currentRoleObj = roles.find(r => r.id === currentRole) || roles[0];
  const displayName = currentUser?.name || currentRoleObj.name;
  const displayInitials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('') || currentRoleObj.initials;

  const handleCycleRole = () => {
    if (!canSwitchRoles) return;
    const currentIndex = roles.findIndex(r => r.id === currentRole);
    const nextIndex = (currentIndex + 1) % roles.length;
    onRoleChange(roles[nextIndex].id);
  };

  const navItems = [
    { id: 'none', label: '3D Spatial Map', icon: Navigation, desc: 'Real-time multi-floor isometric digital twin', isPublic: true },
    { id: 'erp', label: 'Campus ERP', icon: GraduationCap, desc: 'CIE marks, timetable, fees, gate pass & library', isPublic: false },
    { id: 'cabin', label: 'Cabin Radar', icon: Users, desc: 'Faculty presence & student consultations', hideForJanitor: true, isPublic: false },
    { id: 'grievance', label: 'Geo-Helpdesk', icon: Wrench, desc: 'Classroom & hardware maintenance reports', isPublic: false },
    { id: 'janitorial', label: 'Cleaning Log', icon: AlertTriangle, desc: 'Custodial hazard avoidance & mopping logs', isPublic: false },
    ...(isAuthenticated && (currentRole === 'admin' || currentRole === 'hod') ? [
      { id: 'admin', label: 'Admin Studio', icon: Cpu, desc: 'QR wall placards & CAD map improviser', isPublic: false }
    ] : [])
  ];

  return (
    <aside className="w-16 h-screen shrink-0 bg-slate-950/95 border-r border-slate-800/80 flex flex-col items-center justify-between py-4 z-40 select-none">
      {/* Top: Avatar & Role Switcher */}
      <div className="flex flex-col items-center gap-3">
        {isAuthenticated ? (
          <button
            onClick={handleCycleRole}
            className="relative group p-0.5 rounded-2xl bg-gradient-to-tr from-slate-800 to-slate-700 hover:scale-105 active:scale-95 transition"
            title={
              canSwitchRoles
                ? `Signed in as ${displayName} (${currentRoleObj.label}) - Click to preview role`
                : `Signed in as ${displayName} (${currentRoleObj.label})`
            }
          >
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${currentRoleObj.color} flex items-center justify-center text-xs font-black text-white shadow-lg shadow-black/50`}>
              {displayInitials}
            </div>
            <span className="absolute -bottom-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-400 ring-2 ring-slate-950"></span>
            </span>
          </button>
        ) : (
          <button
            onClick={onOpenLogin}
            className="relative group p-0.5 rounded-2xl bg-gradient-to-tr from-slate-800 to-slate-700 hover:scale-105 active:scale-95 transition"
            title="Guest Mode (Public Map) - Click to Sign In"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-300">
              <User className="w-5 h-5 text-cyan-400" />
            </div>
          </button>
        )}

        {/* Divider */}
        <div className="w-8 h-px bg-slate-800/80 my-1" />

        {/* Nav Workspace Icons */}
        <div className="flex flex-col items-center gap-2">
          {navItems.map((item) => {
            if (item.hideForJanitor && isAuthenticated && currentRole === 'janitorial') return null;
            const Icon = item.icon;
            const isActive = activeDrawer === item.id;
            const isLocked = !item.isPublic && !isAuthenticated;

            return (
              <button
                key={item.id}
                onClick={() => onSelectDrawer(item.id)}
                className={`relative group p-2.5 rounded-xl transition flex items-center justify-center ${
                  isActive
                    ? 'bg-gradient-to-tr from-cyan-600 to-blue-600 text-white shadow-lg shadow-cyan-500/25 ring-1 ring-cyan-400'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/80'
                }`}
                title={`${item.label} - ${item.desc}${isLocked ? ' (Sign in required)' : ''}`}
              >
                <Icon className="w-5 h-5" />

                {isLocked && (
                  <Lock className="w-2.5 h-2.5 text-amber-400 absolute bottom-1 right-1" />
                )}

                {/* Left Active Glow Indicator */}
                {isActive && (
                  <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-cyan-400 rounded-r-full shadow-lg shadow-cyan-400" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Utility Triggers */}
      <div className="flex flex-col items-center gap-2">
        {/* Universal Accessibility / No-Stairs Mode Toggle */}
        <button
          onClick={onToggleAccessibleMode}
          className={`p-2.5 rounded-xl transition flex items-center justify-center ${
            isAccessibleMode
              ? 'bg-purple-600/30 text-purple-300 border border-purple-400/50 shadow-lg shadow-purple-500/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/80'
          }`}
          title={isAccessibleMode ? "♿ No-Stairs Mode ACTIVE (Elevator & Ramps only)" : "Toggle ♿ Stair-Free Accessibility Mode"}
        >
          <Accessibility className="w-5 h-5" />
          {isAccessibleMode && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          )}
        </button>

        {/* Scan Wall QR Anchor */}
        <button
          onClick={onOpenScanner}
          className="p-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-900/80 transition"
          title="Scan Physical Cartesian QR Anchor (<200ms)"
        >
          <QrCode className="w-5 h-5" />
        </button>

        {/* Campus AI Copilot Launcher */}
        <button
          onClick={onOpenAiCopilot}
          className="relative p-2.5 rounded-xl bg-gradient-to-tr from-indigo-600/30 to-purple-600/30 text-indigo-300 hover:text-white border border-indigo-400/30 hover:scale-105 active:scale-95 transition shadow-lg shadow-indigo-600/20"
          title={isAuthenticated ? 'Open Campus AI Copilot Assistant' : 'Open Campus AI Copilot Assistant (Sign in required)'}
        >
          <Sparkles className="w-5 h-5 text-amber-300" />
          {!isAuthenticated && (
            <Lock className="w-2.5 h-2.5 text-amber-400 absolute bottom-1 right-1" />
          )}
        </button>

        {/* Emergency SOS Evacuation */}
        <button
          onClick={onTriggerSos}
          className="p-2.5 rounded-xl bg-red-600/20 text-red-400 hover:text-white hover:bg-red-600 border border-red-500/30 hover:scale-105 active:scale-95 transition shadow-lg shadow-red-600/20"
          title="Emergency SOS Evacuation"
        >
          <ShieldAlert className="w-5 h-5" />
        </button>

        {/* Sign In / Sign Out */}
        {isAuthenticated ? (
          onLogout && (
            <button
              onClick={onLogout}
              className="p-2.5 rounded-xl bg-slate-900 text-slate-400 hover:text-red-300 hover:bg-red-950/50 border border-slate-800 transition"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          )
        ) : (
          <button
            onClick={onOpenLogin}
            className="p-2.5 rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-600 text-white hover:from-cyan-500 hover:to-blue-500 border border-cyan-400/50 shadow-lg shadow-cyan-500/25 transition"
            title="Sign In to Campus Account"
          >
            <LogIn className="w-5 h-5" />
          </button>
        )}
      </div>
    </aside>
  );
}
