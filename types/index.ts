export interface Category {
  id: string;
  name: string;
  icon: string;
  createdAt: string;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  reference: string;
  description?: string;
  unitType: 'piece' | 'meter' | 'kilogram';
  minStock: number;
  createdAt: string;
}

export interface Variant {
  id: string;
  productId: string;
  name: string;
  eanCode?: string;
  qrCode?: string;
  stockQuantity: number;
  unitPrice: number;
  location?: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  variantId: string;
  type: 'in' | 'out';
  quantity: number;
  notes?: string;
  createdAt: string;
}

export interface DashboardStats {
  totalProducts: number;
  totalVariants: number;
  lowStockCount: number;
  totalValue: number;
  recentMovements: StockMovement[];
}

export interface Profile {
  id: string;
  email: string;
  full_name?: string;
  created_at: string;
  updated_at: string;
}

export interface Role {
  id: string;
  name: 'admin' | 'buyer' | 'stock_manager' | 'seller';
  label: string;
  description?: string;
  created_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role_id: string;
  assigned_by?: string;
  assigned_at: string;
}
