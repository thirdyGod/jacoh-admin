import type {
  Role,
  Organization,
  User,
  Category,
  Product,
  ProductVariant,
  Inventory,
  Customer,
  Transaction,
  TransactionItem,
  ActivityLog,
  SystemSetting,
} from '@/types';

// Role IDs
export const ROLE_SUPER_ADMIN_ID = '11111111-1111-1111-1111-111111111111';
export const ROLE_ORG_MANAGER_ID = '22222222-2222-2222-2222-222222222222';
export const ROLE_STAFF_ID = '33333333-3333-3333-3333-333333333333';

// Admin user ID
export const ADMIN_USER_ID = 'dddd4444-4444-4444-4444-444444444444';

export const initialRoles: Role[] = [
  {
    role_id: ROLE_SUPER_ADMIN_ID,
    role_name: 'super_admin',
  },
  {
    role_id: ROLE_ORG_MANAGER_ID,
    role_name: 'org_manager',
  },
  {
    role_id: ROLE_STAFF_ID,
    role_name: 'staff',
  },
];

// Only the super_admin account is seeded so the admin can sign in.
export const initialUsers: User[] = [
  {
    user_id: ADMIN_USER_ID,
    organization_id: null,
    role_id: ROLE_SUPER_ADMIN_ID,
    full_name: 'Juan Carlos Jacoh',
    email: 'admin@jacohcorp.ph',
    password_hash: 'hashed_admin123',
    phone: '+63 917 888 0001',
    status: 'active',
    failed_attempts: 0,
    last_login_at: null,
    created_at: '2026-01-01T08:00:00.000Z',
  },
];

export const initialOrganizations: Organization[] = [];
export const initialCategories: Category[] = [];
export const initialProducts: Product[] = [];
export const initialProductVariants: ProductVariant[] = [];
export const initialInventory: Inventory[] = [];
export const initialCustomers: Customer[] = [];
export const initialTransactions: Transaction[] = [];
export const initialTransactionItems: TransactionItem[] = [];
export const initialActivityLogs: ActivityLog[] = [];
export const initialSystemSettings: SystemSetting[] = [];
