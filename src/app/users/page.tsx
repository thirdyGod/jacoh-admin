'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { KPICard } from '@/components/shared/kpi-card';
import { AppButton } from '@/components/shared/app-button';
import { DataTable, type Column } from '@/components/shared/data-table';
import { OrgBadge } from '@/components/shared/org-badge';
import { StatusBadge } from '@/components/shared/status-badge';
import { SearchInput } from '@/components/shared/search-input';
import { FilterBar, type FilterGroup } from '@/components/shared/filter-bar';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import * as userService from '@/lib/services/user.service';
import * as orgService from '@/lib/services/organization.service';
import type { User, Role, Organization, UserFormInput } from '@/types';
import { formatDate, formatDateTime } from '@/lib/utils';
import { useAuth } from '@/lib/auth/context';
import {
  Users,
  Plus,
  Pencil,
  Power,
  Unlock,
  KeyRound,
  ShieldCheck,
  Shield,
  UserCheck,
  Lock,
  UserX,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

interface UserWithMeta extends User {
  roleName: string;
  orgName: string;
  orgCode: string;
}

export default function UsersPage() {
  const { selectedOrgId } = useAuth();
  const [users, setUsers] = useState<UserWithMeta[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrgFilter, setSelectedOrgFilter] = useState('all');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('all');

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Form Fields
  const [formOrgId, setFormOrgId] = useState<string | null>(null);
  const [formRoleId, setFormRoleId] = useState('');
  const [formFullName, setFormFullName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Password Reset Modal State
  const [resetUser, setResetUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Confirm Deactivate State
  const [confirmUser, setConfirmUser] = useState<User | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  // Sync global topbar org filter
  useEffect(() => {
    if (selectedOrgId) {
      setSelectedOrgFilter(selectedOrgId);
    }
  }, [selectedOrgId]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [userList, roleList, orgList] = await Promise.all([
        userService.getUsers(),
        userService.getRoles(),
        orgService.getOrganizations(),
      ]);

      setRoles(roleList);
      setOrgs(orgList);

      const mapped: UserWithMeta[] = userList.map((u) => {
        const role = roleList.find((r) => r.role_id === u.role_id);
        const org = orgList.find((o) => o.organization_id === u.organization_id);
        return {
          ...u,
          roleName: role?.role_name ?? 'staff',
          orgName: org?.org_name ?? 'Corporate HQ',
          orgCode: org?.org_code ?? 'HQ',
        };
      });

      setUsers(mapped);
    } catch {
      toast.error('Failed to load user accounts.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenAdd = () => {
    setEditingUser(null);
    setFormOrgId(orgs[0]?.organization_id || null);
    // Default to staff role
    const staffRole = roles.find((r) => r.role_name === 'staff');
    setFormRoleId(staffRole?.role_id || '');
    setFormFullName('');
    setFormEmail('');
    setFormPassword('password123');
    setFormPhone('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    setFormOrgId(user.organization_id);
    setFormRoleId(user.role_id);
    setFormFullName(user.full_name);
    setFormEmail(user.email);
    setFormPassword('');
    setFormPhone(user.phone);
    setIsModalOpen(true);
  };

  const handleSubmitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formFullName.trim() || !formEmail.trim() || !formRoleId) {
      toast.error('Please fill in all required fields.');
      return;
    }

    // Role check: super_admin validation
    const targetRole = roles.find((r) => r.role_id === formRoleId);
    if (targetRole?.role_name === 'super_admin' && !editingUser) {
      const existingSuperAdmin = users.find((u) => u.roleName === 'super_admin');
      if (existingSuperAdmin) {
        toast.error('Only one super administrator account is permitted in the system.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const inputData: UserFormInput = {
        organization_id: targetRole?.role_name === 'super_admin' ? null : formOrgId,
        role_id: formRoleId,
        full_name: formFullName.trim(),
        email: formEmail.trim(),
        password: formPassword || 'password123',
        phone: formPhone.trim(),
      };

      if (editingUser) {
        await userService.updateUser(editingUser.user_id, inputData);
        toast.success(`User "${inputData.full_name}" updated.`);
      } else {
        const res = await userService.createUser(inputData);
        if (!res.success) {
          toast.error(res.error || 'Failed to create user');
          setIsSubmitting(false);
          return;
        }
        toast.success(`User "${inputData.full_name}" created.`);
      }

      setIsModalOpen(false);
      loadData();
    } catch {
      toast.error('Failed to save user account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnlock = async (userId: string, name: string) => {
    try {
      await userService.unlockUser(userId);
      toast.success(`User account for "${name}" has been unlocked.`);
      loadData();
    } catch {
      toast.error('Failed to unlock user.');
    }
  };

  const handleOpenResetPassword = (user: User) => {
    setResetUser(user);
    setNewPassword('');
    setIsResetModalOpen(true);
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser || !newPassword.trim()) {
      toast.error('Please enter a new password.');
      return;
    }
    try {
      await userService.resetPassword(resetUser.user_id, newPassword.trim());
      toast.success(`Password for "${resetUser.full_name}" has been reset.`);
      setIsResetModalOpen(false);
      setResetUser(null);
    } catch {
      toast.error('Failed to reset password.');
    }
  };

  const handleToggleStatus = (user: User) => {
    setConfirmUser(user);
    setIsConfirmOpen(true);
  };

  const handleConfirmToggle = async () => {
    if (!confirmUser) return;
    try {
      if (confirmUser.status === 'active') {
        await userService.deactivateUser(confirmUser.user_id);
        toast.warning(`Account for "${confirmUser.full_name}" deactivated.`);
      } else {
        await userService.reactivateUser(confirmUser.user_id);
        toast.success(`Account for "${confirmUser.full_name}" reactivated.`);
      }
      setIsConfirmOpen(false);
      setConfirmUser(null);
      loadData();
    } catch {
      toast.error('Failed to update user status.');
    }
  };

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        searchQuery === '' ||
        u.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.phone.includes(searchQuery);

      const matchesOrg =
        selectedOrgFilter === 'all' || u.organization_id === selectedOrgFilter;

      const matchesRole =
        selectedRoleFilter === 'all' || u.roleName === selectedRoleFilter;

      const matchesStatus =
        selectedStatusFilter === 'all' || u.status === selectedStatusFilter;

      return matchesSearch && matchesOrg && matchesRole && matchesStatus;
    });
  }, [users, searchQuery, selectedOrgFilter, selectedRoleFilter, selectedStatusFilter]);

  const filterGroups: FilterGroup[] = [
    {
      id: 'org',
      label: 'Organization',
      allLabel: 'All Organizations',
      value: selectedOrgFilter,
      onChange: setSelectedOrgFilter,
      options: [
        { label: 'Corporate HQ (Admin)', value: 'null' },
        ...orgs.map((o) => ({ label: o.org_name, value: o.organization_id })),
      ],
    },
    {
      id: 'role',
      label: 'Role',
      allLabel: 'All Roles',
      value: selectedRoleFilter,
      onChange: setSelectedRoleFilter,
      options: [
        { label: 'Super Admin', value: 'super_admin' },
        { label: 'Org Manager', value: 'org_manager' },
        { label: 'Store Staff', value: 'staff' },
      ],
    },
  ];

  const resetFilters = () => {
    setSelectedOrgFilter('all');
    setSelectedRoleFilter('all');
    setSelectedStatusFilter('all');
    setSearchQuery('');
  };

  const columns: Column<UserWithMeta>[] = [
    {
      key: 'full_name',
      header: 'Full Name & Email',
      sortable: true,
      className: 'min-w-[190px]',
      render: (u) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#5A1A2E]/10 text-[#5A1A2E] font-bold text-xs flex items-center justify-center shrink-0">
            {u.full_name.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-[#2B1A1F] text-xs sm:text-sm">{u.full_name}</p>
            <p className="text-[11px] text-[#6B5A5F]">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'roleName',
      header: 'Role Assignment',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (u) => {
        const isSuper = u.roleName === 'super_admin';
        const isManager = u.roleName === 'org_manager';
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
              isSuper
                ? 'bg-[#5A1A2E] text-white'
                : isManager
                ? 'bg-[#D4622B]/15 text-[#D4622B]'
                : 'bg-stone-100 text-[#2B1A1F]'
            }`}
          >
            {isSuper ? (
              <ShieldCheck className="w-3 h-3" />
            ) : isManager ? (
              <Shield className="w-3 h-3" />
            ) : (
              <UserCheck className="w-3 h-3" />
            )}
            {u.roleName === 'super_admin'
              ? 'Super Admin'
              : u.roleName === 'org_manager'
              ? 'Org Manager'
              : 'Staff'}
          </span>
        );
      },
    },
    {
      key: 'orgName',
      header: 'Organization',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (u) =>
        u.organization_id ? (
          <OrgBadge orgCode={u.orgCode} orgName={u.orgName} />
        ) : (
          <span className="text-xs font-medium text-[#6B5A5F] whitespace-nowrap">Headquarters</span>
        ),
    },
    {
      key: 'phone',
      header: 'Phone Contact',
      className: 'whitespace-nowrap',
      render: (u) => <span className="text-xs text-[#2B1A1F] whitespace-nowrap">{u.phone || '—'}</span>,
    },
    {
      key: 'last_login_at',
      header: 'Last Login',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (u) => (
        <span className="text-[11px] text-[#6B5A5F] whitespace-nowrap">
          {u.last_login_at ? formatDateTime(u.last_login_at) : 'Never'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Account Status',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (u) => (
        <div className="space-y-0.5 whitespace-nowrap">
          <StatusBadge status={u.status} />
          {u.status === 'locked' && (
            <p className="text-[10px] text-[#B3382C] font-semibold">{u.failed_attempts} failed tries</p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) => (
        <div className="flex items-center justify-end gap-1">
          {/* Unlock action if account is locked */}
          {u.status === 'locked' && (
            <AppButton
              variant="secondary"
              size="sm"
              onClick={() => handleUnlock(u.user_id, u.full_name)}
              className="h-7 px-2 text-xs"
              title="Unlock account"
            >
              <Unlock className="w-3 h-3 mr-1" />
              Unlock
            </AppButton>
          )}

          {/* Reset password action */}
          <AppButton
            variant="ghost"
            size="sm"
            onClick={() => handleOpenResetPassword(u)}
            className="h-7 px-2 text-xs text-[#6B5A5F] hover:text-[#5A1A2E]"
            title="Reset password"
          >
            <KeyRound className="w-3 h-3" />
          </AppButton>

          {/* Edit user */}
          <AppButton
            variant="ghost"
            size="sm"
            onClick={() => handleOpenEdit(u)}
            className="h-7 px-2 text-xs text-[#5A1A2E]"
            title="Edit details"
          >
            <Pencil className="w-3 h-3" />
          </AppButton>

          {/* Deactivate/Reactivate (prevent deactivating sole super_admin) */}
          {u.roleName !== 'super_admin' && (
            <AppButton
              variant={u.status === 'active' ? 'ghost' : 'secondary'}
              size="sm"
              onClick={() => handleToggleStatus(u)}
              className={`h-7 px-2 text-xs ${
                u.status === 'active' ? 'text-[#B3382C] hover:bg-[#B3382C]/10' : 'text-[#4F7A5A]'
              }`}
              title={u.status === 'active' ? 'Deactivate account' : 'Reactivate account'}
            >
              <Power className="w-3 h-3" />
            </AppButton>
          )}
        </div>
      ),
    },
  ];

  const userMetrics = useMemo(() => {
    const active = users.filter((u) => u.status === 'active').length;
    const locked = users.filter((u) => u.status === 'locked').length;
    const inactive = users.filter((u) => u.status === 'inactive').length;
    return { total: users.length, active, locked, inactive };
  }, [users]);

  return (
    <div>
      <PageHeader
        title="Users / Staff"
        subtitle="Manage administrator credentials, organization managers, and store staff accounts"
        breadcrumbs={[{ label: 'People' }, { label: 'Users / Staff' }]}
        action={
          <AppButton variant="primary" size="md" onClick={handleOpenAdd}>
            <Plus className="w-4 h-4 mr-1.5" />
            Add Staff Member
          </AppButton>
        }
      />

      {/* Clickable Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard
          title="Total Staff Accounts"
          value={userMetrics.total}
          icon={<Users className="w-5 h-5" />}
          subtitle="Across HQ & 3 divisions"
          accentColor="#5A1A2E"
          actionHint="Show All"
          isActive={selectedStatusFilter === 'all'}
          onClick={() => setSelectedStatusFilter('all')}
        />
        <KPICard
          title="Active Accounts"
          value={userMetrics.active}
          icon={<UserCheck className="w-5 h-5" />}
          subtitle="Authorized for portal access"
          accentColor="#2D6A4F"
          actionHint="Filter"
          isActive={selectedStatusFilter === 'active'}
          onClick={() =>
            setSelectedStatusFilter((prev) => (prev === 'active' ? 'all' : 'active'))
          }
        />
        <KPICard
          title="Locked Accounts"
          value={userMetrics.locked}
          icon={<Lock className="w-5 h-5" />}
          subtitle="Exceeded failed login attempts"
          accentColor="#B3382C"
          actionHint="Filter"
          isActive={selectedStatusFilter === 'locked'}
          onClick={() =>
            setSelectedStatusFilter((prev) => (prev === 'locked' ? 'all' : 'locked'))
          }
        />
        <KPICard
          title="Inactive Accounts"
          value={userMetrics.inactive}
          icon={<UserX className="w-5 h-5" />}
          subtitle="Deactivated staff profiles"
          accentColor="#8C6B5D"
          actionHint="Filter"
          isActive={selectedStatusFilter === 'inactive'}
          onClick={() =>
            setSelectedStatusFilter((prev) => (prev === 'inactive' ? 'all' : 'inactive'))
          }
        />
      </div>

      {/* Filter and Search Bar */}
      <div className="mb-5 bg-white p-4 rounded-xl border border-[#E6DCD0] shadow-2xs">
        <FilterBar filters={filterGroups} onReset={resetFilters}>
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search users by name, email, or phone..."
          />
        </FilterBar>
      </div>

      {/* Users DataTable */}
      <DataTable
        columns={columns}
        data={filteredUsers}
        keyField="user_id"
        isLoading={isLoading}
        pageSize={10}
        emptyState={{
          title: 'No users found',
          description: 'No staff accounts match your active filters.',
          actionLabel: 'Add Staff Member',
          onAction: handleOpenAdd,
        }}
      />

      {/* Add / Edit User Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md bg-white border-[#E6DCD0] p-6 rounded-xl">
          <DialogHeader>
            <div className="flex items-center gap-2 text-[#5A1A2E] font-bold text-lg">
              <Users className="w-5 h-5 text-[#D4622B]" />
              {editingUser ? 'Edit User Account' : 'Register Staff Account'}
            </div>
            <DialogDescription className="text-xs text-[#6B5A5F]">
              Enforce role permissions and associate personnel with their organization division.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitUser} className="space-y-3.5 mt-2">
            <div>
              <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                Full Name <span className="text-[#D4622B]">*</span>
              </label>
              <input
                type="text"
                value={formFullName}
                onChange={(e) => setFormFullName(e.target.value)}
                placeholder="e.g. Maria Santos"
                className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                Email Address <span className="text-[#D4622B]">*</span>
              </label>
              <input
                type="email"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="name@jacohcorp.ph"
                className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Assigned Role <span className="text-[#D4622B]">*</span>
                </label>
                <select
                  value={formRoleId}
                  onChange={(e) => setFormRoleId(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-semibold text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                >
                  {roles.map((r) => (
                    <option
                      key={r.role_id}
                      value={r.role_id}
                      disabled={r.role_name === 'super_admin' && !editingUser}
                    >
                      {r.role_name === 'super_admin'
                        ? 'Super Admin (Limit 1)'
                        : r.role_name === 'org_manager'
                        ? 'Org Manager'
                        : 'Staff'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Organization
                </label>
                <select
                  value={formOrgId || ''}
                  onChange={(e) => setFormOrgId(e.target.value || null)}
                  className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-semibold text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                >
                  <option value="">None (Corporate HQ)</option>
                  {orgs.map((o) => (
                    <option key={o.organization_id} value={o.organization_id}>
                      {o.org_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">Phone Number</label>
              <input
                type="text"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="+63 9XX XXX XXXX"
                className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
              />
            </div>

            {!editingUser && (
              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Initial Password <span className="text-[#D4622B]">*</span>
                </label>
                <input
                  type="password"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                />
              </div>
            )}

            <DialogFooter className="pt-3 border-t border-[#E6DCD0]">
              <AppButton
                type="button"
                variant="ghost"
                size="md"
                onClick={() => setIsModalOpen(false)}
              >
                Cancel
              </AppButton>
              <AppButton type="submit" variant="primary" size="md" isLoading={isSubmitting}>
                {editingUser ? 'Save Changes' : 'Create Account'}
              </AppButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Password Reset Modal */}
      <Dialog open={isResetModalOpen} onOpenChange={setIsResetModalOpen}>
        <DialogContent className="sm:max-w-md bg-white border-[#E6DCD0] p-6 rounded-xl">
          <DialogHeader>
            <div className="flex items-center gap-2 text-[#5A1A2E] font-bold text-lg">
              <KeyRound className="w-5 h-5 text-[#D4622B]" />
              Reset Password
            </div>
            <DialogDescription className="text-xs text-[#6B5A5F]">
              Set a temporary password for {resetUser?.full_name} ({resetUser?.email}).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmResetPassword} className="space-y-4 mt-3">
            <div>
              <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                New Password <span className="text-[#D4622B]">*</span>
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new temporary password..."
                className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
              />
            </div>

            <DialogFooter className="pt-2">
              <AppButton
                type="button"
                variant="ghost"
                size="md"
                onClick={() => setIsResetModalOpen(false)}
              >
                Cancel
              </AppButton>
              <AppButton type="submit" variant="primary" size="md">
                Reset Password
              </AppButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Deactivation Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmToggle}
        title={
          confirmUser?.status === 'active'
            ? `Deactivate ${confirmUser?.full_name}?`
            : `Reactivate ${confirmUser?.full_name}?`
        }
        description={
          confirmUser?.status === 'active'
            ? 'Deactivating this user will revoke their login access across system portals.'
            : 'Reactivating this account will restore system login capabilities.'
        }
        confirmLabel={confirmUser?.status === 'active' ? 'Deactivate' : 'Reactivate'}
        variant={confirmUser?.status === 'active' ? 'destructive' : 'primary'}
      />
    </div>
  );
}
