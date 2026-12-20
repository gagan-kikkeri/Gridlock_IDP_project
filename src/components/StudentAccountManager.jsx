import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  UserPlus,
  FileSpreadsheet,
  Users,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  Search,
  KeyRound,
  Trash2,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  Loader2
} from 'lucide-react';
import { api } from '../services/api.js';

const MOBILITY_OPTIONS = [
  'None',
  'Wheelchair User',
  'Temporary Leg Injury / Fracture',
  'Crutches / Sprain',
  'Reduced Mobility'
];

function normalizeHeaderKey(key) {
  return String(key || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function mapExcelRowToStudent(rawRow) {
  const normalized = {};
  Object.entries(rawRow || {}).forEach(([k, v]) => {
    normalized[normalizeHeaderKey(k)] = v;
  });

  const usn = String(
    normalized.usn || normalized.rollno || normalized.studentusn || normalized.id || ''
  )
    .trim()
    .toUpperCase();
  const name = String(
    normalized.name || normalized.studentname || normalized.fullname || ''
  ).trim();
  const email = String(normalized.email || normalized.emailid || normalized.mail || '')
    .trim()
    .toLowerCase();
  const password = String(normalized.password || normalized.pass || '').trim();
  const semesterRaw = normalized.semester || normalized.sem;
  const section = String(normalized.section || normalized.sec || 'B')
    .trim()
    .toUpperCase();
  const cieRaw = normalized.ciemarks ?? normalized.cie ?? normalized.marks;
  const mobilityCondition = String(
    normalized.mobilitycondition || normalized.mobility || normalized.condition || 'None'
  ).trim();

  return {
    usn,
    name,
    email: email || (usn ? `${usn.toLowerCase()}@bmsit.in` : ''),
    password,
    semester: semesterRaw ? Number(semesterRaw) || 2 : 2,
    section: section || 'B',
    cieMarks: cieRaw !== '' && cieRaw !== undefined ? Number(cieRaw) : 42,
    mobilityCondition: mobilityCondition || 'None',
    isValid: Boolean(usn && name)
  };
}

export default function StudentAccountManager({ onStudentsUpdated }) {
  const [mode, setMode] = useState('single'); // 'single' | 'excel' | 'directory'
  const [directory, setDirectory] = useState([]);
  const [isLoadingDirectory, setIsLoadingDirectory] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteUsn, setConfirmDeleteUsn] = useState(null);

  // Single student creation form
  const [usn, setUsn] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('student123');
  const [showPassword, setShowPassword] = useState(false);
  const [semester, setSemester] = useState(2);
  const [section, setSection] = useState('B');
  const [cieMarks, setCieMarks] = useState(42);
  const [conditionType, setConditionType] = useState('None');
  const [overwrite, setOverwrite] = useState(false);
  const [isSubmittingSingle, setIsSubmittingSingle] = useState(false);
  const [singleError, setSingleError] = useState('');
  const [createdBanner, setCreatedBanner] = useState(null);

  // Excel bulk upload state
  const [parsedRows, setParsedRows] = useState([]);
  const [excelFileName, setExcelFileName] = useState('');
  const [bulkDefaultPassword, setBulkDefaultPassword] = useState('student123');
  const [updateExisting, setUpdateExisting] = useState(true);
  const [isImportingBulk, setIsImportingBulk] = useState(false);
  const [bulkError, setBulkError] = useState('');
  const [bulkSummary, setBulkSummary] = useState(null);

  // Directory password reset state
  const [resetTargetUsn, setResetTargetUsn] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('student123');
  const [actionFeedback, setActionFeedback] = useState('');

  const loadDirectory = async () => {
    setIsLoadingDirectory(true);
    try {
      const res = await api.getAdminStudents();
      if (Array.isArray(res.students)) {
        setDirectory(res.students);
        onStudentsUpdated?.(res.students);
      }
    } catch (err) {
      setActionFeedback(`Could not load accounts: ${err.message}`);
    } finally {
      setIsLoadingDirectory(false);
    }
  };

  useEffect(() => {
    loadDirectory();
  }, []);

  const handleGeneratePassword = () => {
    const randomPass = `GL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    setPassword(randomPass);
    setShowPassword(true);
  };

  const handleCreateSingle = async (e) => {
    e.preventDefault();
    setSingleError('');
    setCreatedBanner(null);

    if (!usn.trim() || !name.trim()) {
      setSingleError('Both USN and Full Name are required.');
      return;
    }

    setIsSubmittingSingle(true);
    try {
      const cleanUsn = usn.trim().toUpperCase();
      const cleanEmail = email.trim().toLowerCase() || `${cleanUsn.toLowerCase()}@bmsit.in`;
      const cleanPass = password.trim() || 'student123';

      await api.createStudentAccount({
        usn: cleanUsn,
        name: name.trim(),
        email: cleanEmail,
        password: cleanPass,
        semester: Number(semester) || 2,
        section,
        cieMarks: Number(cieMarks),
        conditionType,
        overwrite
      });

      setCreatedBanner({
        usn: cleanUsn,
        name: name.trim(),
        email: cleanEmail,
        password: cleanPass
      });

      setUsn('');
      setName('');
      setEmail('');
      setCieMarks(42);
      setConditionType('None');
      await loadDirectory();
    } catch (err) {
      setSingleError(err.message || 'Failed to create student account.');
    } finally {
      setIsSubmittingSingle(false);
    }
  };

  const handleDownloadTemplate = () => {
    const templateRows = [
      {
        USN: '26UG1BYCS0701-T',
        Name: 'Aarav Sharma',
        Email: 'aarav.sharma@bmsit.in',
        Password: 'student123',
        Semester: 2,
        Section: 'B',
        CieMarks: 46,
        MobilityCondition: 'None'
      },
      {
        USN: '26UG1BYCS0702-T',
        Name: 'Diya Nair',
        Email: 'diya.nair@bmsit.in',
        Password: 'student123',
        Semester: 2,
        Section: 'B',
        CieMarks: 38,
        MobilityCondition: 'Temporary Leg Injury / Fracture'
      }
    ];
    const worksheet = XLSX.utils.json_to_sheet(templateRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Students');
    XLSX.writeFile(workbook, 'gridlock_students_template.xlsx');
  };

  const handleExcelFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setBulkError('');
    setBulkSummary(null);
    setExcelFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setBulkError('Uploaded file contains no readable sheets.');
        setParsedRows([]);
        return;
      }
      const rawJson = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], { defval: '' });
      const mapped = rawJson.map(mapExcelRowToStudent).filter((r) => r.usn || r.name);

      if (mapped.length === 0) {
        setBulkError('No student rows detected. Make sure columns include USN and Name.');
      }
      setParsedRows(mapped);
    } catch (err) {
      setBulkError(`Could not parse Excel file: ${err.message}`);
      setParsedRows([]);
    }
  };

  const handleBulkImport = async () => {
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      setBulkError('No valid rows (USN + Name) to import.');
      return;
    }

    setBulkError('');
    setIsImportingBulk(true);
    try {
      const result = await api.bulkCreateStudentAccounts({
        students: validRows,
        defaultPassword: bulkDefaultPassword.trim() || 'student123',
        updateExisting
      });
      setBulkSummary(result);
      await loadDirectory();
    } catch (err) {
      setBulkError(err.message || 'Bulk import failed.');
    } finally {
      setIsImportingBulk(false);
    }
  };

  const handleResetPassword = async (targetUsn) => {
    try {
      await api.resetStudentPassword(targetUsn, resetPasswordValue);
      setActionFeedback(`Password updated for ${targetUsn}`);
      setResetTargetUsn(null);
      setTimeout(() => setActionFeedback(''), 3000);
    } catch (err) {
      setActionFeedback(`Reset failed: ${err.message}`);
    }
  };

  const handleDeleteAccount = async (targetUsn) => {
    try {
      await api.deleteStudentAccount(targetUsn);
      setActionFeedback(`Removed account ${targetUsn}`);
      setConfirmDeleteUsn(null);
      await loadDirectory();
      onStudentsUpdated?.();
      setTimeout(() => setActionFeedback(''), 3000);
    } catch (err) {
      setActionFeedback(`Delete failed: ${err.message}`);
      setConfirmDeleteUsn(null);
    }
  };

  const filteredDirectory = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return directory;
    return directory.filter(
      (s) =>
        s.usn?.toLowerCase().includes(q) ||
        s.name?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q)
    );
  }, [directory, searchTerm]);

  const validParsedCount = parsedRows.filter((r) => r.isValid).length;

  return (
    <div className="space-y-5">
      {/* Sub-mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              mode === 'single'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Create One by One</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('excel')}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              mode === 'excel'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Excel Bulk Upload</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('directory')}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              mode === 'directory'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Student Accounts ({directory.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadDirectory}
          className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white transition"
          title="Refresh student directory from MongoDB"
        >
          <RefreshCw className={`h-3 w-3 ${isLoadingDirectory ? 'animate-spin' : ''}`} />
          <span>Sync</span>
        </button>
      </div>

      {/* =================================================================== */}
      {/* MODE 1: SINGLE STUDENT ACCOUNT CREATION                             */}
      {/* =================================================================== */}
      {mode === 'single' && (
        <form
          onSubmit={handleCreateSingle}
          className="rounded-2xl border border-slate-800 bg-slate-950/75 p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-white">Create Student Account</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Provisions both MongoDB login credentials and ERP student record immediately.
              </p>
            </div>
            <span className="rounded bg-cyan-500/10 border border-cyan-500/30 px-2 py-0.5 text-[10px] font-mono text-cyan-300">
              SINGLE ENTRY
            </span>
          </div>

          {singleError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{singleError}</span>
            </div>
          )}

          {createdBanner && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Student Account Ready for Sign-In!
                </span>
                <button
                  type="button"
                  onClick={() =>
                    navigator.clipboard?.writeText(
                      `USN: ${createdBanner.usn} | Email: ${createdBanner.email} | Password: ${createdBanner.password}`
                    )
                  }
                  className="flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold hover:bg-emerald-500/30"
                >
                  <Copy className="h-3 w-3" />
                  Copy Credentials
                </button>
              </div>
              <div className="font-mono text-[11px] text-slate-200">
                USN: <strong>{createdBanner.usn}</strong> • Email: <strong>{createdBanner.email}</strong> • Password:{' '}
                <strong>{createdBanner.password}</strong>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                USN (Login ID) *
              </label>
              <input
                type="text"
                required
                value={usn}
                onChange={(e) => setUsn(e.target.value.toUpperCase())}
                placeholder="e.g. 26UG1BYCS0612-T"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ananya Rao"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                College Email (optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={usn ? `${usn.toLowerCase()}@bmsit.in` : 'student@bmsit.in'}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Initial Password
              </label>
              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 pl-3 pr-8 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleGeneratePassword}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-semibold text-cyan-300 hover:bg-slate-800"
                  title="Generate random password"
                >
                  Gen
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Sem {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Section</label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  {['A', 'B', 'C', 'D'].map((sec) => (
                    <option key={sec} value={sec}>
                      Sec {sec}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                CIE Marks (0-50)
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={cieMarks}
                onChange={(e) => setCieMarks(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Mobility / Accessibility Profile
              </label>
              <select
                value={conditionType}
                onChange={(e) => setConditionType(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                {MOBILITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={overwrite}
                onChange={(e) => setOverwrite(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900 text-cyan-500"
              />
              <span>Update existing student if USN already exists</span>
            </label>

            <button
              type="submit"
              disabled={isSubmittingSingle}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white shadow-lg"
            >
              {isSubmittingSingle ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>Create Student Account</span>
            </button>
          </div>
        </form>
      )}

      {/* =================================================================== */}
      {/* MODE 2: EXCEL / CSV BULK IMPORT                                     */}
      {/* =================================================================== */}
      {mode === 'excel' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-white">Bulk Import Students via Excel</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Upload an <span className="font-mono text-emerald-300">.xlsx</span>,{' '}
                <span className="font-mono text-emerald-300">.xls</span>, or{' '}
                <span className="font-mono text-emerald-300">.csv</span> sheet to create multiple student logins at once.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300 transition"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download Sample .xlsx</span>
            </button>
          </div>

          {/* File Upload Box */}
          <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-700 hover:border-emerald-500/60 bg-slate-900/60 p-6 cursor-pointer transition text-center">
            <Upload className="h-7 w-7 text-emerald-400" />
            <div className="text-xs font-bold text-white">
              {excelFileName ? `Selected: ${excelFileName}` : 'Click to choose Excel / CSV file'}
            </div>
            <div className="text-[11px] text-slate-400">
              Columns: <span className="font-mono text-slate-300">USN, Name</span> (required) •{' '}
              <span className="font-mono text-slate-400">
                Email, Password, Semester, Section, CieMarks, MobilityCondition
              </span>
            </div>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelFileChange}
              className="hidden"
            />
          </label>

          {bulkError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{bulkError}</span>
            </div>
          )}

          {bulkSummary && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 space-y-1">
              <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                Bulk Import Complete
              </div>
              <div className="flex flex-wrap gap-4 font-mono text-[11px]">
                <span>Created: {bulkSummary.createdCount}</span>
                <span>Updated: {bulkSummary.updatedCount}</span>
                <span>Skipped: {bulkSummary.skippedCount}</span>
                <span>Errors: {bulkSummary.errorCount}</span>
              </div>
            </div>
          )}

          {/* Import Options + Preview */}
          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Default Password (if blank in sheet)
                  </label>
                  <input
                    type="text"
                    value={bulkDefaultPassword}
                    onChange={(e) => setBulkDefaultPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={updateExisting}
                      onChange={(e) => setUpdateExisting(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-900"
                    />
                    <span>Update existing students if USN matches</span>
                  </label>
                </div>
              </div>

              <div className="max-h-56 overflow-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-900 text-slate-400 sticky top-0">
                    <tr>
                      <th className="px-3 py-2">USN</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Sem/Sec</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {parsedRows.slice(0, 50).map((row, idx) => (
                      <tr key={`${row.usn}-${idx}`} className="bg-slate-950/60">
                        <td className="px-3 py-1.5 font-mono text-cyan-300">{row.usn || '—'}</td>
                        <td className="px-3 py-1.5 text-white">{row.name || '—'}</td>
                        <td className="px-3 py-1.5 text-slate-400">{row.email || '—'}</td>
                        <td className="px-3 py-1.5 text-slate-300">
                          S{row.semester} • {row.section}
                        </td>
                        <td className="px-3 py-1.5">
                          {row.isValid ? (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                              Ready
                            </span>
                          ) : (
                            <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-300">
                              Missing USN/Name
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-400">
                  {validParsedCount} of {parsedRows.length} rows valid for provisioning
                </span>
                <button
                  type="button"
                  disabled={isImportingBulk || validParsedCount === 0}
                  onClick={handleBulkImport}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white shadow-lg"
                >
                  {isImportingBulk ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="h-4 w-4" />
                  )}
                  <span>Create {validParsedCount} Student Accounts</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* MODE 3: REGISTERED ACCOUNTS DIRECTORY                               */}
      {/* =================================================================== */}
      {mode === 'directory' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by USN, student name, or email..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
              />
            </div>
            {actionFeedback && (
              <span className="text-xs font-semibold text-emerald-300">{actionFeedback}</span>
            )}
          </div>

          <div className="max-h-96 overflow-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-slate-400 sticky top-0 text-[11px]">
                <tr>
                  <th className="px-3 py-2.5">Student</th>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="px-3 py-2.5">Academic</th>
                  <th className="px-3 py-2.5">Login</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredDirectory.map((st) => (
                  <tr key={st.usn} className="hover:bg-slate-900/50">
                    <td className="px-3 py-2">
                      <div className="font-bold text-white">{st.name}</div>
                      <div className="font-mono text-[10px] text-cyan-400">{st.usn}</div>
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-300">{st.email}</td>
                    <td className="px-3 py-2 text-[11px] text-slate-300">
                      Sem {st.semester} ({st.section}) • CIE {st.cieMarks ?? 42}/50
                    </td>
                    <td className="px-3 py-2">
                      {st.hasAccount ? (
                        <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          Active
                        </span>
                      ) : (
                        <span className="rounded bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          No Login
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {resetTargetUsn === st.usn ? (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            value={resetPasswordValue}
                            onChange={(e) => setResetPasswordValue(e.target.value)}
                            className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleResetPassword(st.usn)}
                            className="rounded bg-cyan-600 px-2 py-1 text-[10px] font-bold text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetTargetUsn(null)}
                            className="rounded bg-slate-800 px-2 py-1 text-[10px] text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTargetUsn(st.usn);
                              setResetPasswordValue('student123');
                            }}
                            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-cyan-300"
                            title="Reset Password"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUsn(st.usn)}
                            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-red-400"
                            title="Delete Account"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {confirmDeleteUsn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30">
                <Trash2 className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Delete Student Account?</h4>
                <p className="text-xs text-slate-300 mt-1">
                  This permanently removes the login and ERP record for{' '}
                  <span className="font-mono font-bold text-rose-300">{confirmDeleteUsn}</span>.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteUsn(null)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteAccount(confirmDeleteUsn)}
                className="rounded-xl bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-bold text-white shadow-md"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
