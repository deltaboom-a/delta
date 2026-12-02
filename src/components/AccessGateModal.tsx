import React, { useEffect, useState } from 'react';
import { ShieldAlert, Lock, KeyRound, Eye, EyeOff } from 'lucide-react';
import { getActiveLockUntil, verifyAccessPasscode } from '../game/accessGate';

interface AccessGateModalProps {
  onUnlock: () => void;
}

export const AccessGateModal: React.FC<AccessGateModalProps> = ({ onUnlock }) => {
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number | null>(() => getActiveLockUntil());
  const [errorMsg, setErrorMsg] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const isLocked = lockedUntil !== null && lockedUntil > now;
  const remainingSec = isLocked ? Math.max(1, Math.ceil((lockedUntil - now) / 1000)) : 0;

  useEffect(() => {
    if (!lockedUntil) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= lockedUntil) {
        setLockedUntil(null);
        setErrorMsg('');
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [lockedUntil]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = verifyAccessPasscode(passcode, Date.now());
    if (result.status === 'unlocked') {
      setErrorMsg('');
      onUnlock();
      return;
    }
    if (result.status === 'locked') {
      setPasscode('');
      setLockedUntil(result.lockedUntil);
      setNow(Date.now());
      setErrorMsg(result.message);
      return;
    }
    setErrorMsg(result.message);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between p-4 sm:p-8 bg-black/75">
      {/* Studio Brand Bar */}
      <div className="flex items-center justify-center sm:justify-start">
        <div className="flex items-center gap-3 px-3.5 py-2 bg-[#0d1117]/95 border border-slate-700/80">
          <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
            <polygon points="16,2 29,9 16,16 3,9" fill="#f59e0b" />
            <polygon points="3,9 16,16 16,30 3,23" fill="#b45309" />
            <polygon points="29,9 16,16 16,30 29,23" fill="#d97706" />
          </svg>
          <div>
            <div className="font-display text-sm sm:text-base font-bold tracking-wider text-amber-400">
              DELTA?!BOOM! STUDIOS
            </div>
            <div className="text-[11px] text-slate-400">
              Block World Engine · Güvenlik Doğrulaması
            </div>
          </div>
        </div>
      </div>

      {/* Centered Access Gate Card */}
      <div className="w-full max-w-md mx-auto my-auto">
        <div
          className={`voxel-panel p-6 sm:p-8 text-center space-y-5 border-2 ${
            isLocked ? 'border-rose-500/80' : 'border-amber-500/60'
          }`}
        >
          <div className="flex justify-center">
            <div
              className={`w-14 h-14 flex items-center justify-center border-2 ${
                isLocked
                  ? 'bg-rose-950/70 border-rose-500 text-rose-400'
                  : 'bg-amber-950/60 border-amber-500 text-amber-400'
              }`}
            >
              {isLocked ? <ShieldAlert className="w-7 h-7" /> : <Lock className="w-7 h-7" />}
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white">
              {isLocked ? 'SİSTEM KİLİTLENDİ' : 'DELTA?!BOOM! MUSUN?'}
            </h1>
            <p className={`text-sm leading-relaxed ${isLocked ? 'text-rose-300' : 'text-slate-300'}`}>
              {isLocked
                ? 'Yanlış şifre girildi! Güvenlik nedeniyle sistem kilitlendi.'
                : 'Eğer Deltaboomsan şifreni gir ve eğer yanlış şifre girersen sistem kitlitlencektir'}
            </p>
          </div>

          {isLocked ? (
            <div className="p-4 bg-rose-950/50 border border-rose-500/50 space-y-1.5">
              <div className="text-xs uppercase tracking-wider font-bold text-rose-300">
                Erişim Engellendi
              </div>
              <div className="font-mono-num text-2xl font-bold text-white">
                {remainingSec} sn
              </div>
              <div className="text-xs text-rose-200/80">
                Sistem kilidinin açılması için kalan süre
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="access-passcode"
                  className="block text-sm font-display font-bold tracking-wide text-amber-400"
                >
                  Şifre:
                </label>
                <div className="relative">
                  <input
                    id="access-passcode"
                    type={showPasscode ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="off"
                    autoFocus
                    value={passcode}
                    onChange={(e) => {
                      setPasscode(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Şifreyi girin"
                    className="w-full px-4 py-3 pr-11 text-center font-mono-num text-lg tracking-widest bg-slate-950 border-2 border-slate-700 focus:border-amber-400 text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? 'Şifreyi Gizle' : 'Şifreyi Göster'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="text-xs font-semibold text-rose-400" role="alert">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                className="voxel-btn w-full flex items-center justify-center gap-2 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>Giriş Yap</span>
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="h-6" />
    </div>
  );
};
