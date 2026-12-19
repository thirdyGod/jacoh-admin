'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AppButton } from '@/components/shared/app-button';
import { Clock, LogOut, ShieldCheck } from 'lucide-react';

const IDLE_WARNING_MS = 14 * 60 * 1000; // Warn after 14 minutes of inactivity
const IDLE_LOGOUT_MS = 15 * 60 * 1000; // Sign out after 15 minutes of inactivity
const COUNTDOWN_SECONDS = Math.round((IDLE_LOGOUT_MS - IDLE_WARNING_MS) / 1000);

interface IdleTimeoutModalProps {
  onLogout: (reason: 'idle') => void;
}

export function IdleTimeoutModal({ onLogout }: IdleTimeoutModalProps) {
  const [showWarning, setShowWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const lastActivityRef = useRef<number>(Date.now());
  const warningRef = useRef(false);
  const logoutCalledRef = useRef(false);

  const resetTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    warningRef.current = false;
    logoutCalledRef.current = false;
    setShowWarning(false);
    setSecondsLeft(COUNTDOWN_SECONDS);
  }, []);

  useEffect(() => {
    let lastThrottle = 0;
    const handleActivity = () => {
      // Once the warning modal is shown, require explicit confirmation to stay signed in.
      if (warningRef.current) return;
      const now = Date.now();
      if (now - lastThrottle < 1000) return;
      lastThrottle = now;
      lastActivityRef.current = now;
    };

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'keydown',
      'mousedown',
      'touchstart',
      'scroll',
    ];
    events.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;

      if (elapsed >= IDLE_LOGOUT_MS) {
        if (!logoutCalledRef.current) {
          logoutCalledRef.current = true;
          onLogout('idle');
        }
        return;
      }

      if (elapsed >= IDLE_WARNING_MS) {
        warningRef.current = true;
        setShowWarning(true);
        const remaining = Math.max(0, Math.ceil((IDLE_LOGOUT_MS - elapsed) / 1000));
        setSecondsLeft(remaining);
      }
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleActivity));
      window.clearInterval(interval);
    };
  }, [onLogout]);

  return (
    <Dialog open={showWarning} onOpenChange={(open) => { if (!open) resetTimer(); }}>
      <DialogContent className="sm:max-w-md bg-white border-[#E6DCD0] rounded-2xl p-6 shadow-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-[#C98A1B]/15 text-[#C98A1B] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-[#5A1A2E]">
                Session Inactivity Warning
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6B5A5F] mt-0.5">
                For security, you will be signed out due to inactivity.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="my-4 p-4 rounded-xl bg-[#FBF8F3] border border-[#E6DCD0] text-center">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F]">
            Auto Sign-Out In
          </p>
          <p className="text-3xl font-black text-[#B3382C] font-mono mt-1">
            {secondsLeft}s
          </p>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <AppButton
            variant="ghost"
            size="md"
            onClick={() => onLogout('idle')}
            className="text-[#B3382C] hover:bg-[#B3382C]/10 border border-[#E6DCD0]"
          >
            <LogOut className="w-4 h-4 mr-1.5" />
            Sign Out Now
          </AppButton>
          <AppButton variant="primary" size="md" onClick={resetTimer}>
            <ShieldCheck className="w-4 h-4 mr-1.5" />
            Stay Signed In
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
