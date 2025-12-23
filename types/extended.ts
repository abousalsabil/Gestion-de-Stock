// Extended types for advanced features
// This file extends the basic types from index.ts with enterprise-grade features

export interface Store {
  id: string;
  name: string;
  address?: string;
  city?: string;
  country?: string;
  phone?: string;
  email?: string;
  is_active: boolean;
  settings: StoreSettings;
  created_at: string;
  updated_at: string;
}

export interface StoreSettings {
  currency: string;
  timezone: string;
  low_stock_threshold: number;
  auto_reorder_enabled: boolean;
  notification_settings: NotificationSettings;
}

export interface NotificationSettings {
  email_enabled: boolean;
  push_enabled: boolean;
  sms_enabled: boolean;
  alert_frequency: 'immediate' | 'hourly' | 'daily';
}

export interface UserProfile {
  id: string;
  store_id?: string;
  employee_id?: string;
  phone?: string;
  permissions: UserPermissions;
  preferences: UserPreferences;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserPermissions {
  can_create_products: boolean;
  can_edit_products: boolean;
  can_delete_products: boolean;
  can_view_financials: boolean;
  can_manage_users: boolean;
  can_approve_orders: boolean;
  can_export_data: boolean;
  can_manage_alerts: boolean;
  can_view_costs: boolean;
  can_scan_in: boolean;
  can_scan_out: boolean;
  can_adjust_stock: boolean;
  can_transfer_stock: boolean;
  can_view_prices: boolean;
  can_edit_prices: boolean;
  can_apply_discounts: boolean;
  can_view_basic_reports: boolean;
  can_view_advanced_reports: boolean;
  can_view_financial_reports: boolean;
  // Permissions granulaires par fonctionnalité
  product_categories: string[]; // Catégories autorisées
  max_discount_percent: number;
  max_order_amount: number;
  allowed_stores: string[];
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'auto';
  language: string;
  dashboard_layout: string;
  default_view: 'grid' | 'list';
  notifications_enabled: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  address?: string;
  payment_terms?: string;
  delivery_time_days?: number;
  rating?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PurchaseOrder {
  id: string;
  supplier_id: string;
  store_id: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'ordered' | 'received' | 'cancelled';
  order_number: string;
  expected_delivery_date?: string;
  actual_delivery_date?: string;
  total_amount?: number;
  notes?: string;
  created_by: string;
  approved_by?: string;
  approved_at?: string;
  received_at?: string;
  items: PurchaseOrderItem[];
  created_at: string;
  updated_at: string;
}

export interface PurchaseOrderItem {
  id: string;
  purchase_order_id: string;
  variant_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  received_quantity: number;
  created_at: string;
}

export interface AlertRule {
  id: string;
  name: string;
  type: 'low_stock' | 'overstock' | 'expiry' | 'price_change' | 'supplier_delivery' | 'movement';
  conditions: AlertConditions;
  actions: AlertActions;
  is_active: boolean;
  priority: number; // 1-5
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface AlertConditions {
  variant_ids?: string[];
  category_ids?: string[];
  stock_threshold?: number;
  days_before_expiry?: number;
  price_change_percent?: number;
  suppliers?: string[];
  stores?: string[];
}

export interface AlertActions {
  notify_users: string[]; // IDs utilisateurs à notifier
  email_recipients?: string[];
  auto_reorder?: boolean;
  create_task?: boolean;
  webhook_url?: string;
}

export interface Alert {
  id: string;
  rule_id: string;
  variant_id: string;
  store_id: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  data?: Record<string, any>;
  is_acknowledged: boolean;
  acknowledged_by?: string;
  acknowledged_at?: string;
  resolved_at?: string;
  created_at: string;
}

export interface StockAnalytics {
  id: string;
  store_id: string;
  variant_id: string;
  date: string;
  opening_stock: number;
  closing_stock: number;
  movements_in: number;
  movements_out: number;
  sales_volume: number;
  revenue: number;
  stock_value: number;
  created_at: string;
}

export interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  resource_type: string;
  resource_id: string;
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  details: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  session_id?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  created_at: string;
}

// Enhanced existing types
export interface Product {
  id: string;
  category_id: string;
  store_id?: string;
  supplier_id?: string;
  name: string;
  reference: string;
  description?: string;
  unit_type: 'piece' | 'meter' | 'kilogram';
  min_stock: number;
  max_stock?: number;
  reorder_point?: number;
  reorder_quantity?: number;
  unit_cost?: number;
  target_margin?: number;
  seasonal?: boolean;
  active: boolean;
  tags?: string[];
  created_at: string;
  updated_at: string;
}

export interface Variant {
  id: string;
  product_id: string;
  store_id?: string;
  name: string;
  ean_code?: string;
  qr_code?: string;
  nfc_tag?: string;
  stock_quantity: number;
  reserved_quantity: number;
  unit_price: number;
  cost_price?: number;
  location?: string;
  batch_number?: string;
  expiry_date?: string;
  barcode_type?: 'EAN13' | 'EAN8' | 'UPC' | 'CODE128';
  attributes?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  variant_id: string;
  store_id: string;
  type: 'in' | 'out' | 'transfer' | 'adjustment' | 'return' | 'cycle_count';
  quantity: number;
  unit_cost?: number;
  total_cost?: number;
  reference_type?: 'purchase_order' | 'sale' | 'transfer' | 'adjustment' | 'cycle_count';
  reference_id?: string;
  notes?: string;
  location_from?: string;
  location_to?: string;
  batch_number?: string;
  created_by: string;
  created_at: string;
}

// Advanced types for analytics and reporting
export interface DashboardStats {
  total_products: number;
  total_variants: number;
  low_stock_count: number;
  total_value: number;
  total_cost_value?: number;
  gross_margin?: number;
  total_sales_today?: number;
  total_sales_month?: number;
  pending_orders?: number;
  critical_alerts?: number;
  recent_movements: StockMovement[];
  top_selling_products?: ProductSales[];
  slow_moving_products?: ProductSales[];
  supplier_performance?: SupplierPerformance[];
  roi?: number;
  revenue_trend?: number;
  margin_trend?: number;
  roi_trend?: number;
}

export interface ProductSales {
  product_id: string;
  variant_id: string;
  product_name: string;
  variant_name: string;
  quantity_sold: number;
  revenue: number;
  profit: number;
  margin_percent: number;
}

export interface SupplierPerformance {
  supplier_id: string;
  supplier_name: string;
  total_orders: number;
  on_time_delivery_rate: number;
  average_delivery_time: number;
  quality_score: number;
  total_amount: number;
}

export interface Role {
  id: string;
  name: 'admin' | 'strategic_buyer' | 'stock_manager' | 'sales_representative';
  label: string;
  description?: string;
  permissions: RolePermissions;
  is_system: boolean;
  created_at: string;
}

export interface RolePermissions {
  // Permissions générales
  can_manage_users: boolean;
  can_view_financials: boolean;
  can_manage_suppliers: boolean;
  can_approve_orders: boolean;
  can_export_data: boolean;
  can_manage_alerts: boolean;
  
  // Permissions produits
  can_create_products: boolean;
  can_edit_products: boolean;
  can_delete_products: boolean;
  can_view_costs: boolean;
  
  // Permissions stock
  can_scan_in: boolean;
  can_scan_out: boolean;
  can_adjust_stock: boolean;
  can_transfer_stock: boolean;
  
  // Permissions prix
  can_view_prices: boolean;
  can_edit_prices: boolean;
  can_apply_discounts: boolean;
  
  // Permissions rapports
  can_view_basic_reports: boolean;
  can_view_advanced_reports: boolean;
  can_view_financial_reports: boolean;
  
  // Restrictions
  max_discount_percent: number;
  max_order_amount: number;
  allowed_categories: string[];
  allowed_stores: string[];
}

export interface UserRole {
  id: string;
  user_id: string;
  role_id: string;
  store_id?: string;
  assigned_by?: string;
  assigned_at: string;
  expires_at?: string;
}

// Types for AI/ML features
export interface DemandForecast {
  id: string;
  product_id: string;
  forecast_period: number;
  predictions: DemandPrediction[];
  confidence_intervals: ConfidenceInterval[];
  seasonal_factors: Record<string, number>;
  trend_factor: number;
  generated_at: string;
}

export interface DemandPrediction {
  date: string;
  predicted_demand: number;
  confidence_level: number;
}

export interface ConfidenceInterval {
  date: string;
  lower: number;
  upper: number;
}

export interface ReorderOptimization {
  product_id: string;
  current_reorder_point?: number;
  optimized_reorder_point: number;
  current_reorder_quantity?: number;
  optimized_reorder_quantity: number;
  expected_savings: number;
  confidence: number;
}

// Types for scanner and AI features
export interface ScanResult {
  success: boolean;
  product?: Product;
  variant?: Variant;
  stock_info?: StockInfo;
  price_history?: PriceHistory[];
  alternatives?: Product[];
  error?: string;
  suggestions?: Product[];
  code?: string;
  scan_type?: 'ean13' | 'ean8' | 'qr' | 'code128' | 'nfc' | 'image';
  location?: Geolocation;
}

export interface StockInfo {
  current_stock: number;
  reserved_stock: number;
  available_stock: number;
  min_stock: number;
  max_stock?: number;
  reorder_point?: number;
  reorder_quantity?: number;
}

export interface PriceHistory {
  date: string;
  price: number;
  cost?: number;
  margin?: number;
}

export interface Geolocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

// Types for offline sync
export interface SyncOperation {
  id: string;
  type: 'create' | 'update' | 'delete';
  entity: string;
  data: Record<string, any>;
  timestamp: Date;
  synced: boolean;
  retry_count: number;
  error?: string;
}

export interface SyncResult {
  success: boolean;
  timestamp: Date;
  records_synced: number;
  errors?: string[];
}

// Types for performance monitoring
export interface PerformanceMetrics {
  screen_name: string;
  load_time: number;
  render_time: number;
  memory_usage?: number;
  battery_usage?: number;
  network_requests: number;
  timestamp: string;
}

export interface UserMetrics {
  user_id: string;
  session_id: string;
  action: string;
  duration: number;
  success: boolean;
  timestamp: string;
  metadata?: Record<string, any>;
}

// Export all types for easier importing
export type {
  Store as ExtendedStore,
  UserProfile as ExtendedUserProfile,
  Supplier as ExtendedSupplier,
  PurchaseOrder as ExtendedPurchaseOrder,
  AlertRule as ExtendedAlertRule,
  Alert as ExtendedAlert,
  StockAnalytics as ExtendedStockAnalytics,
  AuditLog as ExtendedAuditLog,
  Product as ExtendedProduct,
  Variant as ExtendedVariant,
  StockMovement as ExtendedStockMovement,
  DashboardStats as ExtendedDashboardStats,
  Role as ExtendedRole,
  UserRole as ExtendedUserRole,
  DemandForecast as ExtendedDemandForecast,
  ReorderOptimization as ExtendedReorderOptimization,
  ScanResult as ExtendedScanResult,
  SyncOperation as ExtendedSyncOperation,
  SyncResult as ExtendedSyncResult,
  PerformanceMetrics as ExtendedPerformanceMetrics,
  UserMetrics as ExtendedUserMetrics,
};