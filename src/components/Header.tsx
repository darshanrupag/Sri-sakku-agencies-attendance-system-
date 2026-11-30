import React, { useState, useEffect } from 'react';
import { LogOut, ShieldCheck, User as UserIcon, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  onLogoClick?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onLogoClick }) => {
  const { user, role, employeeProfile, logout } = useAuth();
  const [currentTime, setCurrentTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleLogoPress = () => {
    if (onLogoClick) {
      onLogoClick();
    } else {
      window.location.href = '/';
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20">
          {/* Brand Logo & Details (Clicking redirects to Home Page) */}
          <button
            type="button"
            onClick={handleLogoPress}
            title="Go to Home Page"
            className="flex items-center gap-2.5 sm:gap-4 min-w-0 text-left group cursor-pointer focus:outline-none rounded-xl p-1 -ml-1 hover:bg-slate-50 transition"
          >
            <div className="flex-shrink-0 flex items-center bg-white rounded-lg p-1 border border-slate-100 shadow-xs group-hover:border-rose-200 transition">
              <img
                src="/assets/aistudio/LOGO_f75a8696.jpg"
                alt="Sri Sakku Agencies"
                className="h-10 sm:h-12 w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-rose-700 tracking-tight truncate transition">
                  Sri Sakku Agencies
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                  Sakthi Masala Agency
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate flex items-center gap-1">
                <span>28, Subjail Road, Mailam Sandhai, Trichy – 620008</span>
                <span className="text-slate-300">•</span>
                <span className="hidden md:inline text-slate-600">Proprietor: P. Ramachandran</span>
              </p>
            </div>
          </button>

          {/* Right Controls: Live Time, Install Button, User Info & Logout */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Live Time Display */}
            <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono font-medium text-slate-700">
              <Clock className="w-3.5 h-3.5 text-rose-600" />
              <span>{currentTime}</span>
            </div>

            {/* PWA Install Button */}
            <PWAInstallButton />

            {/* User Profile / Status */}
            {user && (
              <div className="flex items-center gap-2 pl-1 sm:pl-2 border-l border-slate-200">
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-xs font-semibold text-slate-900 max-w-[130px] truncate">
                    {employeeProfile?.name || user.displayName || user.email?.split('@')[0]}
                  </span>
                  <div className="flex items-center justify-end gap-1">
                    {role === 'admin' ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                        <ShieldCheck className="w-2.5 h-2.5" />
                        Admin
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-slate-500">
                        {employeeProfile?.employeeCode || 'Employee'}
                      </span>
                    )}
                  </div>
                </div>

                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Profile'}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full ring-2 ring-rose-600/20 object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 ring-2 ring-slate-200">
                    <UserIcon className="w-4 h-4" />
                  </div>
                )}

                <button
                  onClick={logout}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 text-xs font-semibold transition"
                  title="Sign Out / Switch Mode"
                >
                  <LogOut className="w-4 h-4 text-rose-600" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
