'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

interface PageTransitionProps {
  children: React.ReactNode;
}

export function PageTransition({ children }: PageTransitionProps) {
  const pathname = usePathname();
  const [key, setKey] = useState(0);
  const [showBar, setShowBar] = useState(false);
  const isFirst = useRef(true);

  useEffect(() => {
    // Skip the very first render so there's no animation on initial load
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    // Re-key the container so the CSS animation fires fresh
    setKey((k) => k + 1);
    // Flash progress bar
    setShowBar(true);
    const t = setTimeout(() => setShowBar(false), 260);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <>
      {/* Micro progress bar — sits at the very top of the topbar */}
      {showBar && (
        <div
          aria-hidden
          className="fixed top-0 left-0 right-0 z-[100] h-[2px] bg-[#D4622B] animate-progress-flash pointer-events-none"
        />
      )}

      {/* Page content with enter animation */}
      <div key={key} className={key > 0 ? 'animate-page-enter' : undefined}>
        {children}
      </div>
    </>
  );
}
