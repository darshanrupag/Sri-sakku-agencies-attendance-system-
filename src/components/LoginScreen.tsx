import React, { useState } from 'react';
import {
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Lock,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

export const LoginScreen: React.FC = () => {
  const { login, loginWithPhoneOrEmail, loginAdminWithPassword } = useAuth();
  const [loginTab, setLoginTab] = useState<'employee' | 'admin'>('employee');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Employee Phone / Email login state
  const [empIdentifier, setEmpIdentifier] = useState('');
  const [empPassword, setEmpPassword] = useState('');
  const [isEmpLoggingIn, setIsEmpLoggingIn] = useState(false);

  // Admin login state
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [isAdminLoggingIn, setIsAdminLoggingIn] = useState(false);

  const handleEmployeeLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empIdentifier.trim() || !empPassword.trim()) {
      setErrorMessage('Please enter both mobile number/email and password.');
      return;
    }

    setIsEmpLoggingIn(true);
    setErrorMessage(null);

    const res = await loginWithPhoneOrEmail(empIdentifier, empPassword);
    if (!res.success) {
      setErrorMessage(res.error || 'Login failed. Please check credentials.');
    }
    setIsEmpLoggingIn(false);
  };

  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminEmail.trim() || !adminPassword.trim()) {
      setErrorMessage('Please enter both admin email and password.');
      return;
    }

    setIsAdminLoggingIn(true);
    setErrorMessage(null);

    const res = await loginAdminWithPassword(adminEmail, adminPassword);
    if (!res.success) {
      setErrorMessage(res.error || 'Admin login failed. Please check credentials.');
    }
    setIsAdminLoggingIn(false);
  };

  const handleGoogleLogin = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await login();
    } catch (err: unknown) {
      console.error('Google Sign In error:', err);
      let msg = 'Sign-in failed. Please try again.';
      if (err instanceof Error) {
        if (err.message.includes('token-service-api') || err.message.includes('securetoken')) {
          msg = 'Google Auth Token Service is not enabled on this cloud project. Please use Email/Phone and Password login with your credentials.';
        } else if (err.message.includes('popup-closed-by-user')) {
          msg = 'Sign-in popup was closed. Please try again.';
        } else if (err.message.includes('network-request-failed')) {
          msg = 'Network connection problem. Please verify your internet connection.';
        } else {
          msg = err.message;
        }
      }
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-between selection:bg-rose-100 selection:text-rose-900">
      {/* Top Banner */}
      <div className="bg-white border-b border-slate-200 py-2.5 px-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-bold text-rose-700">Head Office:</span>
            <span>28, Subjail Road, Mailam Sandhai, Trichy – 620008</span>
          </div>
          <PWAInstallButton />
        </div>
      </div>

      {/* Main Content Card */}
      <div className="flex-1 flex items-center justify-center p-3 sm:p-6">
        <div className="w-full max-w-lg bg-white rounded-3xl shadow-xl border border-slate-200/90 overflow-hidden my-4">
          {/* Header Accent Bar */}
          <div className="h-2 bg-gradient-to-r from-rose-700 via-rose-600 to-amber-500" />

          <div className="p-5 sm:p-7">
            {/* Brand Logo & Presentation */}
            <div className="flex flex-col items-center text-center">
              <button
                type="button"
                onClick={() => {
                  if (window.location.pathname !== '/') {
                    window.history.pushState({}, '', '/');
                  }
                  setLoginTab('employee');
                  setErrorMessage(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                title="Go to Home Page"
                className="bg-slate-50 hover:bg-rose-50/50 p-2.5 rounded-2xl border border-slate-100 hover:border-rose-200 shadow-xs mb-2 cursor-pointer transition"
              >
                <img
                  src="/assets/aistudio/LOGO_f75a8696.jpg"
                  alt="Sri Sakku Agencies Logo"
                  className="h-14 sm:h-16 w-auto object-contain"
                />
              </button>

              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Sri Sakku Agencies
              </h2>
              <p className="text-xs font-semibold text-rose-700 tracking-wide uppercase mt-0.5">
                Sakthi Masala Agency
              </p>
              <p className="text-xs text-slate-500 mt-1">
                GPS Attendance & Workforce Management
              </p>
            </div>

            {/* TAB SELECTOR: EMPLOYEE VS ADMIN */}
            <div className="mt-5 p-1 bg-slate-100 rounded-2xl grid grid-cols-2 gap-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setLoginTab('employee');
                  setErrorMessage(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl transition ${
                  loginTab === 'employee'
                    ? 'bg-rose-700 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>Employee Login</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLoginTab('admin');
                  setErrorMessage(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl transition ${
                  loginTab === 'admin'
                    ? 'bg-rose-700 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Admin Login</span>
              </button>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* TAB 1: EMPLOYEE LOGIN CONTENT */}
            {loginTab === 'employee' && (
              <div className="mt-5 space-y-4">
                <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-100 text-xs text-rose-950">
                  <p className="font-bold flex items-center gap-1.5 text-rose-800">
                    <Smartphone className="w-4 h-4" />
                    <span>Employee Attendance Login</span>
                  </p>
                  <p className="mt-0.5 text-slate-600 text-[11px]">
                    Log in with your registered mobile phone number or email address and password.
                  </p>
                </div>

                {/* Direct Phone / Email + Password Form */}
                <form onSubmit={handleEmployeeLoginSubmit} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Registered Mobile Number or Email
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Phone className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="text"
                        required
                        value={empIdentifier}
                        onChange={(e) => setEmpIdentifier(e.target.value)}
                        placeholder="Mobile phone number or email address"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:outline-rose-600 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="password"
                        required
                        value={empPassword}
                        onChange={(e) => setEmpPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:outline-rose-600 text-xs"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isEmpLoggingIn}
                    className="w-full py-3 px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold flex items-center justify-center gap-2 shadow-sm transition active:scale-98 disabled:opacity-50 text-xs"
                  >
                    {isEmpLoggingIn ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <LogIn className="w-4 h-4" />
                    )}
                    <span>Sign In with Phone / Email</span>
                  </button>
                </form>

                {/* Google Sign-in Alternative for Employee */}
                <div className="pt-1">
                  <div className="flex items-center gap-2 mb-3 text-slate-400 text-[11px]">
                    <span className="h-px bg-slate-200 flex-1" />
                    <span>OR SIGN IN WITH GOOGLE</span>
                    <span className="h-px bg-slate-200 flex-1" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={isSubmitting}
                    className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold border border-slate-300 hover:border-slate-400 shadow-xs transition-all active:scale-[0.99] text-xs"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.14z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                      />
                    </svg>
                    <span>Sign in with Employee Google ID</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: ADMIN LOGIN CONTENT */}
            {loginTab === 'admin' && (
              <div className="mt-5 space-y-4">
                <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950">
                  <p className="font-bold flex items-center gap-1.5 text-amber-900">
                    <ShieldCheck className="w-4 h-4 text-amber-700" />
                    <span>Proprietor & Management Console</span>
                  </p>
                  <p className="mt-0.5 text-slate-600 text-[11px]">
                    Sign in with authorized agency administrator credentials.
                  </p>
                </div>

                {/* Admin Direct Login Form */}
                <form onSubmit={handleAdminLoginSubmit} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Authorized Admin Email
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Mail className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="Enter authorized admin email"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:outline-rose-600 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Admin Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="password"
                        required
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Enter admin password"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:outline-rose-600 text-xs"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isAdminLoggingIn}
                    className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-black text-white font-bold flex items-center justify-center gap-2 shadow-sm transition active:scale-98 disabled:opacity-50 text-xs"
                  >
                    {isAdminLoggingIn ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-amber-400" />
                    )}
                    <span>Sign In to Admin Console</span>
                  </button>
                </form>

                {/* Google Sign-in for Admin */}
                <div className="pt-1">
                  <div className="flex items-center gap-2 mb-3 text-slate-400 text-[11px]">
                    <span className="h-px bg-slate-200 flex-1" />
                    <span>OR SIGN IN WITH GOOGLE</span>
                    <span className="h-px bg-slate-200 flex-1" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={isSubmitting}
                    className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold border border-slate-300 hover:border-slate-400 shadow-xs transition-all active:scale-[0.99] text-xs"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.14z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                      />
                    </svg>
                    <span>Admin Google Sign-In</span>
                  </button>
                </div>
              </div>
            )}

            {/* Business Contact Card */}
            <div className="mt-6 pt-4 border-t border-slate-100 bg-slate-50 -mx-5 -mb-5 sm:-mx-7 sm:-mb-7 p-4 sm:px-7 text-xs text-slate-600 space-y-1.5">
              <div className="font-semibold text-slate-800 flex items-center justify-between">
                <span>Sri Sakku Agencies</span>
                <span className="text-[11px] font-normal text-slate-500">Proprietor: P. Ramachandran</span>
              </div>
              <div className="flex items-center gap-2 text-slate-500">
                <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span className="truncate">28, Subjail Road, Mailam Sandhai, Trichy – 620008</span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <a
                  href="tel:+919843064255"
                  className="flex items-center gap-1.5 text-rose-700 hover:text-rose-800 font-medium"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>+91 9843064255</span>
                </a>
                <a
                  href="mailto:sakthisakku@gmail.com"
                  className="flex items-center gap-1.5 text-slate-600 hover:text-slate-800 font-medium"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>sakthisakku@gmail.com</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal / Watermark */}
      <div className="py-2.5 text-center text-xs text-slate-500">
        © 2026 Sri Sakku Agencies • Authorized Agency for Sakthi Masala • Trichy
      </div>
    </div>
  );
};
