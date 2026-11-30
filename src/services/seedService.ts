import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';

import { SystemSetting, WorkShift, WorkLocation, GovernmentHoliday } from '../types';

export const DEFAULT_BUSINESS_INFO: SystemSetting = {
  businessName: 'Sri Sakku Agencies',
  proprietor: 'P. Ramachandran',
  address: 'Trichy – 620008, Tamil Nadu, India',
  contact: '+91 9843064255',
  email: 'sakthisakku@gmail.com',
  businessType: 'Authorized Sakthi Masala Agency',
  workStartTime: '09:00',
  workEndTime: '19:00',
  graceMinutes: 15,
  gstin: '33AABCS1429B1Z8',
  panNumber: 'ABCPR9421M',
  agencyCode: 'SSA-TRY-MASALA-08',
  standardMonthlyDays: 30,
  monthlyPaidLeaveQuota: 0,
  latePenaltyPerDay: 100,
  defaultMonthlySalary: 18000,
  enableAutoDeductions: true,
  geofenceRadiusDefault: 250,
  strictGeofence: true,
  masterPassword: 'Sakku@1996',
};

export const DEFAULT_GOVERNMENT_HOLIDAYS: GovernmentHoliday[] = [
  {
    id: 'gov_hol_1',
    date: '2026-01-01',
    name: 'New Year Day',
    description: 'Tamil Nadu Government Public Holiday',
    isPaid: true,
  },
  {
    id: 'gov_hol_2',
    date: '2026-01-14',
    name: 'Pongal / Makar Sankranti',
    description: 'Harvest Festival of Tamil Nadu',
    isPaid: true,
  },
  {
    id: 'gov_hol_3',
    date: '2026-01-15',
    name: 'Thiruvalluvar Day',
    description: 'State Festival',
    isPaid: true,
  },
  {
    id: 'gov_hol_4',
    date: '2026-01-16',
    name: 'Uzhavar Thirunal',
    description: 'State Festival',
    isPaid: true,
  },
  {
    id: 'gov_hol_5',
    date: '2026-01-26',
    name: 'Republic Day',
    description: 'National Public Holiday',
    isPaid: true,
  },
  {
    id: 'gov_hol_6',
    date: '2026-04-14',
    name: 'Tamil New Year & Dr. Ambedkar Jayanti',
    description: 'Public Holiday',
    isPaid: true,
  },
  {
    id: 'gov_hol_7',
    date: '2026-05-01',
    name: 'May Day / Labour Day',
    description: 'Public Holiday',
    isPaid: true,
  },
  {
    id: 'gov_hol_8',
    date: '2026-08-15',
    name: 'Independence Day',
    description: 'National Public Holiday',
    isPaid: true,
  },
  {
    id: 'gov_hol_9',
    date: '2026-10-02',
    name: 'Gandhi Jayanti',
    description: 'National Public Holiday',
    isPaid: true,
  },
  {
    id: 'gov_hol_10',
    date: '2026-10-20',
    name: 'Ayudha Pooja & Saraswathi Pooja',
    description: 'State Festival & Factory Non-Working Day',
    isPaid: true,
  },
  {
    id: 'gov_hol_11',
    date: '2026-10-21',
    name: 'Vijaya Dasami',
    description: 'Public Holiday',
    isPaid: true,
  },
  {
    id: 'gov_hol_12',
    date: '2026-11-08',
    name: 'Deepavali',
    description: 'Festival Public Holiday',
    isPaid: true,
  },
  {
    id: 'gov_hol_13',
    date: '2026-12-25',
    name: 'Christmas',
    description: 'Public Holiday',
    isPaid: true,
  },
];

export const DEFAULT_SHIFTS: WorkShift[] = [
  {
    id: 'shift_1',
    name: 'Shift 1 (06:00 AM - 04:00 PM)',
    startTime: '06:00',
    endTime: '16:00',
    graceMinutes: 15,
    description: 'Early morning stock dispatch & route distribution',
    isActive: true,
  },
  {
    id: 'shift_2',
    name: 'Shift 2 (10:00 AM - 07:00 PM)',
    startTime: '10:00',
    endTime: '19:00',
    graceMinutes: 15,
    description: 'General agency operations, wholesale billing & accounts',
    isActive: true,
  },
];

