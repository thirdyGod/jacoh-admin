'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { AppButton } from '@/components/shared/app-button';
import { OrgBadge } from '@/components/shared/org-badge';
import { OrgLogo } from '@/components/shared/org-logo';
import { StatusBadge } from '@/components/shared/status-badge';
import { KPICard } from '@/components/shared/kpi-card';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import * as orgService from '@/lib/services/organization.service';
import * as productService from '@/lib/services/product.service';
import * as userService from '@/lib/services/user.service';
import type { Organization, Product, User } from '@/types';
import { formatCurrency, formatDate, ORG_COLORS } from '@/lib/utils';
import {
  Building2,
  Package,
  Users,
  DollarSign,
  BarChart3,
  Mail,
  Phone,
  MapPin,
  Globe,
  Calendar,
  Power,
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';

export default function OrganizationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const rawId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string | undefined);
  const id = rawId
    ? (() => {
        try {
          return decodeURIComponent(rawId);
        } catch {
          return rawId;
        }
      })()
    : '';

  const [org, setOrg] = useState<Organization | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [revenue, setRevenue] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const orgData = await orgService.getOrganizationById(id);
      if (!orgData) {
        toast.error('Organization not found');
        router.push('/organizations');
        return;
      }
      setOrg(orgData);

      const [prods, staff, rev] = await Promise.all([
        productService.getProductsByOrg(id),
        userService.getUsersByOrg(id),
        orgService.getOrgRevenue(id),
      ]);
      setProducts(prods);
      setUsers(staff);
      setRevenue(rev);
    } catch {
      toast.error('Failed to load organization details');
    } finally {
      setIsLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleStatus = async () => {
    if (!org) return;
    try {
      if (org.status === 'active') {
        await orgService.deactivateOrganization(org.organization_id);
        toast.warning(`${org.org_name} has been deactivated.`);
      } else {
        await orgService.reactivateOrganization(org.organization_id);
        toast.success(`${org.org_name} has been reactivated.`);
      }
      setIsConfirmOpen(false);
      loadData();
    } catch {
      toast.error('Failed to update status');
    }
  };

  if (isLoading || !org) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-white/70 rounded-xl w-1/3" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-32 bg-white rounded-2xl border border-[#E6DCD0]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 bg-white rounded-2xl border border-[#E6DCD0]" />
          ))}
        </div>
      </div>
    );
  }

  const brandColor = ORG_COLORS[org.org_code] || '#5A1A2E';

  return (
    <div className="space-y-7">
      <PageHeader
        title={org.org_name}
        subtitle={org.description}
        breadcrumbs={[
          { label: 'Organizations', href: '/organizations' },
          { label: org.org_name },
        ]}
        action={
          <div className="flex items-center gap-2">
            <Link href={`/reports/organization?org=${org.organization_id}`}>
              <AppButton variant="secondary" size="md" className="shadow-xs font-semibold">
                <BarChart3 className="w-4 h-4 mr-1.5" />
                View Org Report
              </AppButton>
            </Link>
            <AppButton
              variant={org.status === 'active' ? 'destructive' : 'primary'}
              size="md"
              onClick={() => setIsConfirmOpen(true)}
              className="font-semibold shadow-xs"
            >
              <Power className="w-4 h-4 mr-1.5" />
              {org.status === 'active' ? 'Deactivate' : 'Reactivate'}
            </AppButton>
          </div>
        }
      />

      {/* KPI Cards for this org */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4.5">
        <KPICard
          title="Total Division Revenue"
          value={formatCurrency(revenue)}
          icon={<DollarSign className="w-5 h-5" />}
          subtitle="All completed transactions"
          accentColor={brandColor}
        />
        <KPICard
          title="Active Products"
          value={products.filter((p) => p.status === 'active').length}
          icon={<Package className="w-5 h-5" />}
          subtitle={`${products.length} total catalog items`}
          accentColor="#5A1A2E"
        />
        <KPICard
          title="Active Personnel"
          value={users.filter((u) => u.status === 'active').length}
          icon={<Users className="w-5 h-5" />}
          subtitle={`${users.length} total staff & managers`}
          accentColor="#2D6A4F"
        />
      </div>

      {/* Profile & Info Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Organization Overview Card */}
        <div className="bg-white rounded-2xl border border-[#E6DCD0] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-[#E6DCD0]/60">
              <div className="flex items-center gap-3">
                <OrgLogo orgCode={org.org_code} orgName={org.org_name} size="lg" className="shadow-xs" />
                <div>
                  <h3 className="font-bold text-base text-[#5A1A2E] leading-tight">
                    {org.org_name}
                  </h3>
                  <p className="text-[11px] font-medium text-[#6B5A5F]">Division Details</p>
                </div>
              </div>
              <StatusBadge status={org.status} />
            </div>

            <div className="mt-5 space-y-4 text-xs">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F] block mb-1">
                  Organization Code
                </span>
                <OrgBadge orgCode={org.org_code} orgName={org.org_name} size="md" />
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F] block mb-1">
                  Contact Email
                </span>
                <div className="flex items-center gap-2.5 text-[#2B1A1F] font-semibold">
                  <div className="w-6 h-6 rounded-lg bg-[#5A1A2E]/10 flex items-center justify-center shrink-0">
                    <Mail className="w-3.5 h-3.5 text-[#5A1A2E]" />
                  </div>
                  {org.contact_email}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F] block mb-1">
                  Phone Line
                </span>
                <div className="flex items-center gap-2.5 text-[#2B1A1F] font-semibold">
                  <div className="w-6 h-6 rounded-lg bg-[#5A1A2E]/10 flex items-center justify-center shrink-0">
                    <Phone className="w-3.5 h-3.5 text-[#5A1A2E]" />
                  </div>
                  {org.contact_phone}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F] block mb-1">
                  Primary Office Address
                </span>
                <div className="flex items-center gap-2.5 text-[#2B1A1F]">
                  <div className="w-6 h-6 rounded-lg bg-[#5A1A2E]/10 flex items-center justify-center shrink-0">
                    <MapPin className="w-3.5 h-3.5 text-[#5A1A2E]" />
                  </div>
                  <span>{org.address}</span>
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F] block mb-1">
                  Live Link
                </span>
                <div className="flex items-center gap-2.5 text-[#2B1A1F] font-semibold">
                  <div className="w-6 h-6 rounded-lg bg-[#5A1A2E]/10 flex items-center justify-center shrink-0">
                    <Globe className="w-3.5 h-3.5 text-[#5A1A2E]" />
                  </div>
                  {org.website_url ? (
                    <a
                      href={org.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#D4622B] hover:underline inline-flex items-center gap-1 break-all"
                    >
                      {org.website_url}
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-[#6B5A5F] font-normal">Not configured</span>
                  )}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F] block mb-1">
                  Joined Enterprise
                </span>
                <div className="flex items-center gap-2.5 text-[#2B1A1F]">
                  <div className="w-6 h-6 rounded-lg bg-[#5A1A2E]/10 flex items-center justify-center shrink-0">
                    <Calendar className="w-3.5 h-3.5 text-[#5A1A2E]" />
                  </div>
                  <span>{formatDate(org.created_at)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Middle: Staff List */}
        <div className="bg-white rounded-2xl border border-[#E6DCD0] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-[#E6DCD0]/60">
              <h3 className="font-bold text-base text-[#5A1A2E] flex items-center gap-2">
                <Users className="w-4.5 h-4.5 text-[#D4622B]" />
                Assigned Staff ({users.length})
              </h3>
              <Link href="/users" className="text-xs text-[#D4622B] hover:underline font-bold">
                View all
              </Link>
            </div>

            <div className="mt-4 divide-y divide-[#E6DCD0]/60 max-h-72 overflow-y-auto pr-1">
              {users.map((u) => (
                <div key={u.user_id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-[#5A1A2E]/10 text-[#5A1A2E] font-bold flex items-center justify-center text-xs shrink-0">
                      {u.full_name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-[#2B1A1F] truncate">{u.full_name}</p>
                      <p className="text-[11px] text-[#6B5A5F] truncate">{u.email}</p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={u.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Products Quick Overview */}
        <div className="bg-white rounded-2xl border border-[#E6DCD0] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-[#E6DCD0]/60">
              <h3 className="font-bold text-base text-[#5A1A2E] flex items-center gap-2">
                <Package className="w-4.5 h-4.5 text-[#D4622B]" />
                Catalog Preview ({products.length})
              </h3>
              <Link href="/products" className="text-xs text-[#D4622B] hover:underline font-bold">
                Catalog
              </Link>
            </div>

            <div className="mt-4 divide-y divide-[#E6DCD0]/60 max-h-72 overflow-y-auto pr-1">
              {products.slice(0, 6).map((p) => (
                <div key={p.product_id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-[#2B1A1F] truncate">{p.name}</p>
                    <p className="text-[11px] font-mono text-[#6B5A5F]">{p.sku}</p>
                  </div>
                  <span className="font-extrabold text-[#5A1A2E] shrink-0">
                    {formatCurrency(p.price)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E6DCD0]/60 mt-4">
            <Link href="/products">
              <AppButton variant="ghost" size="sm" className="w-full text-xs font-bold text-[#5A1A2E] hover:bg-[#FBF8F3]">
                Manage Division Catalog & Variants →
              </AppButton>
            </Link>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 pt-2">
        <Link href="/organizations">
          <AppButton variant="ghost" size="sm" className="text-[#6B5A5F] hover:text-[#5A1A2E] font-medium">
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Back to Organizations
          </AppButton>
        </Link>
      </div>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleToggleStatus}
        title={org.status === 'active' ? `Deactivate ${org.org_name}?` : `Reactivate ${org.org_name}?`}
        description={
          org.status === 'active'
            ? 'Deactivating this organization will mark its catalog products and staff accounts as unavailable.'
            : 'Reactivating this organization will restore full administrative access.'
        }
        confirmLabel={org.status === 'active' ? 'Deactivate' : 'Reactivate'}
        variant={org.status === 'active' ? 'destructive' : 'primary'}
      />
    </div>
  );
}
