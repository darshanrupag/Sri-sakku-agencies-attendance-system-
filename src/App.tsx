import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Header } from './components/Header';
import { LoginScreen } from './components/LoginScreen';
import { PendingApprovalScreen } from './components/PendingApprovalScreen';
import { EmployeeDashboard } from './components/EmployeeDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { testConnection } from './firebase/config';
import { bootstrapInitialDataIfEmpty } from './services/seedService';

const MainApp: React.FC = () => {
  const { user, role, isLoading, isAdmin, isPending } = useAuth();
  const [homeNavTick, setHomeNavTick] = useState(0);

  const handleNavigateHome = () => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setHomeNavTick((t) => t + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    // 1. Verify Firestore connection per guidelines and ensure initial data exists
    testConnection().then(() => {
      bootstrapInitialDataIfEmpty().catch(() => {});
    });

    // 2. Register Service Worker for PWA
    if ('serviceWorker' in navigator && process.env.NODE_ENV !== 'development') {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('Service Worker registration:', err);
      });
    }
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4">
        <div className="w-14 h-14 rounded-2xl bg-white p-2 shadow-lg border border-slate-200 flex items-center justify-center mb-4">
          <img
            src="/assets/aistudio/LOGO_f75a8696.jpg"
            alt="Sri Sakku Agencies"
            className="h-10 w-auto object-contain animate-pulse"
          />
        </div>
        <div className="w-6 h-6 border-2 border-rose-700 border-t-transparent rounded-full animate-spin mb-2" />
        <p className="text-xs font-semibold text-slate-700">Connecting to Sri Sakku Agencies Attendance System...</p>
      </div>
    );
  }

  // Unauthenticated -> Show Login Screen
  if (!user) {
    return <LoginScreen />;
  }

  // Authenticated but unauthorized employee -> Show Pending Screen
  if (isPending) {
    return <PendingApprovalScreen />;
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col selection:bg-rose-100 selection:text-rose-900">
      <Header onLogoClick={handleNavigateHome} />

      {/* Main Workspace */}
      <main className="flex-1 pb-10">
        {isAdmin ? (
          <AdminDashboard homeNavTick={homeNavTick} />
        ) : (
          <EmployeeDashboard homeNavTick={homeNavTick} />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-3.5 px-4 text-center text-xs text-slate-500">
        <p className="font-semibold text-slate-700">Sri Sakku Agencies • Sakthi Masala Agency</p>
        <p className="mt-0.5 text-[11px] text-slate-400">
          Head Office: 28, Subjail Road, Mailam Sandhai, Trichy – 620008 • Contact: +91 9843064255
        </p>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
