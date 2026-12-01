import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileArchive,
  Laptop,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  onOpenInstallHub?: () => void;
}

export function PWAInstallButton({ compact = false, onOpenInstallHub }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallModal, setShowInstallModal] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (onOpenInstallHub) {
            setShowInstallModal(true);
          } else if (isInstallable) {
            void install();
          } else {
            setShowInstallModal(true);
          }
        }}
        className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 hover:from-cyan-400 hover:to-violet-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 shadow-[0_0_16px_rgba(34,211,238,0.28)]"
      >
        <Download className="w-3.5 h-3.5" />
        {compact ? 'Get App' : 'Get App (PC + Phone)'}
      </button>

      {showInstallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-cyan-500/30 bg-[#0A1024] p-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-white">
                  Install MAYA AI — Laptop & Phone
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Apne device ke hisaab se ek click mein MAYA AI install karein Jaan:
                </p>
              </div>
              <button
                type="button"
                aria-label="Close install modal"
                onClick={() => setShowInstallModal(false)}
                className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Laptop Double-Click Installer */}
            <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-cyan-100">
                <Laptop className="w-4 h-4 text-cyan-400 shrink-0" />
                Windows 10/11 Laptop — Double-Click App Installer
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Saari files is ek file me combined hain. Download karke double-click karein — Laptop par Desktop app + Desktop shortcut (`MAYA AI`) banakar launch kar degi.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href="/api/download/windows-installer"
                  download="MAYA-AI-AllInOne-Installer.cmd"
                  className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Single-File Installer (.cmd)
                </a>
                <a
                  href="/api/download/windows-bundle.zip"
                  download="MAYA-AI-Windows-Bundle.zip"
                  className="px-3 py-2 rounded-lg border border-violet-400/40 bg-violet-500/15 hover:bg-violet-500/25 text-violet-100 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <FileArchive className="w-3.5 h-3.5" />
                  Backup ZIP (.zip)
                </a>
              </div>
            </div>

            {/* Mobile Phone & Instant Browser App */}
            <div className="rounded-xl border border-pink-400/35 bg-pink-500/10 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-pink-100">
                <Smartphone className="w-4 h-4 text-pink-400 shrink-0" />
                Mobile Phone (Android / iPhone) & Browser App
              </div>
              {isInstalled ? (
                <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  MAYA AI pehle se App mode mein installed hai!
                </div>
              ) : isInstallable ? (
                <div className="space-y-2">
                  <p className="text-xs text-slate-300">
                    1 tap mein apne phone ya laptop browser se app install karein:
                  </p>
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="px-4 py-2 rounded-lg bg-pink-500 hover:bg-pink-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Install App Now (1 Tap)
                  </button>
                </div>
              ) : isIOS ? (
                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong>iPhone / iPad Safari:</strong> Neeche <strong>Share</strong> icon tap karein → <strong>Add to Home Screen</strong> → <strong>Add</strong> dabate hi app install ho jayegi!
                </p>
              ) : (
                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong>Android Chrome / Windows Edge:</strong> Browser ke top-right menu (⋮) me <strong>Install app / Add to Home screen</strong> par tap karein — turant app icon ban jayega!
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              {onOpenInstallHub && (
                <button
                  type="button"
                  onClick={() => {
                    setShowInstallModal(false);
                    onOpenInstallHub();
                  }}
                  className="text-xs text-cyan-300 hover:underline"
                >
                  Open Full Setup Settings
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                className="ml-auto px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      Offline Mode — Cached UI loaded
    </div>
  );
}
