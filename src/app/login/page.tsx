'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useAuth } from '@/lib/auth/context';
import { OrgLogo } from '@/components/shared/org-logo';
import { KeyRound, AlertCircle, ShieldCheck, ArrowRight } from 'lucide-react';

const loginSchema = z.object({
  accessCode: z.string().min(1, 'Access code is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      accessCode: '',
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await login(data.accessCode);
      if (!result.success) {
        setErrorMessage(result.error || 'Authentication failed');
      }
    } catch {
      setErrorMessage('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const orgs = [
    { code: 'HAIR', name: 'Strand & Co. by JACOH', dot: '#D4622B' },
    { code: 'SHOE', name: 'JACOH Step', dot: '#A8556B' },
    { code: 'CLOTHING', name: 'JACOH Apparel', dot: '#E8A06F' },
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
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-[10px] font-semibold tracking-[0.2em] text-[#F6DCCB]/40 uppercase">
              Organizations
            </span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <div className="space-y-3">
            {orgs.map((org, i) => (
              <div
                key={org.name}
                className="flex items-center gap-3 group"
                style={{ animationDelay: `${0.4 + i * 0.08}s` }}
              >
                <OrgLogo
                  orgCode={org.code}
                  orgName={org.name}
                  size="md"
                  className="shadow-sm ring-1 ring-white/20 group-hover:scale-105 transition-transform"
                />
                <span className="text-white/80 text-sm font-medium group-hover:text-white transition-colors">
                  {org.name}
                </span>
              </div>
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
            className="mb-9 animate-fade-in-up"
            style={{ animationDelay: '0.15s' }}
          >
            {/* Eyebrow */}
            <div className="flex items-center gap-2 mb-3">
              <div
                className="w-5 h-0.5 rounded-full"
                style={{ background: '#D4622B' }}
              />
              <span
                className="text-[11px] font-bold tracking-[0.18em] uppercase"
                style={{ color: '#D4622B' }}
              >
                Administrator Portal
              </span>
            </div>
            <h2
              className="text-3xl font-black tracking-tight leading-tight"
              style={{ color: '#2B1A1F' }}
            >
              Welcome back
            </h2>
            <p className="text-sm mt-1.5" style={{ color: '#7A6870' }}>
              Sign in to manage your organizations
            </p>
          </div>

          {/* Error Banner */}
          {errorMessage && (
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
              <label
                className="block text-xs font-bold tracking-wide uppercase"
                style={{ color: '#5A1A2E' }}
              >
                Access Code
              </label>
              <div className="relative">
                <KeyRound
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
                  style={{ color: '#A8908A' }}
                />
                <input
                  type="password"
                  autoComplete="current-password"
                  {...register('accessCode')}
                  placeholder="Enter access code"
                  className="w-full h-12 pl-10 pr-4 rounded-xl text-sm transition-all duration-200 outline-none"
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
              </div>
              {errors.accessCode && (
                <p className="text-xs font-medium" style={{ color: '#B3382C' }}>
                  {errors.accessCode.message}
                </p>
              )}
            </div>

            {/* Submit button */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2.5 transition-all duration-200 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                style={{
                  background: isLoading
                    ? '#6E2239'
                    : 'linear-gradient(135deg, #5A1A2E 0%, #C0521F 100%)',
                  boxShadow: isLoading
                    ? 'none'
                    : '0 4px 16px rgba(90,26,46,0.35), 0 1px 3px rgba(90,26,46,0.2)',
                }}
                onMouseEnter={e => {
                  if (!isLoading) {
                    (e.currentTarget as HTMLButtonElement).style.boxShadow =
                      '0 6px 22px rgba(90,26,46,0.45), 0 2px 6px rgba(90,26,46,0.25)';
                    (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-1px)';
                  }
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLButtonElement).style.boxShadow =
                    '0 4px 16px rgba(90,26,46,0.35), 0 1px 3px rgba(90,26,46,0.2)';
                  (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)';
                }}
              >
                {isLoading ? (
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
