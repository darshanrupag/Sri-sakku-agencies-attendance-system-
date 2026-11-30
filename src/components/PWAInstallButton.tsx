import React, { useState } from 'react';
import { Download, Smartphone, X, CheckCircle2, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    const success = await install();
    if (success) {
      setInstallSuccess(true);
      setTimeout(() => setInstallSuccess(false), 4000);
    }
  };

  return (
    <>
      {isInstallable && (
        <button
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all active:scale-95"
          title="Install App on Phone"
        >
          <Download className="w-4 h-4" />
          <span>Install App</span>
        </button>
      )}

      {isIOS && (
        <button
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition-all active:scale-95"
          title="Add to iPhone Home Screen"
        >
          <Smartphone className="w-4 h-4 text-rose-600" />
          <span>Install on iOS</span>
        </button>
      )}

      {installSuccess && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 bg-emerald-600 text-white px-4 py-2.5 rounded-xl shadow-xl text-sm font-medium">
          <CheckCircle2 className="w-5 h-5" />
          <span>App installed successfully on your device!</span>
        </div>
      )}

      {/* iOS Installation Instruction Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-white p-1 border border-slate-200 flex items-center justify-center shadow-xs shrink-0">
                  <img
                    src="/assets/aistudio/LOGO_f75a8696.jpg"
                    alt="Sri Sakku Agencies"
                    className="h-7 w-auto object-contain"
                  />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Install on iPhone / iPad</h3>
                  <p className="text-xs text-rose-700 font-medium">Sri Sakku Agencies</p>
                </div>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-slate-700">
              <div className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-700 text-white font-bold text-xs">
                  1
                </span>
                <div>
                  <p className="font-semibold text-slate-900">Tap the Share button</p>
                  <p className="text-slate-500 mt-0.5 flex items-center gap-1">
                    At the bottom bar of Safari, tap the <Share className="w-3.5 h-3.5 inline text-blue-600" /> icon.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-700 text-white font-bold text-xs">
                  2
                </span>
                <div>
                  <p className="font-semibold text-slate-900">Add to Home Screen</p>
                  <p className="text-slate-500 mt-0.5">
                    Scroll down in the share sheet and tap <strong>"Add to Home Screen"</strong>.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-700 text-white font-bold text-xs">
                  3
                </span>
                <div>
                  <p className="font-semibold text-slate-900">Tap "Add"</p>
                  <p className="text-slate-500 mt-0.5">
                    Tap Add in the top-right corner. The Sri Sakku icon will appear on your home screen!
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-xl bg-rose-700 hover:bg-rose-800 text-white py-2.5 text-xs font-semibold shadow-sm transition"
            >
              Got It, Thanks!
            </button>
          </div>
        </div>
      )}
    </>
  );
};
