export type UserRole = 'admin' | 'employee' | 'pending';

export interface AdminUser {
  id: string;
  email: string;
  name?: string;
  role: 'admin' | 'super_admin';
  createdAt?: string;
}

export interface Employee {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  userId?: string; // Firebase Auth UID
  phone: string;
  emergencyContact?: string;
  address?: string;
  bloodGroup?: string;
  designation: string;
  department: string;
  assignedLocationId: string;
  shift?: string;
  password?: string;
  dateOfJoining: string;
  dateOfBirth?: string;
  status: 'active' | 'on_leave' | 'inactive';
  photoUrl?: string;
  monthlySalary?: number;
  bankAccountNumber?: string;
  bankIfsc?: string;
  upiId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkShift {
  id: string;
  name: string; // e.g. "Shift 1" or "Morning Dispatch Shift"
  startTime: string; // "06:00"
  endTime: string;   // "16:00"
  graceMinutes: number; // 15
  description?: string; // Optional description
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkLocation {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number; // default 250m
  isActive: boolean;
  createdAt?: string;
}

export interface GovernmentHoliday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string; // e.g. "Gandhi Jayanti", "Diwali", "Ayudha Pooja"
  description?: string;
  isPaid: boolean;
  createdAt?: string;
}

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  userId: string;
  workLocationId: string;
  workLocationName: string;
  punchInTime: string; // ISO
  punchInLat: number;
  punchInLng: number;
  punchInAccuracy: number;
  punchInDistanceMeters: number;
  punchOutTime?: string; // ISO
  punchOutLat?: number;
  punchOutLng?: number;
  punchOutAccuracy?: number;
  punchOutDistanceMeters?: number;
  durationMinutes?: number;
  status: 'present' | 'late' | 'half_day' | 'completed';
  isLate: boolean;
  remarks?: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  userId: string;
  startDate: string;
  endDate: string;
  leaveType: 'Casual Leave' | 'Sick Leave' | 'Emergency Leave' | 'Other';
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  adminRemarks?: string;
  createdAt: string;
}

export interface CorrectionRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  userId: string;
  date: string;
  type: 'missing_punch_in' | 'missing_punch_out' | 'wrong_time';
  requestedTime: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  performedBy: string;
  target: string;
  details: string;
  timestamp: string;
}

export interface SystemSetting {
  businessName: string;
  proprietor: string;
  address: string;
  contact: string;
  email: string;
  businessType: string;
  workStartTime: string; // "09:00"
  workEndTime: string;   // "19:00"
  graceMinutes: number;  // 15
  gstin?: string;
  panNumber?: string;
  agencyCode?: string;
  standardMonthlyDays?: number; // default 30
  monthlyPaidLeaveQuota?: number; // default 1
  latePenaltyPerDay?: number; // default 100
  defaultMonthlySalary?: number; // default 18000
  enableAutoDeductions?: boolean;
  geofenceRadiusDefault?: number; // default 250
  strictGeofence?: boolean;
  masterPassword?: string; // default "Sakku@1996"
  updatedAt?: string;
}

export interface SalaryDisbursement {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  userId?: string; // For employee lookup
  monthYear: string; // e.g. "2026-10" or "October 2026"
  baseSalary: number;
  totalWorkingDays: number; // e.g. 30 or 31
  presentDays: number;
  leaveDays: number; // absent/leave days
  leaveDescription?: string; // e.g. "2 days personal leave" or "1 day medical leave without notice"
  governmentHolidaysCount?: number;
  governmentHolidaysList?: string[];
  paidLeaveAllowance?: number; // 0
  unpaidLeaveDays?: number;
  dailyRate: number; // baseSalary / totalWorkingDays
  leaveDeduction: number;
  lateArrivalsCount: number;
  latePenaltyDeduction: number;
  bonusOrIncentive: number;
  netSalary: number;
  paymentDate?: string; // "YYYY-MM-DD"
  paymentMode?: 'Bank Transfer (NEFT/IMPS)' | 'UPI (GPay / PhonePe)' | 'Cheque' | 'Cash' | 'Direct Credit';
  transactionReference?: string; // UTR or Ref number
  receiptPdfUrl?: string; // base64 Data URL or file data
  receiptFileName?: string;
  calculationExplanation: string; // clear description of salary computation & leave deductions
  adminNotes?: string;
  status: 'credited' | 'processing';
  disbursedBy: string;
  createdAt: string;
}

export interface GPSPosition {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
}
