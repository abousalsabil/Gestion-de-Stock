-- Phase 1: Row Level Security Policies
-- Implements comprehensive security with RLS for data isolation and access control

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE alert_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to check if user has access to a store
CREATE OR REPLACE FUNCTION has_store_access(store_uuid UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid()
      AND (ur.store_id = store_uuid OR ur.store_id IS NULL)
      AND (r.name = 'admin' OR ur.expires_at IS NULL OR ur.expires_at > NOW())
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to check user permissions
CREATE OR REPLACE FUNCTION has_permission(permission_name TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid()
      AND (r.permissions->>permission_name)::boolean = true
      AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to check specific store permission
CREATE OR REPLACE FUNCTION has_store_permission(store_uuid UUID, permission_name TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid()
      AND (ur.store_id = store_uuid OR ur.store_id IS NULL)
      AND (r.permissions->>permission_name)::boolean = true
      AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Policies for profiles table
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Admins can view all profiles" ON profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = auth.uid()
        AND r.name = 'admin'
    )
  );

-- Policies for stores table
CREATE POLICY "Users can view accessible stores" ON stores
  FOR SELECT USING (has_store_access(id));

CREATE POLICY "Admins can manage stores" ON stores
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = auth.uid()
        AND r.name = 'admin'
        AND (ur.store_id = stores.id OR ur.store_id IS NULL)
    )
  );

-- Policies for categories table
CREATE POLICY "Users can view categories in accessible stores" ON categories
  FOR SELECT USING (has_store_access(store_id));

CREATE POLICY "Users can manage categories in accessible stores" ON categories
  FOR ALL USING (
    has_store_permission(store_id, 'can_edit_products') OR
    has_permission('can_create_products')
  );

-- Policies for products table
CREATE POLICY "Users can view products in accessible stores" ON products
  FOR SELECT USING (has_store_access(store_id));

CREATE POLICY "Users can manage products in accessible stores" ON products
  FOR ALL USING (
    has_store_permission(store_id, 'can_edit_products') OR
    has_permission('can_create_products')
  );

-- Policies for variants table
CREATE POLICY "Users can view variants in accessible stores" ON variants
  FOR SELECT USING (has_store_access(store_id));

CREATE POLICY "Users can manage variants in accessible stores" ON variants
  FOR ALL USING (
    has_store_permission(store_id, 'can_edit_products') OR
    has_permission('can_create_products')
  );

-- Policies for user_roles table
CREATE POLICY "Users can view own roles" ON user_roles
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Admins can manage user roles" ON user_roles
  FOR ALL USING (
    has_permission('can_manage_users')
  );

-- Policies for suppliers table
CREATE POLICY "Users can view suppliers" ON suppliers
  FOR SELECT USING (has_permission('can_manage_suppliers'));

CREATE POLICY "Users can manage suppliers" ON suppliers
  FOR ALL USING (
    has_permission('can_manage_suppliers')
  );

-- Policies for purchase_orders table
CREATE POLICY "Users can view purchase orders in accessible stores" ON purchase_orders
  FOR SELECT USING (has_store_access(store_id));

CREATE POLICY "Users can manage purchase orders in accessible stores" ON purchase_orders
  FOR ALL USING (
    has_store_permission(store_id, 'can_approve_orders') OR
    has_permission('can_manage_suppliers')
  );

-- Policies for purchase_order_items table
CREATE POLICY "Users can view purchase order items" ON purchase_order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM purchase_orders po
      WHERE po.id = purchase_order_id
        AND has_store_access(po.store_id)
    )
  );

CREATE POLICY "Users can manage purchase order items" ON purchase_order_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM purchase_orders po
      WHERE po.id = purchase_order_id
        AND has_store_permission(po.store_id, 'can_approve_orders')
    )
  );

-- Policies for stock_movements table
CREATE POLICY "Users can view stock movements in accessible stores" ON stock_movements
  FOR SELECT USING (has_store_access(store_id));

CREATE POLICY "Users can create stock movements in accessible stores" ON stock_movements
  FOR INSERT WITH CHECK (
    has_store_access(store_id) AND
    created_by = auth.uid()
  );

CREATE POLICY "Users can update stock movements in accessible stores" ON stock_movements
  FOR UPDATE USING (
    has_store_access(store_id) AND
    created_by = auth.uid()
  );

-- Policies for alert_rules table
CREATE POLICY "Users can view alert rules" ON alert_rules
  FOR SELECT USING (has_permission('can_manage_alerts'));

CREATE POLICY "Users can manage alert rules" ON alert_rules
  FOR ALL USING (
    has_permission('can_manage_alerts')
  );

-- Policies for alerts table
CREATE POLICY "Users can view alerts in accessible stores" ON alerts
  FOR SELECT USING (has_store_access(store_id));

CREATE POLICY "System can create alerts" ON alerts
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can acknowledge alerts in accessible stores" ON alerts
  FOR UPDATE USING (
    has_store_access(store_id) AND
    acknowledged_by = auth.uid()
  );

-- Policies for stock_analytics table
CREATE POLICY "Users can view stock analytics in accessible stores" ON stock_analytics
  FOR SELECT USING (has_store_access(store_id));

CREATE POLICY "System can manage stock analytics" ON stock_analytics
  FOR ALL USING (true);

-- Policies for audit_logs table
CREATE POLICY "Users can view own audit logs" ON audit_logs
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Admins can view all audit logs" ON audit_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = auth.uid()
        AND r.name = 'admin'
    )
  );

CREATE POLICY "System can create audit logs" ON audit_logs
  FOR INSERT WITH CHECK (true);

-- Create a function to automatically assign admin role to the first user
CREATE OR REPLACE FUNCTION assign_initial_admin()
RETURNS TRIGGER AS $$
BEGIN
  -- Only assign if this is the first user and no roles exist
  IF (SELECT COUNT(*) FROM auth.users) = 1 AND (SELECT COUNT(*) FROM user_roles) = 0 THEN
    INSERT INTO user_roles (user_id, role_id, assigned_by)
    VALUES (
      NEW.id,
      (SELECT id FROM roles WHERE name = 'admin' LIMIT 1),
      NEW.id
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to automatically assign admin role
CREATE TRIGGER assign_admin_role_trigger
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION assign_initial_admin();

-- Grant necessary permissions to authenticated users
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT INSERT ON audit_logs TO authenticated;
GRANT INSERT ON stock_movements TO authenticated;
GRANT UPDATE ON alerts TO authenticated;

-- Grant specific permissions based on roles
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres;

-- Create a function to clean up expired user roles
CREATE OR REPLACE FUNCTION cleanup_expired_roles()
RETURNS void AS $$
BEGIN
  DELETE FROM user_roles 
  WHERE expires_at IS NOT NULL 
    AND expires_at < NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Schedule cleanup of expired roles (run this periodically)
-- This can be called via a cron job or scheduled function

-- Record this migration
INSERT INTO schema_migrations (version, name) VALUES ('003', 'rls_policies');