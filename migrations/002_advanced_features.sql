-- Phase 1: Advanced Features Migration
-- Creates tables for enterprise-grade features: roles, permissions, suppliers, alerts, etc.

-- Create roles table for granular permission system
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  permissions JSONB NOT NULL DEFAULT '{}',
  is_system BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create user_roles junction table for many-to-many relationship
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
  store_id UUID REFERENCES stores(id),
  assigned_by UUID REFERENCES auth.users(id),
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE,
  
  UNIQUE(user_id, role_id, store_id)
);

-- Create suppliers table
CREATE TABLE suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  payment_terms TEXT,
  delivery_time_days INTEGER DEFAULT 7,
  rating DECIMAL(3,2) CHECK (rating >= 0 AND rating <= 5),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create purchase_orders table
CREATE TABLE purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID REFERENCES suppliers(id),
  store_id UUID REFERENCES stores(id),
  status TEXT NOT NULL DEFAULT 'draft' 
    CHECK (status IN ('draft', 'pending_approval', 'approved', 'ordered', 'received', 'cancelled')),
  order_number TEXT UNIQUE NOT NULL,
  expected_delivery_date DATE,
  actual_delivery_date DATE,
  total_amount DECIMAL(10,2) DEFAULT 0,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  received_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create purchase_order_items table
CREATE TABLE purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID REFERENCES purchase_orders(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES variants(id),
  quantity DECIMAL(10,3) NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  total_price DECIMAL(10,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  received_quantity DECIMAL(10,3) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create alert_rules table
CREATE TABLE alert_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL 
    CHECK (type IN ('low_stock', 'overstock', 'expiry', 'price_change', 'supplier_delivery', 'movement')),
  conditions JSONB NOT NULL DEFAULT '{}',
  actions JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  priority INTEGER DEFAULT 1 CHECK (priority BETWEEN 1 AND 5),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create alerts table
CREATE TABLE alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id UUID REFERENCES alert_rules(id),
  variant_id UUID REFERENCES variants(id),
  store_id UUID REFERENCES stores(id),
  severity TEXT NOT NULL 
    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB DEFAULT '{}',
  is_acknowledged BOOLEAN DEFAULT false,
  acknowledged_by UUID REFERENCES auth.users(id),
  acknowledged_at TIMESTAMP WITH TIME ZONE,
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create stock_analytics table
CREATE TABLE stock_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES stores(id),
  variant_id UUID REFERENCES variants(id),
  date DATE NOT NULL,
  opening_stock DECIMAL(10,3) DEFAULT 0,
  closing_stock DECIMAL(10,3) DEFAULT 0,
  movements_in INTEGER DEFAULT 0,
  movements_out INTEGER DEFAULT 0,
  sales_volume DECIMAL(10,2) DEFAULT 0,
  revenue DECIMAL(10,2) DEFAULT 0,
  stock_value DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(store_id, variant_id, date)
);

-- Create audit_logs table
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id UUID,
  old_values JSONB,
  new_values JSONB,
  details JSONB DEFAULT '{}',
  ip_address INET,
  user_agent TEXT,
  session_id TEXT,
  severity TEXT DEFAULT 'medium' 
    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create performance indexes
CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX idx_user_roles_role_id ON user_roles(role_id);
CREATE INDEX idx_user_roles_store_id ON user_roles(store_id);
CREATE INDEX idx_suppliers_active ON suppliers(is_active);
CREATE INDEX idx_purchase_orders_store_id ON purchase_orders(store_id, status);
CREATE INDEX idx_purchase_orders_supplier_id ON purchase_orders(supplier_id);
CREATE INDEX idx_purchase_orders_status ON purchase_orders(status);
CREATE INDEX idx_purchase_orders_created_at ON purchase_orders(created_at);
CREATE INDEX idx_purchase_order_items_order_id ON purchase_order_items(purchase_order_id);
CREATE INDEX idx_purchase_order_items_variant_id ON purchase_order_items(variant_id);
CREATE INDEX idx_alert_rules_active ON alert_rules(is_active, type);
CREATE INDEX idx_alert_rules_created_by ON alert_rules(created_by);
CREATE INDEX idx_alerts_store_severity ON alerts(store_id, severity, is_acknowledged);
CREATE INDEX idx_alerts_created_at ON alerts(created_at);
CREATE INDEX idx_stock_analytics_store_variant_date ON stock_analytics(store_id, variant_id, date);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX idx_audit_logs_severity ON audit_logs(severity);

-- Create triggers for updated_at
CREATE TRIGGER update_suppliers_updated_at 
  BEFORE UPDATE ON suppliers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_purchase_orders_updated_at 
  BEFORE UPDATE ON purchase_orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alert_rules_updated_at 
  BEFORE UPDATE ON alert_rules
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default roles
INSERT INTO roles (name, label, description, permissions, is_system) VALUES 
  (
    'admin',
    'Administrateur Système',
    'Contrôle total du système avec accès à toutes les fonctionnalités',
    '{
      "can_manage_users": true,
      "can_view_financials": true,
      "can_manage_suppliers": true,
      "can_approve_orders": true,
      "can_export_data": true,
      "can_manage_alerts": true,
      "can_create_products": true,
      "can_edit_products": true,
      "can_delete_products": true,
      "can_view_costs": true,
      "can_scan_in": true,
      "can_scan_out": true,
      "can_adjust_stock": true,
      "can_transfer_stock": true,
      "can_view_prices": true,
      "can_edit_prices": true,
      "can_apply_discounts": true,
      "can_view_basic_reports": true,
      "can_view_advanced_reports": true,
      "can_view_financial_reports": true,
      "max_discount_percent": 100,
      "max_order_amount": 100000,
      "allowed_categories": [],
      "allowed_stores": []
    }',
    true
  ),
  (
    'strategic_buyer',
    'Acheteur Stratégique',
    'Gestion des achats, fournisseurs et optimisation des coûts',
    '{
      "can_manage_users": false,
      "can_view_financials": true,
      "can_manage_suppliers": true,
      "can_approve_orders": true,
      "can_export_data": true,
      "can_manage_alerts": true,
      "can_create_products": true,
      "can_edit_products": true,
      "can_delete_products": false,
      "can_view_costs": true,
      "can_scan_in": false,
      "can_scan_out": false,
      "can_adjust_stock": false,
      "can_transfer_stock": false,
      "can_view_prices": true,
      "can_edit_prices": true,
      "can_apply_discounts": true,
      "can_view_basic_reports": true,
      "can_view_advanced_reports": true,
      "can_view_financial_reports": true,
      "max_discount_percent": 20,
      "max_order_amount": 50000,
      "allowed_categories": [],
      "allowed_stores": []
    }',
    true
  ),
  (
    'stock_manager',
    'Magasinier Opérationnel',
    'Gestion quotidienne du stock et inventaires',
    '{
      "can_manage_users": false,
      "can_view_financials": false,
      "can_manage_suppliers": false,
      "can_approve_orders": false,
      "can_export_data": true,
      "can_manage_alerts": true,
      "can_create_products": true,
      "can_edit_products": true,
      "can_delete_products": false,
      "can_view_costs": false,
      "can_scan_in": true,
      "can_scan_out": true,
      "can_adjust_stock": true,
      "can_transfer_stock": true,
      "can_view_prices": true,
      "can_edit_prices": false,
      "can_apply_discounts": false,
      "can_view_basic_reports": true,
      "can_view_advanced_reports": false,
      "can_view_financial_reports": false,
      "max_discount_percent": 5,
      "max_order_amount": 5000,
      "allowed_categories": [],
      "allowed_stores": []
    }',
    true
  ),
  (
    'sales_representative',
    'Vendeur Premium',
    'Interface client et consultation des stocks',
    '{
      "can_manage_users": false,
      "can_view_financials": false,
      "can_manage_suppliers": false,
      "can_approve_orders": false,
      "can_export_data": false,
      "can_manage_alerts": false,
      "can_create_products": false,
      "can_edit_products": false,
      "can_delete_products": false,
      "can_view_costs": false,
      "can_scan_in": true,
      "can_scan_out": true,
      "can_adjust_stock": false,
      "can_transfer_stock": false,
      "can_view_prices": true,
      "can_edit_prices": false,
      "can_apply_discounts": true,
      "can_view_basic_reports": false,
      "can_view_advanced_reports": false,
      "can_view_financial_reports": false,
      "max_discount_percent": 15,
      "max_order_amount": 1000,
      "allowed_categories": [],
      "allowed_stores": []
    }',
    true
  );

