import { useState } from "react";
import {
  Download,
  PhoneIncoming,
  Smartphone,
  User,
  X,
  Check,
  MapPin,
  Compass,
} from "lucide-react";
import { AiraLocation, AiraProfile } from "../types";

interface SettingsModalProps {
  isOpen: boolean;
  profile: AiraProfile;
  location: AiraLocation | null;
  onRefreshLocation: () => void;
  onClose: () => void;
  onSaveProfile: (profile: AiraProfile) => void;
  onTestIncomingCall: () => void;
  onTestNamazWakeup: () => void;
  onDownloadAndroid: () => void;
}

export function SettingsModal({
  isOpen,
  profile,
  location,
  onRefreshLocation,
  onClose,
  onSaveProfile,
  onTestIncomingCall,
  onTestNamazWakeup,
  onDownloadAndroid,
}: SettingsModalProps) {
  const [userName, setUserName] = useState(profile.userName);
  const [primeName, setPrimeName] = useState(profile.primeName);
  const [primePhone, setPrimePhone] = useState(profile.primePhone);
  const [namazAutoWake, setNamazAutoWake] = useState(
    profile.namazAutoWake !== false
  );
  const [savedToast, setSavedToast] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      userName: userName.trim(),
      primeName: primeName.trim(),
      primePhone: primePhone.trim(),
      namazAutoWake,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="aira-settings-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-rose-950/50 dark:bg-[#0D1018]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-rose-950/40">
          <h2
            id="aira-settings-title"
            className="font-display text-lg font-semibold text-slate-900 dark:text-white"
          >
            Aira Settings &amp; Android Build
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[80vh] space-y-6 overflow-y-auto p-5">
          {/* Personal & Prime Contact */}
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <User className="h-3.5 w-3.5 text-[#FF1744]" />
              <span>Personalization &amp; Prime Contact</span>
            </div>

            <div>
              <label
                htmlFor="aira-user-name"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Your Name
              </label>
              <input
                id="aira-user-name"
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="e.g. Ali"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#FF1744] focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#141824] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="aira-prime-name"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Prime Contact Name
                </label>
                <input
                  id="aira-prime-name"
                  type="text"
                  value={primeName}
                  onChange={(e) => setPrimeName(e.target.value)}
                  placeholder="Close friend name"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#FF1744] focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#141824] dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="aira-prime-phone"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Prime Contact Phone
                </label>
                <input
                  id="aira-prime-phone"
                  type="tel"
                  value={primePhone}
                  onChange={(e) => setPrimePhone(e.target.value)}
                  placeholder="+92 300 0000000"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#FF1744] focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#141824] dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onTestIncomingCall();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#141824] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <PhoneIncoming className="h-3.5 w-3.5 text-[#FF1744]" />
                <span>Test Incoming Call AI</span>
              </button>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#FF1744] px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
              >
                {savedToast ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>Save Profile</span>
                )}
              </button>
            </div>
          </form>

          {/* Live Location & Namaz Auto Wake-Up */}
          <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <MapPin className="h-3.5 w-3.5 text-[#FF1744]" />
                <span>Live Location &amp; Namaz Auto Wake-Up</span>
              </div>
              <button
                type="button"
                onClick={onRefreshLocation}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#141824] dark:text-slate-200"
              >
                {location ? "Refresh GPS" : "Enable GPS"}
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {location
                ? `Active coordinates: ${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)} — used automatically for Namaz timings, nearest Masjids & travel time ("safar"), weather, and local news.`
                : "Allow location so Aira automatically knows local Namaz timings, nearest Masjids + travel time, weather, and news."}
            </p>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-[#141824]">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Auto Wake-Up at Namaz Time
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Aira wakes up automatically, speaks the time, &amp; finds nearby Masjids
                </div>
              </div>
              <input
                type="checkbox"
                checked={namazAutoWake}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setNamazAutoWake(checked);
                  onSaveProfile({
                    ...profile,
                    userName: userName.trim(),
                    primeName: primeName.trim(),
                    primePhone: primePhone.trim(),
                    namazAutoWake: checked,
                  });
                }}
                aria-label="Enable Auto Wake-Up at Namaz Time"
                className="h-4 w-4 accent-[#FF1744]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onTestNamazWakeup();
                onClose();
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#FF1744] hover:text-[#FF1744] dark:border-slate-800 dark:bg-[#141824] dark:text-slate-100"
            >
              <Compass className="h-3.5 w-3.5 text-[#FF1744]" />
              <span>Test Namaz Wake-Up &amp; Nearest Masjid Now</span>
            </button>
          </div>

          {/* Android Studio Project Export */}
          <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Smartphone className="h-3.5 w-3.5 text-[#FF1744]" />
              <span>Android APK Source Project (com.aira.assistant)</span>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Download the upgraded{" "}
              <strong className="font-semibold text-slate-900 dark:text-white">AIRA</strong>{" "}
              Kotlin project with Crimson Orb &amp; Waveform UI, Voice-First launch, Default Digital Assistant registration, Auto-Answer + User-Pickup Silence, parallel tasking, live local clock, GPS, and Google Search grounding. Push to GitHub to compile{" "}
              <span className="font-mono text-slate-800 dark:text-slate-200">app-debug.apk</span>{" "}
              via{" "}
              <span className="font-mono text-slate-800 dark:text-slate-200">.github/workflows/build-apk.yml</span>.
            </p>

            <button
              type="button"
              onClick={onDownloadAndroid}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
            >
              <Download className="h-4 w-4" />
              <span>Download AIRA Android Studio Project (.zip)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
