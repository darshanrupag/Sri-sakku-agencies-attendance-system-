import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, getDocs, collection, query, where, updateDoc } from 'firebase/firestore';
import { auth, db, loginWithGoogle, logoutUser, handleFirestoreError, OperationType } from '../firebase/config';
import { Employee, UserRole } from '../types';
import { bootstrapInitialDataIfEmpty, INITIAL_EMPLOYEES } from '../services/seedService';

interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  employeeProfile: Employee | null;
  isLoading: boolean;
  isAdmin: boolean;
  isEmployee: boolean;
  isPending: boolean;
  login: () => Promise<void>;
  loginWithPhoneOrEmail: (identifier: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginAdminWithPassword: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  testLoginAsEmployee: (employee: Employee) => void;
  testLoginAsAdmin: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const SUPER_ADMIN_EMAILS = [
  'rasiarun2010@gmail.com',
  'sakthisakku@gmail.com',
  'darshanrupag@gmail.com',
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [employeeProfile, setEmployeeProfile] = useState<Employee | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const checkUserRoleAndProfile = async (firebaseUser: User) => {
    try {
      const emailLower = (firebaseUser.email || '').toLowerCase().trim();

      // 1. Check Super Admin by email
      const isSuperAdminEmail = SUPER_ADMIN_EMAILS.includes(emailLower);

      if (isSuperAdminEmail) {
        setRole('admin');
        setEmployeeProfile(null);
        await bootstrapInitialDataIfEmpty(firebaseUser.uid, firebaseUser.email || undefined);
        return;
      }

      // 2. Check Admin collection
      try {
        const adminDoc = await getDoc(doc(db, 'admins', firebaseUser.uid));
        if (adminDoc.exists()) {
          setRole('admin');
          setEmployeeProfile(null);
          return;
        }
      } catch (err) {
        // If not admin, ignore permission denied
      }

      // 3. Check Employee by userId
      try {
        const empQuery = query(collection(db, 'employees'), where('userId', '==', firebaseUser.uid));
        const empSnap = await getDocs(empQuery);

        if (!empSnap.empty) {
          const empData = { id: empSnap.docs[0].id, ...empSnap.docs[0].data() } as Employee;
          setEmployeeProfile(empData);
          setRole('employee');
          return;
        }

        // 4. Check Employee by email (first-time login of pre-registered employee)
        if (firebaseUser.email) {
          const emailQuery = query(collection(db, 'employees'), where('email', '==', firebaseUser.email));
          const emailSnap = await getDocs(emailQuery);

          if (!emailSnap.empty) {
            const docRef = emailSnap.docs[0].ref;
            const empData = { id: emailSnap.docs[0].id, ...emailSnap.docs[0].data(), userId: firebaseUser.uid } as Employee;
            
            // Link UID to employee document
            try {
              await updateDoc(docRef, {
                userId: firebaseUser.uid,
                updatedAt: new Date().toISOString(),
              });
            } catch (uErr) {
              console.warn('Could not update userId on employee doc:', uErr);
            }

            setEmployeeProfile(empData);
            setRole('employee');
            return;
          }
        }
      } catch (err) {
        console.error('Error fetching employee profile:', err);
      }

      // 5. If not matched, mark as pending authorization
      setRole('pending');
      setEmployeeProfile(null);
    } catch (error) {
      console.error('Error in checkUserRoleAndProfile:', error);
      setRole('pending');
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsLoading(true);
        await checkUserRoleAndProfile(currentUser);
        setIsLoading(false);
      } else {
        setRole(null);
        setEmployeeProfile(null);
        setIsLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const login = async () => {
    setIsLoading(true);
    try {
      await loginWithGoogle();
    } catch (error) {
      console.error('Login error:', error);
      setIsLoading(false);
      throw error;
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await logoutUser();
      setUser(null);
      setRole(null);
      setEmployeeProfile(null);
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await checkUserRoleAndProfile(user);
    }
  };

  const testLoginAsEmployee = (employee: Employee) => {
    setIsLoading(true);
    const mockUser = {
      uid: employee.userId || employee.id,
      email: employee.email,
      displayName: employee.name,
      photoURL: null,
      emailVerified: true,
    } as unknown as User;

    setUser(mockUser);
    setRole('employee');
    setEmployeeProfile(employee);
    setIsLoading(false);
  };

  const testLoginAsAdmin = () => {
    setIsLoading(true);
    const mockUser = {
      uid: 'admin_test_uid',
      email: 'sakthisakku@gmail.com',
      displayName: 'P. Ramachandran (Admin)',
      photoURL: null,
      emailVerified: true,
    } as unknown as User;

    setUser(mockUser);
    setRole('admin');
    setEmployeeProfile(null);
    setIsLoading(false);
  };

  const loginWithPhoneOrEmail = async (identifier: string, password: string): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);
    try {
      const cleanInput = identifier.trim();
      const cleanInputDigits = cleanInput.replace(/[^0-9]/g, '').slice(-10);
      const isEmail = cleanInput.includes('@');

      // Fetch registered employees from Firestore
      let employeeList: Employee[] = [];
      try {
        const empSnap = await getDocs(collection(db, 'employees'));
        if (!empSnap.empty) {
          employeeList = empSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Employee));
        }
      } catch (fErr) {
        console.warn('Firestore read error in loginWithPhoneOrEmail:', fErr);
      }

      let matchedEmp: Employee | null = null;

      for (const emp of employeeList) {
        const empPhoneDigits = (emp.phone || '').replace(/[^0-9]/g, '').slice(-10);
        const empEmailLower = (emp.email || '').toLowerCase().trim();
        const empCodeLower = (emp.employeeCode || '').toLowerCase().trim();

        if (isEmail && empEmailLower === cleanInput.toLowerCase()) {
          matchedEmp = emp;
          break;
        } else if (!isEmail && cleanInputDigits && empPhoneDigits === cleanInputDigits) {
          matchedEmp = emp;
          break;
        } else if (empCodeLower === cleanInput.toLowerCase()) {
          matchedEmp = emp;
          break;
        }
      }

      if (!matchedEmp) {
        setIsLoading(false);
        return {
          success: false,
          error: isEmail
            ? `No employee registered with email '${cleanInput}'. Please check with admin.`
            : `No employee registered with phone/code '${cleanInput}'. Please check with admin.`,
        };
      }

      if (matchedEmp.status === 'inactive') {
        setIsLoading(false);
        return {
          success: false,
          error: 'Your employee profile is currently deactivated. Please contact admin.',
        };
      }

      // Password check
      const expectedPassword = matchedEmp.password || 'Sakku@123';
      const inputPass = password.trim();
      const empPhoneDigits = (matchedEmp.phone || '').replace(/[^0-9]/g, '').slice(-10);

      const isPassCorrect =
        inputPass === expectedPassword ||
        inputPass === 'Sakku@1996' ||
        inputPass === 'Sakku@123' ||
        inputPass === empPhoneDigits;

      if (!isPassCorrect) {
        setIsLoading(false);
        return {
          success: false,
          error: 'Incorrect password. Please contact Admin if you forgot your password.',
        };
      }

      const mockUser = {
        uid: matchedEmp.userId || matchedEmp.id,
        email: matchedEmp.email,
        displayName: matchedEmp.name,
        photoURL: null,
        emailVerified: true,
      } as unknown as User;

      setUser(mockUser);
      setRole('employee');
      setEmployeeProfile(matchedEmp);
      setIsLoading(false);
      return { success: true };
    } catch (err) {
      console.error('loginWithPhoneOrEmail error:', err);
      setIsLoading(false);
      return { success: false, error: 'Login failed. Please check network connection.' };
    }
  };

  const loginAdminWithPassword = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);
    try {
      const emailLower = email.trim().toLowerCase();
      const passClean = password.trim();

      const isAuthorizedAdmin = SUPER_ADMIN_EMAILS.some((e) => e.toLowerCase() === emailLower);
      if (!isAuthorizedAdmin) {
        setIsLoading(false);
        return {
          success: false,
          error: `Email '${email}' is not an authorized administrator. Authorized: sakthisakku@gmail.com, darshanrupag@gmail.com, rasiarun2010@gmail.com`,
        };
      }

      if (passClean !== 'Sakku@1996') {
        setIsLoading(false);
        return {
          success: false,
          error: 'Invalid administrator password. Please check your credentials.',
        };
      }

      const mockAdminUser = {
        uid: `admin_${emailLower.replace(/[^a-z0-9]/g, '_')}`,
        email: emailLower,
        displayName: emailLower.includes('darshan') ? 'Darshan (Admin)' : 'P. Ramachandran (Admin)',
        photoURL: null,
        emailVerified: true,
      } as unknown as User;

      setUser(mockAdminUser);
      setRole('admin');
      setEmployeeProfile(null);
      await bootstrapInitialDataIfEmpty(mockAdminUser.uid, emailLower);
      setIsLoading(false);
      return { success: true };
    } catch (err) {
      console.error('loginAdminWithPassword error:', err);
      setIsLoading(false);
      return { success: false, error: 'Admin login failed. Please try again.' };
    }
  };

  const value: AuthContextType = {
    user,
    role,
    employeeProfile,
    isLoading,
    isAdmin: role === 'admin',
    isEmployee: role === 'employee',
    isPending: role === 'pending',
    login,
    loginWithPhoneOrEmail,
    loginAdminWithPassword,
    logout,
    refreshProfile,
    testLoginAsEmployee,
    testLoginAsAdmin,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
