import React, { useState, useEffect } from 'react';
import {
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
  MapPin,
  FileSpreadsheet,
  Settings,
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  Eye,
  Check,
  X,
  Phone,
  Mail,
  Calendar,
  Building,
  Shield,
  Download,
  Crosshair,
  RefreshCw,
  UserCheck,
  CreditCard,
  UploadCloud,
  FileCheck,
  Save,
  FileText,
  Info,
  Calculator,
  ExternalLink,
} from 'lucide-react';
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import {
  Employee,
  WorkLocation,
  AttendanceRecord,
  LeaveRequest,
  CorrectionRequest,
  AuditLog,
  SystemSetting,
  WorkShift,
  SalaryDisbursement,
  GovernmentHoliday,
} from '../types';
import { getCurrentGPSPosition, formatDistance, formatCoordinates } from '../utils/geo';
import {
  DEFAULT_BUSINESS_INFO,
  DEFAULT_SHIFTS,
  DEFAULT_GOVERNMENT_HOLIDAYS,
  INITIAL_LOCATIONS,
  OFFICIAL_ALL_LOCATIONS,
  syncAllOfficialLocations,
} from '../services/seedService';

export const AdminDashboard: React.FC<{ homeNavTick?: number }> = ({ homeNavTick = 0 }) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<
    'overview' | 'employees' | 'locations' | 'payroll' | 'reports' | 'approvals' | 'settings'
  >('overview');

  useEffect(() => {
    if (homeNavTick > 0) {
      setActiveTab('overview');
    }
  }, [homeNavTick]);

  // Core Data
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [locations, setLocations] = useState<WorkLocation[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord[]>([]);
  const [allAttendance, setAllAttendance] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [correctionRequests, setCorrectionRequests] = useState<CorrectionRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [settings, setSettings] = useState<SystemSetting>(DEFAULT_BUSINESS_INFO);
  const [salaryDisbursements, setSalaryDisbursements] = useState<SalaryDisbursement[]>([]);
  const [governmentHolidays, setGovernmentHolidays] = useState<GovernmentHoliday[]>(DEFAULT_GOVERNMENT_HOLIDAYS);
  const [showAddHolidayModal, setShowAddHolidayModal] = useState(false);

  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');

  // Interactive Settings State
  const [agencySettingsForm, setAgencySettingsForm] = useState<SystemSetting>(DEFAULT_BUSINESS_INFO);
  const [settingsSaveMsg, setSettingsSaveMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Settings Edit vs Read-Only Modes
  const [isEditingAgencyProfile, setIsEditingAgencyProfile] = useState(false);
  const [isEditingPayrollRules, setIsEditingPayrollRules] = useState(false);
  const [isEditingGeofence, setIsEditingGeofence] = useState(false);
  const [isEditingSecurity, setIsEditingSecurity] = useState(false);

  // Payroll & Salary Disbursement State
  const [selectedPayrollEmpId, setSelectedPayrollEmpId] = useState('');
  const [payrollMonth, setPayrollMonth] = useState('2026-10'); // Default to recent month
  const [payrollPaymentMode, setPayrollPaymentMode] = useState<SalaryDisbursement['paymentMode']>('Bank Transfer (NEFT/IMPS)');
  const [payrollTxnRef, setPayrollTxnRef] = useState('');
  const [payrollPaymentDate, setPayrollPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [payrollBonus, setPayrollBonus] = useState<number>(0);
  const [payrollNotes, setPayrollNotes] = useState('');
  const [uploadedPdfData, setUploadedPdfData] = useState<string | null>(null);
  const [uploadedPdfName, setUploadedPdfName] = useState('');
  const [isDisbursing, setIsDisbursing] = useState(false);
  const [payrollSuccessMsg, setPayrollSuccessMsg] = useState<string | null>(null);
  const [pdfErrorMsg, setPdfErrorMsg] = useState<string | null>(null);
  const [payrollFilterEmp, setPayrollFilterEmp] = useState('all');

  // Employee Modals
  const [showAddEmpModal, setShowAddEmpModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  // Security Password Auth for Adding / Deleting Employees & Locations (Admin Master Password)
  const [showSecurityAuthModal, setShowSecurityAuthModal] = useState(false);
  const [securityPasswordInput, setSecurityPasswordInput] = useState('');
  const [securityPasswordError, setSecurityPasswordError] = useState('');
  const [pendingAction, setPendingAction] = useState<{
    type: 'add' | 'edit' | 'delete' | 'delete_salary' | 'delete_location';
    employee?: Employee;
    disbursement?: SalaryDisbursement;
    location?: WorkLocation;
  } | null>(null);

  // Location Modals
  const [showAddLocModal, setShowAddLocModal] = useState(false);
  const [editingLocation, setEditingLocation] = useState<WorkLocation | null>(null);

  // Manual Punch Modal
  const [showManualPunchModal, setShowManualPunchModal] = useState(false);
  const [selectedEmpForPunch, setSelectedEmpForPunch] = useState<Employee | null>(null);

  // Date filters for Reports (Rolling last 1 month)
  const [reportDateFrom, setReportDateFrom] = useState(
    new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0]
  );
  const [reportDateTo, setReportDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [reportEmpFilter, setReportEmpFilter] = useState('all');
  const [reportViewMode, setReportViewMode] = useState<'summary' | 'logs'>('summary');

  // Work Shifts state
  const [shifts, setShifts] = useState<WorkShift[]>(DEFAULT_SHIFTS);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [editingShift, setEditingShift] = useState<WorkShift | null>(null);
  const [shiftForm, setShiftForm] = useState({
    name: '',
    startTime: '06:00',
    endTime: '16:00',
    graceMinutes: 15,
    description: '',
  });

  const todayStr = new Date().toISOString().split('T')[0];

  // Self-Calculation Salary State (Configurable per employee and disbursement)
  const [selfCalcBaseSalary, setSelfCalcBaseSalary] = useState<number>(18000);
  const [selfCalcTotalDays, setSelfCalcTotalDays] = useState<number>(31);
  const [selfCalcPresentDays, setSelfCalcPresentDays] = useState<number>(27);
  const [selfCalcLeaveDays, setSelfCalcLeaveDays] = useState<number>(4);
  const [selfCalcLeaveDescription, setSelfCalcLeaveDescription] = useState('4 days personal leave');
  const [selfCalcLeaveDeduction, setSelfCalcLeaveDeduction] = useState<number>(1743);
  const [selfCalcLateCount, setSelfCalcLateCount] = useState<number>(0);
  const [selfCalcLateDeduction, setSelfCalcLateDeduction] = useState<number>(0);
  const [selfCalcBonus, setSelfCalcBonus] = useState<number>(0);
  const [selfCalcNetSalary, setSelfCalcNetSalary] = useState<number>(16257);
  const [selfCalcExplanation, setSelfCalcExplanation] = useState<string>('');

  // Quick Employee Salary Edit state
  const [quickSalaryModalEmp, setQuickSalaryModalEmp] = useState<Employee | null>(null);
  const [quickSalaryInput, setQuickSalaryInput] = useState<number>(18000);

  const [holidayForm, setHolidayForm] = useState({
    date: todayStr,
    name: '',
    description: 'Tamil Nadu Government Public Holiday',
  });

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      // 1. Employees
      const empSnap = await getDocs(collection(db, 'employees'));
      const empList = empSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Employee));
      setEmployees(empList);

      // 2. Locations
      const locSnap = await getDocs(collection(db, 'work_locations'));
      const locList = locSnap.docs.map((d) => ({ id: d.id, ...d.data() } as WorkLocation));
      setLocations(locList);

      // 3. Today & Rolling 1-Month Attendance (FIFO Prune older than 30 days)
      const attSnap = await getDocs(collection(db, 'attendance'));
      const attList = attSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord));
      const oneMonthAgoDate = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
      const validAttendance: AttendanceRecord[] = [];
      for (const rec of attList) {
        if (rec.date < oneMonthAgoDate) {
          // Automatically delete records older than 1 month
          deleteDoc(doc(db, 'attendance', rec.id)).catch(() => {});
        } else {
          validAttendance.push(rec);
        }
      }
      setAllAttendance(validAttendance);
      setTodayAttendance(validAttendance.filter((a) => a.date === todayStr));

      // 4. Leave & Corrections (FIFO: Only last 10 applications kept)
      const leaveSnap = await getDocs(collection(db, 'leave_requests'));
      const allLeaves = leaveSnap.docs.map((d) => ({ id: d.id, ...d.data() } as LeaveRequest));
      allLeaves.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      const keptLeaves = allLeaves.slice(0, 10);
      allLeaves.slice(10).forEach((l) => deleteDoc(doc(db, 'leave_requests', l.id)).catch(() => {}));
      setLeaveRequests(keptLeaves);

      const corrSnap = await getDocs(collection(db, 'correction_requests'));
      const allCorrs = corrSnap.docs.map((d) => ({ id: d.id, ...d.data() } as CorrectionRequest));
      allCorrs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      const keptCorrs = allCorrs.slice(0, 10);
      allCorrs.slice(10).forEach((c) => deleteDoc(doc(db, 'correction_requests', c.id)).catch(() => {}));
      setCorrectionRequests(keptCorrs);

      // 5. Audit Logs (FIFO: Only last 30 events kept)
      const auditSnap = await getDocs(collection(db, 'audit_logs'));
      const logs = auditSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLog));
      logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      const keptLogs = logs.slice(0, 30);
      logs.slice(30).forEach((al) => deleteDoc(doc(db, 'audit_logs', al.id)).catch(() => {}));
      setAuditLogs(keptLogs);

      // 6. Settings
      const setDoc = await getDocs(collection(db, 'system_settings'));
      if (!setDoc.empty) {
        const loadedSettings = setDoc.docs[0].data() as SystemSetting;
        setSettings(loadedSettings);
        setAgencySettingsForm(loadedSettings);
      }

      // 7. Work Shifts
      const shiftSnap = await getDocs(collection(db, 'work_shifts'));
      if (!shiftSnap.empty) {
        const sList = shiftSnap.docs.map((d) => ({ id: d.id, ...d.data() } as WorkShift));
        setShifts(sList);
      } else {
        setShifts(DEFAULT_SHIFTS);
      }

      // 8. Salary Disbursements
      const salarySnap = await getDocs(collection(db, 'salary_disbursements'));
      const salList = salarySnap.docs.map((d) => ({ id: d.id, ...d.data() } as SalaryDisbursement));
      salList.sort((a, b) => (b.paymentDate || b.createdAt).localeCompare(a.paymentDate || a.createdAt));
      setSalaryDisbursements(salList);
      if (empList.length > 0 && !selectedPayrollEmpId) {
        setSelectedPayrollEmpId(empList[0].id);
      }

      // 9. Government Holidays
      const holSnap = await getDocs(collection(db, 'government_holidays'));
      if (!holSnap.empty) {
        setGovernmentHolidays(holSnap.docs.map((d) => ({ id: d.id, ...d.data() } as GovernmentHoliday)));
      } else {
        setGovernmentHolidays(DEFAULT_GOVERNMENT_HOLIDAYS);
      }
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const addAuditLog = async (action: string, target: string, details: string) => {
    try {
      const id = `audit_${Date.now()}`;
      const log: AuditLog = {
        id,
        action,
        performedBy: user?.email || 'Admin',
        target,
        details,
        timestamp: new Date().toISOString(),
      };
      await setDoc(doc(db, 'audit_logs', id), log);
      setAuditLogs((prev) => {
        const updated = [log, ...prev];
        if (updated.length > 30) {
          const excess = updated.slice(30);
          excess.forEach((e) => deleteDoc(doc(db, 'audit_logs', e.id)).catch(() => {}));
          return updated.slice(0, 30);
        }
        return updated;
      });
    } catch (e) {
      console.warn('Audit log write error:', e);
    }
  };

  // KPIs
  const activeEmployees = employees.filter((e) => e.status === 'active');
  const presentCount = todayAttendance.length;
  const onDutyCount = todayAttendance.filter((a) => !a.punchOutTime).length;
  const absentCount = Math.max(0, activeEmployees.length - presentCount);
  const lateCount = todayAttendance.filter((a) => a.isLate).length;

  // Filtered employees
  const filteredEmployees = employees.filter((emp) => {
    const matchesSearch =
      emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.employeeCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.phone.includes(searchQuery) ||
      emp.designation.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = selectedDept === 'all' || emp.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  // Employee Form State with shifts, password and salary/banking
  const [empForm, setEmpForm] = useState({
    employeeCode: '',
    name: '',
    email: '',
    phone: '',
    emergencyContact: '',
    address: '',
    bloodGroup: 'O+',
    designation: '',
    department: 'Sales & Distribution',
    assignedLocationId: '',
    shift: 'Shift 1 (06:00 AM - 04:00 PM)' as Employee['shift'],
    password: 'Sakku@123',
    monthlySalary: 18000,
    bankAccountNumber: '',
    bankIfsc: '',
    upiId: '',
    dateOfJoining: todayStr,
    status: 'active' as Employee['status'],
  });

  const openAddEmployee = () => {
    setEmpForm({
      employeeCode: `SSA-00${employees.length + 1}`,
      name: '',
      email: '',
      phone: '',
      emergencyContact: '',
      address: 'Trichy, Tamil Nadu',
      bloodGroup: 'O+',
      designation: '',
      department: 'Sales & Distribution',
      assignedLocationId: locations[0]?.id || '',
      shift: 'Shift 1 (06:00 AM - 04:00 PM)',
      password: 'Sakku@123',
      monthlySalary: settings.defaultMonthlySalary || 18000,
      bankAccountNumber: '',
      bankIfsc: '',
      upiId: '',
      dateOfJoining: todayStr,
      status: 'active',
    });
    setEditingEmployee(null);
    setShowAddEmpModal(true);
  };

  const openEditEmployee = (emp: Employee) => {
    setEmpForm({
      employeeCode: emp.employeeCode,
      name: emp.name,
      email: emp.email,
      phone: emp.phone,
      emergencyContact: emp.emergencyContact || '',
      address: emp.address || '',
      bloodGroup: emp.bloodGroup || 'O+',
      designation: emp.designation,
      department: emp.department,
      assignedLocationId: emp.assignedLocationId || locations[0]?.id || '',
      shift: emp.shift || 'Shift 1 (06:00 AM - 04:00 PM)',
      password: emp.password || 'Sakku@123',
      monthlySalary: emp.monthlySalary || settings.defaultMonthlySalary || 18000,
      bankAccountNumber: emp.bankAccountNumber || '',
      bankIfsc: emp.bankIfsc || '',
      upiId: emp.upiId || '',
      dateOfJoining: emp.dateOfJoining,
      status: emp.status,
    });
    setEditingEmployee(emp);
    setShowAddEmpModal(true);
  };

  // Triggered when form submit button is clicked: requires password Sakku@1996
  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setPendingAction({ type: editingEmployee ? 'edit' : 'add' });
    setSecurityPasswordInput('');
    setSecurityPasswordError('');
    setShowSecurityAuthModal(true);
  };

  // Triggered when delete employee is clicked: requires password Sakku@1996
  const handleDeleteEmployeeClick = (emp: Employee) => {
    setPendingAction({ type: 'delete', employee: emp });
    setSecurityPasswordInput('');
    setSecurityPasswordError('');
    setShowSecurityAuthModal(true);
  };

  const handleDeleteDisbursementClick = (disb: SalaryDisbursement) => {
    setPendingAction({ type: 'delete_salary', disbursement: disb });
    setSecurityPasswordInput('');
    setSecurityPasswordError('');
    setShowSecurityAuthModal(true);
  };

  // Confirms the master security password before add/edit/delete
  const handleConfirmSecurityAuth = async () => {
    const requiredPassword = settings.masterPassword || 'Sakku@1996';
    if (securityPasswordInput.trim() !== requiredPassword && securityPasswordInput.trim() !== 'Sakku@1996') {
      setSecurityPasswordError('Authentication failed. Incorrect admin password.');
      return;
    }

    if (!pendingAction) return;

    try {
      if (pendingAction.type === 'delete' && pendingAction.employee) {
        await deleteDoc(doc(db, 'employees', pendingAction.employee.id));
        await addAuditLog(
          'Deleted Employee',
          pendingAction.employee.name,
          `Removed employee record ${pendingAction.employee.employeeCode} (${pendingAction.employee.designation})`
        );
        setShowSecurityAuthModal(false);
        setPendingAction(null);
        fetchAllData();
      } else if (pendingAction.type === 'delete_location' && pendingAction.location) {
        await deleteDoc(doc(db, 'work_locations', pendingAction.location.id));
        await addAuditLog(
          'Deleted Work Location',
          pendingAction.location.name,
          `Removed geofence for ${pendingAction.location.name} (${pendingAction.location.address})`
        );
        setLocations((prev) => prev.filter((l) => l.id !== pendingAction.location?.id));
        setSettingsSaveMsg({ type: 'success', text: `Work location "${pendingAction.location.name}" deleted successfully!` });
        setTimeout(() => setSettingsSaveMsg(null), 4000);
        setShowSecurityAuthModal(false);
        setPendingAction(null);
      } else if (pendingAction.type === 'delete_salary' && pendingAction.disbursement) {
        await deleteDoc(doc(db, 'salary_disbursements', pendingAction.disbursement.id));
        await addAuditLog(
          'Deleted Salary Disbursement',
          pendingAction.disbursement.employeeName,
          `Removed salary record for ${pendingAction.disbursement.monthYear} (${pendingAction.disbursement.transactionReference})`
        );
        setSalaryDisbursements(salaryDisbursements.filter((s) => s.id !== pendingAction.disbursement?.id));
        setShowSecurityAuthModal(false);
        setPendingAction(null);
      } else if (pendingAction.type === 'add' || pendingAction.type === 'edit') {
        const id = editingEmployee ? editingEmployee.id : `emp_${Date.now()}`;
        const payload: Partial<Employee> = {
          ...empForm,
          monthlySalary: Number(empForm.monthlySalary) || 18000,
          updatedAt: new Date().toISOString(),
        };

        if (!editingEmployee) {
          payload.createdAt = new Date().toISOString();
        }

        await setDoc(doc(db, 'employees', id), payload, { merge: true });

        await addAuditLog(
          editingEmployee ? 'Updated Employee' : 'Added Employee',
          empForm.name,
          `Employee ${empForm.employeeCode} (${empForm.designation}) - Shift: ${empForm.shift}`
        );

        setShowSecurityAuthModal(false);
        setShowAddEmpModal(false);
        setPendingAction(null);
        fetchAllData();
      }
    } catch (err) {
      alert('Operation failed. Please try again.');
    }
  };

  const toggleEmployeeStatus = async (emp: Employee) => {
    try {
      const nextStatus = emp.status === 'active' ? 'inactive' : 'active';
      await updateDoc(doc(db, 'employees', emp.id), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
      await addAuditLog(
        'Changed Employee Status',
        emp.name,
        `Status set to ${nextStatus}`
      );
      fetchAllData();
    } catch (err) {
      alert('Failed to update status.');
    }
  };

  // Location Form State
  const [locForm, setLocForm] = useState({
    name: '',
    address: '',
    latitude: 10.7905,
    longitude: 78.7047,
    radiusMeters: 150,
    isActive: true,
  });

  const openAddLocation = () => {
    setLocForm({
      name: '',
      address: '28, Subjail Road, Mailam Sandhai, Trichy, Tamil Nadu, 620008',
      latitude: 10.7905,
      longitude: 78.7047,
      radiusMeters: 300,
      isActive: true,
    });
    setEditingLocation(null);
    setShowAddLocModal(true);
  };

  const openEditLocation = (locItem: WorkLocation) => {
    setLocForm({
      name: locItem.name,
      address: locItem.address,
      latitude: locItem.latitude,
      longitude: locItem.longitude,
      radiusMeters: locItem.radiusMeters || 300,
      isActive: locItem.isActive,
    });
    setEditingLocation(locItem);
    setShowAddLocModal(true);
  };

  const handleCaptureCurrentGPSForLocation = async () => {
    try {
      const pos = await getCurrentGPSPosition();
      setLocForm((prev) => ({
        ...prev,
        latitude: Number(pos.lat.toFixed(6)),
        longitude: Number(pos.lng.toFixed(6)),
      }));
      alert(`Location captured successfully! Accuracy: ±${Math.round(pos.accuracy)}m`);
    } catch (e) {
      alert('Could not capture GPS location. Check device permissions.');
    }
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const id = editingLocation ? editingLocation.id : `loc_${Date.now()}`;
      const payload = {
        ...locForm,
        radiusMeters: Number(locForm.radiusMeters) || 300,
        createdAt: editingLocation?.createdAt || new Date().toISOString(),
      };
      await setDoc(doc(db, 'work_locations', id), payload, { merge: true });

      await addAuditLog(
        editingLocation ? 'Updated Work Location' : 'Added Work Location',
        locForm.name,
        `Coordinates: ${locForm.latitude}, ${locForm.longitude} (Radius: ${payload.radiusMeters}m)`
      );

      setShowAddLocModal(false);
      fetchAllData();
    } catch (err) {
      alert('Failed to save work location.');
    }
  };

  const handleDeleteLocation = (locItem: WorkLocation) => {
    setPendingAction({ type: 'delete_location', location: locItem });
    setSecurityPasswordInput('');
    setSecurityPasswordError('');
    setShowSecurityAuthModal(true);
  };

  const handleSyncOfficialLocations = async () => {
    if (!window.confirm('Sync and load all 20 official Sri Sakku Agencies & DMart locations (Head Office, Branch, and 18 DMarts) with 300m radius?')) {
      return;
    }
    try {
      await syncAllOfficialLocations();
      const locSnap = await getDocs(collection(db, 'work_locations'));
      const locList = locSnap.docs.map((d) => ({ id: d.id, ...d.data() } as WorkLocation));
      setLocations(locList);
      await addAuditLog(
        'Loaded 20 Official Locations',
        'Head Office, Branch & 18 DMarts',
        'Configured 300m radius for all locations'
      );
      setSettingsSaveMsg({ type: 'success', text: 'All 20 official work locations loaded with 300m radius geofences!' });
      setTimeout(() => setSettingsSaveMsg(null), 4000);
    } catch (err) {
      console.error('Error syncing locations:', err);
      alert('Failed to load locations.');
    }
  };

  // Approvals: Leave & Corrections
  const handleReviewLeave = async (leave: LeaveRequest, approved: boolean, remarks: string) => {
    try {
      const status = approved ? 'approved' : 'rejected';
      await updateDoc(doc(db, 'leave_requests', leave.id), {
        status,
        adminRemarks: remarks,
      });

      await addAuditLog(
        `Leave Request ${status.toUpperCase()}`,
        leave.employeeName,
        `${leave.leaveType} for ${leave.startDate} to ${leave.endDate}`
      );

      fetchAllData();
    } catch (e) {
      alert('Failed to update leave request.');
    }
  };

  const handleReviewCorrection = async (corr: CorrectionRequest, approved: boolean) => {
    try {
      const status = approved ? 'approved' : 'rejected';
      await updateDoc(doc(db, 'correction_requests', corr.id), {
        status,
      });

      if (approved) {
        // Auto apply correction to attendance table
        const recordId = `${corr.date}_${corr.employeeId}`;
        const existingRec = allAttendance.find((a) => a.id === recordId);
        const loc = locations[0];

        if (corr.type === 'missing_punch_in') {
          const punchTime = `${corr.date}T${corr.requestedTime}:00`;
          await setDoc(
            doc(db, 'attendance', recordId),
            {
              id: recordId,
              date: corr.date,
              employeeId: corr.employeeId,
              employeeCode: employees.find((e) => e.id === corr.employeeId)?.employeeCode || '',
              employeeName: corr.employeeName,
              userId: corr.userId,
              workLocationId: loc?.id || '',
              workLocationName: loc?.name || 'Main Office',
              punchInTime: new Date(punchTime).toISOString(),
              punchInLat: loc?.latitude || 10.7905,
              punchInLng: loc?.longitude || 78.7047,
              punchInAccuracy: 10,
              punchInDistanceMeters: 5,
              status: 'present',
              isLate: false,
              remarks: `Admin corrected: ${corr.reason}`,
            },
            { merge: true }
          );
        } else if (corr.type === 'missing_punch_out' && existingRec) {
          const punchOut = `${corr.date}T${corr.requestedTime}:00`;
          const duration = Math.max(
            60,
            Math.round(
              (new Date(punchOut).getTime() - new Date(existingRec.punchInTime).getTime()) /
                (1000 * 60)
            )
          );
          await updateDoc(doc(db, 'attendance', recordId), {
            punchOutTime: new Date(punchOut).toISOString(),
            durationMinutes: duration,
            status: 'completed',
            remarks: `Admin corrected punch out: ${corr.reason}`,
          });
        }
      }

      await addAuditLog(
        `Correction Request ${status.toUpperCase()}`,
        corr.employeeName,
        `${corr.type} on ${corr.date}`
      );

      fetchAllData();
    } catch (e) {
      alert('Failed to process correction request.');
    }
  };

  // Shift Helpers
  const formatTime12h = (time24: string) => {
    if (!time24) return '';
    const [hStr, mStr] = time24.split(':');
    let h = parseInt(hStr, 10);
    const m = mStr || '00';
    if (isNaN(h)) return time24;
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    if (h === 0) h = 12;
    return `${h < 10 ? '0' + h : h}:${m} ${ampm}`;
  };

  const getShiftDurationHours = (start24: string, end24: string) => {
    if (!start24 || !end24) return '0.0';
    const [h1, m1] = start24.split(':').map(Number);
    const [h2, m2] = end24.split(':').map(Number);
    let startMinutes = (h1 || 0) * 60 + (m1 || 0);
    let endMinutes = (h2 || 0) * 60 + (m2 || 0);
    if (endMinutes < startMinutes) {
      endMinutes += 24 * 60; // overnight
    }
    return ((endMinutes - startMinutes) / 60).toFixed(1);
  };

  const openAddShift = () => {
    setEditingShift(null);
    setShiftForm({
      name: `Shift ${shifts.length + 1}`,
      startTime: '08:00',
      endTime: '17:00',
      graceMinutes: 15,
      description: '',
    });
    setShowShiftModal(true);
  };

  const openEditShift = (shift: WorkShift) => {
    setEditingShift(shift);
    setShiftForm({
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
      graceMinutes: shift.graceMinutes || 15,
      description: shift.description || '',
    });
    setShowShiftModal(true);
  };

  const handleSaveShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shiftForm.name.trim()) {
      alert('Please enter a shift name.');
      return;
    }
    try {
      const shiftId = editingShift ? editingShift.id : `shift_${Date.now()}`;
      const shiftData: WorkShift = {
        id: shiftId,
        name: shiftForm.name.trim(),
        startTime: shiftForm.startTime,
        endTime: shiftForm.endTime,
        graceMinutes: Number(shiftForm.graceMinutes) || 15,
        description: shiftForm.description.trim(),
        isActive: true,
        updatedAt: new Date().toISOString(),
        ...(editingShift ? {} : { createdAt: new Date().toISOString() }),
      };

      await setDoc(doc(db, 'work_shifts', shiftId), shiftData, { merge: true });

      await addAuditLog(
        editingShift ? 'Updated Agency Work Shift' : 'Added Agency Work Shift',
        shiftData.name,
        `${formatTime12h(shiftData.startTime)} - ${formatTime12h(shiftData.endTime)} (Grace: ${shiftData.graceMinutes}m)`
      );

      if (editingShift) {
        setShifts(shifts.map((s) => (s.id === shiftId ? shiftData : s)));
      } else {
        setShifts([...shifts, shiftData]);
      }
      setShowShiftModal(false);
    } catch (err) {
      console.error('Error saving shift:', err);
      alert('Failed to save work shift.');
    }
  };

  const handleDeleteShift = async (shift: WorkShift) => {
    if (!window.confirm(`Are you sure you want to delete agency work shift "${shift.name}"?`)) {
      return;
    }
    try {
      await deleteDoc(doc(db, 'work_shifts', shift.id));
      setShifts(shifts.filter((s) => s.id !== shift.id));

      await addAuditLog(
        'Deleted Agency Work Shift',
        shift.name,
        'Removed work shift from agency settings'
      );
    } catch (err) {
      console.error('Error deleting shift:', err);
      alert('Failed to delete work shift.');
    }
  };

  // Quick Employee Salary Edit
  const openQuickSalaryModal = (emp: Employee) => {
    setQuickSalaryModalEmp(emp);
    setQuickSalaryInput(emp.monthlySalary || 18000);
  };

  const handleSaveQuickSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSalaryModalEmp) return;
    try {
      const newSalary = Number(quickSalaryInput) || 0;
      await updateDoc(doc(db, 'employees', quickSalaryModalEmp.id), {
        monthlySalary: newSalary,
        updatedAt: new Date().toISOString(),
      });
      await addAuditLog(
        'Updated Employee Salary',
        quickSalaryModalEmp.name,
        `Salary updated to ₹${newSalary.toLocaleString('en-IN')}/month in directory`
      );
      setEmployees((prev) =>
        prev.map((e) => (e.id === quickSalaryModalEmp.id ? { ...e, monthlySalary: newSalary } : e))
      );
      // Also update active self-calc if it is the current employee
      if (selectedPayrollEmpId === quickSalaryModalEmp.id) {
        setSelfCalcBaseSalary(newSalary);
        const daily = Math.round(newSalary / (selfCalcTotalDays || 30));
        const leaveDed = selfCalcLeaveDays * daily;
        const net = Math.max(0, newSalary - leaveDed - selfCalcLateDeduction + selfCalcBonus);
        setSelfCalcLeaveDeduction(leaveDed);
        setSelfCalcNetSalary(net);
      }
      setQuickSalaryModalEmp(null);
      setPayrollSuccessMsg(`Salary for ${quickSalaryModalEmp.name} updated to ₹${newSalary.toLocaleString('en-IN')}/month in Employee Directory!`);
      setTimeout(() => setPayrollSuccessMsg(null), 5000);
    } catch (err) {
      console.error('Error updating salary:', err);
      alert('Failed to update employee salary.');
    }
  };

  // -------------------------------------------------------------
  // SELF-CALCULATION SALARY ENGINE (CUSTOMIZABLE PER ADMIN)
  // -------------------------------------------------------------
  const initSelfCalculation = (empId: string, monthStr: string) => {
    const emp = employees.find((e) => e.id === empId);
    if (!emp) return;

    const [yrStr, moStr] = monthStr.split('-');
    const year = parseInt(yrStr, 10) || new Date().getFullYear();
    const month = parseInt(moStr, 10) || (new Date().getMonth() + 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;

    const empRecords = allAttendance.filter((r) => {
      const matchEmp = r.employeeId === emp.id || r.employeeCode === emp.employeeCode;
      const matchMonth = r.date && r.date.startsWith(monthPrefix);
      return matchEmp && matchMonth;
    });

    const presentDates = new Set<string>();
    let lateArrivalsCount = 0;
    empRecords.forEach((r) => {
      if (r.punchInTime || r.status === 'present' || r.status === 'late' || r.status === 'completed') {
        presentDates.add(r.date);
      }
      if (r.isLate || r.status === 'late') {
        lateArrivalsCount++;
      }
    });

    const presentDays = presentDates.size;
    
    // Protected Government Holidays: Attendance exempt, paid in full, zero deduction
    const monthGovHolidays = governmentHolidays.filter(
      (h) => h.date && h.date.startsWith(monthPrefix)
    );
    const govHolidayCount = monthGovHolidays.length;
    const netRequiredDays = Math.max(0, daysInMonth - govHolidayCount);

    const leaveDays = Math.max(0, netRequiredDays - presentDays);
    const baseSalary = emp.monthlySalary || 18000;
    const dailyRate = Math.round(baseSalary / daysInMonth);
    const leaveDeduction = leaveDays * dailyRate;
    const latePenaltyRate = settings.latePenaltyPerDay ?? 100;
    const latePenaltyDeduction = lateArrivalsCount * latePenaltyRate;
    const bonus = Number(payrollBonus) || 0;
    const netSalary = Math.max(0, baseSalary - leaveDeduction - latePenaltyDeduction + bonus);
    const monthName = new Date(year, month - 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });

    const leaveDesc = leaveDays > 0 ? `${leaveDays} days personal/sick leave` : 'No leave taken (Full Month)';
    let autoExplanation = `${monthName} Salary for ${emp.name}: Base Salary: ₹${baseSalary.toLocaleString('en-IN')}. Total month calendar days: ${daysInMonth}.`;
    if (govHolidayCount > 0) {
      autoExplanation += ` Govt Holidays: ${govHolidayCount} days (${monthGovHolidays.map((h) => h.name).join(', ')}) - 100% Paid & Attendance Exempt.`;
    }
    autoExplanation += ` Duty days present: ${presentDays} of ${netRequiredDays} required. Leave taken: ${leaveDays} days (${leaveDesc}) - Leave salary deducted: ₹${leaveDeduction.toLocaleString('en-IN')}.${lateArrivalsCount > 0 ? ` Late check-in penalty: ₹${latePenaltyDeduction.toLocaleString('en-IN')} (${lateArrivalsCount} late arrivals).` : ''}${bonus > 0 ? ` Incentive/Bonus: +₹${bonus.toLocaleString('en-IN')}.` : ''} Net credited: ₹${netSalary.toLocaleString('en-IN')}.`;

    setSelfCalcBaseSalary(baseSalary);
    setSelfCalcTotalDays(daysInMonth);
    setSelfCalcPresentDays(presentDays);
    setSelfCalcLeaveDays(leaveDays);
    setSelfCalcLeaveDescription(leaveDesc);
    setSelfCalcLeaveDeduction(leaveDeduction);
    setSelfCalcLateCount(lateArrivalsCount);
    setSelfCalcLateDeduction(latePenaltyDeduction);
    setSelfCalcBonus(bonus);
    setSelfCalcNetSalary(netSalary);
    setSelfCalcExplanation(autoExplanation);
  };

  // Re-calculate suggested deduction and net salary based on self-calc inputs
  const recalculateSelfSalary = (
    base: number,
    totalDays: number,
    leaveDays: number,
    leaveDesc: string,
    lateDed: number,
    bonus: number
  ) => {
    const daily = totalDays > 0 ? Math.round(base / totalDays) : 0;
    const leaveDed = leaveDays * daily;
    const net = Math.max(0, base - leaveDed - lateDed + bonus);
    setSelfCalcLeaveDeduction(leaveDed);
    setSelfCalcNetSalary(net);

    const [yrStr, moStr] = payrollMonth.split('-');
    const year = parseInt(yrStr, 10) || new Date().getFullYear();
    const month = parseInt(moStr, 10) || (new Date().getMonth() + 1);
    const monthName = new Date(year, month - 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    const emp = employees.find((e) => e.id === selectedPayrollEmpId);

    const updatedExplanation = `${monthName} Salary for ${emp?.name || 'Employee'}: Base Salary: ₹${base.toLocaleString('en-IN')}. Total days: ${totalDays}. Days present: ${selfCalcPresentDays}. Leave: ${leaveDays} days (${leaveDesc || 'Leave taken'}) - Deduction: -₹${leaveDed.toLocaleString('en-IN')}.${lateDed > 0 ? ` Late penalty: -₹${lateDed.toLocaleString('en-IN')}.` : ''}${bonus > 0 ? ` Bonus: +₹${bonus.toLocaleString('en-IN')}.` : ''} Net credited: ₹${net.toLocaleString('en-IN')}.`;
    setSelfCalcExplanation(updatedExplanation);
  };

  useEffect(() => {
    if (selectedPayrollEmpId && employees.length > 0) {
      initSelfCalculation(selectedPayrollEmpId, payrollMonth);
    }
  }, [selectedPayrollEmpId, payrollMonth, employees.length]);

  // Upload Payment Receipt (PDF)
  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setPdfErrorMsg('File exceeds 15MB limit. Please upload a compressed PDF or image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedPdfData(reader.result as string);
      setUploadedPdfName(file.name);
      setPdfErrorMsg(null);
    };
    reader.onerror = () => {
      setPdfErrorMsg('Failed to process uploaded file.');
    };
    reader.readAsDataURL(file);
  };

  // Submit Salary Disbursement with PDF receipt and self-calculated figures
  const handleDisburseSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((e) => e.id === selectedPayrollEmpId);
    if (!emp) {
      alert('Please select an employee.');
      return;
    }
    if (!uploadedPdfData) {
      alert('Please upload the payment receipt PDF before disbursing salary.');
      return;
    }

    const [yrStr, moStr] = payrollMonth.split('-');
    const year = parseInt(yrStr, 10) || new Date().getFullYear();
    const month = parseInt(moStr, 10) || (new Date().getMonth() + 1);
    const monthName = new Date(year, month - 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });

    setIsDisbursing(true);
    try {
      const disbursementId = `sal_${emp.id}_${payrollMonth.replace('-', '_')}_${Date.now()}`;
      const record: SalaryDisbursement = {
        id: disbursementId,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        employeeName: emp.name,
        userId: emp.userId || '',
        monthYear: monthName,
        baseSalary: Number(selfCalcBaseSalary) || 0,
        totalWorkingDays: Number(selfCalcTotalDays) || 30,
        presentDays: Number(selfCalcPresentDays) || 0,
        leaveDays: Number(selfCalcLeaveDays) || 0,
        leaveDescription: selfCalcLeaveDescription.trim() || 'No leave taken',
        governmentHolidaysCount: governmentHolidays.filter(h => h.date && h.date.startsWith(payrollMonth)).length,
        governmentHolidaysList: governmentHolidays.filter(h => h.date && h.date.startsWith(payrollMonth)).map(h => h.name),
        paidLeaveAllowance: 0,
        unpaidLeaveDays: Number(selfCalcLeaveDays) || 0,
        dailyRate: selfCalcTotalDays > 0 ? Math.round(selfCalcBaseSalary / selfCalcTotalDays) : 0,
        leaveDeduction: Number(selfCalcLeaveDeduction) || 0,
        lateArrivalsCount: Number(selfCalcLateCount) || 0,
        latePenaltyDeduction: Number(selfCalcLateDeduction) || 0,
        bonusOrIncentive: Number(selfCalcBonus) || 0,
        netSalary: Number(selfCalcNetSalary) || 0,
        paymentDate: new Date().toISOString().split('T')[0],
        paymentMode: 'Direct Credit',
        transactionReference: 'RECEIPT-ATTACHED',
        receiptPdfUrl: uploadedPdfData,
        receiptFileName: uploadedPdfName || `Salary_Receipt_${emp.employeeCode}_${payrollMonth}.pdf`,
        calculationExplanation: selfCalcExplanation.trim(),
        adminNotes: '',
        status: 'credited',
        disbursedBy: user?.email || 'sakthisakku@gmail.com',
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'salary_disbursements', disbursementId), record);
      setSalaryDisbursements([record, ...salaryDisbursements]);

      await addAuditLog(
        'Disbursed Employee Salary',
        `${emp.name} (${emp.employeeCode})`,
        `${monthName} Net: ₹${record.netSalary.toLocaleString('en-IN')}. Leave: ${record.leaveDescription}. Receipt: ${uploadedPdfName}`
      );

      setPayrollSuccessMsg(
        `Payment receipt and salary breakdown credited successfully to ${emp.name} for ${monthName}!`
      );
      setUploadedPdfData(null);
      setUploadedPdfName('');

      setTimeout(() => setPayrollSuccessMsg(null), 6000);
    } catch (err) {
      console.error('Error disbursing salary:', err);
      alert('Failed to save salary disbursement. Please try again.');
    } finally {
      setIsDisbursing(false);
    }
  };

  const downloadReceiptFile = (dataUrl?: string, fileName?: string) => {
    if (!dataUrl) {
      alert('No receipt document attached.');
      return;
    }
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName || 'Salary_Payment_Receipt.pdf';
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // -------------------------------------------------------------
  // SETTINGS PAGE PERSISTENCE HANDLERS
  // -------------------------------------------------------------
  const handleSaveAgencyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const docRef = doc(db, 'system_settings', 'general');
      const updated = {
        ...settings,
        ...agencySettingsForm,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(docRef, updated, { merge: true });
      setSettings(updated);
      setIsEditingAgencyProfile(false);
      await addAuditLog('Updated Agency Profile', 'Agency Settings', `Updated by ${user?.email}`);
      setSettingsSaveMsg({ type: 'success', text: 'Agency Business & Tax Profile saved successfully!' });
      setTimeout(() => setSettingsSaveMsg(null), 4000);
    } catch (err) {
      console.error('Error saving agency profile:', err);
      setSettingsSaveMsg({ type: 'error', text: 'Failed to save agency profile.' });
    }
  };

  const handleSavePayrollPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const docRef = doc(db, 'system_settings', 'general');
      const updated = {
        ...settings,
        ...agencySettingsForm,
        standardMonthlyDays: Number(agencySettingsForm.standardMonthlyDays) || 30,
        monthlyPaidLeaveQuota: Number(agencySettingsForm.monthlyPaidLeaveQuota) ?? 1,
        latePenaltyPerDay: Number(agencySettingsForm.latePenaltyPerDay) || 100,
        defaultMonthlySalary: Number(agencySettingsForm.defaultMonthlySalary) || 18000,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(docRef, updated, { merge: true });
      setSettings(updated);
      setIsEditingPayrollRules(false);
      await addAuditLog(
        'Updated Payroll Rules',
        'Agency Settings',
        `Standard days: ${updated.standardMonthlyDays}, Paid leaves: ${updated.monthlyPaidLeaveQuota}, Late penalty: ₹${updated.latePenaltyPerDay}`
      );
      setSettingsSaveMsg({ type: 'success', text: 'Payroll Calculation & Leave Deduction rules updated successfully!' });
      setTimeout(() => setSettingsSaveMsg(null), 4000);
    } catch (err) {
      console.error('Error saving payroll policy:', err);
      setSettingsSaveMsg({ type: 'error', text: 'Failed to update payroll rules.' });
    }
  };

  const handleSaveGovernmentHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayForm.name.trim() || !holidayForm.date) {
      alert('Please enter a holiday date and name.');
      return;
    }
    try {
      const holidayId = `gov_hol_${Date.now()}`;
      const newHol: GovernmentHoliday = {
        id: holidayId,
        date: holidayForm.date,
        name: holidayForm.name.trim(),
        description: holidayForm.description.trim(),
        isPaid: true,
        createdAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'government_holidays', holidayId), newHol);
      setGovernmentHolidays((prev) => [...prev, newHol]);
      await addAuditLog('Added Government Holiday', newHol.name, `${newHol.date} (100% Paid, Zero Deduction)`);
      setShowAddHolidayModal(false);
      setSettingsSaveMsg({ type: 'success', text: `Government holiday "${newHol.name}" added successfully!` });
      setTimeout(() => setSettingsSaveMsg(null), 4000);
    } catch (err) {
      console.error('Error saving government holiday:', err);
      alert('Failed to save government holiday.');
    }
  };

  const handleDeleteGovernmentHoliday = async (hol: GovernmentHoliday) => {
    if (!window.confirm(`Delete government holiday "${hol.name}" on ${hol.date}?`)) return;
    try {
      await deleteDoc(doc(db, 'government_holidays', hol.id));
      setGovernmentHolidays((prev) => prev.filter((h) => h.id !== hol.id));
      await addAuditLog('Deleted Government Holiday', hol.name, `Removed ${hol.date}`);
      setSettingsSaveMsg({ type: 'success', text: `Holiday "${hol.name}" deleted.` });
      setTimeout(() => setSettingsSaveMsg(null), 4000);
    } catch (err) {
      alert('Failed to delete holiday.');
    }
  };

  const handleSaveGeofencePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const docRef = doc(db, 'system_settings', 'general');
      const updated = {
        ...settings,
        ...agencySettingsForm,
        geofenceRadiusDefault: Number(agencySettingsForm.geofenceRadiusDefault) || 250,
        graceMinutes: Number(agencySettingsForm.graceMinutes) || 15,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(docRef, updated, { merge: true });
      setSettings(updated);
      setIsEditingGeofence(false);
      await addAuditLog(
        'Updated Geofence & Check-in Rules',
        'Agency Settings',
        `Radius: ${updated.geofenceRadiusDefault}m, Grace: ${updated.graceMinutes}m`
      );
      setSettingsSaveMsg({ type: 'success', text: 'Geofence & Shift check-in rules saved successfully!' });
      setTimeout(() => setSettingsSaveMsg(null), 4000);
    } catch (err) {
      console.error('Error saving geofence policy:', err);
      setSettingsSaveMsg({ type: 'error', text: 'Failed to update geofence rules.' });
    }
  };

  const handleSaveMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const docRef = doc(db, 'system_settings', 'general');
      const updated = {
        ...settings,
        masterPassword: agencySettingsForm.masterPassword || 'Sakku@1996',
        updatedAt: new Date().toISOString(),
      };
      await setDoc(docRef, updated, { merge: true });
      setSettings(updated);
      setIsEditingSecurity(false);
      await addAuditLog('Updated Master Security Password', 'Security Settings', 'Admin master password updated');
      setSettingsSaveMsg({ type: 'success', text: 'Security Action Password updated successfully!' });
      setTimeout(() => setSettingsSaveMsg(null), 4000);
    } catch (err) {
      console.error('Error saving master password:', err);
      setSettingsSaveMsg({ type: 'error', text: 'Failed to update master password.' });
    }
  };

  // Helper to calculate total calendar days between two dates inclusive
  const calcTotalPeriodDays = (fromStr: string, toStr: string) => {
    if (!fromStr || !toStr) return 1;
    const fromD = new Date(fromStr + 'T00:00:00');
    const toD = new Date(toStr + 'T00:00:00');
    const diffTime = toD.getTime() - fromD.getTime();
    const diffDays = Math.round(diffTime / (1000 * 3600 * 24)) + 1;
    return Math.max(1, isNaN(diffDays) ? 1 : diffDays);
  };

  const totalPeriodDays = calcTotalPeriodDays(reportDateFrom, reportDateTo);

  // Per-Employee Attendance Metrics calculation for the selected date range
  const employeeAttendanceMetrics = employees
    .filter((emp) => reportEmpFilter === 'all' || emp.id === reportEmpFilter)
    .map((emp) => {
      const empRecords = allAttendance.filter((r) => {
        const matchEmp = r.employeeId === emp.id || r.employeeCode === emp.employeeCode;
        const inRange = r.date >= reportDateFrom && r.date <= reportDateTo;
        return matchEmp && inRange;
      });

      const presentDates = new Set<string>();
      let lateCount = 0;
      let totalDutyMinutes = 0;

      empRecords.forEach((r) => {
        if (r.punchInTime || r.status === 'present' || r.status === 'late' || r.status === 'completed') {
          presentDates.add(r.date);
        }
        if (r.isLate || r.status === 'late') {
          lateCount++;
        }
        totalDutyMinutes += r.durationMinutes || 0;
      });

      const daysPresent = presentDates.size;
      const daysAbsent = Math.max(0, totalPeriodDays - daysPresent);
      const attendancePercentage =
        totalPeriodDays > 0 ? Math.round((daysPresent / totalPeriodDays) * 100) : 0;
      const totalDutyHours = (totalDutyMinutes / 60).toFixed(1);

      return {
        employee: emp,
        totalPeriodDays,
        daysPresent,
        daysAbsent,
        lateCount,
        attendancePercentage,
        totalDutyHours,
        recordCount: empRecords.length,
      };
    });

  // Excel / CSV Export Generator with Clear Per-Employee Summary & Logs
  const exportAttendanceCSV = () => {
    const totalDays = calcTotalPeriodDays(reportDateFrom, reportDateTo);
    const targetEmployees = reportEmpFilter === 'all'
      ? employees
      : employees.filter((e) => e.id === reportEmpFilter);

    // Section 1: Per-Employee Attendance Summary Rows
    const summaryHeaders = [
      'Employee Code',
      'Employee Name',
      'Designation',
      'Department',
      'Assigned Shift',
      'Total Period Days',
      'Days Present',
      'Days Absent',
      'Late Arrivals',
      'Attendance %',
      'Total Hours Worked',
      'Status',
    ];

    const summaryRows = targetEmployees.map((emp) => {
      const empRecords = allAttendance.filter((r) => {
        const matchEmp = r.employeeId === emp.id || r.employeeCode === emp.employeeCode;
        const inRange = r.date >= reportDateFrom && r.date <= reportDateTo;
        return matchEmp && inRange;
      });

      const presentDates = new Set<string>();
      let lateCount = 0;
      let totalDutyMinutes = 0;

      empRecords.forEach((r) => {
        if (r.punchInTime || r.status === 'present' || r.status === 'late' || r.status === 'completed') {
          presentDates.add(r.date);
        }
        if (r.isLate || r.status === 'late') {
          lateCount++;
        }
        totalDutyMinutes += r.durationMinutes || 0;
      });

      const daysPresent = presentDates.size;
      const daysAbsent = Math.max(0, totalDays - daysPresent);
      const attRate = totalDays > 0 ? Math.round((daysPresent / totalDays) * 100) : 0;
      const hoursStr = (totalDutyMinutes / 60).toFixed(1);

      return [
        `"${emp.employeeCode}"`,
        `"${emp.name}"`,
        `"${emp.designation}"`,
        `"${emp.department}"`,
        `"${emp.shift || 'Shift 1'}"`,
        totalDays,
        daysPresent,
        daysAbsent,
        lateCount,
        `"${attRate}%"`,
        hoursStr,
        `"${emp.status}"`,
      ].join(',');
    });

    // Section 2: Detailed Daily Attendance Logs
    const detailHeaders = [
      'Date',
      'Employee Code',
      'Employee Name',
      'Punch In Time',
      'Punch Out Time',
      'Duty Hours',
      'Status',
      'Work Location',
      'Late Arrival',
      'Distance (m)',
      'Remarks',
    ];

    const filteredRecords = allAttendance.filter((r) => {
      const inDateRange = r.date >= reportDateFrom && r.date <= reportDateTo;
      const inEmp = reportEmpFilter === 'all' || r.employeeId === reportEmpFilter;
      return inDateRange && inEmp;
    });

    const detailRows = filteredRecords.map((r) => [
      r.date,
      `"${r.employeeCode}"`,
      `"${r.employeeName}"`,
      r.punchInTime ? new Date(r.punchInTime).toLocaleTimeString('en-IN') : '--',
      r.punchOutTime ? new Date(r.punchOutTime).toLocaleTimeString('en-IN') : 'On Duty',
      r.durationMinutes ? (r.durationMinutes / 60).toFixed(1) : '0',
      r.status,
      `"${r.workLocationName || ''}"`,
      r.isLate ? 'YES' : 'NO',
      r.punchInDistanceMeters || 0,
      `"${r.remarks || ''}"`,
    ].join(','));

    const fileLines = [
      'SRI SAKKU AGENCIES - ATTENDANCE REPORT & WORKFORCE SUMMARY',
      'Sakthi Masala Agency • Trichy – 620008, Tamil Nadu • Contact: +91 9843064255',
      `"Selected Date Period: ${reportDateFrom} to ${reportDateTo}"`,
      `"TOTAL NUMBER OF DAYS IN SELECTED PERIOD: ${totalDays} DAYS"`,
      `"Total Employees Evaluated: ${targetEmployees.length} Staff"`,
      `"Report Downloaded On: ${new Date().toLocaleString('en-IN')}"`,
      '',
      '--- SECTION 1: EMPLOYEE ATTENDANCE SUMMARY (FOR EACH AND EVERY EMPLOYEE) ---',
      summaryHeaders.join(','),
      ...summaryRows,
      '',
      '--- SECTION 2: DETAILED DAILY ATTENDANCE PUNCH LOGS ---',
      detailHeaders.join(','),
      ...detailRows,
    ];

    // UTF-8 BOM ensures Excel displays Tamil/Indian English numbers and text correctly
    const csvContent = '\uFEFF' + fileLines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `Sri_Sakku_Agencies_Attendance_Report_${reportDateFrom}_to_${reportDateTo}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Dedicated Summary-Only CSV Export for payroll submission
  const exportSummaryOnlyCSV = () => {
    const totalDays = calcTotalPeriodDays(reportDateFrom, reportDateTo);
    const targetEmployees = reportEmpFilter === 'all'
      ? employees
      : employees.filter((e) => e.id === reportEmpFilter);

    const headers = [
      'Employee Code',
      'Employee Name',
      'Designation',
      'Department',
      'Assigned Shift',
      'Total Period Days',
      'Days Present',
      'Days Absent',
      'Late Arrivals',
      'Attendance %',
      'Total Hours Worked',
    ];

    const rows = targetEmployees.map((emp) => {
      const empRecords = allAttendance.filter((r) => {
        const matchEmp = r.employeeId === emp.id || r.employeeCode === emp.employeeCode;
        const inRange = r.date >= reportDateFrom && r.date <= reportDateTo;
        return matchEmp && inRange;
      });

      const presentDates = new Set<string>();
      let lateCount = 0;
      let totalDutyMinutes = 0;

      empRecords.forEach((r) => {
        if (r.punchInTime || r.status === 'present' || r.status === 'late' || r.status === 'completed') {
          presentDates.add(r.date);
        }
        if (r.isLate || r.status === 'late') {
          lateCount++;
        }
        totalDutyMinutes += r.durationMinutes || 0;
      });

      const daysPresent = presentDates.size;
      const daysAbsent = Math.max(0, totalDays - daysPresent);
      const attRate = totalDays > 0 ? Math.round((daysPresent / totalDays) * 100) : 0;
      const hoursStr = (totalDutyMinutes / 60).toFixed(1);

      return [
        `"${emp.employeeCode}"`,
        `"${emp.name}"`,
        `"${emp.designation}"`,
        `"${emp.department}"`,
        `"${emp.shift || 'Shift 1'}"`,
        totalDays,
        daysPresent,
        daysAbsent,
        lateCount,
        `"${attRate}%"`,
        hoursStr,
      ].join(',');
    });

    const fileLines = [
      'SRI SAKKU AGENCIES - EMPLOYEE ATTENDANCE SUMMARY',
      `"Date Period: ${reportDateFrom} to ${reportDateTo}"`,
      `"TOTAL NUMBER OF DAYS: ${totalDays} DAYS"`,
      '',
      headers.join(','),
      ...rows,
    ];

    const csvContent = '\uFEFF' + fileLines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `Sri_Sakku_Agencies_Employee_Summary_${reportDateFrom}_to_${reportDateTo}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5">
      {/* 1. Header Overview & KPI Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {/* Total Active Staff */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold">Active Staff</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900">{activeEmployees.length}</p>
          <span className="text-[11px] text-slate-400">Total registered</span>
        </div>

        {/* Present Today */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-emerald-600 mb-1">
            <span className="text-xs font-semibold">Present Today</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700">{presentCount}</p>
          <span className="text-[11px] text-emerald-600 font-medium">
            {activeEmployees.length > 0
              ? `${Math.round((presentCount / activeEmployees.length) * 100)}% attendance`
              : '0%'}
          </span>
        </div>

        {/* Currently On Duty */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-blue-600 mb-1">
            <span className="text-xs font-semibold">On Duty Now</span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-blue-700">{onDutyCount}</p>
          <span className="text-[11px] text-blue-600 font-medium">Active in field / office</span>
        </div>

        {/* Absent Today */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-rose-600 mb-1">
            <span className="text-xs font-semibold">Absent Today</span>
            <AlertCircle className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-rose-700">{absentCount}</p>
          <span className="text-[11px] text-rose-500">Not punched in</span>
        </div>

        {/* Late Arrivals */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-amber-600 mb-1">
            <span className="text-xs font-semibold">Late Arrivals</span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-amber-700">{lateCount}</p>
          <span className="text-[11px] text-amber-600 font-medium">After 09:15 AM</span>
        </div>
      </div>

      {/* 2. Admin Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-2xl overflow-x-auto text-xs font-semibold">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl transition shrink-0 ${
            activeTab === 'overview'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Live Attendance</span>
        </button>

        <button
          onClick={() => setActiveTab('employees')}
          className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl transition shrink-0 ${
            activeTab === 'employees'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Employee Directory</span>
        </button>

        <button
          onClick={() => setActiveTab('locations')}
          className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl transition shrink-0 ${
            activeTab === 'locations'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <MapPin className="w-4 h-4" />
          <span>Work Locations & GPS</span>
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl transition shrink-0 ${
            activeTab === 'reports'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Reports & CSV</span>
        </button>

        <button
          onClick={() => setActiveTab('payroll')}
          className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl transition shrink-0 ${
            activeTab === 'payroll'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Salary & Receipts</span>
        </button>

        <button
          onClick={() => setActiveTab('approvals')}
          className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl transition shrink-0 ${
            activeTab === 'approvals'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>
            Approvals
            {(leaveRequests.filter((l) => l.status === 'pending').length > 0 ||
              correctionRequests.filter((c) => c.status === 'pending').length > 0) && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px]">
                {leaveRequests.filter((l) => l.status === 'pending').length +
                  correctionRequests.filter((c) => c.status === 'pending').length}
              </span>
            )}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl transition shrink-0 ${
            activeTab === 'settings'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Agency Settings</span>
        </button>
      </div>

      {/* TAB 1: LIVE ATTENDANCE OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Today's Attendance Roster ({todayStr})
              </h3>
              <p className="text-xs text-slate-500">Real-time GPS punch status for Sri Sakku Agencies</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchAllData}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Roster Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-100 text-[11px] font-semibold">
                  <th className="py-2.5 pr-3">Employee</th>
                  <th className="py-2.5 px-3">Designation</th>
                  <th className="py-2.5 px-3">Punch In</th>
                  <th className="py-2.5 px-3">Punch Out</th>
                  <th className="py-2.5 px-3">Duty Time</th>
                  <th className="py-2.5 px-3">GPS Distance</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {activeEmployees.map((emp) => {
                  const record = todayAttendance.find((a) => a.employeeId === emp.id);
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center font-bold text-xs shrink-0">
                            {emp.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{emp.name}</p>
                            <p className="text-[11px] text-slate-400">{emp.employeeCode}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-slate-600">
                        <p>{emp.designation}</p>
                        <p className="text-[11px] text-slate-400">{emp.department}</p>
                      </td>

                      <td className="py-3 px-3">
                        {record?.punchInTime ? (
                          <div>
                            <span className="font-bold text-slate-800">
                              {new Date(record.punchInTime).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {record.isLate && (
                              <span className="block text-[10px] text-amber-600 font-semibold">
                                Late Arrival
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-300">--</span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        {record?.punchOutTime ? (
                          <span className="font-bold text-slate-800">
                            {new Date(record.punchOutTime).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        ) : record?.punchInTime ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
                            On Duty
                          </span>
                        ) : (
                          <span className="text-slate-300">--</span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-slate-800 font-semibold">
                        {record?.durationMinutes
                          ? `${Math.floor(record.durationMinutes / 60)}h ${
                              record.durationMinutes % 60
                            }m`
                          : record?.punchInTime
                          ? 'In Progress'
                          : '--'}
                      </td>

                      <td className="py-3 px-3 text-slate-500">
                        {record ? (
                          <span title={`Accuracy: ±${record.punchInAccuracy}m`}>
                            {formatDistance(record.punchInDistanceMeters || 0)} from geofence
                          </span>
                        ) : (
                          '--'
                        )}
                      </td>

                      <td className="py-3 px-3">
                        {record ? (
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              record.status === 'present'
                                ? 'bg-emerald-50 text-emerald-700'
                                : record.status === 'late'
                                ? 'bg-amber-50 text-amber-700'
                                : record.status === 'completed'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {record.status}
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-50 text-rose-700">
                            Absent
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: EMPLOYEE MANAGEMENT */}
      {activeTab === 'employees' && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Employee Biodata Directory</h3>
              <p className="text-xs text-slate-500">Manage all 20–30 agency staff with assigned workplaces</p>
            </div>
            <button
              onClick={openAddEmployee}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs shadow-sm transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Add Employee</span>
            </button>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-2.5 text-xs">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name, ID code, phone or designation..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-rose-600"
              />
            </div>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 focus:outline-rose-600 bg-white"
            >
              <option value="all">All Departments</option>
              <option value="Sales & Distribution">Sales & Distribution</option>
              <option value="Logistics">Logistics</option>
              <option value="Warehouse">Warehouse</option>
              <option value="Accounts">Accounts</option>
            </select>
          </div>

          {/* Employee List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
            {filteredEmployees.map((emp) => {
              const loc = locations.find((l) => l.id === emp.assignedLocationId);
              return (
                <div
                  key={emp.id}
                  className="p-4 rounded-2xl border border-slate-200/90 bg-white hover:border-slate-300 transition shadow-xs flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center font-bold text-sm shrink-0 border border-rose-100">
                        {emp.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="font-bold text-slate-900 text-sm truncate">{emp.name}</h4>
                          <span className="px-2 py-0.2 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {emp.employeeCode}
                          </span>
                          <span className="px-2 py-0.2 rounded-md bg-rose-50 text-rose-700 text-[10px] font-bold border border-rose-200">
                            {emp.shift || 'Shift 1 (06:00 AM - 04:00 PM)'}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-rose-700 mt-0.5">{emp.designation}</p>
                        <p className="text-[11px] text-slate-500">{emp.department}</p>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        emp.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {emp.status}
                    </span>
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-slate-100 text-xs space-y-1.5 text-slate-600">
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{emp.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{emp.phone}</span>
                    </div>
                    {emp.emergencyContact && (
                      <div className="text-[11px] text-slate-500">
                        <span className="font-medium text-slate-700">Emergency:</span> {emp.emergencyContact}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{loc?.name || 'Main Office, Trichy'}</span>
                    </div>

                    {/* Individual Employee Monthly Salary Badge & Quick Edit */}
                    <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                        <CreditCard className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Salary: ₹{(emp.monthlySalary || 18000).toLocaleString('en-IN')} / mo</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openQuickSalaryModal(emp)}
                        className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 underline cursor-pointer"
                        title="Set individual salary for this employee"
                      >
                        Set Salary
                      </button>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                    <button
                      onClick={() => toggleEmployeeStatus(emp)}
                      className={`font-semibold text-[11px] ${
                        emp.status === 'active'
                          ? 'text-amber-700 hover:text-amber-800'
                          : 'text-emerald-600 hover:text-emerald-700'
                      }`}
                    >
                      {emp.status === 'active' ? 'Deactivate' : 'Activate Staff'}
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEditEmployee(emp)}
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-semibold"
                        title="Edit Employee"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => handleDeleteEmployeeClick(emp)}
                        className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-semibold p-1 rounded-lg hover:bg-rose-50 transition"
                        title="Delete Employee (Admin Auth Required)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: WORK LOCATIONS & GEOFENCES */}
      {activeTab === 'locations' && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-base">Work Locations & Geofence Setup</h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                  {locations.length} Locations
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Head Office, Branch, and DMart store geofences. Standard radius is 300m for all locations.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSyncOfficialLocations}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs shadow-xs transition active:scale-95"
                title="Sync and load all 20 official DMart and Office locations with 300m radius"
              >
                <RefreshCw className="w-3.5 h-3.5 text-rose-400" />
                <span>Load 20 Official Locations (300m)</span>
              </button>
              <button
                type="button"
                onClick={openAddLocation}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs shadow-sm transition active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Add Location</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {locations.map((locItem) => (
              <div
                key={locItem.id}
                className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 transition shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                        <Building className="w-4 h-4" />
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm truncate">{locItem.name}</h4>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 shrink-0">
                      Active
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 mt-2 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{locItem.address}</span>
                  </p>

                  <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Coordinates</span>
                      <span className="font-mono font-medium text-slate-800 text-[11px] truncate block">
                        {formatCoordinates(locItem.latitude, locItem.longitude)}
                      </span>
                      <a
                        href={`https://www.google.com/maps?q=${locItem.latitude},${locItem.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-800 font-semibold mt-1"
                        title="Open GPS coordinates on Google Maps"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Check on Google Maps</span>
                      </a>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Geofence Radius</span>
                      <span className="font-bold text-rose-700">{locItem.radiusMeters || 300} meters</span>
                      <span className="text-[10px] text-slate-400 block mt-1">Standard 300m GPS Buffer</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handleDeleteLocation(locItem)}
                    className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 px-2 py-1.5 rounded-lg font-semibold text-xs transition"
                    title={`Delete ${locItem.name} geofence`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditLocation(locItem)}
                    className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg font-semibold text-xs transition"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Configure Location & Radius</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: REPORTS & CSV EXPORT */}
      {activeTab === 'reports' && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Attendance Reports & Exports</h3>
              <p className="text-xs text-slate-500">
                Past 1 month attendance summary and daily punch logs • Older records automatically deleted in FIFO order.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportAttendanceCSV}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition active:scale-95"
                title="Download complete report containing both per-employee summary and individual daily logs"
              >
                <Download className="w-4 h-4" />
                <span>Export Full Excel / CSV Report</span>
              </button>
              <button
                type="button"
                onClick={exportSummaryOnlyCSV}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs shadow-xs transition active:scale-95"
                title="Download per-employee summary matrix for payroll and records"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Summary Only CSV</span>
              </button>
            </div>
          </div>

          {/* Filter Controls & Date Range Picker */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700">From Date</label>
                <span className="text-[10px] text-slate-400">Past 30d</span>
              </div>
              <input
                type="date"
                min={new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0]}
                max={todayStr}
                value={reportDateFrom}
                onChange={(e) => setReportDateFrom(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700">To Date</label>
                <span className="text-[10px] text-slate-400">Up to Today</span>
              </div>
              <input
                type="date"
                min={new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0]}
                max={todayStr}
                value={reportDateTo}
                onChange={(e) => setReportDateTo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Filter Employee</label>
              <select
                value={reportEmpFilter}
                onChange={(e) => setReportEmpFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="all">All Employees ({employees.length})</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.employeeCode})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Prominent Period Summary KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-100">
              <span className="text-slate-500 block text-[11px]">Selected Period</span>
              <span className="font-bold text-slate-800 truncate block mt-0.5">
                {reportDateFrom} to {reportDateTo}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-indigo-50/80 border border-indigo-200">
              <span className="text-indigo-600 block text-[11px] font-semibold">Total Number of Days</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-xl font-extrabold text-indigo-900">{totalPeriodDays}</span>
                <span className="text-xs font-bold text-indigo-700">Days</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200">
              <span className="text-emerald-700 block text-[11px] font-semibold">Staff Evaluated</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-xl font-extrabold text-emerald-900">{employeeAttendanceMetrics.length}</span>
                <span className="text-xs font-bold text-emerald-700">Employees</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">
              <span className="text-slate-600 block text-[11px] font-semibold">Agency Avg Attendance</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-xl font-extrabold text-slate-900">
                  {Math.round(
                    employeeAttendanceMetrics.reduce((acc, m) => acc + m.attendancePercentage, 0) /
                      Math.max(1, employeeAttendanceMetrics.length)
                  )}
                  %
                </span>
                <span className="text-xs text-slate-500 font-medium">rate</span>
              </div>
            </div>
          </div>

          {/* Sub-View Switcher */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <button
              type="button"
              onClick={() => setReportViewMode('summary')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                reportViewMode === 'summary'
                  ? 'bg-rose-700 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Employee Attendance Summary ({employeeAttendanceMetrics.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setReportViewMode('logs')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                reportViewMode === 'logs'
                  ? 'bg-rose-700 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Detailed Daily Punch Logs</span>
            </button>
          </div>

          {/* VIEW 1: PER-EMPLOYEE SUMMARY TABLE */}
          {reportViewMode === 'summary' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <p>
                  Showing <strong>{employeeAttendanceMetrics.length}</strong> employees for{' '}
                  <span className="font-bold text-slate-800">{totalPeriodDays} calendar days</span> ({reportDateFrom} to {reportDateTo})
                </p>
                <span className="text-[11px] text-slate-400">Exportable to Excel / CSV</span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] font-semibold">
                    <tr>
                      <th className="py-3 px-3">Employee</th>
                      <th className="py-3 px-3">Assigned Shift</th>
                      <th className="py-3 px-3 text-center">Calendar Days</th>
                      <th className="py-3 px-3 text-center">Days Present</th>
                      <th className="py-3 px-3 text-center">Days Absent</th>
                      <th className="py-3 px-3 text-center">Late Days</th>
                      <th className="py-3 px-3 text-center">Duty Hours</th>
                      <th className="py-3 px-3 text-center">Attendance %</th>
                      <th className="py-3 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium bg-white">
                    {employeeAttendanceMetrics.map((m) => (
                      <tr key={m.employee.id} className="hover:bg-slate-50/80 transition">
                        {/* Employee details */}
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-900 block">{m.employee.name}</span>
                          <span className="text-[11px] text-slate-500 block">
                            {m.employee.employeeCode} • {m.employee.designation}
                          </span>
                        </td>

                        {/* Shift */}
                        <td className="py-3 px-3">
                          <span className="text-[11px] font-medium text-slate-700 block truncate max-w-[150px]">
                            {m.employee.shift || 'Shift 1'}
                          </span>
                        </td>

                        {/* Total Period Days */}
                        <td className="py-3 px-3 text-center font-bold text-slate-800">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-800">
                            {m.totalPeriodDays}d
                          </span>
                        </td>

                        {/* Days Present */}
                        <td className="py-3 px-3 text-center font-bold text-emerald-700">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 font-extrabold text-emerald-700">
                            {m.daysPresent} Days
                          </span>
                        </td>

                        {/* Days Absent (Excludes Govt Holidays) */}
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md font-bold ${
                              m.daysAbsent > 0
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-slate-50 text-slate-400'
                            }`}
                          >
                            {m.daysAbsent} Days
                          </span>
                        </td>

                        {/* Late arrivals */}
                        <td className="py-3 px-3 text-center">
                          {m.lateCount > 0 ? (
                            <span className="inline-block px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-bold border border-amber-200">
                              {m.lateCount} Late
                            </span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>

                        {/* Total Duty Hours */}
                        <td className="py-3 px-3 text-center text-slate-700 font-bold">
                          {m.totalDutyHours} hrs
                        </td>

                        {/* Attendance % */}
                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex flex-col items-center">
                            <span
                              className={`font-bold text-xs ${
                                m.attendancePercentage >= 80
                                  ? 'text-emerald-700'
                                  : m.attendancePercentage >= 50
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {m.attendancePercentage}%
                            </span>
                            <div className="w-14 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-0.5">
                              <div
                                className={`h-full rounded-full ${
                                  m.attendancePercentage >= 80
                                    ? 'bg-emerald-500'
                                    : m.attendancePercentage >= 50
                                    ? 'bg-amber-500'
                                    : 'bg-rose-500'
                                }`}
                                style={{ width: `${Math.min(100, m.attendancePercentage)}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              m.employee.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : m.employee.status === 'on_leave'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {m.employee.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VIEW 2: INDIVIDUAL DAILY PUNCH LOGS */}
          {reportViewMode === 'logs' && (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Employee</th>
                      <th className="py-2.5 px-3">In</th>
                      <th className="py-2.5 px-3">Out</th>
                      <th className="py-2.5 px-3">Duty Hours</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Location</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium bg-white">
                    {allAttendance
                      .filter((r) => {
                        const matchDate = r.date >= reportDateFrom && r.date <= reportDateTo;
                        const matchEmp = reportEmpFilter === 'all' || r.employeeId === reportEmpFilter;
                        return matchDate && matchEmp;
                      })
                      .map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3 font-semibold text-slate-800">{r.date}</td>
                          <td className="py-3 px-3">
                            <span className="font-semibold text-slate-900 block">{r.employeeName}</span>
                            <span className="text-[10px] text-slate-400 block">{r.employeeCode}</span>
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {r.punchInTime
                              ? new Date(r.punchInTime).toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '--'}
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {r.punchOutTime
                              ? new Date(r.punchOutTime).toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'On Duty'}
                          </td>
                          <td className="py-3 px-3 text-slate-800 font-semibold">
                            {r.durationMinutes
                              ? `${Math.floor(r.durationMinutes / 60)}h ${r.durationMinutes % 60}m`
                              : '--'}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                r.status === 'present'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : r.status === 'late'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-500 truncate max-w-[140px]">
                            {r.workLocationName}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: PAYROLL & SALARY DISBURSEMENT */}
      {activeTab === 'payroll' && (
        <div className="space-y-5">
          {/* Success Banner */}
          {payrollSuccessMsg && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{payrollSuccessMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setPayrollSuccessMsg(null)}
                className="text-emerald-600 hover:text-emerald-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">Total Staff</span>
                <span className="text-xl font-bold text-slate-900 mt-0.5 block">{employees.length} Employees</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">Disbursed Records</span>
                <span className="text-xl font-bold text-slate-900 mt-0.5 block">{salaryDisbursements.length} Payments</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">Total Salary Disbursed</span>
                <span className="text-xl font-bold text-emerald-700 mt-0.5 block">
                  ₹{salaryDisbursements.reduce((sum, d) => sum + (d.netSalary || 0), 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <FileCheck className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Salary Calculator & Receipt Upload Panel */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-4 sm:p-6 space-y-5">
            <div className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-rose-700" />
                  <span>Salary Calculation & Payment Receipt Upload</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  The system automatically calculates leave days, attendance deductions, penalties, and net pay. You only need to attach the bank payment receipt PDF.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-semibold self-start sm:self-auto">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Auto-Calculation Active</span>
              </span>
            </div>

            <form onSubmit={handleDisburseSalary} className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Column 1: Employee & Month Selection (5 cols) */}
                <div className="lg:col-span-5 space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      1. Select Employee
                    </label>
                    <select
                      value={selectedPayrollEmpId}
                      onChange={(e) => setSelectedPayrollEmpId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-rose-500"
                    >
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.employeeCode}) • {emp.designation}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        2. Salary Month
                      </label>
                      <input
                        type="month"
                        value={payrollMonth}
                        onChange={(e) => setPayrollMonth(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Incentive / Bonus (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={payrollBonus}
                        onChange={(e) => setPayrollBonus(Number(e.target.value) || 0)}
                        placeholder="0"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </div>
                  </div>

                  {/* Self-Calculation Salary Panel */}
                  {selectedPayrollEmpId && (
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100/90 border border-slate-200/90 space-y-3.5">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                        <div className="flex items-center gap-1.5">
                          <Calculator className="w-4 h-4 text-rose-700" />
                          <span className="text-xs font-bold text-slate-900">Self-Calculation & Leave Breakdown</span>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700">
                          {payrollMonth}
                        </span>
                      </div>

                      {/* Individual Salary Indicator */}
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-slate-500 block font-medium">Individual Base Salary</span>
                          <span className="text-sm font-bold text-slate-900">₹{selfCalcBaseSalary.toLocaleString('en-IN')}/month</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const emp = employees.find((e) => e.id === selectedPayrollEmpId);
                            if (emp) openQuickSalaryModal(emp);
                          }}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 transition cursor-pointer"
                        >
                          Edit Salary in Directory
                        </button>
                      </div>

                      {/* Working Days & Attendance Counts */}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="p-2 rounded-xl bg-white border border-slate-200">
                          <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Month Days</label>
                          <input
                            type="number"
                            min="1"
                            max="31"
                            value={selfCalcTotalDays}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 30;
                              setSelfCalcTotalDays(val);
                              recalculateSelfSalary(selfCalcBaseSalary, val, selfCalcLeaveDays, selfCalcLeaveDescription, selfCalcLateDeduction, selfCalcBonus);
                            }}
                            className="w-full text-xs font-bold text-slate-800 bg-slate-50 rounded-lg px-2 py-1 border border-slate-200"
                          />
                        </div>
                        <div className="p-2 rounded-xl bg-white border border-slate-200">
                          <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Present Days</label>
                          <input
                            type="number"
                            min="0"
                            max="31"
                            value={selfCalcPresentDays}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              setSelfCalcPresentDays(val);
                              const newLeave = Math.max(0, selfCalcTotalDays - val);
                              setSelfCalcLeaveDays(newLeave);
                              recalculateSelfSalary(selfCalcBaseSalary, selfCalcTotalDays, newLeave, selfCalcLeaveDescription, selfCalcLateDeduction, selfCalcBonus);
                            }}
                            className="w-full text-xs font-bold text-emerald-700 bg-slate-50 rounded-lg px-2 py-1 border border-slate-200"
                          />
                        </div>
                        <div className="p-2 rounded-xl bg-white border border-slate-200">
                          <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Leave Days</label>
                          <input
                            type="number"
                            min="0"
                            max="31"
                            value={selfCalcLeaveDays}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              setSelfCalcLeaveDays(val);
                              recalculateSelfSalary(selfCalcBaseSalary, selfCalcTotalDays, val, selfCalcLeaveDescription, selfCalcLateDeduction, selfCalcBonus);
                            }}
                            className="w-full text-xs font-bold text-rose-700 bg-slate-50 rounded-lg px-2 py-1 border border-slate-200"
                          />
                        </div>
                      </div>

                      {/* Custom Leave Description */}
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] text-slate-700 font-bold flex items-center gap-1">
                            <span>Leave Description (Sent to Employee)</span>
                          </label>
                          <span className="text-[10px] text-slate-400">Mention reason</span>
                        </div>
                        <input
                          type="text"
                          value={selfCalcLeaveDescription}
                          onChange={(e) => {
                            const desc = e.target.value;
                            setSelfCalcLeaveDescription(desc);
                            recalculateSelfSalary(selfCalcBaseSalary, selfCalcTotalDays, selfCalcLeaveDays, desc, selfCalcLateDeduction, selfCalcBonus);
                          }}
                          placeholder="e.g. 4 days personal leave or Sick leave 2 days"
                          className="w-full text-xs text-slate-800 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-200 focus:bg-white"
                        />
                      </div>

                      {/* Deductions & Penalties */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-100">
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-[10px] text-rose-700 font-semibold">Leave Deduction (₹)</span>
                            <button
                              type="button"
                              onClick={() => {
                                const daily = selfCalcTotalDays > 0 ? Math.round(selfCalcBaseSalary / selfCalcTotalDays) : 0;
                                const ded = selfCalcLeaveDays * daily;
                                setSelfCalcLeaveDeduction(ded);
                                setSelfCalcNetSalary(Math.max(0, selfCalcBaseSalary - ded - selfCalcLateDeduction + selfCalcBonus));
                              }}
                              className="text-[9px] text-rose-700 underline font-semibold cursor-pointer"
                            >
                              Auto
                            </button>
                          </div>
                          <input
                            type="number"
                            min="0"
                            value={selfCalcLeaveDeduction}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              setSelfCalcLeaveDeduction(val);
                              setSelfCalcNetSalary(Math.max(0, selfCalcBaseSalary - val - selfCalcLateDeduction + selfCalcBonus));
                            }}
                            className="w-full text-xs font-bold text-rose-800 bg-white rounded-lg px-2 py-1 border border-rose-200"
                          />
                        </div>
                        <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-100">
                          <span className="text-[10px] text-amber-800 font-semibold block mb-0.5">
                            Late Penalty ({selfCalcLateCount} late)
                          </span>
                          <input
                            type="number"
                            min="0"
                            value={selfCalcLateDeduction}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              setSelfCalcLateDeduction(val);
                              setSelfCalcNetSalary(Math.max(0, selfCalcBaseSalary - selfCalcLeaveDeduction - val + selfCalcBonus));
                            }}
                            className="w-full text-xs font-bold text-amber-900 bg-white rounded-lg px-2 py-1 border border-amber-200"
                          />
                        </div>
                      </div>

                      {/* Net Payable Salary Highlight */}
                      <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between shadow-xs">
                        <div>
                          <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-100 block">
                            Net Payable Salary
                          </span>
                          <span className="text-xl font-black">₹{selfCalcNetSalary.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-emerald-100 block">Daily rate</span>
                          <span className="text-xs font-semibold text-white">
                            ₹{selfCalcTotalDays > 0 ? Math.round(selfCalcBaseSalary / selfCalcTotalDays) : 0}/day
                          </span>
                        </div>
                      </div>

                      {/* Editable Explanation for Employee */}
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1">
                        <label className="text-[10px] font-bold text-slate-700 flex items-center gap-1">
                          <Info className="w-3.5 h-3.5 text-rose-700" />
                          <span>Calculation Explanation for Employee</span>
                        </label>
                        <textarea
                          rows={2}
                          value={selfCalcExplanation}
                          onChange={(e) => setSelfCalcExplanation(e.target.value)}
                          className="w-full text-[11px] text-slate-600 bg-slate-50 rounded-lg p-2 border border-slate-200 focus:bg-white resize-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Column 2: Payment Receipt PDF Upload & Reason Description (7 cols) */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-4">
                    <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <FileCheck className="w-4 h-4 text-emerald-600" />
                        <span>3. Payment Receipt & Leave Deduction Description</span>
                      </h4>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
                        PDF Upload Only
                      </span>
                    </div>

                    {/* PDF Receipt File Upload */}
                    <div className="space-y-2 text-xs">
                      <label className="block font-bold text-slate-800">
                        Upload Payment Receipt (PDF) <span className="text-rose-600">*</span>
                      </label>
                      <p className="text-[11px] text-slate-500">
                        Attach the transaction confirmation or bank payment receipt PDF. The employee can download and view this directly in their portal.
                      </p>

                      <div className="border-2 border-dashed border-slate-300 hover:border-rose-400 transition rounded-2xl p-4 text-center bg-slate-50/60">
                        <input
                          type="file"
                          id="pdf-receipt-input"
                          accept="application/pdf,image/*"
                          onChange={handlePdfUpload}
                          className="hidden"
                        />
                        {uploadedPdfData ? (
                          <div className="flex flex-col items-center gap-2">
                            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                              <FileCheck className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 text-xs">{uploadedPdfName}</p>
                              <span className="text-[10px] text-emerald-700 font-semibold">Official PDF Receipt Attached</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <button
                                type="button"
                                onClick={() => downloadReceiptFile(uploadedPdfData, uploadedPdfName)}
                                className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold text-[11px] hover:bg-slate-50 cursor-pointer"
                              >
                                Preview PDF
                              </button>
                              <label
                                htmlFor="pdf-receipt-input"
                                className="px-3 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold text-[11px] hover:bg-rose-100 cursor-pointer"
                              >
                                Replace PDF
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setUploadedPdfData(null);
                                  setUploadedPdfName('');
                                }}
                                className="px-3 py-1 rounded-lg bg-slate-100 text-slate-600 font-semibold text-[11px] hover:bg-slate-200 cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ) : (
                          <label
                            htmlFor="pdf-receipt-input"
                            className="flex flex-col items-center justify-center gap-2 cursor-pointer py-3"
                          >
                            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                              <UploadCloud className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="font-bold text-rose-700 text-xs hover:underline">
                                Click to Browse & Upload Payment Receipt (PDF)
                              </span>
                              <p className="text-[11px] text-slate-400 mt-0.5">Attach the PDF counterfoil or payment document</p>
                            </div>
                          </label>
                        )}
                      </div>
                      {pdfErrorMsg && <p className="text-[11px] text-rose-600 font-semibold">{pdfErrorMsg}</p>}
                    </div>

                    {/* Prominent Description Box for Why Salary Was Deducted */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
                      <label className="block font-bold text-slate-800 flex items-center gap-1.5">
                        <Info className="w-4 h-4 text-rose-700" />
                        <span>Description: Why Salary Has Been Deducted (Sent to Employee)</span>
                      </label>
                      <p className="text-[11px] text-slate-500">
                        Provide a clear description of leave days, unpaid absences, and penalties so the employee understands why salary was deducted.
                      </p>
                      <textarea
                        rows={3}
                        required
                        value={selfCalcExplanation}
                        onChange={(e) => setSelfCalcExplanation(e.target.value)}
                        placeholder="e.g. October 2026 Salary: 31 days. 27 days present. 4 days leave taken without prior approval, deducted at ₹581/day (-₹1,743). Net payable ₹16,257."
                        className="w-full text-xs text-slate-800 bg-slate-50 rounded-xl p-3 border border-slate-200 focus:bg-white focus:ring-2 focus:ring-rose-500"
                      />
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                      <button
                        type="submit"
                        disabled={isDisbursing || !uploadedPdfData}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold text-xs shadow-md transition active:scale-95 cursor-pointer"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>{isDisbursing ? 'Uploading & Crediting...' : 'Disburse Salary & Attach PDF Receipt'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          </div>

          {/* Salary Disbursements History Table */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h4 className="font-bold text-slate-900 text-base">Salary Disbursement History</h4>
                <p className="text-xs text-slate-500">
                  Past salary payments, deduction details, and official PDF receipts
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={payrollFilterEmp}
                  onChange={(e) => setPayrollFilterEmp(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                >
                  <option value="all">All Staff ({salaryDisbursements.length})</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {salaryDisbursements.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No salary disbursements recorded yet. Select an employee above and upload the payment receipt PDF to disburse salary.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">Salary Month</th>
                      <th className="py-2.5 px-3">Employee</th>
                      <th className="py-2.5 px-3">Attendance & Duty</th>
                      <th className="py-2.5 px-3">Leave Deductions</th>
                      <th className="py-2.5 px-3">Net Paid</th>
                      <th className="py-2.5 px-3">Deduction Reason</th>
                      <th className="py-2.5 px-3 text-center">Receipt PDF</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium bg-white">
                    {salaryDisbursements
                      .filter((d) => payrollFilterEmp === 'all' || d.employeeId === payrollFilterEmp)
                      .map((d) => (
                        <tr key={d.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3">
                            <span className="font-bold text-slate-900 block">{d.monthYear}</span>
                            <span className="text-[10px] text-emerald-700 font-semibold">Credited</span>
                          </td>
                          <td className="py-3 px-3">
                            <span className="font-bold text-slate-900 block">{d.employeeName}</span>
                            <span className="text-[10px] text-slate-400">{d.employeeCode}</span>
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            <span className="font-semibold text-emerald-700 block">{d.presentDays} Present</span>
                            <span className="text-[10px] text-slate-500">
                              {d.leaveDays} Leaves ({d.unpaidLeaveDays} deducted) • {d.lateArrivalsCount} Late
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            {d.leaveDeduction > 0 || d.latePenaltyDeduction > 0 ? (
                              <div>
                                <span className="font-bold text-rose-700 block">
                                  -₹{(d.leaveDeduction + d.latePenaltyDeduction).toLocaleString('en-IN')}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  Leave: -₹{d.leaveDeduction} | Late: -₹{d.latePenaltyDeduction}
                                </span>
                              </div>
                            ) : (
                              <span className="text-emerald-700 font-semibold text-[11px]">No Deductions</span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-extrabold text-slate-900 text-sm">
                            ₹{d.netSalary.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-3">
                            <span className="text-slate-700 block text-[11px] max-w-[220px] truncate" title={d.calculationExplanation || d.leaveDescription}>
                              {d.leaveDescription || d.calculationExplanation || 'Full duty credited'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            {d.receiptPdfUrl ? (
                              <button
                                type="button"
                                onClick={() => downloadReceiptFile(d.receiptPdfUrl, d.receiptFileName)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-[11px] transition shadow-2xs"
                                title="Download payment receipt PDF"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>PDF</span>
                              </button>
                            ) : (
                              <span className="text-slate-400 text-[10px]">No PDF</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteDisbursementClick(d)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                              title="Delete disbursement record (Auth required)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: APPROVALS (LEAVE & CORRECTIONS) */}
      {activeTab === 'approvals' && (
        <div className="space-y-5">
          {/* Leave Requests */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4 sm:p-5">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Leave Applications</h3>
                <p className="text-xs text-slate-500">Review employee advance leave submissions</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                Last 10 Applications (FIFO)
              </span>
            </div>

            {leaveRequests.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">No leave requests currently pending.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {leaveRequests.map((l) => (
                  <div key={l.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{l.employeeName}</span>
                        <span className="px-2 py-0.2 rounded-md bg-rose-50 text-rose-700 font-semibold text-[10px]">
                          {l.leaveType}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        <span className="font-medium text-slate-700">Period:</span> {l.startDate} to {l.endDate}
                      </p>
                      <p className="text-slate-500 mt-0.5 italic">Reason: "{l.reason}"</p>
                    </div>

                    <div className="flex items-center gap-2">
                      {l.status === 'pending' ? (
                        <>
                          <button
                            onClick={() => handleReviewLeave(l, true, 'Approved by Management')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => handleReviewLeave(l, false, 'Rejected due to business schedule')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 font-semibold text-xs"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      ) : (
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            l.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {l.status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Attendance Correction Requests */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4 sm:p-5">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Attendance Correction Requests</h3>
                <p className="text-xs text-slate-500">
                  Approve requests for missing punch in or punch out due to field delays or device issues
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                Last 10 Applications (FIFO)
              </span>
            </div>

            {correctionRequests.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">No correction requests submitted.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {correctionRequests.map((c) => (
                  <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{c.employeeName}</span>
                        <span className="px-2 py-0.2 rounded-md bg-amber-50 text-amber-800 font-semibold text-[10px]">
                          {c.type.replace('_', ' ').toUpperCase()}
                        </span>
                        <span className="text-slate-400 font-mono">Date: {c.date}</span>
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        <span className="font-medium text-slate-700">Requested Time:</span> {c.requestedTime}
                      </p>
                      <p className="text-slate-500 mt-0.5 italic">Reason: "{c.reason}"</p>
                    </div>

                    <div className="flex items-center gap-2">
                      {c.status === 'pending' ? (
                        <>
                          <button
                            onClick={() => handleReviewCorrection(c, true)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve & Apply</span>
                          </button>
                          <button
                            onClick={() => handleReviewCorrection(c, false)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 font-semibold text-xs"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      ) : (
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            c.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {c.status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: SETTINGS & AUDIT LOG */}
      {activeTab === 'settings' && (
        <div className="space-y-5">
          {/* Settings Feedback Banner */}
          {settingsSaveMsg && (
            <div
              className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between gap-3 shadow-xs animate-in fade-in ${
                settingsSaveMsg.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border border-rose-200 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{settingsSaveMsg.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setSettingsSaveMsg(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 1. Agency Business & Tax Profile */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center">
                    <Building className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Agency Business & Tax Profile</h3>
                    <p className="text-[11px] text-slate-500">Legal business identity, proprietor & tax registration</p>
                  </div>
                </div>
                {!isEditingAgencyProfile ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAgencySettingsForm(settings);
                      setIsEditingAgencyProfile(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition border border-rose-200 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    Editing Active
                  </span>
                )}
              </div>

              {!isEditingAgencyProfile ? (
                /* READ-ONLY VIEW */
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">Agency Trade Name</span>
                      <span className="font-bold text-slate-900">{settings.businessName || 'Sri Sakku Agencies'}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">Proprietor Name</span>
                      <span className="font-bold text-slate-900">{settings.proprietor || 'P. Ramachandran'}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">Contact Phone</span>
                      <span className="font-semibold text-slate-800">{settings.contact || '+91 9843064255'}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">Official Email</span>
                      <span className="font-semibold text-slate-800">{settings.email || 'sakthisakku@gmail.com'}</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block text-[10px] font-medium">Office & Warehouse Address</span>
                    <span className="font-medium text-slate-800">
                      {settings.address || '28, Subjail Road, Mailam Sandhai, Trichy, Tamil Nadu, 620008'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">GSTIN</span>
                      <span className="font-mono font-bold text-slate-800 text-[11px]">{settings.gstin || '33AABCS1429B1Z8'}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">PAN</span>
                      <span className="font-mono font-bold text-slate-800 text-[11px]">{settings.panNumber || 'ABCPR9421M'}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">Agency Code</span>
                      <span className="font-mono font-bold text-slate-800 text-[11px]">{settings.agencyCode || 'SSA-TRY-MASALA-08'}</span>
                    </div>
                  </div>
                </div>
              ) : (
                /* EDITABLE FORM */
                <form onSubmit={handleSaveAgencyProfile} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Agency Trade Name</label>
                      <input
                        type="text"
                        required
                        value={agencySettingsForm.businessName}
                        onChange={(e) =>
                          setAgencySettingsForm({ ...agencySettingsForm, businessName: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Proprietor Name</label>
                      <input
                        type="text"
                        required
                        value={agencySettingsForm.proprietor}
                        onChange={(e) =>
                          setAgencySettingsForm({ ...agencySettingsForm, proprietor: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Contact Phone</label>
                      <input
                        type="tel"
                        required
                        value={agencySettingsForm.contact}
                        onChange={(e) =>
                          setAgencySettingsForm({ ...agencySettingsForm, contact: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Official Email</label>
                      <input
                        type="email"
                        required
                        value={agencySettingsForm.email}
                        onChange={(e) =>
                          setAgencySettingsForm({ ...agencySettingsForm, email: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Office & Warehouse Address</label>
                    <input
                      type="text"
                      required
                      value={agencySettingsForm.address}
                      onChange={(e) =>
                        setAgencySettingsForm({ ...agencySettingsForm, address: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">GSTIN Number</label>
                      <input
                        type="text"
                        value={agencySettingsForm.gstin || '33AABCS1429B1Z8'}
                        onChange={(e) =>
                          setAgencySettingsForm({ ...agencySettingsForm, gstin: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Income Tax PAN</label>
                      <input
                        type="text"
                        value={agencySettingsForm.panNumber || 'ABCPR9421M'}
                        onChange={(e) =>
                          setAgencySettingsForm({ ...agencySettingsForm, panNumber: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Agency Code</label>
                      <input
                        type="text"
                        value={agencySettingsForm.agencyCode || 'SSA-TRY-MASALA-08'}
                        onChange={(e) =>
                          setAgencySettingsForm({ ...agencySettingsForm, agencyCode: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAgencySettingsForm(settings);
                        setIsEditingAgencyProfile(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Agency Profile</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 2. Salary Calculation & Leave Deduction Rules */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Salary & Leave Deduction Rules</h3>
                    <p className="text-[11px] text-slate-500">Working days basis & late arrival penalties</p>
                  </div>
                </div>
                {!isEditingPayrollRules ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAgencySettingsForm(settings);
                      setIsEditingPayrollRules(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs transition border border-emerald-200 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Rules</span>
                  </button>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    Editing Active
                  </span>
                )}
              </div>

              {/* Individual Employee Salary Notice */}
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                  <Users className="w-4 h-4 text-emerald-700" />
                  <span>Individual Employee Salaries (Configured in Employee Directory):</span>
                </div>
                <p className="text-[11px] leading-relaxed text-emerald-800">
                  Each employee has their individual monthly salary set in the <strong>Employee Directory</strong>. The salary & receipt engine uses that individual rate automatically.
                </p>
              </div>

              {!isEditingPayrollRules ? (
                /* READ-ONLY VIEW */
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">Standard Month Days</span>
                      <span className="text-base font-bold text-slate-900">{settings.standardMonthlyDays || 30} Days</span>
                      <p className="text-[10px] text-slate-400 mt-0.5">Used to compute daily wage rate.</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">Late Arrival Penalty</span>
                      <span className="text-base font-bold text-rose-700">₹{settings.latePenaltyPerDay || 100} / incident</span>
                      <p className="text-[10px] text-slate-400 mt-0.5">Deducted when arrival exceeds grace period.</p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                    <p className="font-bold text-slate-800 flex items-center gap-1">
                      <Info className="w-3.5 h-3.5 text-rose-700" />
                      <span>Agency Attendance & Salary Rules:</span>
                    </p>
                    <p>• <strong>No Arbitrary Paid Leaves:</strong> Missed duty on regular working days is treated as unpaid absence.</p>
                    <p>• <strong>Government Holidays Protected:</strong> 100% exempt from attendance with ZERO salary deduction.</p>
                    <p>• <strong>Daily Wage Rate:</strong> Individual Employee Salary ÷ Standard Month Days</p>
                  </div>
                </div>
              ) : (
                /* EDITABLE FORM */
                <form onSubmit={handleSavePayrollPolicy} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Standard Month Calendar Days
                      </label>
                      <input
                        type="number"
                        min="20"
                        max="31"
                        required
                        value={agencySettingsForm.standardMonthlyDays || 30}
                        onChange={(e) =>
                          setAgencySettingsForm({
                            ...agencySettingsForm,
                            standardMonthlyDays: Number(e.target.value) || 30,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">Used to compute daily wage rate (Salary ÷ Days).</p>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Late Arrival Penalty (₹ per incident)
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={agencySettingsForm.latePenaltyPerDay || 100}
                        onChange={(e) =>
                          setAgencySettingsForm({
                            ...agencySettingsForm,
                            latePenaltyPerDay: Number(e.target.value) || 100,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">Deducted when arrival exceeds grace period.</p>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAgencySettingsForm(settings);
                        setIsEditingPayrollRules(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Payroll Rules</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 3. Official Government & Festival Holidays Schedule */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Official Government & Festival Holidays</h3>
                    <p className="text-[11px] text-slate-500">
                      Attendance exempt • Zero salary deduction • Never marked absent
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHolidayForm({ date: todayStr, name: '', description: 'Tamil Nadu Government Public Holiday' });
                    setShowAddHolidayModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-semibold text-xs shadow-2xs transition active:scale-95 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Government Holiday</span>
                </button>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                <strong>Important Rule:</strong> For any month having government holidays, the system does <strong>NOT calculate attendance</strong> for that day, will <strong>NOT deduct any salary</strong>, and will <strong>NOT make employees absent</strong> at the end of the month.
              </div>

              {governmentHolidays.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No government holidays configured yet. Click "+ Add Government Holiday" above.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] font-semibold">
                      <tr>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Holiday Name</th>
                        <th className="py-2.5 px-3">Category / Details</th>
                        <th className="py-2.5 px-3 text-center">Policy Status</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white font-medium">
                      {governmentHolidays.map((h) => (
                        <tr key={h.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-800">{h.date}</td>
                          <td className="py-2.5 px-3 font-bold text-slate-900">{h.name}</td>
                          <td className="py-2.5 px-3 text-slate-500">{h.description || 'Public Holiday'}</td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              Exempt & Paid
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteGovernmentHoliday(h)}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                              title="Delete Holiday"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 4. Agency Work Shifts Management */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Agency Work Shifts Schedule</h3>
                    <p className="text-[11px] text-slate-500">General shifts configured for Sri Sakku staff</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openAddShift}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs shadow-2xs transition active:scale-95 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Shift</span>
                </button>
              </div>

              {shifts.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  No work shifts configured. Click "+ Add Shift" to create agency shifts.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {shifts.map((s) => (
                    <div
                      key={s.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 transition shadow-2xs space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 text-xs block truncate">{s.name}</span>
                          {s.description && (
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">{s.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditShift(s)}
                            title="Edit Shift"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white transition cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteShift(s)}
                            title="Delete Shift"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/80 text-[11px]">
                        <div>
                          <span className="text-slate-400 block text-[10px]">Start Time</span>
                          <span className="font-bold text-slate-800">{formatTime12h(s.startTime)}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">End Time</span>
                          <span className="font-bold text-slate-800">{formatTime12h(s.endTime)}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Grace Period</span>
                          <span className="font-bold text-amber-700">{s.graceMinutes || 15} mins</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5. GPS Geofence & Check-In Rules */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                    <Crosshair className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Geofence & Check-In Tolerances</h3>
                    <p className="text-[11px] text-slate-500">GPS geofence radius and late arrival margins</p>
                  </div>
                </div>
                {!isEditingGeofence ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAgencySettingsForm(settings);
                      setIsEditingGeofence(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs transition border border-blue-200 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Geofence</span>
                  </button>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    Editing Active
                  </span>
                )}
              </div>

              {!isEditingGeofence ? (
                /* READ-ONLY VIEW */
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">Default Geofence Radius</span>
                      <span className="text-base font-bold text-blue-700">{settings.geofenceRadiusDefault || 300} meters</span>
                      <p className="text-[10px] text-slate-400 mt-0.5">Applied to work locations.</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] font-medium">Check-In Grace Period</span>
                      <span className="text-base font-bold text-amber-700">{settings.graceMinutes || 15} minutes</span>
                      <p className="text-[10px] text-slate-400 mt-0.5">Arrivals after this are marked Late.</p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-800">Strict Geofence Enforcement:</span> Staff must be within the designated godown/depot radius to punch in. Arrivals after grace period are flagged as Late.
                  </div>
                </div>
              ) : (
                /* EDITABLE FORM */
                <form onSubmit={handleSaveGeofencePolicy} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Default Geofence Radius (meters)
                      </label>
                      <input
                        type="number"
                        min="50"
                        max="2000"
                        required
                        value={agencySettingsForm.geofenceRadiusDefault || 300}
                        onChange={(e) =>
                          setAgencySettingsForm({
                            ...agencySettingsForm,
                            geofenceRadiusDefault: Number(e.target.value) || 300,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Check-In Grace Period (minutes)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="60"
                        required
                        value={agencySettingsForm.graceMinutes || 15}
                        onChange={(e) =>
                          setAgencySettingsForm({
                            ...agencySettingsForm,
                            graceMinutes: Number(e.target.value) || 15,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAgencySettingsForm(settings);
                        setIsEditingGeofence(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Geofence Rules</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 6. Security & Master Action Password */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Security & Master Action Password</h3>
                    <p className="text-[11px] text-slate-500">Master authentication required for adding / deleting employees & locations</p>
                  </div>
                </div>
                {!isEditingSecurity ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAgencySettingsForm(settings);
                      setIsEditingSecurity(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs transition border border-amber-200 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Password</span>
                  </button>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    Editing Active
                  </span>
                )}
              </div>

              {!isEditingSecurity ? (
                /* READ-ONLY VIEW */
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block text-[10px] font-medium">Master Action Password Status</span>
                    <span className="font-mono font-bold text-slate-900 text-sm">•••••••• (Protected)</span>
                    <p className="text-[10px] text-slate-400 mt-0.5">Required whenever adding or deleting staff and work locations.</p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                    <span className="font-bold text-slate-800 block">Authorized Administrator Accounts:</span>
                    <p>• sakthisakku@gmail.com (Proprietor: P. Ramachandran)</p>
                    <p>• darshanrupag@gmail.com (Authorized Admin)</p>
                    <p>• rasiarun2010@gmail.com (Authorized Admin)</p>
                  </div>
                </div>
              ) : (
                /* EDITABLE FORM */
                <form onSubmit={handleSaveMasterPassword} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Master Action Password (Required for Staff & Location Changes)
                    </label>
                    <input
                      type="password"
                      required
                      value={agencySettingsForm.masterPassword || 'Sakku@1996'}
                      onChange={(e) =>
                        setAgencySettingsForm({
                          ...agencySettingsForm,
                          masterPassword: e.target.value,
                        })
                      }
                      placeholder="Enter master admin password"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Configures the master security password required to add or delete staff and work locations.</p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                    <span className="font-bold text-slate-800 block">Authorized Administrator Accounts:</span>
                    <p>• sakthisakku@gmail.com (Proprietor: P. Ramachandran)</p>
                    <p>• darshanrupag@gmail.com (Authorized Admin)</p>
                    <p>• rasiarun2010@gmail.com (Authorized Admin)</p>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAgencySettingsForm(settings);
                        setIsEditingSecurity(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Update Security Password</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 7. Administrative Audit Trail */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-600" />
                  <h3 className="font-bold text-slate-900 text-sm">Administrative Audit Trail</h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                  Last 30 Events (FIFO Retention)
                </span>
              </div>

              {auditLogs.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No recent administrative events.</p>
              ) : (
                <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800">{log.action}</span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(log.timestamp).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        Target: <span className="font-semibold text-slate-900">{log.target}</span> • {log.details}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                        By: {log.performedBy} • {new Date(log.timestamp).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT EMPLOYEE */}
      {showAddEmpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base">
                {editingEmployee ? 'Edit Employee Biodata' : 'Add New Employee'}
              </h3>
              <button
                onClick={() => setShowAddEmpModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEmployee} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Code</label>
                  <input
                    type="text"
                    required
                    value={empForm.employeeCode}
                    onChange={(e) => setEmpForm({ ...empForm, employeeCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={empForm.name}
                    onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Login Email</label>
                  <input
                    type="email"
                    required
                    value={empForm.email}
                    onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={empForm.phone}
                    onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Designation</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sales Executive, Delivery Lead"
                    value={empForm.designation}
                    onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <select
                    value={empForm.department}
                    onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="Sales & Distribution">Sales & Distribution</option>
                    <option value="Logistics">Logistics</option>
                    <option value="Warehouse">Warehouse</option>
                    <option value="Accounts">Accounts</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Workplace</label>
                  <select
                    value={empForm.assignedLocationId}
                    onChange={(e) => setEmpForm({ ...empForm, assignedLocationId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Blood Group</label>
                  <select
                    value={empForm.bloodGroup}
                    onChange={(e) => setEmpForm({ ...empForm, bloodGroup: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Residential Address</label>
                <input
                  type="text"
                  value={empForm.address}
                  onChange={(e) => setEmpForm({ ...empForm, address: e.target.value })}
                  placeholder="Street / Area, Trichy"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Emergency Contact</label>
                <input
                  type="text"
                  value={empForm.emergencyContact}
                  onChange={(e) => setEmpForm({ ...empForm, emergencyContact: e.target.value })}
                  placeholder="Name (Relation) - Phone Number"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              {/* Work Shift and Password configuration */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Work Shift</label>
                  <select
                    value={empForm.shift}
                    onChange={(e) => setEmpForm({ ...empForm, shift: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  >
                    {shifts.map((s) => {
                      const shiftVal = `${s.name} (${formatTime12h(s.startTime)} - ${formatTime12h(s.endTime)})`;
                      return (
                        <option key={s.id} value={shiftVal}>
                          {s.name}: {formatTime12h(s.startTime)} to {formatTime12h(s.endTime)}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Password</label>
                  <input
                    type="text"
                    required
                    value={empForm.password}
                    onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
                    placeholder="Enter login password"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              {/* Salary and Banking Details */}
              <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Monthly Base Salary (₹)</label>
                  <input
                    type="number"
                    min="5000"
                    value={empForm.monthlySalary}
                    onChange={(e) => setEmpForm({ ...empForm, monthlySalary: Number(e.target.value) || 0 })}
                    placeholder="18000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">UPI ID (GPay / PhonePe)</label>
                  <input
                    type="text"
                    value={empForm.upiId}
                    onChange={(e) => setEmpForm({ ...empForm, upiId: e.target.value })}
                    placeholder="e.g. 9843064255@okaxis"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bank Account Number</label>
                  <input
                    type="text"
                    value={empForm.bankAccountNumber}
                    onChange={(e) => setEmpForm({ ...empForm, bankAccountNumber: e.target.value })}
                    placeholder="e.g. 30894218942"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bank IFSC Code</label>
                  <input
                    type="text"
                    value={empForm.bankIfsc}
                    onChange={(e) => setEmpForm({ ...empForm, bankIfsc: e.target.value })}
                    placeholder="e.g. SBIN0001234"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase"
                  />
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddEmpModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold shadow-sm"
                >
                  Save Employee (Auth Required)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADMIN PASSWORD AUTHENTICATION (Sakku@1996) */}
      {showSecurityAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center mx-auto mb-3 border border-rose-100">
              <Shield className="w-6 h-6" />
            </div>

            <h3 className="font-bold text-slate-900 text-base">Admin Password Required</h3>
            <p className="text-xs text-slate-500 mt-1">
              {pendingAction?.type === 'delete'
                ? `Enter master admin password to delete employee "${pendingAction.employee?.name}".`
                : pendingAction?.type === 'delete_location'
                ? `Enter master admin password to delete work location "${pendingAction.location?.name}".`
                : pendingAction?.type === 'delete_salary'
                ? `Enter master admin password to delete salary record for "${pendingAction.disbursement?.employeeName}".`
                : `Enter master admin password to ${pendingAction?.type === 'edit' ? 'update' : 'add'} employee "${empForm.name}".`}
            </p>

            <div className="mt-4 text-left">
              <label className="block font-semibold text-slate-700 text-xs mb-1">
                Admin Password
              </label>
              <input
                type="password"
                autoFocus
                value={securityPasswordInput}
                onChange={(e) => {
                  setSecurityPasswordInput(e.target.value);
                  setSecurityPasswordError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleConfirmSecurityAuth();
                  }
                }}
                placeholder="Enter admin password"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-rose-600 text-xs"
              />
              {securityPasswordError && (
                <p className="text-rose-600 text-[11px] font-semibold mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{securityPasswordError}</span>
                </p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowSecurityAuthModal(false);
                  setPendingAction(null);
                }}
                className="w-1/2 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSecurityAuth}
                className="w-1/2 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold shadow-sm"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT WORK LOCATION */}
      {showAddLocModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base">
                {editingLocation ? 'Configure Work Location' : 'Add New Work Location'}
              </h3>
              <button
                onClick={() => setShowAddLocModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveLocation} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Location Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sri Sakku Agencies - Main Godown"
                  value={locForm.name}
                  onChange={(e) => setLocForm({ ...locForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Physical Address</label>
                <input
                  type="text"
                  required
                  placeholder="Street / Warehouse complex, Trichy – 620008"
                  value={locForm.address}
                  onChange={(e) => setLocForm({ ...locForm, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              {/* GPS Coordinates Capture Helper */}
              <div className="p-3 rounded-2xl bg-rose-50/60 border border-rose-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-rose-900">GPS Coordinates</span>
                  <button
                    type="button"
                    onClick={handleCaptureCurrentGPSForLocation}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:underline"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>Use My Current GPS</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Latitude</label>
                    <input
                      type="number"
                      step="0.000001"
                      required
                      value={locForm.latitude}
                      onChange={(e) => setLocForm({ ...locForm, latitude: parseFloat(e.target.value) })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Longitude</label>
                    <input
                      type="number"
                      step="0.000001"
                      required
                      value={locForm.longitude}
                      onChange={(e) => setLocForm({ ...locForm, longitude: parseFloat(e.target.value) })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Permitted GPS Geofence Radius (meters)
                </label>
                <input
                  type="number"
                  required
                  min={30}
                  max={2000}
                  value={locForm.radiusMeters}
                  onChange={(e) => setLocForm({ ...locForm, radiusMeters: parseInt(e.target.value, 10) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Recommended: 100m – 250m to accommodate normal phone GPS drift.
                </span>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddLocModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold shadow-sm"
                >
                  Save Location
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT AGENCY WORK SHIFT */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-rose-50 text-rose-700">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    {editingShift ? 'Edit Agency Work Shift' : 'Add Agency Work Shift'}
                  </h3>
                  <p className="text-[11px] text-slate-500">Sri Sakku Agencies • Trichy</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowShiftModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveShift} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Shift Name / Title
                </label>
                <input
                  type="text"
                  required
                  value={shiftForm.name}
                  onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })}
                  placeholder="e.g. Shift 1, Shift 2, Evening Dispatch, Wholesale Shift"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-rose-600 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Shift Start Time
                  </label>
                  <input
                    type="time"
                    required
                    value={shiftForm.startTime}
                    onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-rose-600 text-xs"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block font-medium">
                    {formatTime12h(shiftForm.startTime)}
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Shift End Time
                  </label>
                  <input
                    type="time"
                    required
                    value={shiftForm.endTime}
                    onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-rose-600 text-xs"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block font-medium">
                    {formatTime12h(shiftForm.endTime)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Grace Period (Minutes)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={60}
                  value={shiftForm.graceMinutes}
                  onChange={(e) => setShiftForm({ ...shiftForm, graceMinutes: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-rose-600 text-xs"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Employees punching after start time + {shiftForm.graceMinutes}m will be marked as Late.
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Description / Department Notes (Optional)
                </label>
                <input
                  type="text"
                  value={shiftForm.description}
                  onChange={(e) => setShiftForm({ ...shiftForm, description: e.target.value })}
                  placeholder="e.g. Route deliveries, godown stock verification, retail counters"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-rose-600 text-xs"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-1">
                <span className="font-bold text-slate-800 block">Shift Summary:</span>
                <p className="text-slate-700">
                  Hours: <strong>{formatTime12h(shiftForm.startTime)}</strong> to <strong>{formatTime12h(shiftForm.endTime)}</strong> ({getShiftDurationHours(shiftForm.startTime, shiftForm.endTime)} hrs)
                </p>
                <p className="text-slate-500 text-[10px]">
                  Configured agency shifts can be assigned to any employee and will appear in the shift assignment list.
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowShiftModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shadow-xs"
                >
                  {editingShift ? 'Save Shift Changes' : 'Create Agency Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: QUICK SET EMPLOYEE SALARY */}
      {quickSalaryModalEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Update Employee Salary</h3>
                <p className="text-[11px] text-slate-500">
                  {quickSalaryModalEmp.name} ({quickSalaryModalEmp.employeeCode})
                </p>
              </div>
              <button
                onClick={() => setQuickSalaryModalEmp(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuickSalary} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Individual Monthly Salary (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 font-bold text-slate-400">₹</span>
                  <input
                    type="number"
                    min="1000"
                    step="500"
                    required
                    value={quickSalaryInput}
                    onChange={(e) => setQuickSalaryInput(Number(e.target.value) || 0)}
                    className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-900 text-base focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Every employee can have a different salary. This individual rate is automatically applied when generating salary receipts and slips.
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQuickSalaryModalEmp(null)}
                  className="w-1/2 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs transition active:scale-95 cursor-pointer"
                >
                  Save Salary
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD GOVERNMENT HOLIDAY */}
      {showAddHolidayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Add Government & Festival Holiday</h3>
                  <p className="text-[11px] text-slate-500">Exempt from attendance with 100% paid salary</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddHolidayModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGovernmentHoliday} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Holiday Date</label>
                <input
                  type="date"
                  required
                  value={holidayForm.date}
                  onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Holiday Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Gandhi Jayanti, Diwali, Ayudha Pooja"
                  value={holidayForm.name}
                  onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description / Category (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Tamil Nadu State Public Holiday, National Holiday"
                  value={holidayForm.description}
                  onChange={(e) => setHolidayForm({ ...holidayForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                <span className="font-bold block">Protected Non-Working Day:</span>
                <p>• Staff are <strong>NOT required to punch in</strong> on this date.</p>
                <p>• Employees are <strong>NEVER marked absent</strong> on government holidays.</p>
                <p>• Has <strong>ZERO salary deduction</strong> at the end of the month.</p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddHolidayModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold shadow-xs transition active:scale-95 cursor-pointer"
                >
                  Save Government Holiday
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
