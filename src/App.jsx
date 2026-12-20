import React, { useState, useEffect, useMemo } from 'react';
import NavRail from './components/NavRail.jsx';
import LeftHudPanel from './components/LeftHudPanel.jsx';
import IsometricBuildingMap from './components/IsometricBuildingMap.jsx';
import RightHudPanel from './components/RightHudPanel.jsx';

import QRScannerModal from './components/QRScannerModal.jsx';
import ErpHub from './components/ErpHub.jsx';
import CabinRadar from './components/CabinRadar.jsx';
import GrievanceDesk from './components/GrievanceDesk.jsx';
import JanitorialControls from './components/JanitorialControls.jsx';
import SosModal from './components/SosModal.jsx';
import AdminStudio from './components/AdminStudio.jsx';
import CampusAiCopilot from './components/CampusAiCopilot.jsx';
import LoginPage from './components/LoginPage.jsx';

import { 
  SPATIAL_NODES, 
  GRAPH_EDGES,
  FLOOR_ROOMS,
  FACULTY_ROSTER, 
  INITIAL_APPOINTMENTS,
  STUDENT_ERP,
  FACULTY_CLASS_ROSTER,
  REGISTERED_STUDENTS,
  INITIAL_GRIEVANCES,
  TIMETABLE_SCHEDULE,
  INITIAL_GATE_PASSES,
  LIBRARY_CATALOG
} from './data/campusData.js';

const SPATIAL_CACHE_KEY = 'gridlock_spatial_cache_v1';

