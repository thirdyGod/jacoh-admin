'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { AppButton } from '@/components/shared/app-button';
import { OrgBadge } from '@/components/shared/org-badge';
import { StatusBadge } from '@/components/shared/status-badge';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import * as orgService from '@/lib/services/organization.service';
import type { Organization, OrganizationFormInput } from '@/types';
import { formatCurrency, ORG_COLORS } from '@/lib/utils';
import {
  Building2,
  Package,
  Users,
  DollarSign,
  Plus,
  Pencil,
  Power,
  ChevronRight,
  MapPin,
  Mail,
  Phone,
  Sparkles,
  Footprints,
  Shirt,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';

interface OrgWithMetrics extends Organization {
  productCount: number;
  staffCount: number;
  revenue: number;
}

const orgSchema = z.object({
  org_code: z.enum(['HAIR', 'SHOE', 'CLOTHING']),
  org_name: z.string().min(2, 'Organization name must be at least 2 characters'),
  description: z.string().min(5, 'Description is required'),
  contact_email: z.string().email('Invalid email address'),
  contact_phone: z.string().min(7, 'Phone number is required'),
  address: z.string().min(5, 'Address is required'),
});

type OrgFormData = z.infer<typeof orgSchema>;

export default function OrganizationsPage() {
  const [orgs, setOrgs] = useState<OrgWithMetrics[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);

  // Confirm Deactivate State
  const [confirmOrg, setConfirmOrg] = useState<Organization | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<OrgFormData>({
    resolver: zodResolver(orgSchema),
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await orgService.getOrganizations();
      const withMetrics = await Promise.all(
        data.map(async (o) => {
          const [productCount, staffCount, revenue] = await Promise.all([
            orgService.getOrgProductCount(o.organization_id),
            orgService.getOrgStaffCount(o.organization_id),
            orgService.getOrgRevenue(o.organization_id),
          ]);
          return { ...o, productCount, staffCount, revenue };
        })
      );
      setOrgs(withMetrics);
    } catch {
      toast.error('Failed to load organizations.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenAdd = () => {
    setEditingOrg(null);
    reset({
      org_code: 'HAIR',
      org_name: '',
      description: '',
      contact_email: '',
      contact_phone: '',
      address: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (org: Organization) => {
    setEditingOrg(org);
    reset({
      org_code: org.org_code,
      org_name: org.org_name,
      description: org.description,
      contact_email: org.contact_email,
      contact_phone: org.contact_phone,
      address: org.address,
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (data: OrgFormData) => {
    try {
      if (editingOrg) {
        await orgService.updateOrganization(editingOrg.organization_id, data);
        toast.success(`Organization ${data.org_name} updated successfully.`);
      } else {
        await orgService.createOrganization(data as OrganizationFormInput);
        toast.success(`Organization ${data.org_name} created successfully.`);
      }
      setIsModalOpen(false);
      loadData();
    } catch {
      toast.error('Failed to save organization.');
    }
  };

  const handleToggleStatus = (org: Organization) => {
    setConfirmOrg(org);
    setIsConfirmOpen(true);
  };

  const handleConfirmToggle = async () => {
    if (!confirmOrg) return;
    try {
      if (confirmOrg.status === 'active') {
        await orgService.deactivateOrganization(confirmOrg.organization_id);
        toast.warning(`Organization ${confirmOrg.org_name} and its items have been deactivated.`);
      } else {
        await orgService.reactivateOrganization(confirmOrg.organization_id);
        toast.success(`Organization ${confirmOrg.org_name} has been reactivated.`);
      }
      setIsConfirmOpen(false);
      setConfirmOrg(null);
      loadData();
    } catch {
      toast.error('Failed to update status.');
    }
  };

  // Aggregated totals
  const totalProducts = orgs.reduce((sum, o) => sum + o.productCount, 0);
  const totalStaff = orgs.reduce((sum, o) => sum + o.staffCount, 0);
  const totalRevenue = orgs.reduce((sum, o) => sum + o.revenue, 0);

  const getOrgDivisionIcon = (code: string) => {
    switch (code) {
      case 'HAIR':
        return <Sparkles className="w-5 h-5 text-[#D4622B]" />;
      case 'SHOE':
        return <Footprints className="w-5 h-5 text-[#A8556B]" />;
      case 'CLOTHING':
      default:
        return <Shirt className="w-5 h-5 text-[#E8A06F]" />;
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Organizations"
        subtitle="Monitor, administer, and configure the three specialized enterprise operating divisions"
        breadcrumbs={[{ label: 'Organizations' }]}
        action={
          <AppButton variant="primary" size="md" onClick={handleOpenAdd} className="shadow-xs font-semibold">
            <Plus className="w-4 h-4 mr-1.5" />
            Add Organization
          </AppButton>
        }
      />

      {/* Network Overview Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E6DCD0] p-4.5 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F]">Operating Divisions</p>
            <p className="text-2xl font-black text-[#5A1A2E] mt-1">{orgs.filter((o) => o.status === 'active').length} Active</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#5A1A2E]/10 text-[#5A1A2E] flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6DCD0] p-4.5 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F]">Total Catalog Products</p>
            <p className="text-2xl font-black text-[#2B1A1F] mt-1">{totalProducts} SKUs</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#D4622B]/10 text-[#D4622B] flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6DCD0] p-4.5 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F]">Total Network Revenue</p>
            <p className="text-2xl font-black text-[#2D6A4F] mt-1">{formatCurrency(totalRevenue)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#2D6A4F]/10 text-[#2D6A4F] flex items-center justify-center">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Grid of 3 organizations */}
      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white rounded-2xl border border-[#E6DCD0] p-6 h-80 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {orgs.map((org) => {
            const isInactive = org.status === 'inactive';
            const brandColor = ORG_COLORS[org.org_code] || '#5A1A2E';

            return (
              <div
                key={org.organization_id}
                className={`relative bg-white rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden shadow-xs hover:shadow-lg hover:-translate-y-0.5 group ${
                  isInactive ? 'border-dashed border-[#B3382C]/40 opacity-75' : 'border-[#E6DCD0]'
                }`}
              >
                {/* Brand color accent line at top */}
                <div
                  className="h-1.5 w-full"
                  style={{
                    backgroundColor: brandColor,
                    boxShadow: `0 2px 8px ${brandColor}66`,
                  }}
                />

                <div>
                  {/* Top Bar with Badge, Icon & Status */}
                  <div className="p-6 border-b border-[#E6DCD0]/60 bg-[#FAF6F0]/60 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs border border-white"
                        style={{
                          backgroundColor: `${brandColor}18`,
                          border: `1px solid ${brandColor}30`,
                        }}
                      >
                        {getOrgDivisionIcon(org.org_code)}
                      </div>
                      <div>
                        <OrgBadge orgCode={org.org_code} orgName={org.org_name} size="md" />
                        <p className="text-xs text-[#6B5A5F] mt-2 line-clamp-2 leading-relaxed">
                          {org.description}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={org.status} />
                  </div>

                  {/* Operational Metrics Grid */}
                  <div className="p-5 grid grid-cols-3 gap-2.5 text-center border-b border-[#E6DCD0]/60 bg-white">
                    <div className="p-3 rounded-xl bg-[#FBF8F3] border border-[#E6DCD0]/40 transition-colors group-hover:bg-[#F8F3EB]">
                      <div className="flex items-center justify-center text-[#5A1A2E] mb-1">
                        <Package className="w-4 h-4" />
                      </div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B5A5F]">Products</p>
                      <p className="text-base font-extrabold text-[#5A1A2E] mt-0.5">{org.productCount}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-[#FBF8F3] border border-[#E6DCD0]/40 transition-colors group-hover:bg-[#F8F3EB]">
                      <div className="flex items-center justify-center text-[#D4622B] mb-1">
                        <Users className="w-4 h-4" />
                      </div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B5A5F]">Staff</p>
                      <p className="text-base font-extrabold text-[#D4622B] mt-0.5">{org.staffCount}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-[#FBF8F3] border border-[#E6DCD0]/40 transition-colors group-hover:bg-[#F8F3EB]">
                      <div className="flex items-center justify-center text-[#2D6A4F] mb-1">
                        <DollarSign className="w-4 h-4" />
                      </div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B5A5F]">Revenue</p>
                      <p className="text-xs font-black text-[#2D6A4F] mt-1 truncate">
                        {formatCurrency(org.revenue)}
                      </p>
                    </div>
                  </div>

                  {/* Contact Info Card */}
                  <div className="p-5 space-y-2.5 text-xs text-[#6B5A5F]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-lg bg-[#5A1A2E]/10 flex items-center justify-center shrink-0">
                        <Mail className="w-3.5 h-3.5 text-[#5A1A2E]" />
                      </div>
                      <span className="truncate font-medium text-[#2B1A1F]">{org.contact_email}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-lg bg-[#5A1A2E]/10 flex items-center justify-center shrink-0">
                        <Phone className="w-3.5 h-3.5 text-[#5A1A2E]" />
                      </div>
                      <span className="font-medium text-[#2B1A1F]">{org.contact_phone}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-lg bg-[#5A1A2E]/10 flex items-center justify-center shrink-0">
                        <MapPin className="w-3.5 h-3.5 text-[#5A1A2E]" />
                      </div>
                      <span className="truncate text-[#6B5A5F]">{org.address}</span>
                    </div>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="px-5 py-3.5 bg-[#FAF6F0] border-t border-[#E6DCD0] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <AppButton
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenEdit(org)}
                      className="h-8 px-2.5 text-xs text-[#5A1A2E] hover:bg-white"
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1" />
                      Edit
                    </AppButton>

                    <AppButton
                      variant={isInactive ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => handleToggleStatus(org)}
                      className={`h-8 px-2.5 text-xs ${
                        isInactive
                          ? 'text-[#2D6A4F] border-[#2D6A4F] hover:bg-[#2D6A4F]/10'
                          : 'text-[#B3382C] hover:bg-[#B3382C]/10'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5 mr-1" />
                      {isInactive ? 'Reactivate' : 'Deactivate'}
                    </AppButton>
                  </div>

                  <Link href={`/organizations/${org.organization_id}`}>
                    <AppButton variant="secondary" size="sm" className="h-8 px-3 text-xs font-semibold bg-white hover:bg-[#FBF8F3] shadow-2xs group-hover:border-[#5A1A2E]/30">
                      Details
                      <ChevronRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-0.5 transition-transform" />
                    </AppButton>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Organization Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-lg bg-white border-[#E6DCD0] p-6 rounded-2xl shadow-xl">
          <DialogHeader>
            <div className="flex items-center gap-2.5 text-[#5A1A2E] font-black text-xl">
              <div className="w-8 h-8 rounded-xl bg-[#D4622B]/10 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-[#D4622B]" />
              </div>
              {editingOrg ? 'Edit Organization' : 'Create Organization'}
            </div>
            <DialogDescription className="text-xs text-[#6B5A5F] mt-1">
              {editingOrg
                ? 'Update company division details and contact records.'
                : 'Register a new operational product organization under JACOH Corp.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#2B1A1F] mb-1.5 uppercase tracking-wide">
                  Org Code <span className="text-[#D4622B]">*</span>
                </label>
                <select
                  {...register('org_code')}
                  disabled={!!editingOrg}
                  className="w-full h-10 px-3 bg-white border border-[#E6DCD0] rounded-xl text-xs font-semibold text-[#2B1A1F] focus:outline-none focus:ring-2 focus:ring-[#D4622B]/30 focus:border-[#D4622B] disabled:bg-stone-100 transition-all"
                >
                  <option value="HAIR">HAIR (Strand & Co. By JACOH)</option>
                  <option value="SHOE">SHOE (JACOH Step)</option>
                  <option value="CLOTHING">CLOTHING (JACOH Apparel)</option>
                </select>
                {errors.org_code && (
                  <p className="text-xs text-[#B3382C] mt-1 font-medium">{errors.org_code.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2B1A1F] mb-1.5 uppercase tracking-wide">
                  Org Name <span className="text-[#D4622B]">*</span>
                </label>
                <input
                  type="text"
                  {...register('org_name')}
                  placeholder="e.g. Strand & Co. By JACOH"
                  className="w-full h-10 px-3 bg-white border border-[#E6DCD0] rounded-xl text-xs text-[#2B1A1F] focus:outline-none focus:ring-2 focus:ring-[#D4622B]/30 focus:border-[#D4622B] transition-all"
                />
                {errors.org_name && (
                  <p className="text-xs text-[#B3382C] mt-1 font-medium">{errors.org_name.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2B1A1F] mb-1.5 uppercase tracking-wide">
                Description <span className="text-[#D4622B]">*</span>
              </label>
              <textarea
                {...register('description')}
                rows={2}
                placeholder="Division summary and product offerings..."
                className="w-full p-3 bg-white border border-[#E6DCD0] rounded-xl text-xs text-[#2B1A1F] focus:outline-none focus:ring-2 focus:ring-[#D4622B]/30 focus:border-[#D4622B] transition-all"
              />
              {errors.description && (
                <p className="text-xs text-[#B3382C] mt-1 font-medium">{errors.description.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#2B1A1F] mb-1.5 uppercase tracking-wide">
                  Contact Email <span className="text-[#D4622B]">*</span>
                </label>
                <input
                  type="email"
                  {...register('contact_email')}
                  placeholder="division@jacohcorp.ph"
                  className="w-full h-10 px-3 bg-white border border-[#E6DCD0] rounded-xl text-xs text-[#2B1A1F] focus:outline-none focus:ring-2 focus:ring-[#D4622B]/30 focus:border-[#D4622B] transition-all"
                />
                {errors.contact_email && (
                  <p className="text-xs text-[#B3382C] mt-1 font-medium">{errors.contact_email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2B1A1F] mb-1.5 uppercase tracking-wide">
                  Contact Phone <span className="text-[#D4622B]">*</span>
                </label>
                <input
                  type="text"
                  {...register('contact_phone')}
                  placeholder="+63 2 8123 4501"
                  className="w-full h-10 px-3 bg-white border border-[#E6DCD0] rounded-xl text-xs text-[#2B1A1F] focus:outline-none focus:ring-2 focus:ring-[#D4622B]/30 focus:border-[#D4622B] transition-all"
                />
                {errors.contact_phone && (
                  <p className="text-xs text-[#B3382C] mt-1 font-medium">{errors.contact_phone.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2B1A1F] mb-1.5 uppercase tracking-wide">
                Office Address <span className="text-[#D4622B]">*</span>
              </label>
              <input
                type="text"
                {...register('address')}
                placeholder="Unit, Building, City, Metro Manila"
                className="w-full h-10 px-3 bg-white border border-[#E6DCD0] rounded-xl text-xs text-[#2B1A1F] focus:outline-none focus:ring-2 focus:ring-[#D4622B]/30 focus:border-[#D4622B] transition-all"
              />
              {errors.address && (
                <p className="text-xs text-[#B3382C] mt-1 font-medium">{errors.address.message}</p>
              )}
            </div>

            <DialogFooter className="mt-6 pt-4 border-t border-[#E6DCD0]">
              <AppButton
                type="button"
                variant="ghost"
                size="md"
                onClick={() => setIsModalOpen(false)}
              >
                Cancel
              </AppButton>
              <AppButton type="submit" variant="primary" size="md" isLoading={isSubmitting} className="font-semibold shadow-xs">
                {editingOrg ? 'Save Changes' : 'Create Organization'}
              </AppButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Deactivate / Reactivate Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmToggle}
        title={
          confirmOrg?.status === 'active'
            ? `Deactivate ${confirmOrg?.org_name}?`
            : `Reactivate ${confirmOrg?.org_name}?`
        }
        description={
          confirmOrg?.status === 'active'
            ? 'Deactivating this organization will mark all its staff accounts and catalog products as unavailable. This action can be undone.'
            : 'Reactivating this organization will restore access to its organization portal and reporting feeds.'
        }
        confirmLabel={confirmOrg?.status === 'active' ? 'Deactivate Org' : 'Reactivate Org'}
        variant={confirmOrg?.status === 'active' ? 'destructive' : 'primary'}
      />
    </div>
  );
}
