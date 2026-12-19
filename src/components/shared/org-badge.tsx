import React from 'react';
import { cn, ORG_COLORS } from '@/lib/utils';
import { OrgLogo, getOrgLogoPath } from '@/components/shared/org-logo';
import type { OrgCode } from '@/types';

interface OrgBadgeProps {
  orgCode: OrgCode | string;
  orgName?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export function OrgBadge({ orgCode, orgName, className, size = 'sm' }: OrgBadgeProps) {
  const code = (orgCode || '').toUpperCase();
  const color = ORG_COLORS[code] || '#8C6B5D';

  const defaultNames: Record<string, string> = {
    HAIR: 'Strand & Co.',
    SHOE: 'JACOH Step',
    CLOTHING: 'JACOH Apparel',
  };

  const displayName = orgName || defaultNames[code] || code;
  const hasLogo = Boolean(getOrgLogoPath(code, displayName));

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-medium rounded-full bg-white border border-[#E6DCD0] shadow-2xs',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm',
        className
      )}
    >
      {hasLogo ? (
        <OrgLogo
          orgCode={code}
          orgName={displayName}
          size={size === 'sm' ? 'xs' : 'sm'}
        />
      ) : (
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
      )}
      <span className="text-[#2B1A1F]">{displayName}</span>
    </span>
  );
}
