'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useAuth } from '@/lib/auth/context';
import * as authService from '@/lib/services/auth.service';
import { OrgLogo } from '@/components/shared/org-logo';
import {
  KeyRound,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  Eye,
  EyeOff,
  Smartphone,
  Info,
  Lock,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';

const loginSchema = z.object({
  accessCode: z.string().min(1, 'Access code is required'),
  totpCode: z.string().optional(),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [totpRequired, setTotpRequired] = useState(false);
  const [totpDigits, setTotpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [isVerified, setIsVerified] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [lockSecondsLeft, setLockSecondsLeft] = useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      accessCode: '',
      totpCode: '',
    },
  });

  // Read redirect reason (?reason=idle | ?reason=expired) without useSearchParams
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reason = params.get('reason');
    if (reason === 'idle') {
      setInfoMessage('You were signed out due to inactivity.');
    } else if (reason === 'expired') {
      setInfoMessage('Please sign in to continue.');
    }
  }, []);

  // Check whether 2FA (TOTP) or a temporary lockout is active
  useEffect(() => {
    let active = true;
    (async () => {
      const status = await authService.fetchAuthStatus();
      if (!active || !status) return;
      setTotpRequired(status.totpRequired);
      if (status.lockedUntil > Date.now()) {
        setLockedUntil(status.lockedUntil);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Live countdown when locked out
  useEffect(() => {
    if (lockedUntil <= Date.now()) {
      setLockSecondsLeft(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setLockSecondsLeft(left);
      if (left <= 0) {
        setLockedUntil(0);
        setErrorMessage(null);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [lockedUntil]);

  const isLockedOut = lockSecondsLeft > 0;
  const formattedLockTime = `${Math.floor(lockSecondsLeft / 60)}:${String(lockSecondsLeft % 60).padStart(2, '0')}`;

  const handleCapsCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      setTotpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split('');
      setTotpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i++) {
          next[i] = chars[i] ?? (i >= index ? '' : next[i]);
        }
        return next;
      });
      const focusIdx = Math.min(5, chars.length - 1);
      digitRefs.current[focusIdx]?.focus();
      return;
    }

    setTotpDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < 5) {
      digitRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!totpDigits[index] && index > 0) {
        e.preventDefault();
        setTotpDigits((prev) => {
          const next = [...prev];
          next[index - 1] = '';
          return next;
        });
        digitRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      digitRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      digitRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const chars = pasted.split('');
    setTotpDigits([
      chars[0] ?? '',
      chars[1] ?? '',
      chars[2] ?? '',
      chars[3] ?? '',
      chars[4] ?? '',
      chars[5] ?? '',
    ]);
    digitRefs.current[Math.min(5, chars.length - 1)]?.focus();
  };

  const onSubmit = async (data: LoginFormData) => {
    if (isLockedOut || isVerified) return;
    setIsLoading(true);
    setErrorMessage(null);
    setInfoMessage(null);
    const totpValue = totpDigits.join('').trim() || undefined;
    try {
      const result = await login(data.accessCode, totpValue, {
        delayRedirectMs: 1200,
        onVerified: () => setIsVerified(true),
      });
      if (!result.success) {
        setIsVerified(false);
        setErrorMessage(result.error || 'Authentication failed');
        if (result.lockedUntil && result.lockedUntil > Date.now()) {
          setLockedUntil(result.lockedUntil);
        }
      }
    } catch {
      setIsVerified(false);
      setErrorMessage('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const orgs = [
    {
      code: 'HAIR',
      name: 'Strand & Co. by JACOH',
      dot: '#D4622B',
      url: 'https://strandnco.vercel.app/',
      domain: 'strandnco.vercel.app',
    },
    {
      code: 'SHOE',
      name: 'JACOH Step',
      dot: '#A8556B',
      url: 'https://jacoh-step.vercel.app/',
      domain: 'jacoh-step.vercel.app',
    },
    {
      code: 'CLOTHING',
      name: 'JACOH Apparel',
      dot: '#E8A06F',
      url: 'https://jacoh.vercel.app/',
      domain: 'jacoh.vercel.app',
    },
  ];

  return (
    <div className="min-h-screen flex overflow-hidden font-sans">

      {/* ══════════════════════════════════════════════════════
          LEFT PANEL — Brand identity
      ══════════════════════════════════════════════════════ */}
      <div
        className="hidden lg:flex lg:w-[52%] relative flex-col justify-between p-14 overflow-hidden animate-fade-in-left"
        style={{
          background:
            'linear-gradient(160deg, #2E0A17 0%, #5A1A2E 40%, #7A2840 70%, #3D0E1E 100%)',
        }}
      >
        {/* Large ambient orbs */}
        <div
          className="animate-orb-drift pointer-events-none absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(212,98,43,0.22) 0%, transparent 65%)',
          }}
        />
        <div
          className="animate-orb-drift-2 pointer-events-none absolute -bottom-48 right-0 w-[600px] h-[600px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(90,26,46,0.35) 0%, transparent 60%)',
          }}
        />

        {/* Fine dot-grid texture */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(circle, #fff 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        {/* Diagonal accent stripe */}
        <div
          className="pointer-events-none absolute top-0 right-0 w-px h-full opacity-20"
          style={{
            background:
              'linear-gradient(to bottom, transparent 0%, #D4622B 30%, #D4622B 70%, transparent 100%)',
          }}
        />

        {/* ─── TOP: Logo + wordmark ─── */}
        <div className="relative z-10 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
          {/* Emblem Badge */}
          <div className="relative inline-block mb-8">
            {/* Ambient backlight glow */}
            <div
              className="absolute -inset-2 rounded-3xl opacity-60 blur-lg pointer-events-none"
              style={{
                background: 'radial-gradient(circle, #D4622B 0%, rgba(90, 26, 46, 0) 70%)',
              }}
            />
            {/* Crisp white badge to maximize contrast of both maroon and orange emblem petals */}
            <div
              className="relative w-24 h-24 rounded-2xl bg-white flex items-center justify-center p-3.5 shadow-2xl transition-all duration-300 hover:scale-105"
              style={{
                border: '1.5px solid rgba(255, 255, 255, 0.85)',
                boxShadow:
                  '0 20px 35px -8px rgba(0, 0, 0, 0.45), 0 0 25px rgba(212, 98, 43, 0.3)',
              }}
            >
              {/* Using standard img with transparent PNG to guarantee immediate load & zero Next.js proxy quirks */}
              <img
                src="/jacoh-emblem-transparent.png"
                alt="JACOH Emblem"
                className="w-full h-full object-contain filter drop-shadow-sm select-none"
                loading="eager"
              />
            </div>
          </div>

          {/* Wordmark */}
          <div>
            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-5xl font-black text-white tracking-tight leading-none">
                JACOH
              </span>
              <span
                className="text-sm font-bold tracking-[0.2em] uppercase"
                style={{ color: '#D4622B' }}
              >
                Corp
              </span>
            </div>
            <p className="text-[#F6DCCB]/60 text-sm font-medium leading-relaxed max-w-xs mt-3">
              Centralized multi-organization<br />enterprise management platform
            </p>
          </div>
        </div>

        {/* ─── MIDDLE: Divider + orgs ─── */}
        <div className="relative z-10 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
          {/* Thin divider */}
          <div className="flex items-center gap-4 mb-6">
            <div className="flex-1 h-px bg-white/15" />
            <span className="text-xs font-semibold tracking-[0.22em] text-[#F6DCCB]/60 uppercase">
              Organizations
            </span>
            <div className="flex-1 h-px bg-white/15" />
          </div>

          <div className="space-y-2">
            {orgs.map((org, i) => (
              <a
                key={org.name}
                href={org.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-4 px-3 py-2 -mx-3 rounded-2xl hover:bg-white/10 transition-all duration-200 group cursor-pointer"
                style={{ animationDelay: `${0.4 + i * 0.08}s` }}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <OrgLogo
                    orgCode={org.code}
                    orgName={org.name}
                    size="xl"
                    className="shadow-md ring-1 ring-white/25 group-hover:scale-105 transition-transform"
                  />
                  <div className="min-w-0">
                    <span className="block text-white/90 text-lg font-semibold tracking-tight group-hover:text-white transition-colors truncate">
                      {org.name}
                    </span>
                    <span className="block text-xs text-[#F6DCCB]/55 group-hover:text-[#F6DCCB]/85 transition-colors truncate">
                      {org.domain}
                    </span>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-[#F6DCCB]/40 group-hover:text-[#F6DCCB] group-hover:translate-x-0.5 transition-all shrink-0" />
              </a>
            ))}
          </div>
        </div>

        {/* ─── BOTTOM: Footer ─── */}
        <div className="relative z-10 animate-fade-in-up" style={{ animationDelay: '0.5s' }}>
          <p className="text-[11px] text-[#F6DCCB]/30 leading-relaxed">
            © 2026 JACOH Corporation<br />Internal administrator access only
          </p>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════
          RIGHT PANEL — Sign-in form
      ══════════════════════════════════════════════════════ */}
      <div
        className="flex-1 relative flex flex-col justify-center items-center p-6 sm:p-10 animate-fade-in-right overflow-hidden"
        style={{ background: '#F7F2EC' }}
      >
        {/* Background photo with enhanced visibility as cover */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0">
          <img
            src="/login-bg.jpg"
            alt="Corporate team cover"
            className="w-full h-full object-cover object-center opacity-80 filter contrast-[1.05]"
            loading="eager"
          />
          {/* Soft tint overlay so the photo is vibrant and clear while keeping the form card grounded */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(247, 242, 236, 0.35) 0%, rgba(245, 239, 230, 0.20) 50%, rgba(247, 242, 236, 0.45) 100%)',
            }}
          />
        </div>

        {/* Warm glow top-right */}
        <div
          className="pointer-events-none absolute -top-32 -right-32 w-[420px] h-[420px] rounded-full opacity-40 z-0"
          style={{
            background:
              'radial-gradient(circle, #F6DCCB 0%, transparent 60%)',
          }}
        />
        {/* Subtle bottom-left glow */}
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full opacity-20 z-0"
          style={{
            background:
              'radial-gradient(circle, rgba(90,26,46,0.12) 0%, transparent 65%)',
          }}
        />

        {/* Form container card with frosted glass */}
        <div
          className="relative z-10 w-full max-w-[390px] p-7 sm:p-9 rounded-3xl bg-white/92 backdrop-blur-xl border border-white/90 shadow-2xl"
          style={{
            boxShadow:
              '0 24px 50px -12px rgba(43, 26, 31, 0.25), 0 8px 24px rgba(0, 0, 0, 0.08)',
          }}
        >

          {/* Mobile logo */}
          <div className="flex lg:hidden justify-center mb-10">
            <div
              className="w-20 h-20 rounded-2xl bg-white flex items-center justify-center p-3 shadow-xl"
              style={{
                border: '1.5px solid #E6DCD0',
                boxShadow: '0 12px 24px -6px rgba(90, 26, 46, 0.15)',
              }}
            >
              <img
                src="/jacoh-emblem-transparent.png"
                alt="JACOH"
                className="w-full h-full object-contain"
                loading="eager"
              />
            </div>
          </div>

          {/* Heading block */}
          <div
            className="mb-7 animate-fade-in-up"
            style={{ animationDelay: '0.15s' }}
          >
            <h2
              className="text-3xl font-black tracking-tight leading-tight"
              style={{ color: '#2B1A1F' }}
            >
              Executive Access
            </h2>
            <p className="text-sm mt-1.5" style={{ color: '#7A6870' }}>
              Verify your identity to manage your organizations
            </p>
          </div>

          {/* Info Banner (idle timeout / session expired) */}
          {infoMessage && !errorMessage && (
            <div
              className="mb-5 p-3.5 rounded-xl flex items-start gap-3 text-xs animate-fade-in-up"
              style={{
                background: 'rgba(90,26,46,0.06)',
                border: '1px solid rgba(90,26,46,0.18)',
                color: '#5A1A2E',
              }}
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#D4622B]" />
              <span className="font-medium leading-snug">{infoMessage}</span>
            </div>
          )}

          {/* Lockout Countdown Banner */}
          {isLockedOut && (
            <div
              className="mb-5 p-4 rounded-xl flex items-start gap-3 text-xs animate-fade-in-up"
              style={{
                background: 'rgba(179,56,44,0.1)',
                border: '1px solid rgba(179,56,44,0.28)',
                color: '#B3382C',
              }}
            >
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">Sign-in temporarily locked</p>
                <p className="leading-snug">
                  Too many failed attempts. Please wait{' '}
                  <span className="font-mono font-extrabold">{formattedLockTime}</span> before trying again.
                </p>
              </div>
            </div>
          )}

          {/* Verified Match Banner */}
          {isVerified && (
            <div
              className="mb-5 p-4 rounded-xl flex items-start gap-3 text-xs animate-fade-in-up"
              style={{
                background: 'rgba(45,106,79,0.10)',
                border: '1px solid rgba(45,106,79,0.30)',
                color: '#1F5A3F',
              }}
            >
              <CheckCircle2 className="w-4.5 h-4.5 shrink-0 mt-0.5 text-[#2D6A4F]" />
              <div className="space-y-0.5">
                <p className="font-bold text-sm leading-snug">
                  {totpRequired
                    ? 'Access code & authentication matched'
                    : 'Access code verified'}
                </p>
                <p className="leading-snug opacity-85">
                  {totpRequired
                    ? 'Vault unlocked — redirecting to dashboard…'
                    : 'Opening dashboard…'}
                </p>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && !isLockedOut && !isVerified && (
            <div
              className="mb-5 p-4 rounded-xl flex items-start gap-3 text-sm animate-fade-in-up"
              style={{
                background: 'rgba(179,56,44,0.08)',
                border: '1px solid rgba(179,56,44,0.2)',
                color: '#B3382C',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium leading-snug">{errorMessage}</span>
            </div>
          )}

          {/* Form */}
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-5 animate-fade-in-up"
            style={{ animationDelay: '0.25s' }}
          >
            {/* Access Code */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  className="block text-xs font-bold tracking-wide uppercase"
                  style={{ color: '#5A1A2E' }}
                >
                  Access Code
                </label>
                {capsLockOn && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C98A1B]/15 text-[#9A670E] border border-[#C98A1B]/30">
                    Caps Lock is ON
                  </span>
                )}
              </div>
              <div className="relative">
                <KeyRound
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
                  style={{ color: '#A8908A' }}
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={isLockedOut || isVerified}
                  {...register('accessCode')}
                  onKeyDown={handleCapsCheck}
                  onKeyUp={handleCapsCheck}
                  placeholder="Enter access code"
                  className="w-full h-12 pl-10 pr-11 rounded-xl text-sm transition-all duration-200 outline-none disabled:opacity-60"
                  style={{
                    background: '#FFFFFF',
                    border: '1.5px solid #E6DCD0',
                    color: '#2B1A1F',
                  }}
                  onFocus={e => {
                    e.target.style.border = '1.5px solid #D4622B';
                    e.target.style.boxShadow = '0 0 0 3px rgba(212,98,43,0.12)';
                  }}
                  onBlur={e => {
                    e.target.style.border = '1.5px solid #E6DCD0';
                    e.target.style.boxShadow = 'none';
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#8A7570] hover:text-[#5A1A2E] transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide access code' : 'Show access code'}
                  title={showPassword ? 'Hide access code' : 'Show access code'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.accessCode && (
                <p className="text-xs font-medium" style={{ color: '#B3382C' }}>
                  {errors.accessCode.message}
                </p>
              )}
            </div>

            {/* Vault-Style 6-Digit Authenticator Code (shown when ADMIN_TOTP_SECRET is configured) */}
            {totpRequired && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    className="flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase"
                    style={{ color: '#5A1A2E' }}
                  >
                    <Smartphone className="w-3.5 h-3.5 text-[#D4622B]" />
                    Authenticator Code (2FA)
                  </label>
                  <span
                    className="text-[10px] font-bold tracking-wider uppercase"
                    style={{ color: isVerified ? '#2D6A4F' : '#8A7570' }}
                  >
                    {isVerified ? 'Unlocked' : 'Vault PIN'}
                  </span>
                </div>

                {/* Recessed Vault Housing */}
                <div
                  className="rounded-2xl p-2.5 flex items-center justify-between gap-1.5 transition-all duration-300"
                  style={{
                    background: isVerified ? 'rgba(45,106,79,0.08)' : '#F5EFE6',
                    border: isVerified
                      ? '1.5px solid rgba(45,106,79,0.45)'
                      : '1.5px solid #DFD2C3',
                    boxShadow: 'inset 0 2px 6px rgba(43,26,31,0.10)',
                  }}
                >
                  {totpDigits.map((digit, idx) => (
                    <React.Fragment key={idx}>
                      {idx === 3 && (
                        <div
                          className="w-1.5 h-1.5 rounded-full shrink-0 mx-0.5 transition-colors"
                          style={{
                            backgroundColor: isVerified ? '#2D6A4F' : '#D4622B',
                            opacity: 0.75,
                          }}
                          aria-hidden="true"
                        />
                      )}
                      <input
                        ref={(el) => {
                          digitRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                        maxLength={6}
                        disabled={isLockedOut || isVerified}
                        value={digit}
                        onChange={(e) => handleDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                        onPaste={handleDigitPaste}
                        placeholder="•"
                        aria-label={`Authenticator digit ${idx + 1}`}
                        className={`w-full h-12 rounded-xl text-center font-mono text-lg font-black transition-all duration-200 outline-none select-none disabled:opacity-90 ${
                          isVerified
                            ? 'bg-[#2D6A4F] text-white border-[#2D6A4F] shadow-sm'
                            : digit
                            ? 'bg-[#2B1A1F] text-[#F6DCCB] border-[#5A1A2E] shadow-inner'
                            : 'bg-white text-[#2B1A1F] border-[#DFD2C3] placeholder:text-[#C4B5A5]'
                        } border-[1.5px] focus:border-[#D4622B] focus:ring-2 focus:ring-[#D4622B]/30`}
                      />
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}

            {/* Submit button */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={isLoading || isLockedOut || isVerified}
                className="w-full h-12 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2.5 transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed"
                style={{
                  background: isVerified
                    ? 'linear-gradient(135deg, #2D6A4F 0%, #3E8E68 100%)'
                    : isLoading
                    ? '#6E2239'
                    : 'linear-gradient(135deg, #5A1A2E 0%, #C0521F 100%)',
                  boxShadow: isVerified
                    ? '0 4px 16px rgba(45,106,79,0.35)'
                    : isLoading
                    ? 'none'
                    : '0 4px 16px rgba(90,26,46,0.35), 0 1px 3px rgba(90,26,46,0.2)',
                  opacity: isLockedOut ? 0.6 : 1,
                }}
                onMouseEnter={e => {
                  if (!isLoading && !isVerified && !isLockedOut) {
                    (e.currentTarget as HTMLButtonElement).style.boxShadow =
                      '0 6px 22px rgba(90,26,46,0.45), 0 2px 6px rgba(90,26,46,0.25)';
                    (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-1px)';
                  }
                }}
                onMouseLeave={e => {
                  if (!isVerified) {
                    (e.currentTarget as HTMLButtonElement).style.boxShadow =
                      '0 4px 16px rgba(90,26,46,0.35), 0 1px 3px rgba(90,26,46,0.2)';
                  }
                  (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)';
                }}
              >
                {isVerified ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Vault Unlocked · Opening Portal…
                  </>
                ) : isLoading ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v4l3-3-3-3v4a10 10 0 100 10z"
                      />
                    </svg>
                    Authenticating…
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Sign In to Portal
                    <ArrowRight className="w-4 h-4 ml-auto opacity-70" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Mobile copyright */}
        <p
          className="lg:hidden absolute bottom-6 text-[11px]"
          style={{ color: '#A8908A' }}
        >
          © 2026 JACOH Corporation
        </p>
      </div>
    </div>
  );
}
