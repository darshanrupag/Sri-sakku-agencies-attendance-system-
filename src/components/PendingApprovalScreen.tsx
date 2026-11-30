import React, { useState } from 'react';
import { UserCheck, Phone, Mail, MapPin, RefreshCw, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const PendingApprovalScreen: React.FC = () => {
  const { user, refreshProfile, logout } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshProfile();
    setTimeout(() => setIsRefreshing(false), 800);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200 p-6 sm:p-8 text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4 border border-amber-200">
          <UserCheck className="w-8 h-8" />
        </div>

        <h2 className="text-xl font-bold text-slate-900">Authorization Required</h2>
        <p className="text-xs text-slate-600 mt-2">
          Your account <span className="font-semibold text-slate-900">({user?.email})</span> is currently not registered as an active employee or administrator for Sri Sakku Agencies.
        </p>

        <div className="my-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-2">
          <p className="font-bold text-slate-800 text-sm">Please Contact Administrator:</p>
          <p className="text-slate-600">
            Ask the Sri Sakku Agencies office to register your email in the employee directory.
          </p>
          <div className="pt-2 border-t border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 text-slate-700">
              <span className="font-semibold">Proprietor:</span> P. Ramachandran
            </div>
            <div className="flex items-center gap-2 text-rose-700 font-semibold">
              <Phone className="w-3.5 h-3.5" />
              <a href="tel:+919843064255" className="hover:underline">
                +91 9843064255
              </a>
            </div>
            <div className="flex items-center gap-2 text-slate-600">
              <Mail className="w-3.5 h-3.5" />
              <a href="mailto:sakthisakku@gmail.com" className="hover:underline">
                sakthisakku@gmail.com
              </a>
            </div>
            <div className="flex items-center gap-2 text-slate-500">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>Trichy – 620008, Tamil Nadu</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs shadow-sm transition active:scale-98 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Check Authorization Again</span>
          </button>

          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign In with Different Account</span>
          </button>
        </div>
      </div>
    </div>
  );
};
