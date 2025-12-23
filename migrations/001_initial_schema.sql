-- Phase 1: Initial Schema Migration
-- Creates the foundation for the enterprise-grade stock management system

-- Create schema_migrations table for tracking migrations
CREATE TABLE schema_migrations (
  version TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create stores table for multi-store support
CREATE TABLE stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT,
  city TEXT,
  country TEXT DEFAULT 'France',
  phone TEXT,
  email TEXT,
  settings JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Extend profiles table for enhanced user management
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES stores(id);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS employee_id VARCHAR(50);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS preferences JSONB DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- Create categories table with store association
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  color TEXT,
  parent_id UUID REFERENCES categories(id),
  store_id UUID REFERENCES stores(id),
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Extend products table for enterprise features
ALTER TABLE products ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES stores(id);
ALTER TABLE products ADD COLUMN IF NOT EXISTS supplier_id UUID;
ALTER TABLE products ADD COLUMN IF NOT EXISTS max_stock INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS reorder_point INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS reorder_quantity INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS unit_cost DECIMAL(10,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS target_margin DECIMAL(5,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS seasonal BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS tags TEXT[];

-- Extend variants table for advanced tracking
ALTER TABLE variants ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES stores(id);
ALTER TABLE variants ADD COLUMN IF NOT EXISTS nfc_tag TEXT;
ALTER TABLE variants ADD COLUMN IF NOT EXISTS reserved_quantity INTEGER DEFAULT 0;
ALTER TABLE variants ADD COLUMN IF NOT EXISTS cost_price DECIMAL(10,2);
ALTER TABLE variants ADD COLUMN IF NOT EXISTS batch_number TEXT;
ALTER TABLE variants ADD COLUMN IF NOT EXISTS expiry_date DATE;
ALTER TABLE variants ADD COLUMN IF NOT EXISTS barcode_type TEXT CHECK (barcode_type IN ('EAN13', 'EAN8', 'UPC', 'CODE128'));
ALTER TABLE variants ADD COLUMN IF NOT EXISTS attributes JSONB DEFAULT '{}';

-- Extend stock_movements table for comprehensive tracking
CREATE TABLE IF NOT EXISTS stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID REFERENCES variants(id) ON DELETE CASCADE,
  store_id UUID REFERENCES stores(id),
  type TEXT NOT NULL CHECK (type IN ('in', 'out', 'transfer', 'adjustment', 'return', 'cycle_count')),
  quantity DECIMAL(10,3) NOT NULL,
  unit_cost DECIMAL(10,2),
  total_cost DECIMAL(10,2),
  reference_type TEXT CHECK (reference_type IN ('purchase_order', 'sale', 'transfer', 'adjustment', 'cycle_count')),
  reference_id UUID,
  location_from TEXT,
  location_to TEXT,
  batch_number TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance optimization
CREATE INDEX IF NOT EXISTS idx_profiles_store_id ON profiles(store_id);
CREATE INDEX IF NOT EXISTS idx_stores_active ON stores(is_active);
CREATE INDEX IF NOT EXISTS idx_categories_store_id ON categories(store_id);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_products_store_id ON products(store_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_supplier_id ON products(supplier_id);
CREATE INDEX IF NOT EXISTS idx_variants_product_id ON variants(product_id);
CREATE INDEX IF NOT EXISTS idx_variants_store_id ON variants(store_id);
CREATE INDEX IF NOT EXISTS idx_variants_ean_code ON variants(ean_code);
CREATE INDEX IF NOT EXISTS idx_variants_qr_code ON variants(qr_code);
CREATE INDEX IF NOT EXISTS idx_variants_nfc_tag ON variants(nfc_tag);
CREATE INDEX IF NOT EXISTS idx_stock_movements_variant_id ON stock_movements(variant_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_store_id ON stock_movements(store_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created_at ON stock_movements(created_at);
CREATE INDEX IF NOT EXISTS idx_stock_movements_type ON stock_movements(type);

-- Create update triggers for updated_at columns
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_profiles_updated_at 
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_stores_updated_at 
  BEFORE UPDATE ON stores
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_categories_updated_at 
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_products_updated_at 
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_variants_updated_at 
  BEFORE UPDATE ON variants
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert initial store (default store)
INSERT INTO stores (id, name, settings) VALUES 
  (
    gen_random_uuid(),
    'Magasin Principal',
    '{"currency": "EUR", "timezone": "Europe/Paris", "low_stock_threshold": 10, "auto_reorder_enabled": false}'
  )
ON CONFLICT DO NOTHING;

-- Insert default categories
INSERT INTO categories (id, name, icon, color, store_id, sort_order) 
SELECT 
  gen_random_uuid(),
  category_name,
  category_icon,
  category_color,
  (SELECT id FROM stores LIMIT 1),
  sort_order
FROM (VALUES 
  ('Tissus', 'fabric', '#FF6B6B', 1),
  ('Fils', 'thread', '#4ECDC4', 2),
  ('Boutons', 'button', '#45B7D1', 3),
  ('Aiguilles', 'needle', '#96CEB4', 4),
  ('Fermetures', 'zip', '#FFEAA7', 5),
  ('Rubans', 'ribbon', '#DDA0DD', 6),
  ('Mercerie Diverse', 'package', '#98D8C8', 7)
) AS categories_data(category_name, category_icon, category_color, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM categories LIMIT 1);

-- Record this migration
INSERT INTO schema_migrations (version, name) VALUES ('001', 'initial_schema');