export const OFFICIAL_ALL_LOCATIONS: WorkLocation[] = [
  {
    id: 'loc_head_office',
    name: 'Sri Sakku Agencies - Head Office',
    address: '28, Subjail Road, Mailam Sandhai, Trichy, Tiruchirappalli, Tamil Nadu, 620008',
    latitude: 10.824200,
    longitude: 78.697400,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_branch_office',
    name: 'Sri Sakku Agencies - Branch Office',
    address: 'B-6/6, Sasthiri Road, Thillai Nagar, Trichy, Tiruchirappalli, Tamil Nadu, 620018',
    latitude: 10.826000,
    longitude: 78.683000,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_varaganeri_dmart',
    name: 'Varaganeri DMart',
    address: 'Mahalakshmi Nagar, Tiruchirappalli, Tamil Nadu 620008',
    latitude: 10.806602,
    longitude: 78.708774,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_airport_trichy_dmart',
    name: 'Airport Trichy DMart',
    address: 'QP74+559, Bharathi Nagar, Tiruchirappalli, Tamil Nadu 620007',
    latitude: 10.762613,
    longitude: 78.705060,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_erode_dmart',
    name: 'Erode DMart',
    address: 'Asokapuram, Thannirpanthalpalayam, Erode, Tamil Nadu 638455',
    latitude: 11.373769,
    longitude: 77.689134,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_kumarapalayam_dmart',
    name: 'Kumarapalayam DMart',
    address: '101/2A2C, opp. kongu mahal, Amani Village, Salem, Thathankuttai, Tamil Nadu 638183',
    latitude: 11.445379,
    longitude: 77.718765,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_madurai_dmart',
    name: 'Madurai DMart',
    address: 'Tuticorin - Madurai Rd, Avaniyapuram, Madurai, Tamil Nadu 625012',
    latitude: 9.884520,
    longitude: 78.117644,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_tuticorin_dmart',
    name: 'Tuticorin DMart',
    address: '2nd St, Ettayapuram Rd, near Sami Fuel station, opp. to Velavan Market, Jothi Nagar, Thoothukudi, Tamil Nadu 628002',
    latitude: 8.823800,
    longitude: 78.129322,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_dindigul_dmart',
    name: 'Dindigul DMart',
    address: 'Annai Complex, 5 718, SH74, Hanifa Nagar, Seelapadi, Tamil Nadu 624001',
    latitude: 10.379985,
    longitude: 77.991707,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_cuddalore_dmart',
    name: 'Cuddalore DMart',
    address: 'Main Rd, Chavadi, Nellikuppam, Kondur, Tamil Nadu 607006',
    latitude: 11.765600,
    longitude: 79.742600,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_vellore_dmart',
    name: 'Vellore DMart',
    address: 'W5RX+W86, Perumugai, Vellore, Tamil Nadu 632009',
    latitude: 12.943637,
    longitude: 79.197433,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_kattupakkam_dmart',
    name: 'Kattupakkam DMart',
    address: '47, Mount Poonamallee Rd, Kamatchi Nagar, Mahalakshmi Nagar, Kattupakkam, Chennai, Tamil Nadu 600056',
    latitude: 13.042060,
    longitude: 80.125174,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_virugambakkam_dmart',
    name: 'Virugambakkam DMart',
    address: 'Chandra Metro Mall, Arcot Rd, Rajeswari Colony, Virugambakkam, Chennai, Tamil Nadu 600092',
    latitude: 13.046912,
    longitude: 80.190382,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_velachery_dmart',
    name: 'Velachery DMart',
    address: 'Grand Square mall, 46, 1st Main Rd, V.O.C Nagar, Doctor Seetaram Nagar, Velachery, Chennai, Tamil Nadu 600042',
    latitude: 12.971944,
    longitude: 80.220694,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_kundrathur_dmart',
    name: 'Kundrathur DMart',
    address: 'Kundrathur Main Rd, Kovur, Porur, Chennai, Kunrattur, Tamil Nadu 600128',
    latitude: 13.004615,
    longitude: 80.104186,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_annanagar_dmart',
    name: 'Annanagar DMart',
    address: 'Ampa Skyone, 1, Nelson Manickam Rd, Aminjikarai, Chennai, Tamil Nadu 600029',
    latitude: 13.073553,
    longitude: 80.221499,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_perungudi_dmart',
    name: 'Perungudi DMart',
    address: 'Rajiv Nagar, Perungudi, Chennai, Tamil Nadu 600096',
    latitude: 12.955703,
    longitude: 80.237079,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_thiruvallur_dmart',
    name: 'Thiruvallur DMart',
    address: 'Ikkadu, Chinnaekkadu, Tamil Nadu 602001',
    latitude: 13.147121,
    longitude: 79.910827,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_kovilpatti_dmart',
    name: 'Kovilpatti DMart',
    address: '5VHQ+7M, Ettayapuram Rd, Tittangulam, Tamil Nadu 628501',
    latitude: 9.172485,
    longitude: 77.893478,
    radiusMeters: 300,
    isActive: true,
  },
  {
    id: 'loc_tirunelveli_dmart',
    name: 'Tirunelveli DMart',
    address: 'PQF2+C2J, Tiruchendur Main Rd, Kamaraj Nagar, Palayankottai, Tirunelveli, Tamil Nadu 627002',
    latitude: 8.719652,
    longitude: 77.764432,
    radiusMeters: 300,
    isActive: true,
  },
];

export const INITIAL_LOCATIONS = OFFICIAL_ALL_LOCATIONS;