function readSpatialCache() {
  try {
    const raw = localStorage.getItem(SPATIAL_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
import { 
  findShortestPath, 
  findNearestEmergencyExit 
} from './services/pathfinding.js';
import { api, getAuthToken, setAuthToken } from './services/api.js';

import { 
  Compass, 
  Navigation, 
  CheckCircle2, 
  Accessibility, 
  QrCode, 
  ShieldAlert, 
  Sparkles, 
  AlertTriangle,
  ChevronRight,
  User,
  Activity,
  LogOut,
  LogIn,
  LayoutGrid,
  Lock,
  GraduationCap,
  Users,
  Wrench
} from 'lucide-react';

const PROTECTED_AUTH_NOTICE =
  'Sign in required to access ERP, Cabin Radar, Helpdesk, and Campus Tools.';

export default function App() {
  // Authentication & Session State (Public map open to guests; protected modules require login)
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthChecking, setIsAuthChecking] = useState(() => Boolean(getAuthToken()));
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginNotice, setLoginNotice] = useState('');
  const [pendingAction, setPendingAction] = useState(null);

  // Navigation & Spatial Cockpit States
  const [activeDrawer, setActiveDrawer] = useState('none'); // 'none' (pure 3D map telemetry), 'erp', 'cabin', 'grievance', 'janitorial', 'admin'
  const [userRole, setUserRole] = useState('student'); // 'student', 'faculty', 'hod', 'janitorial', 'admin'
  const [activeFloor, setActiveFloor] = useState(0); // 0 = Ground Floor, 1 = First Floor
  
  // Dynamic Spatial Nodes, Graph Edges, Rooms & Hazard Cache (Offline-capable via localStorage)
  const initialCache = useMemo(() => readSpatialCache(), []);
  const [nodes, setNodes] = useState(() => initialCache?.nodes || SPATIAL_NODES);
  const [edges, setEdges] = useState(() => initialCache?.edges || GRAPH_EDGES);
  const [rooms, setRooms] = useState(() => initialCache?.rooms || FLOOR_ROOMS);

  // Student Physical Mobility & Disability/Injury Profile (Universal Accessibility)
  const [mobilityProfile, setMobilityProfile] = useState(STUDENT_ERP.profile.mobilityProfile);
  const [isAccessibleMode, setIsAccessibleMode] = useState(false);

  const [startNodeId, setStartNodeId] = useState('N_ENTRANCE');
  const [targetNodeId, setTargetNodeId] = useState('N_HOD');
  const [lastScannedNodeId, setLastScannedNodeId] = useState(null);
  const [preselectedAsset, setPreselectedAsset] = useState(null);
  
  // Real-time Hazard Map & Cleaning Reports
  const [hazardMap, setHazardMap] = useState(() => initialCache?.hazardMap || {
    'e-gf-06': { isBlocked: true, type: 'Deep Mopping & Wet Floor' }
  });

  const [cleaningReports, setCleaningReports] = useState([
    {
      id: "CLN-801",
      edgeId: "e-gf-06",
      locationName: "Ground Central Corridor West",
      floor: 0,
      cleaningType: "Deep Mopping & Wet Floor",
      durationMinutes: "25",
      notes: "Detergent mopping in progress. High slipping risk. Cones placed.",
      photoUrl: "https://images.unsplash.com/photo-1584820927498-cfe5211fd8bf?w=400&auto=format&fit=crop&q=80",
      photoLabel: "Wet Floor Warning Cones Placed",
      startedAt: "10:15 AM",
      janitorName: "Ramesh M",
      status: "In Progress"
    }
  ]);

  // Shared Faculty, Appointments, Grievances, Gate Passes, Library & Student Roster State
  const [facultyList, setFacultyList] = useState(FACULTY_ROSTER);
  const [appointments, setAppointments] = useState(INITIAL_APPOINTMENTS);
  const [grievances, setGrievances] = useState(INITIAL_GRIEVANCES);
  const [gatePasses, setGatePasses] = useState(INITIAL_GATE_PASSES);
  const [libraryBooks, setLibraryBooks] = useState(LIBRARY_CATALOG);
  const [students, setStudents] = useState(() =>
    FACULTY_CLASS_ROSTER.map(r => ({
      ...r,
      mobilityProfile: REGISTERED_STUDENTS.find(s => s.usn === r.usn)?.mobilityProfile || {
        hasMobilityImpairment: false,
        conditionType: 'None',
        requiresRampOrLift: false,
        declaredAt: null,
        notes: 'Standard physical mobility (Full agility)'
      }
    }))
  );
  const [dbConnected, setDbConnected] = useState(false);

  // Persist spatial graph & hazard state to localStorage for offline PWA continuity
  useEffect(() => {
    try {
      localStorage.setItem(
        SPATIAL_CACHE_KEY,
        JSON.stringify({ nodes, edges, rooms, hazardMap })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [nodes, edges, rooms, hazardMap]);

  const loadBootstrapData = async (activeUsnOverride = null) => {
    try {
      const data = await api.getBootstrap();
      if (data.nodes && Object.keys(data.nodes).length > 0) {
        setNodes(prev => ({ ...prev, ...data.nodes }));
      }
      if (data.edges && data.edges.length > 0) setEdges(data.edges);
      if (data.rooms) setRooms(data.rooms);
      if (data.hazardMap) setHazardMap(data.hazardMap);

      if (data.isAuthenticated) {
        if (data.facultyList && data.facultyList.length > 0) setFacultyList(data.facultyList);
        if (data.appointments) setAppointments(data.appointments);
        if (data.cleaningReports) setCleaningReports(data.cleaningReports);
        if (data.grievances) setGrievances(data.grievances);
        if (data.gatePasses && data.gatePasses.length > 0) setGatePasses(data.gatePasses);
        if (data.libraryBooks && data.libraryBooks.length > 0) setLibraryBooks(data.libraryBooks);
        if (data.students && data.students.length > 0) {
          setStudents(data.students);
          const targetUsn = activeUsnOverride || currentUser?.identifier || STUDENT_ERP.profile.usn;
          const primaryStudent = data.students.find(s => s.usn === targetUsn);
          if (primaryStudent?.mobilityProfile) {
            setMobilityProfile(primaryStudent.mobilityProfile);
            setIsAccessibleMode(!!primaryStudent.mobilityProfile.hasMobilityImpairment);
          }
        }
      }
      setDbConnected(true);
    } catch (err) {
      console.warn('MongoDB API unavailable, using cached/fallback local dataset:', err.message);
    }
  };

  // Verify existing session token & load persisted MongoDB data on startup
  useEffect(() => {
    let active = true;
    loadBootstrapData();

    if (getAuthToken()) {
      api.getMe()
        .then((res) => {
          if (!active || !res?.user) return;
          setCurrentUser(res.user);
          setUserRole(res.user.role);
          if (res.student?.mobilityProfile) {
            setMobilityProfile(res.student.mobilityProfile);
            setIsAccessibleMode(!!res.student.mobilityProfile.hasMobilityImpairment);
          }
        })
        .catch(() => {
          setAuthToken(null);
        })
        .finally(() => {
          if (active) setIsAuthChecking(false);
        });
    } else {
      setIsAuthChecking(false);
    }

    return () => { active = false; };
  }, []);

  const openLoginModal = (notice = '', nextAction = null) => {
    setLoginNotice(notice);
    setPendingAction(nextAction);
    setShowLoginModal(true);
  };

  const handleSelectDrawer = (drawerId) => {
    setMobileSheet('none');
    if (drawerId === 'none') {
      setActiveDrawer('none');
      return;
    }
    if (!currentUser) {
      openLoginModal(PROTECTED_AUTH_NOTICE, { type: 'drawer', drawerId });
      return;
    }
    setActiveDrawer(prev => (prev === drawerId ? 'none' : drawerId));
  };

  const handleOpenAiCopilot = () => {
    setMobileSheet('none');
    if (!currentUser) {
      openLoginModal(PROTECTED_AUTH_NOTICE, { type: 'copilot' });
      return;
    }
    setIsCopilotOpen(true);
  };

  const handleLoginSuccess = ({ user, student }) => {
    setCurrentUser(user);
    setUserRole(user.role);
    setShowLoginModal(false);
    setLoginNotice('');

    if (student?.mobilityProfile) {
      setMobilityProfile(student.mobilityProfile);
      setIsAccessibleMode(!!student.mobilityProfile.hasMobilityImpairment);
    } else {
      setMobilityProfile(STUDENT_ERP.profile.mobilityProfile);
      setIsAccessibleMode(false);
    }

    loadBootstrapData(user.role === 'student' ? user.identifier : null);

    if (pendingAction?.type === 'copilot') {
      setIsCopilotOpen(true);
    } else if (pendingAction?.type === 'drawer') {
      const requested = pendingAction.drawerId;
      if (requested === 'admin' && !['admin', 'hod'].includes(user.role)) {
        setActiveDrawer('none');
      } else if (requested === 'cabin' && user.role === 'janitorial') {
        setActiveDrawer('none');
      } else {
        setActiveDrawer(requested);
      }
    } else {
      setActiveDrawer('none');
    }
    setPendingAction(null);
    setNotification(`Welcome back, ${user.name} (${user.role.toUpperCase()})!`);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    setUserRole('student');
    setActiveDrawer('none');
    setMobileSheet('none');
    setIsCopilotOpen(false);
    setShowLoginModal(false);
    setPendingAction(null);
    setPreselectedAsset(null);
    setMobilityProfile(STUDENT_ERP.profile.mobilityProfile);
    setIsAccessibleMode(false);
    setIsSosOpen(false);
    setIsScannerOpen(false);
    setNotification('Signed out. Public 3D map & wayfinding remain active.');
  };

  const activeStudentUsn =
    currentUser?.role === 'student' ? currentUser.identifier : STUDENT_ERP.profile.usn;

  const activeStudentErp = useMemo(() => {
    const matchedStudent = students.find(s => s.usn === activeStudentUsn);
    const isSeedPrimary = activeStudentUsn === STUDENT_ERP.profile.usn;
    return {
      ...STUDENT_ERP,
      profile: {
        ...STUDENT_ERP.profile,
        name: currentUser?.role === 'student' ? currentUser.name : (matchedStudent?.name || STUDENT_ERP.profile.name),
        usn: activeStudentUsn,
        email: currentUser?.email || STUDENT_ERP.profile.email,
        semester: matchedStudent?.semester || currentUser?.semester || STUDENT_ERP.profile.semester,
        section: matchedStudent?.section || currentUser?.section || STUDENT_ERP.profile.section,
        mobilityProfile: matchedStudent?.mobilityProfile || mobilityProfile
      },
      financials: isSeedPrimary
        ? STUDENT_ERP.financials
        : {
            ...STUDENT_ERP.financials,
            hallTicketStatus: {
              ...STUDENT_ERP.financials.hallTicketStatus,
              admitNumber: `HT-2026-${activeStudentUsn.slice(-6)}`
            }
          }
    };
  }, [activeStudentUsn, currentUser, students, mobilityProfile]);

  // Map Telemetry Layers Toggle State
  const [mapLayers, setMapLayers] = useState({
    accessibility: true,
    cleaning: true,
    wifi: true,
    qr: true,
    emergency: true
  });

  const handleToggleMapLayer = (layerKey) => {
    setMapLayers(prev => ({
      ...prev,
      [layerKey]: !prev[layerKey]
    }));
  };

  // Modals & SOS States
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isSosOpen, setIsSosOpen] = useState(false);
  const [isSosActive, setIsSosActive] = useState(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [mobileSheet, setMobileSheet] = useState('none'); // 'none' | 'navigate' | 'metrics' | 'tools' | 'profile'
  const [expandDirectionsTrigger, setExpandDirectionsTrigger] = useState(0);
  const [notification, setNotification] = useState(null);
  const [errorToast, setErrorToast] = useState(null);

  const notifyApiError = (actionLabel, err) => {
    console.error(`[Gridlock API] ${actionLabel} failed:`, err);
    setErrorToast(`${actionLabel}: ${err?.message || 'Unable to sync with server'}`);
  };

  // Auto-clear notification & error toasts
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  useEffect(() => {
    if (errorToast) {
      const timer = setTimeout(() => setErrorToast(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [errorToast]);

  // Compute A* Pathfinding Route dynamically (enforces stair-free elevator transit when isAccessibleMode is true)
  const activeRoute = useMemo(() => {
    if (!startNodeId || !targetNodeId) return null;
    return findShortestPath(startNodeId, targetNodeId, hazardMap, nodes, edges, isAccessibleMode);
  }, [startNodeId, targetNodeId, hazardMap, nodes, edges, isAccessibleMode]);

  // Compute Emergency Egress Route
  const egressRoute = useMemo(() => {
    return findNearestEmergencyExit(startNodeId, hazardMap, nodes, edges);
  }, [startNodeId, hazardMap, nodes, edges]);

  // Handler for declaring/updating student disability or temporary leg injury
  const handleUpdateMobilityProfile = (conditionType, notes = '') => {
    const isImpaired = conditionType !== 'None';
    const nextProfile = {
      hasMobilityImpairment: isImpaired,
      conditionType,
      requiresRampOrLift: isImpaired,
      declaredAt: isImpaired ? new Date().toISOString().split('T')[0] : null,
      notes: notes || (isImpaired ? `Declared ${conditionType}` : 'Standard mobility')
    };
    setMobilityProfile(nextProfile);
    setIsAccessibleMode(isImpaired);
    setStudents(prev => prev.map(s => s.usn === activeStudentUsn ? { ...s, mobilityProfile: nextProfile } : s));
    api.updateStudentMobility(activeStudentUsn, conditionType, notes).catch((err) =>
      notifyApiError('Mobility update failed', err)
    );
    setNotification(
      isImpaired 
        ? `♿ Accessibility: ${conditionType} declared. Navigation now mandates Elevator 1 & Ramps with zero stairs!` 
        : `🚶 Standard walking mobility restored. Standard stairs & walkways active.`
    );
  };

  // Handler for updating any student's mobility status in roster
  const handleToggleStudentMobility = (usn, conditionType) => {
    const isImpaired = conditionType !== 'None';
    const nextProfile = {
      hasMobilityImpairment: isImpaired,
      conditionType,
      requiresRampOrLift: isImpaired,
      declaredAt: isImpaired ? new Date().toISOString().split('T')[0] : null,
      notes: isImpaired ? 'Assisted walking declared' : 'Full mobility'
    };
    setStudents(prev => prev.map(s => s.usn === usn ? { ...s, mobilityProfile: nextProfile } : s));
    if (usn === activeStudentUsn) {
      setMobilityProfile(nextProfile);
      setIsAccessibleMode(isImpaired);
    }
    api.updateStudentMobility(usn, conditionType, nextProfile.notes).catch((err) =>
      notifyApiError('Student mobility sync failed', err)
    );
  };

  // Handler for updating faculty/HOD academic CIE marks or medical notes
  const handleUpdateStudentAcademic = (usn, payload) => {
    setStudents(prev => prev.map(s => {
      if (s.usn !== usn) return s;
      const updated = { ...s };
      if (typeof payload.cieMarks === 'number') updated.cieMarks = payload.cieMarks;
      if (payload.notes !== undefined) {
        updated.mobilityProfile = { ...s.mobilityProfile, notes: payload.notes };
      }
      return updated;
    }));
    if (usn === activeStudentUsn && payload.notes !== undefined) {
      setMobilityProfile(prev => ({ ...prev, notes: payload.notes }));
    }
    api.updateStudentAcademic(usn, payload).catch((err) =>
      notifyApiError('Academic record update failed', err)
    );
  };

  // Handlers for Hostel Gate Pass & Library Catalog
  const handleCreateGatePass = (newPass) => {
    setGatePasses(prev => [newPass, ...prev]);
    api.createGatePass(newPass).catch((err) =>
      notifyApiError('Gate pass submission failed', err)
    );
    setNotification(`🛂 Gate Pass ${newPass.id} submitted with Guardian SMS alert.`);
  };

  const handleUpdateGatePassStatus = (id, status) => {
    const reviewer = currentUser?.name || 'Warden / Admin';
    setGatePasses(prev => prev.map(p => p.id === id ? { ...p, status, reviewedBy: reviewer } : p));
    api.updateGatePassStatus(id, status, reviewer).catch((err) =>
      notifyApiError('Gate pass update failed', err)
    );
    setNotification(`🛂 Gate Pass ${id} marked ${status.toUpperCase()}.`);
  };

  const handleToggleBorrowBook = async (bookId, usn) => {
    setLibraryBooks(prev => prev.map(b => {
      if (b.id !== bookId) return b;
      const already = (b.borrowedByUsns || []).includes(usn);
      return {
        ...b,
        borrowedByUsns: already
          ? b.borrowedByUsns.filter(u => u !== usn)
          : [...(b.borrowedByUsns || []), usn],
        availableCopies: already
          ? Math.min(b.totalCopies, b.availableCopies + 1)
          : Math.max(0, b.availableCopies - 1),
        dueDate: already ? null : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      };
    }));
    api.toggleBorrowBook(bookId, usn).catch((err) =>
      notifyApiError('Library checkout failed', err)
    );
  };

  // Handler for creating geo-tagged grievance ticket
  const handleCreateGrievance = (newTicket) => {
    setGrievances(prev => [newTicket, ...prev]);
    setPreselectedAsset(null);
    api.createGrievance(newTicket).catch((err) =>
      notifyApiError('Ticket creation failed', err)
    );
    setNotification(`🔧 Ticket ${newTicket.id} saved to MongoDB (${newTicket.room}).`);
  };

  // Handler for advancing 4-stage grievance resolution status
  const handleUpdateGrievanceStatus = (ticketId, status) => {
    setGrievances(prev => prev.map(t => (t.id === ticketId ? { ...t, status } : t)));
    api.updateGrievanceStatus(ticketId, status).catch((err) =>
      notifyApiError('Ticket status update failed', err)
    );
    setNotification(`🔧 Ticket ${ticketId} updated to "${status}".`);
  };

  // Handler for QR Scan confirmation (Waypoint QR)
  const handleScanComplete = (nodeId) => {
    setStartNodeId(nodeId);
    setLastScannedNodeId(nodeId);
    const node = nodes[nodeId];
    if (node) {
      setActiveFloor(node.floor);
      setNotification(`Cartesian Position locked to ${node.label} (${node.qr}) with SHA-256 verification!`);
    }
  };

  // Handler for Equipment Asset QR Scan (Opens Geo-Helpdesk pre-targeted; requires sign-in)
  const handleAssetScan = (asset) => {
    setPreselectedAsset(asset);
    setStartNodeId(asset.nodeId);
    setActiveFloor(asset.floor);
    if (!currentUser) {
      openLoginModal(PROTECTED_AUTH_NOTICE, { type: 'drawer', drawerId: 'grievance' });
      return;
    }
    setActiveDrawer('grievance');
    setNotification(`🔧 Asset ${asset.qrCode} scanned! Opening Geo-Helpdesk for ${asset.room}.`);
  };

  // Handler for clicking a node directly on the SVG map
  const handleMapSelectNode = (nodeId) => {
    const node = nodes[nodeId];
    if (!node) return;

    if (!startNodeId) {
      setStartNodeId(nodeId);
      setNotification(`Origin set to ${node.label}`);
    } else {
      setTargetNodeId(nodeId);
      setNotification(`Destination set to ${node.label}`);
    }
  };

  // Handlers for Admin Studio & AI Spatial Engine
  const handleAddNewNode = (newNode) => {
    setNodes(prev => ({
      ...prev,
      [newNode.id]: newNode
    }));
    api.addNode(newNode).catch((err) => notifyApiError('Add QR node failed', err));
    setNotification(`✅ New Cartesian QR Anchor registered: ${newNode.label} (${newNode.qr})`);
  };

  const handleAddNewEdge = (newEdge) => {
    setEdges(prev => [...prev, newEdge]);
    api.addEdge(newEdge).catch((err) => notifyApiError('Add corridor edge failed', err));
    setNotification(`✅ Map Corridor improvised: ${newEdge.corridor} (${newEdge.distance}m)`);
  };

  const handleApplyAiRoute = (aiRouteResult) => {
    if (aiRouteResult && aiRouteResult.route && aiRouteResult.route.path) {
      const path = aiRouteResult.route.path;
      if (path.length >= 2) {
        setStartNodeId(path[0]);
        setTargetNodeId(path[path.length - 1]);
        const firstNode = nodes[path[0]];
        if (firstNode) setActiveFloor(firstNode.floor);
        setActiveDrawer('none');
        setNotification(`🤖 AI Generated Route applied to 3D Live Map!`);
      }
    }
  };

  // Handler for Janitorial cleaning upload (blocks route)
  const handleUploadCleaning = (newReport) => {
    setCleaningReports(prev => [newReport, ...prev]);
    setHazardMap(prev => ({
      ...prev,
      [newReport.edgeId]: { isBlocked: true, type: newReport.cleaningType }
    }));
    api.uploadCleaning(newReport).catch((err) =>
      notifyApiError('Cleaning report upload failed', err)
    );
    setNotification(`🧹 Cleaning uploaded for ${newReport.locationName}. Route automatically blocked in navigation!`);
  };

  // Handler for Janitorial cleaning completion (reopens route)
  const handleCompleteCleaning = (reportId, edgeId) => {
    setCleaningReports(prev => prev.map(r => {
      if (r.id === reportId) {
        return { 
          ...r, 
          status: 'Completed', 
          completedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
        };
      }
      return r;
    }));
    setHazardMap(prev => {
      const copy = { ...prev };
      delete copy[edgeId];
      return copy;
    });
    api.completeCleaning(reportId).catch((err) =>
      notifyApiError('Complete cleaning update failed', err)
    );
    setNotification(`✓ Corridor marked Cleaned & Reopened! Optimal route restored in app.`);
  };

  const handleToggleHazard = (edgeId, isBlocked) => {
    const type = isBlocked ? 'WET_FLOOR' : null;
    setHazardMap(prev => ({
      ...prev,
      [edgeId]: { isBlocked, type }
    }));
    api.toggleHazard(edgeId, isBlocked, type).catch((err) =>
      notifyApiError('Hazard toggle failed', err)
    );

    setNotification(
      isBlocked 
        ? `⚠️ Cleaning hazard flagged. Route automatically avoided in navigation.`
        : `✓ Corridor marked clear. Standard route restored.`
    );
  };

  const handleClearAllHazards = () => {
    setHazardMap({});
    setCleaningReports(prev => prev.map(r => ({
      ...r,
      status: 'Completed',
      completedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    })));
    api.clearAllHazards().catch((err) => notifyApiError('Clear hazards failed', err));
    setNotification('All corridor cleaning zones cleared. All routes reopened in app.');
  };

  // Handler for Cabin Radar navigate-to
  const handleNavigateToNode = (nodeId) => {
    const node = nodes[nodeId];
    if (node) {
      setTargetNodeId(nodeId);
      setActiveFloor(node.floor);
      setActiveDrawer('none');
      setNotification(`Target set to ${node.label}. Generating turn-by-turn guidance.`);
    }
  };

  // Handler for Faculty accepting an appointment
  const handleAcceptAppointment = (appointmentId) => {
    setAppointments(prev => prev.map(a => {
      if (a.id === appointmentId) {
        return { ...a, status: 'Accepted' };
      }
      return a;
    }));
    api.updateAppointmentStatus(appointmentId, 'Accepted').catch((err) =>
      notifyApiError('Appointment approval failed', err)
    );
    const app = appointments.find(a => a.id === appointmentId);
    setNotification(`✓ Consultation with ${app?.studentName || 'Student'} ACCEPTED. Confirmed for ${app?.slot}.`);
  };

  // Handler for Faculty rejecting an appointment
  const handleRejectAppointment = (appointmentId) => {
    setAppointments(prev => prev.map(a => {
      if (a.id === appointmentId) {
        return { ...a, status: 'Rejected' };
      }
      return a;
    }));
    api.updateAppointmentStatus(appointmentId, 'Rejected').catch((err) =>
      notifyApiError('Appointment rejection failed', err)
    );
    const app = appointments.find(a => a.id === appointmentId);
    setNotification(`✗ Consultation request for ${app?.studentName || 'Student'} DECLINED.`);
  };

  // Handler for Student booking an appointment
  const handleBookAppointment = (newApp) => {
    setAppointments(prev => [newApp, ...prev]);
    api.createAppointment(newApp).catch((err) =>
      notifyApiError('Appointment request failed', err)
    );
    setNotification(`Application submitted to ${newApp.facultyName}. Awaiting faculty review.`);
  };

  // Handler for updating faculty cabin presence status
  const handleUpdateFacultyStatus = (facultyId, newStatus) => {
    setFacultyList(prev => prev.map(f => {
      if (f.id === facultyId) {
        return { 
          ...f, 
          status: newStatus,
          statusMessage: newStatus === 'Available' 
            ? 'Available in cabin for student consultation' 
            : newStatus === 'In Meeting' 
            ? 'In Department Review Meeting' 
            : 'Out of station'
        };
      }
      return f;
    }));
    api.updateFacultyStatus(facultyId, newStatus).catch((err) =>
      notifyApiError('Faculty presence update failed', err)
    );
    const fac = facultyList.find(f => f.id === facultyId);
    setNotification(`${fac?.name || 'Faculty'} status updated to: ${newStatus.toUpperCase()}`);
  };

  // Handler for Emergency SOS route display
  const handleFollowSosRoute = () => {
    if (egressRoute && egressRoute.targetExit) {
      setTargetNodeId(egressRoute.targetExit.id);
      setIsSosActive(true);
      setActiveFloor(nodes[startNodeId]?.floor ?? 0);
      setActiveDrawer('none');
      setNotification('🚨 Emergency evacuation route active! Follow safe exit trajectory.');
    }
  };

  // Role details
  const roleLabels = {
    student: { name: 'Gagan N Prasad', role: 'Student (CSE 4th Sem)', badge: '26UG1BYCS0588-T' },
    faculty: { name: 'Prof. Rajesh K', role: 'Assistant Professor', badge: 'CSE-FAC-08' },
    hod: { name: 'Dr. Harish Kumar N', role: 'Professor & HOD', badge: 'CSE-HOD-01' },
    janitorial: { name: 'Ramesh M', role: 'Custodial & Safety Lead', badge: 'FAC-JAN-04' },
    admin: { name: 'SuperAdmin', role: 'System Administrator', badge: 'SYS-ADM-01' }
  };

  const activeHazardCount = Object.values(hazardMap).filter(h => h.isBlocked).length;
  const isAuthenticated = Boolean(currentUser);
  const canSwitchRoles = currentUser?.role === 'admin';
  const activeDisplayName = isAuthenticated
    ? userRole === currentUser.role
      ? currentUser.name
      : roleLabels[userRole]?.name || userRole
    : 'Guest Explorer';
  const activeInitials = isAuthenticated
    ? activeDisplayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(p => p[0].toUpperCase())
        .join('') || userRole[0].toUpperCase()
    : 'GS';

  return (
    <div className="h-[100dvh] w-screen overflow-hidden bg-[#0E1116] text-slate-100 flex flex-col font-sans select-none antialiased">
      {/* Toast Notifications */}
      {notification && (
        <div className="fixed top-14 right-4 left-4 sm:left-auto sm:right-6 z-50 sm:max-w-md pointer-events-none">
          <div className="rounded-xl bg-[#181C24] px-4 py-2.5 text-xs font-semibold text-slate-100 shadow-xl flex items-center gap-2 border border-blue-500/60">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{notification}</span>
          </div>
        </div>
      )}

      {errorToast && (
        <div className="fixed top-28 right-4 left-4 sm:left-auto sm:right-6 z-50 sm:max-w-md">
          <div className="rounded-xl bg-[#181C24] px-4 py-2.5 text-xs font-semibold text-red-200 shadow-xl flex items-center gap-2 border border-red-500/60">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span className="flex-1">{errorToast}</span>
            <button
              type="button"
              onClick={() => setErrorToast(null)}
              className="ml-2 text-slate-300 hover:text-white font-bold"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Desktop Top Status Bar (Hidden on < lg for full-screen mobile map) */}
      <header className="hidden lg:flex h-12 w-full border-b border-[#2A3140] bg-[#131720] px-4 items-center justify-between shrink-0 z-40">
        {/* Brand identity */}
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Compass className="h-4 w-4" />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold text-sm tracking-tight text-slate-100">
              GRIDLOCK
            </span>
            <span className="rounded bg-[#1E232E] border border-[#2A3140] px-2 py-0.5 text-[10px] font-medium text-slate-300">
              Campus Navigator
            </span>
            <span className="text-slate-600 text-xs">•</span>
            <span className="text-slate-400 text-xs font-medium">
              BMSIT CSE Apex Block
            </span>
            {dbConnected && (
              <span className="hidden xl:inline-flex items-center gap-1.5 rounded bg-[#1E232E] border border-[#2A3140] px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            )}
          </div>
        </div>

        {/* Center Live Route Strip */}
        <div className="flex items-center gap-3 bg-[#181C24] border border-[#2A3140] rounded-full px-3.5 py-1 text-xs">
          {activeRoute ? (
            <div className="flex items-center gap-2 text-slate-200">
              <Navigation className="h-3.5 w-3.5 text-blue-400" />
              <span className="font-medium text-[11px]">
                <strong className="text-white">{nodes[startNodeId]?.label || startNodeId}</strong> → <strong className="text-white">{nodes[targetNodeId]?.label || targetNodeId}</strong>
              </span>
              <span className="text-slate-600 font-mono">|</span>
              <span className="font-mono text-emerald-400 font-semibold text-[11px]">
                {activeRoute.totalDistance}m ({activeRoute.estimatedSeconds}s)
              </span>
              {isAccessibleMode && (
                <span className="rounded bg-blue-600/20 text-blue-300 px-1.5 py-0.5 text-[10px] font-semibold border border-blue-500/40">
                  Step-Free
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-slate-300 text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Live Map Ready</span>
              <span className="text-slate-600">•</span>
              <span className="font-mono text-slate-400">{Object.keys(nodes).length} Map Points Active</span>
              {activeHazardCount > 0 && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="text-amber-400 font-medium flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {activeHazardCount} Wet-Floor Detours
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Tools & Auth Pill */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAccessibleMode(prev => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition border ${
              isAccessibleMode
                ? 'bg-blue-600 text-white border-blue-500'
                : 'bg-[#1E232E] text-slate-300 hover:text-white border-[#2A3140]'
            }`}
            title="Toggle Step-Free Accessibility Mode"
          >
            <Accessibility className="w-3.5 h-3.5" />
            <span className="text-[11px]">Step-Free</span>
          </button>

          <button
            onClick={() => setIsScannerOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1E232E] text-blue-300 hover:bg-blue-600 hover:text-white border border-[#2A3140] text-xs font-semibold transition"
            title="Scan QR Waypoint"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span className="text-[11px]">Scan QR</span>
          </button>

          <button
            onClick={() => setIsSosOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1E232E] text-red-400 hover:bg-red-600 hover:text-white border border-red-500/40 text-xs font-semibold transition"
            title="Emergency Exit Routing"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span className="text-[11px]">SOS</span>
          </button>

          {isAuthenticated ? (
            <>
              <button
                onClick={() => {
                  if (!canSwitchRoles) return;
                  const roles = ['student', 'faculty', 'hod', 'janitorial', 'admin'];
                  const nextRole = roles[(roles.indexOf(userRole) + 1) % roles.length];
                  setUserRole(nextRole);
                  setNotification(`Previewing role: ${nextRole.toUpperCase()}`);
                }}
                className={`flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-lg bg-[#1E232E] border border-[#2A3140] transition text-xs ${
                  canSwitchRoles ? 'hover:border-slate-500 cursor-pointer' : 'cursor-default'
                }`}
                title={
                  canSwitchRoles
                    ? 'Admin: Click to preview another role'
                    : `${activeDisplayName} (${currentUser.identifier})`
                }
              >
                <div className="w-5 h-5 rounded-md bg-blue-600 flex items-center justify-center text-[10px] font-bold text-white">
                  {activeInitials}
                </div>
                <div className="text-left">
                  <div className="text-[10px] font-semibold text-slate-100 leading-tight">
                    {activeDisplayName}
                  </div>
                  <div className="text-[9px] font-mono text-slate-400 leading-tight">
                    {userRole.toUpperCase()}
                  </div>
                </div>
              </button>

              <button
                onClick={handleLogout}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1E232E] text-slate-300 hover:bg-red-600/20 hover:text-red-300 border border-[#2A3140] hover:border-red-500/40 text-xs font-semibold transition"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="text-[11px]">Logout</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => openLoginModal('', null)}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
              title="Sign in to access ERP, Cabin Radar, Helpdesk & Assistant"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="text-[11px]">{isAuthChecking ? 'Syncing...' : 'Sign In'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Spatial Workspace (Desktop 4-Panel | Mobile Full-Screen Map + Bottom Bar) */}
      <div className="flex-1 flex overflow-hidden relative pb-16 lg:pb-0">
        {/* 1. Left Nav Rail (64px) */}
        <NavRail
          currentRole={userRole}
          currentUser={currentUser}
          canSwitchRoles={canSwitchRoles}
          onRoleChange={(newRole) => {
            if (!canSwitchRoles) return;
            setUserRole(newRole);
            setNotification(`Previewing persona: ${newRole.toUpperCase()}`);
          }}
          onOpenLogin={() => openLoginModal('', null)}
          onLogout={handleLogout}
          activeDrawer={activeDrawer}
          onSelectDrawer={handleSelectDrawer}
          onOpenScanner={() => setIsScannerOpen(true)}
          onTriggerSos={() => setIsSosOpen(true)}
          isAccessibleMode={isAccessibleMode}
          onToggleAccessibleMode={() => setIsAccessibleMode(prev => !prev)}
          onOpenAiCopilot={handleOpenAiCopilot}
        />

        {/* 2. Left Navigator Panel (Desktop Sidebar / Mobile Bottom Sheet) */}
        <LeftHudPanel
          currentRole={userRole}
          isAuthenticated={isAuthenticated}
          activeFloor={activeFloor}
          onFloorChange={setActiveFloor}
          startNodeId={startNodeId}
          targetNodeId={targetNodeId}
          onSelectStart={setStartNodeId}
          onSelectTarget={setTargetNodeId}
          activeRoute={activeRoute}
          isAccessibleMode={isAccessibleMode}
          onToggleAccessibleMode={() => setIsAccessibleMode(prev => !prev)}
          mapLayers={mapLayers}
          onToggleMapLayer={handleToggleMapLayer}
          nodes={nodes}
          onOpenScanner={() => setIsScannerOpen(true)}
          lastScannedNodeId={lastScannedNodeId}
          isMobileSheetOpen={mobileSheet === 'navigate'}
          onCloseMobileSheet={() => setMobileSheet('none')}
          expandDirectionsTrigger={expandDirectionsTrigger}
        />

        {/* 3. Center Interactive Architectural Map Viewport */}
        <div className="flex-1 h-full relative overflow-hidden flex flex-col">
          <IsometricBuildingMap
            activeFloor={activeFloor}
            onFloorChange={setActiveFloor}
            startNodeId={startNodeId}
            targetNodeId={targetNodeId}
            onSelectNode={handleMapSelectNode}
            activeRoute={activeRoute}
            hazardMap={hazardMap}
            isSosActive={isSosActive}
            isAccessibleMode={isAccessibleMode}
            nodes={nodes}
            edges={edges}
            mapLayers={mapLayers}
            onOpenMobileSearch={() => setMobileSheet('navigate')}
            onOpenScanner={() => setIsScannerOpen(true)}
            onTriggerSos={() => setIsSosOpen(true)}
            hasMobileMiniBar={Boolean(
              activeRoute?.success && mobileSheet === 'none' && activeDrawer === 'none'
            )}
          />
        </div>

        {/* 4. Right Building Info / Slide-over Module Drawer */}
        <RightHudPanel
          currentRole={userRole}
          isAuthenticated={isAuthenticated}
          onRequireAuth={() => openLoginModal(PROTECTED_AUTH_NOTICE, null)}
          activeDrawer={isAuthenticated ? activeDrawer : 'none'}
          onSelectDrawer={handleSelectDrawer}
          facultyList={facultyList}
          appointments={appointments}
          hazardMap={hazardMap}
          cleaningReports={cleaningReports}
          nodes={nodes}
          onNavigateToNode={handleNavigateToNode}
          studentErp={activeStudentErp}
          timetable={TIMETABLE_SCHEDULE}
          isMobileSheetOpen={mobileSheet === 'metrics'}
          onCloseMobileSheet={() => setMobileSheet('none')}
        >
          {/* Module Drawer Content (Protected: Authenticated Users Only) */}
          {isAuthenticated && activeDrawer === 'erp' && (
            <ErpHub 
              userRole={userRole}
              studentErp={activeStudentErp}
              mobilityProfile={mobilityProfile}
              onUpdateMobilityProfile={handleUpdateMobilityProfile}
              isAccessibleMode={isAccessibleMode}
              onToggleAccessibleMode={() => setIsAccessibleMode(prev => !prev)}
              students={students}
              onUpdateStudentAcademic={handleUpdateStudentAcademic}
              onToggleStudentMobility={handleToggleStudentMobility}
              gatePasses={gatePasses}
              onCreateGatePass={handleCreateGatePass}
              onUpdateGatePassStatus={handleUpdateGatePassStatus}
              libraryBooks={libraryBooks}
              onToggleBorrowBook={handleToggleBorrowBook}
              onNavigateToNode={handleNavigateToNode}
              timetable={TIMETABLE_SCHEDULE}
            />
          )}

          {isAuthenticated && activeDrawer === 'cabin' && userRole !== 'janitorial' && (
            <CabinRadar
              userRole={userRole}
              currentUser={currentUser}
              appointments={appointments}
              onAcceptAppointment={handleAcceptAppointment}
              onRejectAppointment={handleRejectAppointment}
              onBookAppointment={handleBookAppointment}
              facultyList={facultyList}
              onUpdateFacultyStatus={handleUpdateFacultyStatus}
              onNavigateToNode={handleNavigateToNode}
            />
          )}

          {isAuthenticated && activeDrawer === 'grievance' && (
            <GrievanceDesk
              currentScannedNodeId={startNodeId}
              userRole={userRole}
              currentUserName={currentUser?.name || 'Campus User'}
              tickets={grievances}
              onCreateTicket={handleCreateGrievance}
              onUpdateStatus={handleUpdateGrievanceStatus}
              preselectedAsset={preselectedAsset}
            />
          )}

          {isAuthenticated && activeDrawer === 'janitorial' && (
            <JanitorialControls
              currentUser={currentUser}
              hazardMap={hazardMap}
              onToggleHazard={handleToggleHazard}
              onClearAllHazards={handleClearAllHazards}
              cleaningReports={cleaningReports}
              onUploadCleaning={handleUploadCleaning}
              onCompleteCleaning={handleCompleteCleaning}
            />
          )}

          {isAuthenticated && activeDrawer === 'admin' && (userRole === 'admin' || userRole === 'hod') && (
            <AdminStudio
              nodes={nodes}
              edges={edges}
              hazardMap={hazardMap}
              onAddNewNode={handleAddNewNode}
              onAddNewEdge={handleAddNewEdge}
              onApplyAiRoute={handleApplyAiRoute}
              onStudentsUpdated={(updatedStudents) => setStudents(updatedStudents)}
            />
          )}
        </RightHudPanel>
      </div>

      {/* MOBILE ACTIVE ROUTE MINI-BAR (< lg) */}
      {activeRoute?.success && mobileSheet === 'none' && activeDrawer === 'none' && (
        <button
          type="button"
          onClick={() => {
            setExpandDirectionsTrigger((c) => c + 1);
            setMobileSheet('navigate');
          }}
          className="lg:hidden fixed bottom-[72px] inset-x-3 z-20 min-h-[48px] rounded-xl bg-[#181C24] border border-[#2A3140] px-3.5 py-2 flex items-center justify-between gap-2 shadow-lg text-left"
        >
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-100 truncate">
              {nodes[startNodeId]?.label || startNodeId} → {nodes[targetNodeId]?.label || targetNodeId}
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              {activeRoute.totalDistance}m • {Math.floor(activeRoute.estimatedSeconds / 60)}m{' '}
              {activeRoute.estimatedSeconds % 60}s • {activeRoute.directions?.length || 0} steps
            </div>
          </div>
          <span className="shrink-0 text-[11px] font-semibold text-blue-400 flex items-center gap-0.5">
            Steps <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </button>
      )}

      {/* MOBILE TOOLS SHEET (< lg) */}
      {mobileSheet === 'tools' && (
        <>
          <div
            className="lg:hidden fixed inset-0 z-30 bg-black/55"
            onClick={() => setMobileSheet('none')}
          />
          <div className="lg:hidden fixed inset-x-0 bottom-16 z-40 rounded-t-2xl bg-[#181C24] border-t border-x border-[#2A3140] p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-100">Campus Tools</h3>
                <p className="text-[11px] text-slate-400">
                  {isAuthenticated
                    ? 'Select a module to open'
                    : 'Sign in required to access campus modules'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileSheet('none')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-[#1E232E] border border-[#2A3140] text-slate-300"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'erp', label: 'Campus ERP', desc: 'Academics, Fees & Pass', icon: GraduationCap },
                ...(isAuthenticated && userRole === 'janitorial'
                  ? []
                  : [{ id: 'cabin', label: 'Cabin Radar', desc: 'Faculty Availability', icon: Users }]),
                { id: 'grievance', label: 'Helpdesk', desc: 'Maintenance Tickets', icon: Wrench },
                { id: 'janitorial', label: 'Cleaning Log', desc: 'Wet-Floor Detours', icon: AlertTriangle },
                ...(!isAuthenticated || userRole === 'admin' || userRole === 'hod'
                  ? [{ id: 'admin', label: 'Admin Studio', desc: 'QR & Map Tools', icon: Sparkles }]
                  : [])
              ].map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleSelectDrawer(tool.id)}
                    className="min-h-[60px] p-3 rounded-xl bg-[#1E232E] border border-[#2A3140] hover:border-blue-500 text-left flex items-start justify-between gap-2 transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                        <Icon className="w-4 h-4 text-blue-400 shrink-0" />
                        <span className="truncate">{tool.label}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1 truncate">{tool.desc}</div>
                    </div>
                    {!isAuthenticated && <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleOpenAiCopilot}
                className="min-h-[60px] p-3 rounded-xl bg-[#1E232E] border border-[#2A3140] hover:border-blue-500 text-left flex items-start justify-between gap-2 transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="truncate">Campus Assistant</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 truncate">Ask AI Copilot</div>
                </div>
                {!isAuthenticated && <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
              </button>
            </div>
          </div>
        </>
      )}

      {/* MOBILE PROFILE / ACCOUNT SHEET (< lg, when signed in) */}
      {mobileSheet === 'profile' && isAuthenticated && (
        <>
          <div
            className="lg:hidden fixed inset-0 z-30 bg-black/55"
            onClick={() => setMobileSheet('none')}
          />
          <div className="lg:hidden fixed inset-x-0 bottom-16 z-40 rounded-t-2xl bg-[#181C24] border-t border-x border-[#2A3140] p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#2A3140] pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-xs font-bold text-white">
                  {activeInitials}
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-100">{activeDisplayName}</div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {currentUser.identifier} • {userRole.toUpperCase()}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileSheet('none')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-[#1E232E] border border-[#2A3140] text-slate-300"
              >
                ✕
              </button>
            </div>

            {canSwitchRoles && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400">Preview Role (Admin)</div>
                <div className="flex flex-wrap gap-1.5">
                  {['student', 'faculty', 'hod', 'janitorial', 'admin'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setUserRole(r);
                        setNotification(`Previewing role: ${r.toUpperCase()}`);
                      }}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold uppercase ${
                        userRole === r
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#1E232E] border border-[#2A3140] text-slate-300'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[44px] rounded-xl bg-red-600/15 border border-red-500/40 text-red-300 font-semibold text-xs flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </>
      )}

      {/* MOBILE BOTTOM NAVIGATION BAR (< lg) */}
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-[#131720] border-t border-[#2A3140] pb-safe">
        <div className="grid grid-cols-5 h-16">
          <button
            type="button"
            onClick={() => {
              setMobileSheet('none');
              setActiveDrawer('none');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
              mobileSheet === 'none' && activeDrawer === 'none'
                ? 'text-blue-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Navigation className="w-4 h-4" />
            <span>Map</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveDrawer('none');
              setMobileSheet((prev) => (prev === 'navigate' ? 'none' : 'navigate'));
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
              mobileSheet === 'navigate' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Navigate</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveDrawer('none');
              setMobileSheet((prev) => (prev === 'metrics' ? 'none' : 'metrics'));
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
              mobileSheet === 'metrics' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Metrics</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileSheet((prev) => (prev === 'tools' ? 'none' : 'tools'));
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
              mobileSheet === 'tools' || activeDrawer !== 'none'
                ? 'text-blue-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Tools</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                setMobileSheet('none');
                openLoginModal('', null);
              } else {
                setMobileSheet((prev) => (prev === 'profile' ? 'none' : 'profile'));
              }
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
              mobileSheet === 'profile'
                ? 'text-blue-400'
                : !isAuthenticated
                ? 'text-blue-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {isAuthenticated ? <User className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            <span>{isAuthenticated ? 'Profile' : 'Sign In'}</span>
          </button>
        </div>
      </nav>

      {/* Universal Campus AI Copilot Assistant (Hidden launcher on mobile since accessible via Tools; Gated by Login) */}
      <div className="hidden lg:block">
        <CampusAiCopilot
          isOpen={isAuthenticated && isCopilotOpen}
          onOpenChange={(open) => {
            if (open && !currentUser) {
              openLoginModal(PROTECTED_AUTH_NOTICE, { type: 'copilot' });
              return;
            }
            setIsCopilotOpen(open);
          }}
          userRole={userRole}
          studentErp={activeStudentErp}
          facultyRoster={facultyList}
          facultyClassRoster={students}
          appointments={appointments}
          hazardMap={hazardMap}
          nodes={nodes}
          edges={edges}
          isAccessibleMode={isAccessibleMode}
          mobilityProfile={mobilityProfile}
          onNavigate={(start, target, accessible) => {
            if (start) setStartNodeId(start);
            if (target) setTargetNodeId(target);
            if (accessible !== undefined) setIsAccessibleMode(accessible);
            const targetNode = nodes[target];
            if (targetNode) setActiveFloor(targetNode.floor);
            setActiveDrawer('none');
            setNotification(`📍 Route loaded: ${nodes[start]?.label || 'Start'} to ${nodes[target]?.label || 'Destination'}`);
          }}
          onSetTab={(tab) => {
            if (tab === 'wayfinding') setActiveDrawer('none');
            else if (tab === 'admin_studio') handleSelectDrawer('admin');
            else handleSelectDrawer(tab);
          }}
          onUpdateMobilityProfile={handleUpdateMobilityProfile}
          onToggleAccessibleMode={() => setIsAccessibleMode(prev => !prev)}
        />
      </div>
      {isAuthenticated && isCopilotOpen && (
        <div className="lg:hidden">
          <CampusAiCopilot
            isOpen={isCopilotOpen}
            onOpenChange={setIsCopilotOpen}
            userRole={userRole}
            studentErp={activeStudentErp}
            facultyRoster={facultyList}
            facultyClassRoster={students}
            appointments={appointments}
            hazardMap={hazardMap}
            nodes={nodes}
            edges={edges}
            isAccessibleMode={isAccessibleMode}
            mobilityProfile={mobilityProfile}
            onNavigate={(start, target, accessible) => {
              if (start) setStartNodeId(start);
              if (target) setTargetNodeId(target);
              if (accessible !== undefined) setIsAccessibleMode(accessible);
              const targetNode = nodes[target];
              if (targetNode) setActiveFloor(targetNode.floor);
              setActiveDrawer('none');
              setIsCopilotOpen(false);
              setNotification(`📍 Route loaded: ${nodes[start]?.label || 'Start'} to ${nodes[target]?.label || 'Destination'}`);
            }}
            onSetTab={(tab) => {
              setIsCopilotOpen(false);
              if (tab === 'wayfinding') setActiveDrawer('none');
              else if (tab === 'admin_studio') handleSelectDrawer('admin');
              else handleSelectDrawer(tab);
            }}
            onUpdateMobilityProfile={handleUpdateMobilityProfile}
            onToggleAccessibleMode={() => setIsAccessibleMode(prev => !prev)}
          />
        </div>
      )}

      {/* QR Micro-Location Scanner Modal */}
      <QRScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanComplete={handleScanComplete}
        onAssetScan={handleAssetScan}
        nodes={nodes}
      />

      {/* Emergency SOS Evacuation Modal with Confirmation Prompt */}
      <SosModal
        isOpen={isSosOpen}
        onClose={() => setIsSosOpen(false)}
        egressRoute={egressRoute}
        onFollowRoute={handleFollowSosRoute}
      />

      {/* Modal Sign-In Overlay for Protected Modules */}
      {showLoginModal && (
        <LoginPage
          isModal
          dbConnected={dbConnected}
          noticeMessage={loginNotice}
          onClose={() => {
            setShowLoginModal(false);
            setLoginNotice('');
            setPendingAction(null);
          }}
          onLoginSuccess={handleLoginSuccess}
        />
      )}
    </div>
  );
}