-- Insert default suppliers
INSERT INTO suppliers (name, contact_person, email, phone, payment_terms, delivery_time_days, rating) VALUES 
  ('Tissus de France SARL', 'Marie Dubois', 'contact@tissusdefrance.fr', '01 42 55 66 77', '30 jours fin de mois', 5, 4.5),
  ('Mercerie Moderne', 'Pierre Martin', 'pierre@mercerie-moderne.com', '04 78 90 12 34', '60 jours', 7, 4.2),
  ('Aiguilles et Fils SAS', 'Sophie Leroy', 'sophie@aiguillesetfils.fr', '05 61 78 90 12', '45 jours', 3, 4.8),
  ('Boutons du Sud', 'Jean Moreau', 'jean@boutonsdusud.fr', '04 91 23 45 67', '30 jours', 10, 4.0);

-- Insert default alert rules
INSERT INTO alert_rules (name, type, conditions, actions, priority, created_by) VALUES 
  (
    'Stock faible général',
    'low_stock',
    '{"stock_threshold": 10, "notification_types": ["push", "email"]}',
    '{"notify_users": [], "email_recipients": [], "auto_reorder": false, "create_task": true}',
    2,
    (SELECT id FROM auth.users LIMIT 1)
  ),
  (
    'Stock critique',
    'low_stock',
    '{"stock_threshold": 5, "notification_types": ["push", "email", "sms"]}',
    '{"notify_users": [], "email_recipients": [], "auto_reorder": true, "create_task": true}',
    1,
    (SELECT id FROM auth.users LIMIT 1)
  ),
  (
    'Produits périmés',
    'expiry',
    '{"days_before_expiry": 30, "notification_types": ["push", "email"]}',
    '{"notify_users": [], "email_recipients": [], "auto_reorder": false, "create_task": true}',
    1,
    (SELECT id FROM auth.users LIMIT 1)
  );

-- Record this migration
INSERT INTO schema_migrations (version, name) VALUES ('002', 'advanced_features');