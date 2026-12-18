/**
 * Utility Types for JACOH Corporation Enterprise System
 */
export type OrgCode = 'HAIR' | 'SHOE' | 'CLOTHING';
export type RoleName = 'super_admin' | 'org_manager' | 'staff';
export type UserStatus = 'active' | 'inactive' | 'locked';
export type OrgStatus = 'active' | 'inactive';
export type ProductStatus = 'active' | 'inactive';
export type PaymentMethod = 'cash' | 'gcash' | 'card' | 'bank_transfer' | 'other';
export type TransactionStatus = 'pending' | 'completed' | 'cancelled' | 'refunded';
export type EntityStatus = 'active' | 'inactive';

/**
 * Data Model Types
 */
export interface Organization {
  organization_id: string;
  org_code: OrgCode;
  org_name: string;
  description: string;
  contact_email: string;
  contact_phone: string;
  address: string;
  website_url?: string;
  status: OrgStatus;
  created_at: string;
  updated_at: string;
}

export interface Role {
  role_id: string;
  role_name: RoleName;
}

export interface User {
  user_id: string;
  organization_id: string | null;
  role_id: string;
  full_name: string;
  email: string;
  password_hash: string;
  phone: string;
  status: UserStatus;
  failed_attempts: number;
  last_login_at: string | null;
  created_at: string;
}

export interface Customer {
  customer_id: string;
  organization_id: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  created_at: string;
}

export interface Category {
  category_id: string;
  organization_id: string;
  category_name: string;
}

export interface Product {
  product_id: string;
  organization_id: string;
  category_id: string;
  sku: string;
  name: string;
  brand: string;
  description: string;
  price: number;
  cost: number;
  image_url: string;
  status: ProductStatus;
  created_at: string;
  updated_at: string;
}

export interface ProductVariant {
  variant_id: string;
  product_id: string;
  size: string;
  color: string;
  sku_suffix: string;
}

export interface Inventory {
  inventory_id: string;
  organization_id: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
  reorder_level: number;
  updated_at: string;
}

export interface Transaction {
  transaction_id: string;
  organization_id: string;
  customer_id: string | null;
  handled_by: string | null;
  reference_no: string;
  total_amount: number;
  payment_method: PaymentMethod;
  status: TransactionStatus;
  refunded_amount?: number;
  transaction_at: string;
}

export interface TransactionItem {
  item_id: string;
  transaction_id: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface ActivityLog {
  log_id: string;
  user_id: string;
  organization_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  ip_address: string;
  created_at: string;
}

export interface SystemSetting {
  setting_id: string;
  setting_key: string;
  setting_value: string;
  updated_by: string;
  updated_at: string;
}

/**
 * Form Input Types
 */
export interface OrganizationFormInput {
  org_code: OrgCode;
  org_name: string;
  description: string;
  contact_email: string;
  contact_phone: string;
  address: string;
}

export interface VariantFormInput {
  size: string;
  color: string;
  sku_suffix: string;
}

export interface ProductFormInput {
  organization_id: string;
  category_id: string;
  sku: string;
  name: string;
  brand: string;
  description: string;
  price: number;
  cost: number;
  image_url: string;
  variants: VariantFormInput[];
}

export interface UserFormInput {
  organization_id: string | null;
  role_id: string;
  full_name: string;
  email: string;
  password: string;
  phone: string;
}

export interface SettingsFormInput {
  setting_key: string;
  setting_value: string;
}

/**
 * Report/Dashboard Types
 */
export interface DashboardKPIs {
  total_revenue: number;
  total_transactions: number;
  active_organizations: number;
  low_stock_items: number;
  revenue_change_pct: number;
  transaction_change_pct: number;
}

export interface InventoryWithProduct extends Inventory {
  product_name: string;
  variant_label: string | null;
  org_name: string;
}

export interface TopProductData {
  product_name: string;
  total_sold: number;
  revenue: number;
}

export interface SalesOverTimeData {
  month: string;
  revenue: number;
}

export interface AnnualSalesData {
  year: string;
  revenue: number;
  transactions: number;
}

export interface OrgReportData {
  organization: Organization;
  total_revenue: number;
  gross_revenue: number;
  approved_refunds: number;
  transaction_count: number;
  completed_count: number;
  pending_count: number;
  refunded_count: number;
  cancelled_count: number;
  top_products: TopProductData[];
  sales_over_time: SalesOverTimeData[];
  annual_sales: AnnualSalesData[];
  available_years: string[];
  selected_year: string;
  low_stock_items: InventoryWithProduct[];
}

export interface OrgRevenueData {
  org_name: string;
  org_code: OrgCode;
  revenue: number;
  color: string;
}

export interface MonthlySalesData {
  month: string;
  hair_revenue: number;
  shoe_revenue: number;
  clothing_revenue: number;
  total: number;
}

export interface AnnualConsolidatedSalesData {
  year: string;
  hair_revenue: number;
  shoe_revenue: number;
  clothing_revenue: number;
  total: number;
}

export interface RevenueShareData {
  org_name: string;
  percentage: number;
  color: string;
}

export interface ConsolidatedTopProductData {
  product_name: string;
  org_name: string;
  total_sold: number;
  revenue: number;
}

export interface ConsolidatedReportData {
  total_revenue: number;
  org_revenues: OrgRevenueData[];
  monthly_sales: MonthlySalesData[];
  annual_sales: AnnualConsolidatedSalesData[];
  available_years: string[];
  selected_year: string;
  revenue_share: RevenueShareData[];
  top_products: ConsolidatedTopProductData[];
}

export interface TransactionWithDetails extends Transaction {
  customer_name: string | null;
  handled_by_name: string | null;
  org_name: string;
  items: TransactionItem[];
}

export interface AuthSession {
  user_id: string;
  email: string;
  full_name: string;
  role_name: RoleName;
  organization_id: string | null;
  logged_in_at: string;
}

export interface TopProductDetail {
  product_id: string;
  name: string;
  sku: string;
  category_name: string;
  organization_id: string;
  org_name: string;
  org_code: OrgCode;
  units_sold: number;
  revenue: number;
  cost: number;
  profit: number;
  margin_pct: number;
  stock_left: number;
}

export interface TopCustomerDetail {
  customer_id: string;
  full_name: string;
  email: string;
  phone: string;
  organization_id: string;
  org_name: string;
  org_code: OrgCode;
  order_count: number;
  total_spent: number;
  aov: number;
  last_order_at: string;
}

export interface CompanyPerformanceScorecard {
  organization_id: string | null;
  org_code: OrgCode | 'ALL';
  org_name: string;
  health_score: number;
  grade: 'Excellent' | 'Healthy' | 'Needs Attention';
  net_revenue: number;
  gross_profit: number;
  gross_margin_pct: number;
  market_share_pct: number;
  total_orders: number;
  completed_orders: number;
  refunded_orders: number;
  cancelled_orders: number;
  completion_rate_pct: number;
  refund_rate_pct: number;
  aov: number;
  stock_health_pct: number;
  low_stock_count: number;
  repeat_customer_rate_pct: number;
}

export interface PaymentMixItem {
  method: string;
  count: number;
  amount: number;
  pct: number;
}

export interface ExecutiveDashboardInsights {
  overall_scorecard: CompanyPerformanceScorecard;
  company_scorecards: CompanyPerformanceScorecard[];
  top_products_by_org: Record<string, TopProductDetail[]>;
  top_customers_by_org: Record<string, TopCustomerDetail[]>;
  payment_mix: PaymentMixItem[];
}
