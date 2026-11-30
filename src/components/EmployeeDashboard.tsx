import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Calendar,
  FileText,
  User,
  Navigation,
  Send,
  Phone,
  Building,
  ShieldCheck,
  ChevronRight,
  LogOut,
  CreditCard,
  Download,
  Info,
  FileCheck,
  Check,
  X,
} from 'lucide-react';
import {
  collection,
  query,
  where,
  getDocs,
  setDoc,
  doc,
  updateDoc,
  deleteDoc,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import {
  AttendanceRecord,
  WorkLocation,
  LeaveRequest,
  CorrectionRequest,
  GPSPosition,
  SalaryDisbursement,
  GovernmentHoliday,
} from '../types';
import { getCurrentGPSPosition, calculateHaversineDistance, formatDistance, getAccuracyLevel, formatCoordinates } from '../utils/geo';
import { DEFAULT_GOVERNMENT_HOLIDAYS } from '../services/seedService';

export const EmployeeDashboard: React.FC<{ homeNavTick?: number }> = ({ homeNavTick = 0 }) => {
  const { user, employeeProfile, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<'punch' | 'history' | 'salary' | 'leave' | 'corrections'>('punch');

  useEffect(() => {
    if (homeNavTick > 0) {
      setActiveTab('punch');
    }
  }, [homeNavTick]);

  // Work Locations & Assigned Location
  const [locations, setLocations] = useState<WorkLocation[]>([]);
  const [assignedLocation, setAssignedLocation] = useState<WorkLocation | null>(null);

  // GPS State
  const [gpsPosition, setGpsPosition] = useState<GPSPosition | null>(null);
  const [gpsLoading, setGpsLoading] = useState<boolean>(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [distanceToWork, setDistanceToWork] = useState<number | null>(null);

  // Today's Attendance
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord | null>(null);
  const [attendanceLoading, setAttendanceLoading] = useState<boolean>(true);
  const [isPunching, setIsPunching] = useState<boolean>(false);
  const [punchMessage, setPunchMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // History & Requests
  const [historyRecords, setHistoryRecords] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [correctionRequests, setCorrectionRequests] = useState<CorrectionRequest[]>([]);
  const [salaryDisbursements, setSalaryDisbursements] = useState<SalaryDisbursement[]>([]);
  const [governmentHolidays, setGovernmentHolidays] = useState<GovernmentHoliday[]>(DEFAULT_GOVERNMENT_HOLIDAYS);

  // Dismissed notifications state (stored in localStorage so dismissed alerts disappear and do not stay stuck)
  const [dismissedSalaryNotificationIds, setDismissedSalaryNotificationIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('ssa_dismissed_salary_notifications');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const handleDismissSalaryBanner = (disbursementId: string) => {
    const updated = [...dismissedSalaryNotificationIds, disbursementId];
    setDismissedSalaryNotificationIds(updated);
    try {
      localStorage.setItem('ssa_dismissed_salary_notifications', JSON.stringify(updated));
    } catch (e) {
      // ignore storage error
    }
  };

  // Leave Form
  const [leaveStartDate, setLeaveStartDate] = useState('');
  const [leaveEndDate, setLeaveEndDate] = useState('');
  const [leaveType, setLeaveType] = useState<LeaveRequest['leaveType']>('Casual Leave');
  const [leaveReason, setLeaveReason] = useState('');
  const [isSubmittingLeave, setIsSubmittingLeave] = useState(false);

  // Correction Form
  const [corrDate, setCorrDate] = useState('');
  const [corrType, setCorrType] = useState<CorrectionRequest['type']>('missing_punch_out');
  const [corrTime, setCorrTime] = useState('');
  const [corrReason, setCorrReason] = useState('');
  const [isSubmittingCorr, setIsSubmittingCorr] = useState(false);

  // Today's date string YYYY-MM-DD
  const todayStr = new Date().toISOString().split('T')[0];

  // 1. Fetch Work Locations & Today's Attendance
  useEffect(() => {
    fetchLocations();
    if (user && employeeProfile) {
      fetchTodayAttendance();
      fetchHistory();
      fetchLeaveAndCorrections();
    }
  }, [user, employeeProfile]);

  const fetchLocations = async () => {
    try {
      const snap = await getDocs(collection(db, 'work_locations'));
      const locs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as WorkLocation));
      setLocations(locs);

      // Match employee's assigned location or fallback to first
      const assigned = locs.find((l) => l.id === employeeProfile?.assignedLocationId) || locs[0] || null;
      setAssignedLocation(assigned);
    } catch (err) {
      console.error('Error fetching locations:', err);
    }
  };

  const fetchTodayAttendance = async () => {
    if (!user || !employeeProfile) return;
    setAttendanceLoading(true);
    try {
      const q = query(
        collection(db, 'attendance'),
        where('userId', '==', user.uid),
        where('date', '==', todayStr)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        setTodayAttendance({ id: snap.docs[0].id, ...snap.docs[0].data() } as AttendanceRecord);
      } else {
        setTodayAttendance(null);
      }
    } catch (err) {
      console.error('Error fetching today attendance:', err);
    } finally {
      setAttendanceLoading(false);
    }
  };

  const fetchHistory = async () => {
    if (!user) return;
    try {
      // Rolling 30 days cutoff (last 1 month)
      const thirtyDaysAgoStr = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
      
      const fallbackQuery = query(collection(db, 'attendance'), where('userId', '==', user.uid));
      const snap = await getDocs(fallbackQuery);
      const allRecords = snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord));

      // 1. Separate current 30 days vs expired (> 1 month old)
      const currentMonthRecords = allRecords.filter((r) => r.date >= thirtyDaysAgoStr);
      const expiredRecords = allRecords.filter((r) => r.date < thirtyDaysAgoStr);

      // 2. FIFO Auto-delete records older than 1 month from Firestore
      for (const oldRec of expiredRecords) {
        try {
          await deleteDoc(doc(db, 'attendance', oldRec.id));
        } catch (delErr) {
          console.warn('FIFO deleted old attendance record:', delErr);
        }
      }

      currentMonthRecords.sort((a, b) => b.date.localeCompare(a.date));
      setHistoryRecords(currentMonthRecords);
    } catch (err) {
      console.error('Error fetching employee history:', err);
    }
  };

  const fetchLeaveAndCorrections = async () => {
    if (!user) return;
    try {
      // 1. Leave Requests: Retain only the last 10 applications (FIFO delete older)
      const lq = query(collection(db, 'leave_requests'), where('userId', '==', user.uid));
      const lSnap = await getDocs(lq);
      const allLeaves = lSnap.docs.map((d) => ({ id: d.id, ...d.data() } as LeaveRequest));
      allLeaves.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      if (allLeaves.length > 10) {
        const keepLeaves = allLeaves.slice(0, 10);
        const expiredLeaves = allLeaves.slice(10);
        for (const oldLeave of expiredLeaves) {
          try {
            await deleteDoc(doc(db, 'leave_requests', oldLeave.id));
          } catch (delErr) {
            console.warn('FIFO deleted old leave request:', delErr);
          }
        }
        setLeaveRequests(keepLeaves);
      } else {
        setLeaveRequests(allLeaves);
      }

      // 2. Attendance Correction Requests: Retain only the last 10 records (FIFO delete older)
      const cq = query(collection(db, 'correction_requests'), where('userId', '==', user.uid));
      const cSnap = await getDocs(cq);
      const allCorrs = cSnap.docs.map((d) => ({ id: d.id, ...d.data() } as CorrectionRequest));
      allCorrs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      if (allCorrs.length > 10) {
        const keepCorrs = allCorrs.slice(0, 10);
        const expiredCorrs = allCorrs.slice(10);
        for (const oldCorr of expiredCorrs) {
          try {
            await deleteDoc(doc(db, 'correction_requests', oldCorr.id));
          } catch (delErr) {
            console.warn('FIFO deleted old correction request:', delErr);
          }
        }
        setCorrectionRequests(keepCorrs);
      } else {
        setCorrectionRequests(allCorrs);
      }

      // Fetch Salary Disbursements & PDF receipts for this employee
      const salSnap = await getDocs(collection(db, 'salary_disbursements'));
      const allSal = salSnap.docs.map((d) => ({ id: d.id, ...d.data() } as SalaryDisbursement));
      const mySal = allSal.filter((s) => {
        const matchEmpId = employeeProfile?.id && s.employeeId === employeeProfile.id;
        const matchEmpCode = employeeProfile?.employeeCode && s.employeeCode === employeeProfile.employeeCode;
        const matchUserId = s.userId && s.userId === user.uid;
        return matchEmpId || matchEmpCode || matchUserId;
      });
      mySal.sort((a, b) => (b.paymentDate || b.createdAt).localeCompare(a.paymentDate || a.createdAt));
      setSalaryDisbursements(mySal);

      // Fetch Government Holidays
      const holSnap = await getDocs(collection(db, 'government_holidays'));
      if (!holSnap.empty) {
        setGovernmentHolidays(holSnap.docs.map((d) => ({ id: d.id, ...d.data() } as GovernmentHoliday)));
      }
    } catch (err) {
      console.error('Error fetching requests or salary records:', err);
    }
  };

  const downloadReceipt = (pdfUrl?: string, fileName?: string) => {
    if (!pdfUrl) {
      alert('Official payment receipt document is not available for this month.');
      return;
    }
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = fileName || 'Sri_Sakku_Agencies_Salary_Receipt.pdf';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // 2. Fetch Live GPS Position
  const refreshGPS = async () => {
    setGpsLoading(true);
    setGpsError(null);
    try {
      const pos = await getCurrentGPSPosition();
      setGpsPosition(pos);

      if (assignedLocation) {
        const dist = calculateHaversineDistance(
          pos.lat,
          pos.lng,
          assignedLocation.latitude,
          assignedLocation.longitude
        );
        setDistanceToWork(dist);
      }
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Failed to capture GPS coordinates.');
      setGpsPosition(null);
      setDistanceToWork(null);
    } finally {
      setGpsLoading(false);
    }
  };

  // Auto trigger GPS on initial render
  useEffect(() => {
    refreshGPS();
  }, [assignedLocation]);

  // 3. Punch In Action
  const handlePunchIn = async () => {
    if (!user || !employeeProfile || !assignedLocation) return;

    setIsPunching(true);
    setPunchMessage(null);

    try {
      // 1. Get fresh GPS coordinates
      const pos = await getCurrentGPSPosition();
      setGpsPosition(pos);

      // 2. Calculate Distance
      const distance = calculateHaversineDistance(
        pos.lat,
        pos.lng,
        assignedLocation.latitude,
        assignedLocation.longitude
      );
      setDistanceToWork(distance);

      // 3. Validate Geofence
      if (distance > assignedLocation.radiusMeters) {
        setPunchMessage({
          type: 'error',
          text: `Outside Geofence! You are ${formatDistance(
            distance
          )} away from ${assignedLocation.name}. Punch In requires you to be within ${
            assignedLocation.radiusMeters
          } meters.`,
        });
        setIsPunching(false);
        return;
      }

      // Check Late Arrival based on assigned shift (supports dynamic agency shifts)
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes();
      const totalMinutesNow = hours * 60 + minutes;

      let shiftStartMinutes = 6 * 60; // default 06:00 AM
      if (employeeProfile.shift) {
        const timeMatch = employeeProfile.shift.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
        if (timeMatch) {
          let h = parseInt(timeMatch[1], 10);
          const m = parseInt(timeMatch[2], 10);
          const isPM = timeMatch[3].toUpperCase() === 'PM';
          if (isPM && h !== 12) h += 12;
          if (!isPM && h === 12) h = 0;
          shiftStartMinutes = h * 60 + m;
        } else if (employeeProfile.shift.includes('Shift 2')) {
          shiftStartMinutes = 10 * 60;
        }
      }
      const isLateArrival = totalMinutesNow > shiftStartMinutes + 15;

      const recordId = `${todayStr}_${employeeProfile.id}`;
      const newRecord: AttendanceRecord = {
        id: recordId,
        date: todayStr,
        employeeId: employeeProfile.id,
        employeeCode: employeeProfile.employeeCode,
        employeeName: employeeProfile.name,
        userId: user.uid,
        workLocationId: assignedLocation.id,
        workLocationName: assignedLocation.name,
        punchInTime: now.toISOString(),
        punchInLat: pos.lat,
        punchInLng: pos.lng,
        punchInAccuracy: Math.round(pos.accuracy),
        punchInDistanceMeters: distance,
        status: isLateArrival ? 'late' : 'present',
        isLate: isLateArrival,
      };

      await setDoc(doc(db, 'attendance', recordId), newRecord);

      setTodayAttendance(newRecord);
      setPunchMessage({
        type: 'success',
        text: `Punch In Recorded Successfully at ${now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })}! Status: ${isLateArrival ? 'Late Arrival' : 'Present (On Time)'}.`,
      });

      fetchHistory();
    } catch (err) {
      console.error('Punch In Error:', err);
      setPunchMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to record punch in. Please check GPS and try again.',
      });
    } finally {
      setIsPunching(false);
    }
  };

  // 4. Punch Out Action
  const handlePunchOut = async () => {
    if (!user || !todayAttendance || !assignedLocation) return;

    setIsPunching(true);
    setPunchMessage(null);

    try {
      // Fresh GPS
      const pos = await getCurrentGPSPosition();
      setGpsPosition(pos);

      const distance = calculateHaversineDistance(
        pos.lat,
        pos.lng,
        assignedLocation.latitude,
        assignedLocation.longitude
      );
      setDistanceToWork(distance);

      const now = new Date();
      const punchInDate = new Date(todayAttendance.punchInTime);
      const diffMs = now.getTime() - punchInDate.getTime();
      const durationMins = Math.max(1, Math.round(diffMs / (1000 * 60)));

      const updateData = {
        punchOutTime: now.toISOString(),
        punchOutLat: pos.lat,
        punchOutLng: pos.lng,
        punchOutAccuracy: Math.round(pos.accuracy),
        punchOutDistanceMeters: distance,
        durationMinutes: durationMins,
        status: durationMins >= 240 ? 'completed' : 'half_day',
      };

      await updateDoc(doc(db, 'attendance', todayAttendance.id), updateData);

      const updatedRecord = { ...todayAttendance, ...updateData } as AttendanceRecord;
      setTodayAttendance(updatedRecord);

      const hrs = Math.floor(durationMins / 60);
      const mins = durationMins % 60;

      setPunchMessage({
        type: 'success',
        text: `Punch Out Recorded Successfully at ${now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })}! Total Duty Duration: ${hrs}h ${mins}m.`,
      });

      fetchHistory();
    } catch (err) {
      console.error('Punch Out Error:', err);
      setPunchMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to record punch out.',
      });
    } finally {
      setIsPunching(false);
    }
  };

  // Submit Leave Request
  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !employeeProfile) return;

    setIsSubmittingLeave(true);
    try {
      const id = `leave_${Date.now()}`;
      const newLeave: LeaveRequest = {
        id,
        employeeId: employeeProfile.id,
        employeeName: employeeProfile.name,
        userId: user.uid,
        startDate: leaveStartDate,
        endDate: leaveEndDate,
        leaveType,
        reason: leaveReason,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'leave_requests', id), newLeave);
      const updatedLeaves = [newLeave, ...leaveRequests];
      if (updatedLeaves.length > 10) {
        const toDelete = updatedLeaves.slice(10);
        for (const oldLeave of toDelete) {
          try {
            await deleteDoc(doc(db, 'leave_requests', oldLeave.id));
          } catch (delErr) {
            console.warn('FIFO deleted old leave request:', delErr);
          }
        }
        setLeaveRequests(updatedLeaves.slice(0, 10));
      } else {
        setLeaveRequests(updatedLeaves);
      }
      setLeaveStartDate('');
      setLeaveEndDate('');
      setLeaveReason('');
      alert('Leave application submitted successfully for administrator approval (Queue capped at 10 FIFO records).');
    } catch (err) {
      alert('Failed to submit leave application.');
    } finally {
      setIsSubmittingLeave(false);
    }
  };

  // Submit Attendance Correction Request
  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !employeeProfile) return;

    setIsSubmittingCorr(true);
    try {
      const id = `corr_${Date.now()}`;
      const newCorr: CorrectionRequest = {
        id,
        employeeId: employeeProfile.id,
        employeeName: employeeProfile.name,
        userId: user.uid,
        date: corrDate,
        type: corrType,
        requestedTime: corrTime,
        reason: corrReason,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'correction_requests', id), newCorr);
      const updatedCorrs = [newCorr, ...correctionRequests];
      if (updatedCorrs.length > 10) {
        const toDelete = updatedCorrs.slice(10);
        for (const oldCorr of toDelete) {
          try {
            await deleteDoc(doc(db, 'correction_requests', oldCorr.id));
          } catch (delErr) {
            console.warn('FIFO deleted old correction request:', delErr);
          }
        }
        setCorrectionRequests(updatedCorrs.slice(0, 10));
      } else {
        setCorrectionRequests(updatedCorrs);
      }
      setCorrDate('');
      setCorrTime('');
      setCorrReason('');
      alert('Attendance correction request submitted to Admin (Queue capped at 10 FIFO records).');
    } catch (err) {
      alert('Failed to submit correction request.');
    } finally {
      setIsSubmittingCorr(false);
    }
  };

  // Geofence status logic
  const isInsideGeofence =
    distanceToWork !== null &&
    assignedLocation !== null &&
    distanceToWork <= assignedLocation.radiusMeters;

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6">
      {/* 1. Employee Welcome Profile Banner */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-rose-600 to-rose-800 text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
            {employeeProfile?.name.charAt(0) || 'E'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {employeeProfile?.name}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                {employeeProfile?.employeeCode}
              </span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                {employeeProfile?.shift || 'Shift 1 (06:00 AM - 04:00 PM)'}
              </span>
            </div>
            <p className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap mt-0.5">
              <span>{employeeProfile?.designation}</span>
              <span className="text-slate-300">•</span>
              <span className="font-medium text-slate-600">{employeeProfile?.department}</span>
            </p>
          </div>
        </div>

        {/* Assigned Location Chip */}
        {assignedLocation && (
          <div className="w-full sm:w-auto px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs">
            <Building className="w-4 h-4 text-rose-600 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold text-slate-800 truncate">{assignedLocation.name}</p>
              <p className="text-[11px] text-slate-500">Radius: {assignedLocation.radiusMeters}m</p>
            </div>
          </div>
        )}
      </div>

      {/* 2. Salary Credited Alert Banner (Dismissible so notifications disappear when acknowledged) */}
      {salaryDisbursements.length > 0 && (() => {
        const latestSal = salaryDisbursements[0];
        if (dismissedSalaryNotificationIds.includes(latestSal.id)) {
          return null;
        }
        return (
          <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900 text-white rounded-3xl p-5 shadow-lg border border-emerald-600/30 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-700/50">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-400/30">
                  <CreditCard className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs uppercase font-extrabold tracking-wider text-emerald-400">
                      Official Salary Notification
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
                      Salary Credited
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Salary Credited for {latestSal.monthYear}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('salary')}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
                >
                  View Breakdown
                </button>
                {latestSal.receiptPdfUrl && (
                  <button
                    type="button"
                    onClick={() => downloadReceipt(latestSal.receiptPdfUrl, latestSal.receiptFileName)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition active:scale-95"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Receipt (PDF)</span>
                  </button>
                )}
                {/* Dismiss button: ensures notification does not stay stuck */}
                <button
                  type="button"
                  onClick={() => handleDismissSalaryBanner(latestSal.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/30 hover:border-rose-400/40 text-white text-xs font-semibold transition cursor-pointer border border-white/20"
                  title="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                  <span className="hidden sm:inline">Dismiss</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-emerald-300/80 block font-medium">Net Amount Credited</span>
                <span className="text-xl font-extrabold text-emerald-300">
                  ₹{latestSal.netSalary.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-emerald-300/80 block font-medium">Days Present / Duty</span>
                <span className="text-sm font-bold text-white">
                  {latestSal.presentDays} of {latestSal.totalWorkingDays} days
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-emerald-300/80 block font-medium">Total Deductions</span>
                <span className="text-sm font-bold text-rose-300">
                  {latestSal.leaveDeduction + latestSal.latePenaltyDeduction > 0
                    ? `-₹${(latestSal.leaveDeduction + latestSal.latePenaltyDeduction).toLocaleString('en-IN')}`
                    : 'Nil'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-emerald-300/80 block font-medium">Receipt Document</span>
                <span className="text-xs font-semibold text-emerald-200 block truncate" title={latestSal.receiptFileName}>
                  {latestSal.receiptFileName || 'Official PDF Receipt'}
                </span>
                <span className="text-[10px] font-medium text-emerald-400 block">
                  {latestSal.receiptPdfUrl ? 'PDF Attached & Available' : 'Receipt Pending'}
                </span>
              </div>
            </div>

            {/* Clear explanation of taking leave and salary deduction */}
            <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/20 text-xs text-emerald-100 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-emerald-300 text-[11px] uppercase tracking-wide">
                <Info className="w-3.5 h-3.5" />
                <span>Attendance & Salary Deduction Breakdown</span>
              </div>
              <p className="leading-relaxed text-slate-200">
                {latestSal.calculationExplanation}
              </p>
              {latestSal.adminNotes && (
                <p className="text-[11px] text-emerald-300/90 italic pt-1 border-t border-emerald-800/40">
                  Management note: {latestSal.adminNotes}
                </p>
              )}
            </div>
          </div>
        );
      })()}

      {/* 2b. Official Government Holiday Notice (Attendance Exempt & Zero Deduction) */}
      {(() => {
        const todayHoliday = governmentHolidays.find((h) => h.date === todayStr);
        if (!todayHoliday) return null;
        return (
          <div className="bg-gradient-to-r from-amber-900/90 via-orange-950 to-slate-900 text-white rounded-2xl p-4 shadow-md border border-amber-500/40 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 border border-amber-400/30">
              <Calendar className="w-5 h-5 text-amber-300" />
            </div>
            <div className="flex-1 text-xs">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 font-extrabold text-[10px] uppercase tracking-wider">
                  Official Government Holiday
                </span>
                <span className="text-[11px] text-amber-200">100% Paid • Attendance Exempt</span>
              </div>
              <h4 className="font-bold text-white text-sm mt-1">{todayHoliday.name}</h4>
              <p className="text-amber-100/90 text-[11px] mt-0.5 leading-relaxed">
                Attendance calculation is exempt for today. You are <strong>NOT marked absent</strong> and your monthly salary is protected with zero deduction.
              </p>
            </div>
          </div>
        );
      })()}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl overflow-x-auto text-xs font-semibold">
        <button
          onClick={() => setActiveTab('punch')}
          className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg transition shrink-0 ${
            activeTab === 'punch'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Daily Punch</span>
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg transition shrink-0 ${
            activeTab === 'history'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>My History</span>
        </button>
        <button
          onClick={() => setActiveTab('salary')}
          className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg transition shrink-0 ${
            activeTab === 'salary'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>My Salary</span>
        </button>
        <button
          onClick={() => setActiveTab('leave')}
          className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg transition shrink-0 ${
            activeTab === 'leave'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Leave Request</span>
        </button>
        <button
          onClick={() => setActiveTab('corrections')}
          className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg transition shrink-0 ${
            activeTab === 'corrections'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <RefreshCw className="w-4 h-4" />
          <span>Correction</span>
        </button>
      </div>

      {/* TAB 1: PUNCH IN / OUT */}
      {activeTab === 'punch' && (
        <div className="space-y-4 sm:space-y-5">
          {/* Geofence & GPS Status Banner */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4 sm:p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Navigation className="w-4 h-4 text-rose-600" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">Workplace GPS & Geofence</h3>
              </div>
              <button
                onClick={refreshGPS}
                disabled={gpsLoading}
                className="flex items-center gap-1 text-xs font-semibold text-rose-700 hover:text-rose-800 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
                <span>{gpsLoading ? 'Locating...' : 'Refresh GPS'}</span>
              </button>
            </div>

            {gpsError ? (
              <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">GPS Location Unavailable</p>
                  <p className="mt-0.5 text-rose-700">{gpsError}</p>
                  <p className="mt-1 font-medium">Please turn ON Device Location / GPS and allow browser permissions.</p>
                </div>
              </div>
            ) : gpsPosition && assignedLocation ? (
              <div className="mt-3 space-y-2.5">
                {/* Geofence Status Pill */}
                <div
                  className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                    isInsideGeofence
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  {isInsideGeofence ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div className="text-xs">
                    <p className="font-bold">
                      {isInsideGeofence
                        ? 'Inside Work Geofence (Allowed to Punch)'
                        : 'Outside Allowed Workplace Radius'}
                    </p>
                    <p className="mt-0.5">
                      Distance from <span className="font-semibold">{assignedLocation.name}</span>:{' '}
                      <span className="font-bold">{distanceToWork !== null ? formatDistance(distanceToWork) : '--'}</span>{' '}
                      (Permitted boundary: within {assignedLocation.radiusMeters}m).
                    </p>
                  </div>
                </div>

                {/* GPS Precision Details */}
                <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <span className="text-[11px] text-slate-500 block">Your Current Coordinates:</span>
                    <span className="font-mono font-medium text-slate-800 text-[11px] truncate block">
                      {formatCoordinates(gpsPosition.lat, gpsPosition.lng)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <span className="text-[11px] text-slate-500 block">GPS Accuracy:</span>
                    <span className="font-medium text-slate-800 text-[11px] block">
                      {getAccuracyLevel(gpsPosition.accuracy).label}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3 py-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-rose-600" />
                <span>Acquiring high-accuracy GPS coordinates...</span>
              </div>
            )}
          </div>

          {/* Feedback Message (Dismissible) */}
          {punchMessage && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-2.5 shadow-xs ${
                punchMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-2">
                {punchMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span className="font-medium">{punchMessage.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setPunchMessage(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Interactive Punch Action Box */}
          <div className="bg-white rounded-3xl shadow-md border border-slate-200/90 p-5 sm:p-8 text-center">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-700 mb-3">
              Today: {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </span>

            {attendanceLoading ? (
              <div className="py-8 text-slate-500 text-xs flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Checking today's attendance status...</span>
              </div>
            ) : !todayAttendance ? (
              /* Not Punched In Yet */
              <div className="space-y-4">
                <p className="text-slate-600 text-xs sm:text-sm max-w-md mx-auto">
                  You have not punched in yet today. Be inside your assigned work location geofence and press the button below.
                </p>

                <button
                  onClick={handlePunchIn}
                  disabled={isPunching || gpsLoading || !isInsideGeofence}
                  className={`w-48 h-48 sm:w-56 sm:h-56 mx-auto rounded-full flex flex-col items-center justify-center gap-2 text-white font-extrabold shadow-xl transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${
                    isInsideGeofence
                      ? 'bg-gradient-to-tr from-emerald-700 to-emerald-500 hover:from-emerald-800 hover:to-emerald-600 ring-8 ring-emerald-100 animate-pulse'
                      : 'bg-gradient-to-tr from-slate-400 to-slate-500 ring-8 ring-slate-100'
                  }`}
                >
                  {isPunching ? (
                    <RefreshCw className="w-8 h-8 animate-spin" />
                  ) : (
                    <>
                      <Clock className="w-10 h-10" />
                      <span className="text-lg sm:text-xl tracking-tight">PUNCH IN</span>
                      <span className="text-[11px] font-medium opacity-90">Start Shift</span>
                    </>
                  )}
                </button>

                {!isInsideGeofence && (
                  <p className="text-xs text-amber-700 font-medium">
                    ⚠️ Must be within {assignedLocation?.radiusMeters}m of {assignedLocation?.name} to Punch In.
                  </p>
                )}
              </div>
            ) : !todayAttendance.punchOutTime ? (
              /* Currently On Duty */
              <div className="space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
                  CURRENTLY ON DUTY
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-1 max-w-sm mx-auto">
                  <p className="text-slate-500">Punched In at:</p>
                  <p className="text-base font-bold text-slate-900">
                    {new Date(todayAttendance.punchInTime).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Status: <span className="font-semibold text-rose-700 uppercase">{todayAttendance.status}</span>
                  </p>
                </div>

                <button
                  onClick={handlePunchOut}
                  disabled={isPunching || gpsLoading}
                  className="w-48 h-48 sm:w-56 sm:h-56 mx-auto rounded-full flex flex-col items-center justify-center gap-2 text-white font-extrabold shadow-xl transition-all active:scale-95 disabled:opacity-50 bg-gradient-to-tr from-rose-700 to-rose-500 hover:from-rose-800 hover:to-rose-600 ring-8 ring-rose-100"
                >
                  {isPunching ? (
                    <RefreshCw className="w-8 h-8 animate-spin" />
                  ) : (
                    <>
                      <LogOut className="w-10 h-10" />
                      <span className="text-lg sm:text-xl tracking-tight">PUNCH OUT</span>
                      <span className="text-[11px] font-medium opacity-90">End Shift</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              /* Completed Today */
              <div className="space-y-4 py-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h4 className="text-lg font-bold text-slate-900">Shift Completed Today!</h4>
                <p className="text-xs text-slate-500">
                  You have punched in and punched out for {todayStr}.
                </p>

                <div className="grid grid-cols-3 gap-2 max-w-md mx-auto text-xs pt-2">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block text-[10px]">Punch In</span>
                    <span className="font-bold text-slate-800">
                      {new Date(todayAttendance.punchInTime).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block text-[10px]">Punch Out</span>
                    <span className="font-bold text-slate-800">
                      {new Date(todayAttendance.punchOutTime).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block text-[10px]">Total Duty</span>
                    <span className="font-bold text-emerald-700">
                      {todayAttendance.durationMinutes
                        ? `${Math.floor(todayAttendance.durationMinutes / 60)}h ${todayAttendance.durationMinutes % 60}m`
                        : '--'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MY ATTENDANCE HISTORY */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Attendance Records</h3>
              <p className="text-xs text-slate-500">Your punch logs and duty hours for the past 1 month</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
              Past 1 Month ({historyRecords.length} Days • FIFO)
            </span>
          </div>

          {historyRecords.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No attendance records recorded yet. Punch in today to start your log.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-100 text-[11px] font-semibold">
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 px-3">Punch In</th>
                    <th className="py-2.5 px-3">Punch Out</th>
                    <th className="py-2.5 px-3">Duty Hours</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3">Location</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 font-medium">
                  {historyRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-3 font-semibold text-slate-800">{r.date}</td>
                      <td className="py-3 px-3 text-slate-600">
                        {new Date(r.punchInTime).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {r.punchOutTime
                          ? new Date(r.punchOutTime).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : <span className="text-amber-600 font-semibold">On Duty</span>}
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
                              : r.status === 'completed'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-slate-500 truncate max-w-[140px]">
                        {r.workLocationName}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: MY SALARY & PAYMENT RECEIPTS */}
      {activeTab === 'salary' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-rose-700" />
                <span>My Salary & Payment Receipts</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Official monthly salary slips, attendance deduction breakdowns, and downloadable payment receipt PDFs.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 self-start sm:self-auto">
              {salaryDisbursements.length} Statements Available
            </span>
          </div>

          {salaryDisbursements.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 shadow-xs space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <CreditCard className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-slate-800 text-sm">No Salary Disbursed Yet</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                When Sri Sakku Agencies credits your salary, your complete attendance deduction breakdown and official PDF receipt will be visible here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {salaryDisbursements.map((sal) => (
                <div
                  key={sal.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4 hover:border-slate-300 transition"
                >
                  {/* Slip Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-base">
                        ₹
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-slate-900 text-sm sm:text-base">
                            Salary for {sal.monthYear}
                          </h4>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">
                            Credited
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Official salary calculation & receipt for {sal.monthYear}
                        </p>
                      </div>
                    </div>

                    {sal.receiptPdfUrl && (
                      <button
                        type="button"
                        onClick={() => downloadReceipt(sal.receiptPdfUrl, sal.receiptFileName)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shadow-xs transition active:scale-95 self-start sm:self-auto cursor-pointer"
                        title="Download official payment receipt PDF uploaded by management"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download Payment Receipt (PDF)</span>
                      </button>
                    )}
                  </div>

                  {/* Net Amount Banner */}
                  <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-50 to-emerald-100/60 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                        Net Amount Credited to You
                      </span>
                      <span className="text-2xl font-extrabold text-emerald-900">
                        ₹{sal.netSalary.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="text-right sm:text-right">
                      <span className="text-[10px] text-emerald-700 font-bold block">Payment Receipt</span>
                      <span className="text-xs font-semibold text-slate-800 block truncate max-w-[200px]">
                        {sal.receiptFileName || 'Official Receipt (PDF)'}
                      </span>
                    </div>
                  </div>

                  {/* Salary Math & Attendance Metric Breakdown */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium">Base Monthly Salary</span>
                      <span className="font-bold text-slate-800 text-sm">₹{sal.baseSalary.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium">Days Present on Duty</span>
                      <span className="font-bold text-emerald-700 text-sm">
                        {sal.presentDays} / {sal.totalWorkingDays} days
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium">Daily Wage Equivalent</span>
                      <span className="font-bold text-slate-700 text-sm">₹{sal.dailyRate.toLocaleString('en-IN')}/day</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium">Leaves Taken</span>
                      <span className="font-bold text-slate-800 text-sm">
                        {sal.leaveDays} days ({sal.paidLeaveAllowance} Paid / {sal.unpaidLeaveDays} Unpaid)
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-100">
                      <span className="text-[10px] text-rose-600 block font-medium">Leave Days Deduction</span>
                      <span className="font-bold text-rose-700 text-sm">
                        {sal.leaveDeduction > 0 ? `-₹${sal.leaveDeduction.toLocaleString('en-IN')}` : '₹0 (Full attendance)'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-100">
                      <span className="text-[10px] text-amber-700 block font-medium">Late Check-in Penalty</span>
                      <span className="font-bold text-amber-800 text-sm">
                        {sal.latePenaltyDeduction > 0 ? `-₹${sal.latePenaltyDeduction.toLocaleString('en-IN')}` : '₹0 (On time)'}
                      </span>
                    </div>
                  </div>

                  {/* Clear message / description of taking leave and salary deduction */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5 text-[11px]">
                      <Info className="w-3.5 h-3.5 text-rose-700" />
                      <span>Why Salary Was Deducted & Leave Breakdown:</span>
                    </p>
                    <p className="leading-relaxed text-slate-600 italic">
                      {sal.calculationExplanation}
                    </p>
                    {sal.adminNotes && (
                      <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                        <span className="font-semibold text-slate-700">Agency Note:</span> {sal.adminNotes}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LEAVE APPLICATION */}
      {activeTab === 'leave' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-4 sm:p-5">
            <h3 className="font-bold text-slate-900 text-sm mb-1">Apply for Leave</h3>
            <p className="text-xs text-slate-500 mb-4">Submit advance leave for approval by Sri Sakku Agencies Admin</p>

            <form onSubmit={handleSubmitLeave} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">From Date</label>
                  <input
                    type="date"
                    required
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-rose-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">To Date</label>
                  <input
                    type="date"
                    required
                    value={leaveEndDate}
                    onChange={(e) => setLeaveEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-rose-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Leave Type</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as LeaveRequest['leaveType'])}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-rose-600"
                >
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Emergency Leave">Emergency Leave</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reason for Leave</label>
                <textarea
                  required
                  rows={2}
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="Explain reason for leave..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-rose-600"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingLeave}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold flex items-center justify-center gap-2 shadow-sm transition active:scale-98 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>Submit Leave Application</span>
              </button>
            </form>
          </div>

          {/* Submitted Leave History */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-4 sm:p-5">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-100">
              <h4 className="font-bold text-slate-900 text-xs">My Leave Requests</h4>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                Last 10 Records (FIFO)
              </span>
            </div>
            {leaveRequests.length === 0 ? (
              <p className="text-xs text-slate-400">No leave requests submitted yet.</p>
            ) : (
              <div className="space-y-2.5">
                {leaveRequests.map((l) => (
                  <div key={l.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800">{l.leaveType}</span>
                        <span className="text-[11px] text-slate-500">
                          ({l.startDate} to {l.endDate})
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5">{l.reason}</p>
                      {l.adminRemarks && (
                        <p className="text-[11px] text-slate-500 mt-1 italic">
                          Admin note: {l.adminRemarks}
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold uppercase text-[10px] ${
                        l.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : l.status === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {l.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ATTENDANCE CORRECTION */}
      {activeTab === 'corrections' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-4 sm:p-5">
            <h3 className="font-bold text-slate-900 text-sm mb-1">Attendance Correction Request</h3>
            <p className="text-xs text-slate-500 mb-4">
              Forgot to punch in/out or had phone GPS trouble? Request admin correction.
            </p>

            <form onSubmit={handleSubmitCorrection} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={corrDate}
                    onChange={(e) => setCorrDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-rose-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Correction Type</label>
                  <select
                    value={corrType}
                    onChange={(e) => setCorrType(e.target.value as CorrectionRequest['type'])}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-rose-600"
                  >
                    <option value="missing_punch_in">Missing Punch In</option>
                    <option value="missing_punch_out">Missing Punch Out</option>
                    <option value="wrong_time">Wrong Time Recorded</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Actual Time of Occurrence</label>
                <input
                  type="time"
                  required
                  value={corrTime}
                  onChange={(e) => setCorrTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-rose-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reason / Explanation</label>
                <textarea
                  required
                  rows={2}
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  placeholder="e.g. Phone battery drained during field delivery in Trichy..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-rose-600"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingCorr}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold flex items-center justify-center gap-2 shadow-sm transition active:scale-98 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>Submit Correction Request</span>
              </button>
            </form>
          </div>

          {/* Submitted Correction History */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-4 sm:p-5">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-100">
              <h4 className="font-bold text-slate-900 text-xs">Submitted Corrections</h4>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                Last 10 Records (FIFO)
              </span>
            </div>
            {correctionRequests.length === 0 ? (
              <p className="text-xs text-slate-400">No correction requests submitted.</p>
            ) : (
              <div className="space-y-2.5">
                {correctionRequests.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {c.date} • {c.type.replace('_', ' ').toUpperCase()} ({c.requestedTime})
                      </p>
                      <p className="text-slate-600 mt-0.5">{c.reason}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold uppercase text-[10px] ${
                        c.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : c.status === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
