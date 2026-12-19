import React from 'react';
import { cn } from '@/lib/utils';

export function resolveOrgKey(orgCode?: string | null, orgName?: string | null): 'HAIR' | 'SHOE' | 'CLOTHING' | null {
  const code = (orgCode || '').toUpperCase().trim();
  if (code === 'HAIR' || code === 'ORG-HAIR') return 'HAIR';
  if (code === 'SHOE' || code === 'ORG-SHOE') return 'SHOE';
  if (code === 'CLOTHING' || code === 'ORG-CLOTHING') return 'CLOTHING';

  const name = (orgName || '').toLowerCase();
  if (name.includes('strand') || name.includes('hair')) return 'HAIR';
  if (name.includes('step') || name.includes('shoe') || name.includes('foot')) return 'SHOE';
  if (name.includes('apparel') || name.includes('cloth')) return 'CLOTHING';

  return null;
}

export function getOrgLogoPath(orgCode?: string | null, orgName?: string | null): string | null {
  const key = resolveOrgKey(orgCode, orgName);
  switch (key) {
    case 'HAIR':
      return '/logos/strand-logo.png';
    case 'SHOE':
      return '/logos/step-logo.png';
    case 'CLOTHING':
      return '/logos/apparel-logo.png';
    default:
      return null;
  }
}

type OrgLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<OrgLogoSize, string> = {
  xs: 'w-4 h-4 rounded-[4px]',
  sm: 'w-5 h-5 rounded-md',
  md: 'w-7 h-7 rounded-lg',
  lg: 'w-10 h-10 rounded-xl',
  xl: 'w-12 h-12 rounded-2xl',
};

interface OrgLogoProps {
  orgCode?: string | null;
  orgName?: string | null;
  size?: OrgLogoSize;
  className?: string;
}

export function OrgLogo({ orgCode, orgName, size = 'sm', className }: OrgLogoProps) {
  const key = resolveOrgKey(orgCode, orgName);
  const src = getOrgLogoPath(orgCode, orgName);

  if (!src) return null;

  const alt =
    orgName ||
    (key === 'HAIR' ? 'Strand & Co.' : key === 'SHOE' ? 'JACOH Step' : 'JACOH Apparel');

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center overflow-hidden shrink-0 select-none',
        key === 'HAIR' && 'bg-white border border-[#E6DCD0]/80 p-[2px]',
        key === 'CLOTHING' && 'bg-[#0F0F0F]',
        SIZE_CLASSES[size],
        className
      )}
    >
      <img
        src={src}
        alt={`${alt} logo`}
        className={cn(
          'w-full h-full',
          key === 'CLOTHING' ? 'object-cover' : 'object-contain'
        )}
      />
    </span>
  );
}
