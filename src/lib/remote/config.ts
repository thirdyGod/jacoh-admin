import type { OrgCode } from '@/types';

export type RemoteSchema = 'strand' | 'step' | 'apparel';

export interface RemoteOrgConfig {
  org_code: OrgCode;
  organization_id: string;
  org_name: string;
  description: string;
  contact_email: string;
  contact_phone: string;
  address: string;
  website_url?: string;
  schema: RemoteSchema;
  url: string | undefined;
  key: string | undefined;
}

// One entry per division. Credentials are read from server-side env vars only.
export function getRemoteOrgs(): RemoteOrgConfig[] {
  return [
    {
      org_code: 'HAIR',
      organization_id: 'org-hair',
      org_name: 'Strand & Co.',
      description: 'A JACOH Corp Company — hair care and styling products.',
      contact_email: 'jaredlarraga@gmail.com',
      contact_phone: '09704590746',
      address: 'Brgy. Guinhalaran, Silay City, Negros Occidental 6116',
      website_url: 'https://strandnco.vercel.app/',
      schema: 'strand',
      url: process.env.HAIR_SUPABASE_URL,
      key: process.env.HAIR_SUPABASE_KEY,
    },
    {
      org_code: 'SHOE',
      organization_id: 'org-shoe',
      org_name: 'JACOH STEP',
      description: 'Step into your style',
      contact_email: 'hello@jacohstep.com',
      contact_phone: '+63 917 555 0190',
      address: 'Bacolod City, Negros Occidental',
      website_url: 'https://jacoh-step.vercel.app/',
      schema: 'step',
      url: process.env.SHOE_SUPABASE_URL,
      key: process.env.SHOE_SUPABASE_KEY,
    },
    {
      org_code: 'CLOTHING',
      organization_id: 'org-clothing',
      org_name: 'JACOH Apparel',
      description: 'Streetwear for everyday expression.',
      contact_email: 'andreibiescas02@gmail.com',
      contact_phone: '09917521596',
      address: 'JACOH Apparel Store, Talisay City, Negros Occidental, Philippines',
      website_url: 'https://jacoh.vercel.app/',
      schema: 'apparel',
      url: process.env.CLOTHING_SUPABASE_URL,
      key: process.env.CLOTHING_SUPABASE_KEY,
    },
  ];
}
