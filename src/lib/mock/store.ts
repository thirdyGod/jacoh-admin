import {
  Organization, Role, User, Customer, Category, Product,
  ProductVariant, Inventory, Transaction, TransactionItem,
  ActivityLog, SystemSetting,
} from '@/types';
import {
  initialRoles, initialOrganizations, initialUsers, initialCategories,
  initialProducts, initialProductVariants, initialInventory,
  initialCustomers, initialTransactions, initialTransactionItems,
  initialActivityLogs, initialSystemSettings,
} from './data';

const STORAGE_KEY = 'jacoh-admin-store-v2';
const LEGACY_STORAGE_KEY = 'jacoh-admin-store';

interface StoreData {
  roles: Role[];
  organizations: Organization[];
  users: User[];
  customers: Customer[];
  categories: Category[];
  products: Product[];
  productVariants: ProductVariant[];
  inventory: Inventory[];
  transactions: Transaction[];
  transactionItems: TransactionItem[];
  activityLogs: ActivityLog[];
  systemSettings: SystemSetting[];
}

function getInitialData(): StoreData {
  return {
    roles: initialRoles,
    organizations: initialOrganizations,
    users: initialUsers,
    customers: initialCustomers,
    categories: initialCategories,
    products: initialProducts,
    productVariants: initialProductVariants,
    inventory: initialInventory,
    transactions: initialTransactions,
    transactionItems: initialTransactionItems,
    activityLogs: initialActivityLogs,
    systemSettings: initialSystemSettings,
  };
}

function loadFromStorage(): StoreData | null {
  if (typeof window === 'undefined') return null;
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoreData;
  } catch {
    return null;
  }
}

function saveToStorage(data: StoreData): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    console.warn('Failed to save store to localStorage');
  }
}

let _store: StoreData | null = null;

function getStore(): StoreData {
  if (!_store) {
    _store = loadFromStorage() || getInitialData();
  }
  return _store;
}

function persist(): void {
  if (_store) {
    saveToStorage(_store);
  }
}

// Generic collection accessor
function getCollection<K extends keyof StoreData>(key: K): StoreData[K] {
  return getStore()[key];
}

function setCollection<K extends keyof StoreData>(key: K, data: StoreData[K]): void {
  getStore()[key] = data;
  persist();
}

// Public API
export const store = {
  // Getters
  getRoles: (): Role[] => [...getCollection('roles')],
  getOrganizations: (): Organization[] => [...getCollection('organizations')],
  getUsers: (): User[] => [...getCollection('users')],
  getCustomers: (): Customer[] => [...getCollection('customers')],
  getCategories: (): Category[] => [...getCollection('categories')],
  getProducts: (): Product[] => [...getCollection('products')],
  getProductVariants: (): ProductVariant[] => [...getCollection('productVariants')],
  getInventory: (): Inventory[] => [...getCollection('inventory')],
  getTransactions: (): Transaction[] => [...getCollection('transactions')],
  getTransactionItems: (): TransactionItem[] => [...getCollection('transactionItems')],
  getActivityLogs: (): ActivityLog[] => [...getCollection('activityLogs')],
  getSystemSettings: (): SystemSetting[] => [...getCollection('systemSettings')],

  // Setters (replace entire collection)
  setOrganizations: (data: Organization[]) => setCollection('organizations', data),
  setUsers: (data: User[]) => setCollection('users', data),
  setCustomers: (data: Customer[]) => setCollection('customers', data),
  setCategories: (data: Category[]) => setCollection('categories', data),
  setProducts: (data: Product[]) => setCollection('products', data),
  setProductVariants: (data: ProductVariant[]) => setCollection('productVariants', data),
  setInventory: (data: Inventory[]) => setCollection('inventory', data),
  setTransactions: (data: Transaction[]) => setCollection('transactions', data),
  setTransactionItems: (data: TransactionItem[]) => setCollection('transactionItems', data),
  setActivityLogs: (data: ActivityLog[]) => setCollection('activityLogs', data),
  setSystemSettings: (data: SystemSetting[]) => setCollection('systemSettings', data),

  // Replace organization-sourced collections with live data from the divisions'
  // Supabase projects. Local-only data (super admin account, activity logs,
  // settings) is kept.
  hydrateRemote: (data: Pick<StoreData,
    'organizations' | 'users' | 'customers' | 'categories' | 'products' |
    'productVariants' | 'inventory' | 'transactions' | 'transactionItems'>): void => {
    const s = getStore();
    const superAdminRoleIds = new Set(
      s.roles.filter(r => r.role_name === 'super_admin').map(r => r.role_id),
    );
    const localAdmins = s.users.filter(u => superAdminRoleIds.has(u.role_id));
    s.organizations = data.organizations;
    s.users = [...localAdmins, ...data.users];
    s.customers = data.customers;
    s.categories = data.categories;
    s.products = data.products;
    s.productVariants = data.productVariants;
    s.inventory = data.inventory;
    s.transactions = data.transactions;
    s.transactionItems = data.transactionItems;
    persist();
  },

  // Build a sanitized snapshot object for JSON download / backup
  exportSnapshot: () => {
    const s = getStore();
    return {
      exported_at: new Date().toISOString(),
      counts: {
        organizations: s.organizations.length,
        categories: s.categories.length,
        products: s.products.length,
        productVariants: s.productVariants.length,
        inventory: s.inventory.length,
        customers: s.customers.length,
        transactions: s.transactions.length,
        transactionItems: s.transactionItems.length,
        users: s.users.length,
      },
      organizations: s.organizations,
      categories: s.categories,
      products: s.products,
      productVariants: s.productVariants,
      inventory: s.inventory,
      customers: s.customers,
      transactions: s.transactions,
      transactionItems: s.transactionItems,
      users: s.users.map(({ password_hash: _pw, ...safeUser }) => safeUser),
    };
  },

  // Reset to initial data
  reset: (): void => {
    _store = getInitialData();
    persist();
  },

  // Clear storage (for testing)
  clearStorage: (): void => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
    _store = null;
  },
};
