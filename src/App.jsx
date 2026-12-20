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
  LogIn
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
    <div className="h-screen w-screen overflow-hidden bg-[#070b13] text-slate-100 flex flex-col font-sans select-none antialiased">
      {/* Toast Notifications */}
      {notification && (
        <div className="fixed top-14 right-6 z-50 max-w-md animate-bounce pointer-events-none">
          <div className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl flex items-center gap-2 border border-blue-400">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>{notification}</span>
          </div>
        </div>
      )}

      {errorToast && (
        <div className="fixed top-28 right-6 z-50 max-w-md">
          <div className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl flex items-center gap-2 border border-rose-400">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-200" />
            <span>{errorToast}</span>
            <button
              type="button"
              onClick={() => setErrorToast(null)}
              className="ml-2 text-rose-100 hover:text-white font-bold"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Sleek Top Spatial Status Bar (Height: 48px) */}
      <header className="h-12 w-full border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md px-4 flex items-center justify-between shrink-0 z-40">
        {/* Brand identity */}
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-500/25 ring-1 ring-white/20">
            <Compass className="h-4 w-4 animate-spin-slow" />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-extrabold text-sm tracking-tight text-white">
              GRIDLOCK
            </span>
            <span className="rounded bg-cyan-500/10 border border-cyan-500/30 px-1.5 py-0.5 text-[10px] font-mono font-bold text-cyan-400">
              SPATIAL COCKPIT
            </span>
            <span className="hidden md:inline text-slate-500 text-xs">•</span>
            <span className="hidden md:inline text-slate-400 text-xs font-medium">
              BMSIT CSE Apex Complex
            </span>
            {dbConnected && (
              <span className="hidden xl:inline-flex items-center gap-1 rounded bg-emerald-500/10 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-mono font-bold text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                MONGODB SYNC
              </span>
            )}
          </div>
        </div>

        {/* Center Live Telemetry Strip */}
        <div className="hidden lg:flex items-center gap-3 bg-slate-900/80 border border-slate-800 rounded-full px-3 py-1 text-xs">
          {activeRoute ? (
            <div className="flex items-center gap-2 text-cyan-300">
              <Navigation className="h-3.5 w-3.5 text-cyan-400 animate-pulse" />
              <span className="font-medium text-[11px]">
                Route: <strong className="text-white">{nodes[startNodeId]?.label || startNodeId}</strong> → <strong className="text-white">{nodes[targetNodeId]?.label || targetNodeId}</strong>
              </span>
              <span className="text-slate-500 font-mono">|</span>
              <span className="font-mono text-emerald-400 font-bold text-[11px]">
                {activeRoute.totalDistance}m ({activeRoute.estimatedSeconds}s)
              </span>
              {isAccessibleMode && (
                <span className="rounded bg-purple-500/20 text-purple-300 px-1.5 py-0.2 text-[10px] font-semibold border border-purple-500/40">
                  ♿ Elevator 1 Only
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-slate-400 text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>A* Dijkstra &lt;180ms Engine Ready</span>
              <span className="text-slate-600">•</span>
              <span>Cartesian Mesh {Object.keys(nodes).length} Nodes Online</span>
              {activeHazardCount > 0 && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="text-amber-400 font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {activeHazardCount} Wet Floor Detours
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Tools & Active Persona Pill */}
        <div className="flex items-center gap-2">
          {/* Accessible No-Stairs Mode Toggle */}
          <button
            onClick={() => setIsAccessibleMode(prev => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
              isAccessibleMode
                ? 'bg-purple-600 text-white shadow-md shadow-purple-500/30 border border-purple-400/50'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
            title="Toggle ♿ Stair-Free Accessibility Mode"
          >
            <Accessibility className="w-3.5 h-3.5" />
            <span className="hidden sm:inline text-[11px]">♿ No-Stairs</span>
          </button>

          {/* Quick Scan QR Anchor */}
          <button
            onClick={() => setIsScannerOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-600/20 text-blue-300 hover:bg-blue-600 hover:text-white border border-blue-500/30 text-xs font-semibold transition"
            title="Scan Physical QR Anchor"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span className="hidden sm:inline text-[11px]">Scan QR</span>
          </button>

          {/* Quick Emergency SOS */}
          <button
            onClick={() => setIsSosOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-600/20 text-red-300 hover:bg-red-600 hover:text-white border border-red-500/30 text-xs font-semibold transition"
            title="Emergency Evacuation Egress"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
            <span className="hidden sm:inline text-[11px]">SOS</span>
          </button>

          {/* Role Pill / Active User or Guest Sign In */}
          {isAuthenticated ? (
            <>
              <button
                onClick={() => {
                  if (!canSwitchRoles) return;
                  const roles = ['student', 'faculty', 'hod', 'janitorial', 'admin'];
                  const nextRole = roles[(roles.indexOf(userRole) + 1) % roles.length];
                  setUserRole(nextRole);
                  setNotification(`Previewing persona: ${nextRole.toUpperCase()}`);
                }}
                className={`flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 transition text-xs ${
                  canSwitchRoles ? 'hover:bg-slate-800 cursor-pointer' : 'cursor-default'
                }`}
                title={
                  canSwitchRoles
                    ? 'Admin: Click to preview another role'
                    : `${activeDisplayName} (${currentUser.identifier})`
                }
              >
                <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-cyan-600 to-blue-600 flex items-center justify-center text-[10px] font-black text-white">
                  {activeInitials}
                </div>
                <div className="text-left hidden sm:block">
                  <div className="text-[10px] font-bold text-white leading-tight">
                    {activeDisplayName}
                  </div>
                  <div className="text-[9px] text-slate-400 leading-tight">
                    {userRole.toUpperCase()}
                  </div>
                </div>
              </button>

              {/* Sign Out Button */}
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-slate-300 hover:bg-red-600/20 hover:text-red-300 border border-slate-800 hover:border-red-500/40 text-xs font-semibold transition"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline text-[11px]">Logout</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => openLoginModal('', null)}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white border border-cyan-400/50 text-xs font-bold shadow-md shadow-cyan-500/20 transition"
              title="Sign in to access ERP, Cabin Radar, Helpdesk & AI Copilot"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="text-[11px]">{isAuthChecking ? 'Syncing...' : 'Sign In'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Spatial Stage Cockpit Layout */}
      <div className="flex-1 flex overflow-hidden relative">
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

        {/* 2. Left Floating HUD Panel (340px) */}
        <LeftHudPanel
          currentRole={userRole}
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
        />

        {/* 3. Center Interactive 3D Digital Twin Map Viewport */}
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
          />
        </div>

        {/* 4. Right Telemetry HUD / Slide-over Module Drawer */}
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

      {/* Universal Campus AI Copilot Assistant (Gated by Login) */}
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