export const INITIAL_EMPLOYEES = [
  {
    id: 'emp_001',
    employeeCode: 'SSA-001',
    name: 'M. Senthil Kumar',
    email: 'senthil.ssa@gmail.com',
    phone: '+91 9842111222',
    password: 'Sakku@123',
    shift: 'Shift 1 (06:00 AM - 04:00 PM)' as const,
    emergencyContact: 'Kavitha (Wife) - +91 9842111223',
    address: 'Thillai Nagar, Trichy – 620018',
    bloodGroup: 'O+',
    designation: 'Senior Sales Executive',
    department: 'Sales & Distribution',
    assignedLocationId: 'loc_head_office',
    dateOfJoining: '2023-04-10',
    dateOfBirth: '1988-06-15',
    status: 'active' as const,
    monthlySalary: 21000,
  },
  {
    id: 'emp_002',
    employeeCode: 'SSA-002',
    name: 'R. Vigneshwaran',
    email: 'vignesh.ssa@gmail.com',
    phone: '+91 9789333444',
    password: 'Sakku@123',
    shift: 'Shift 1 (06:00 AM - 04:00 PM)' as const,
    emergencyContact: 'Rajaraman (Father) - +91 9789333445',
    address: 'Srirangam, Trichy – 620006',
    bloodGroup: 'B+',
    designation: 'Delivery & Logistics Lead',
    department: 'Logistics',
    assignedLocationId: 'loc_head_office',
    dateOfJoining: '2023-08-01',
    dateOfBirth: '1992-11-20',
    status: 'active' as const,
    monthlySalary: 19500,
  },
  {
    id: 'emp_003',
    employeeCode: 'SSA-003',
    name: 'K. Anand Babu',
    email: 'anand.ssa@gmail.com',
    phone: '+91 9443555666',
    password: 'Sakku@123',
    shift: 'Shift 2 (10:00 AM - 07:00 PM)' as const,
    emergencyContact: 'Sudha (Wife) - +91 9443555667',
    address: 'Palakkarai, Trichy – 620001',
    bloodGroup: 'A+',
    designation: 'Godown & Inventory Supervisor',
    department: 'Warehouse',
    assignedLocationId: 'loc_head_office',
    dateOfJoining: '2022-11-15',
    dateOfBirth: '1985-03-12',
    status: 'active' as const,
    monthlySalary: 18500,
  },
  {
    id: 'emp_004',
    employeeCode: 'SSA-004',
    name: 'S. Meenakshi',
    email: 'meenakshi.ssa@gmail.com',
    phone: '+91 9894777888',
    password: 'Sakku@123',
    shift: 'Shift 2 (10:00 AM - 07:00 PM)' as const,
    emergencyContact: 'Sundar (Father) - +91 9894777889',
    address: 'Ponmalai, Trichy – 620004',
    bloodGroup: 'AB+',
    designation: 'Billing & Accounts Specialist',
    department: 'Accounts',
    assignedLocationId: 'loc_head_office',
    dateOfJoining: '2024-01-05',
    dateOfBirth: '1995-09-24',
    status: 'active' as const,
    monthlySalary: 20000,
  },
];

export async function syncAllOfficialLocations() {
  for (const loc of OFFICIAL_ALL_LOCATIONS) {
    await setDoc(doc(db, 'work_locations', loc.id), {
      ...loc,
      createdAt: new Date().toISOString(),
    }, { merge: true });
  }
}

export async function bootstrapInitialDataIfEmpty(currentUserId?: string, currentUserEmail?: string) {
  try {
    // 1. Settings (only seed if general settings document does not exist yet)
    const settingsRef = doc(db, 'system_settings', 'general');
    const existingSettings = await getDoc(settingsRef);
    if (!existingSettings.exists()) {
      await setDoc(settingsRef, {
        ...DEFAULT_BUSINESS_INFO,
        updatedAt: new Date().toISOString(),
      });
    }

    // 2. Admins
    if (currentUserId && currentUserEmail) {
      const adminEmails = ['rasiarun2010@gmail.com', 'sakthisakku@gmail.com', 'darshanrupag@gmail.com'];
      if (adminEmails.includes(currentUserEmail.toLowerCase())) {
        await setDoc(doc(db, 'admins', currentUserId), {
          email: currentUserEmail,
          role: 'super_admin',
          createdAt: new Date().toISOString(),
        }, { merge: true });
      }
    }

    // 3. Work locations (only seed if collection is empty so manual edits/deletions persist)
    const locSnap = await getDocs(collection(db, 'work_locations'));
    if (locSnap.empty) {
      await syncAllOfficialLocations();
    }

    // 4. Check work shifts
    const shiftSnap = await getDocs(collection(db, 'work_shifts'));
    if (shiftSnap.empty) {
      for (const shift of DEFAULT_SHIFTS) {
        await setDoc(doc(db, 'work_shifts', shift.id), {
          ...shift,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    }

    // 5. Check government holidays
    const holidaySnap = await getDocs(collection(db, 'government_holidays'));
    if (holidaySnap.empty) {
      for (const hol of DEFAULT_GOVERNMENT_HOLIDAYS) {
        await setDoc(doc(db, 'government_holidays', hol.id), {
          ...hol,
          createdAt: new Date().toISOString(),
        });
      }
    }

    return true;
  } catch (error) {
    console.warn('Initial bootstrap check (expected if normal employee):', error);
    return false;
  }
}
