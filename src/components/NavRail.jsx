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
  activeDrawer = 'none',
  onSelectDrawer,
  onOpenScanner,
  onTriggerSos,
  isAccessibleMode = false,
  onToggleAccessibleMode,
  onOpenAiCopilot
}) {
  const isAuthenticated = Boolean(currentUser);

  const roles = [
    { id: 'student', label: 'Student', initials: 'ST', color: 'bg-blue-600' },
    { id: 'faculty', label: 'Faculty', initials: 'FA', color: 'bg-slate-600' },
    { id: 'hod', label: 'HOD', initials: 'HD', color: 'bg-amber-600' },
    { id: 'janitorial', label: 'Janitor', initials: 'JN', color: 'bg-amber-700' },
    { id: 'admin', label: 'Admin', initials: 'AD', color: 'bg-emerald-600' }
  ];

  const currentRoleObj = roles.find((r) => r.id === currentRole) || roles[0];
  const displayName = currentUser?.name || 'Guest';
  const displayInitials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || currentRoleObj.initials;

  const handleCycleRole = () => {
    if (!canSwitchRoles) return;
    const currentIndex = roles.findIndex((r) => r.id === currentRole);
    const nextIndex = (currentIndex + 1) % roles.length;
    onRoleChange(roles[nextIndex].id);
  };

  const navItems = [
    { id: 'none', label: 'Campus Map', icon: Navigation, desc: 'Interactive 2D/3D campus map', isPublic: true },
    { id: 'erp', label: 'Campus ERP', icon: GraduationCap, desc: 'CIE marks, timetable, fees, gate pass & library', isPublic: false },
    { id: 'cabin', label: 'Cabin Radar', icon: Users, desc: 'Faculty availability & appointments', hideForJanitor: true, isPublic: false },
    { id: 'grievance', label: 'Helpdesk', icon: Wrench, desc: 'Room & equipment maintenance tickets', isPublic: false },
    { id: 'janitorial', label: 'Cleaning Log', icon: AlertTriangle, desc: 'Wet-floor detours & sanitation logs', isPublic: false },
    ...(isAuthenticated && (currentRole === 'admin' || currentRole === 'hod')
      ? [{ id: 'admin', label: 'Admin Studio', icon: Cpu, desc: 'QR placards & map editor', isPublic: false }]
      : [])
  ];

  return (
    <aside className="hidden lg:flex w-16 h-full shrink-0 bg-[#131720] border-r border-[#2A3140] flex-col items-center justify-between py-4 z-40 select-none">
      {/* Top: User Avatar & Workspace Icons */}
      <div className="flex flex-col items-center gap-3">
        {isAuthenticated ? (
          <button
            type="button"
            onClick={handleCycleRole}
            className="relative p-0.5 rounded-xl bg-[#1E232E] border border-[#2A3140] hover:border-slate-500 transition"
            title={
              canSwitchRoles
                ? `Signed in as ${displayName} (${currentRoleObj.label}) - Click to preview role`
                : `Signed in as ${displayName} (${currentRoleObj.label})`
            }
          >
            <div
              className={`w-10 h-10 rounded-lg ${currentRoleObj.color} flex items-center justify-center text-xs font-bold text-white`}
            >
              {displayInitials}
            </div>
            <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-[#131720]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenLogin}
            className="p-0.5 rounded-xl bg-[#1E232E] border border-[#2A3140] hover:border-blue-500 transition"
            title="Guest Mode (Public Map) - Click to Sign In"
          >
            <div className="w-10 h-10 rounded-lg bg-[#181C24] flex items-center justify-center text-slate-300">
              <User className="w-5 h-5 text-blue-400" />
            </div>
          </button>
        )}

        <div className="w-8 h-px bg-[#2A3140] my-0.5" />

        <div className="flex flex-col items-center gap-2">
          {navItems.map((item) => {
            if (item.hideForJanitor && isAuthenticated && currentRole === 'janitorial') return null;
            const Icon = item.icon;
            const isActive = activeDrawer === item.id;
            const isLocked = !item.isPublic && !isAuthenticated;

            return (
              <button
                type="button"
                key={item.id}
                onClick={() => onSelectDrawer(item.id)}
                className={`relative p-2.5 rounded-xl transition flex items-center justify-center ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-[#1E232E]'
                }`}
                title={`${item.label} - ${item.desc}${isLocked ? ' (Sign in required)' : ''}`}
              >
                <Icon className="w-5 h-5" />
                {isLocked && (
                  <Lock className="w-2.5 h-2.5 text-amber-500 absolute bottom-1 right-1" />
                )}
                {isActive && (
                  <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-6 bg-blue-500 rounded-r-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Utilities */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onToggleAccessibleMode}
          className={`relative p-2.5 rounded-xl transition flex items-center justify-center ${
            isAccessibleMode
              ? 'bg-blue-600/20 text-blue-300 border border-blue-500/50'
              : 'text-slate-400 hover:text-white hover:bg-[#1E232E]'
          }`}
          title={isAccessibleMode ? 'Step-Free Mode Active (Elevator & Ramps)' : 'Toggle Step-Free Route'}
        >
          <Accessibility className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onOpenScanner}
          className="p-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-[#1E232E] transition"
          title="Scan QR Waypoint"
        >
          <QrCode className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onOpenAiCopilot}
          className="relative p-2.5 rounded-xl bg-[#1E232E] text-slate-200 hover:text-white border border-[#2A3140] transition"
          title={isAuthenticated ? 'Open Campus Assistant' : 'Open Campus Assistant (Sign in required)'}
        >
          <Sparkles className="w-5 h-5 text-amber-400" />
          {!isAuthenticated && (
            <Lock className="w-2.5 h-2.5 text-amber-500 absolute bottom-1 right-1" />
          )}
        </button>

        <button
          type="button"
          onClick={onTriggerSos}
          className="p-2.5 rounded-xl bg-red-600/15 text-red-400 hover:text-white hover:bg-red-600 border border-red-500/35 transition"
          title="Emergency Exit Routing"
        >
          <ShieldAlert className="w-5 h-5" />
        </button>

        {isAuthenticated ? (
          onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="p-2.5 rounded-xl bg-[#1E232E] text-slate-400 hover:text-red-300 hover:bg-red-950/50 border border-[#2A3140] transition"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={onOpenLogin}
            className="p-2.5 rounded-xl bg-blue-600 text-white hover:bg-blue-500 transition"
            title="Sign In"
          >
            <LogIn className="w-5 h-5" />
          </button>
        )}
      </div>
    </aside>
  );
}
