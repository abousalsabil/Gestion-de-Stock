-- Phase 2.2: Multi-store Management Features
-- Adds geolocation support, offline sync metadata, and enhanced store management

-- Add geolocation fields to stores table
ALTER TABLE stores ADD COLUMN IF NOT EXISTS latitude DECIMAL(10, 8);
ALTER TABLE stores ADD COLUMN IF NOT EXISTS longitude DECIMAL(11, 8);
ALTER TABLE stores ADD COLUMN IF NOT EXISTS geofence_radius INTEGER DEFAULT 50; -- meters

-- Add sync metadata table for offline/online synchronization
CREATE TABLE IF NOT EXISTS sync_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  store_id UUID REFERENCES stores(id),
  last_sync_time TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  sync_version INTEGER DEFAULT 1,
  conflict_detected BOOLEAN DEFAULT false,
  conflict_resolution TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(entity_type, entity_id, store_id)
);

-- Add user store preferences table
CREATE TABLE IF NOT EXISTS user_store_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
  is_favorite BOOLEAN DEFAULT false,
  visit_count INTEGER DEFAULT 0,
  last_visited TIMESTAMP WITH TIME ZONE,
  preferred_view TEXT DEFAULT 'grid',
  custom_settings JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(user_id, store_id)
);

-- Add location tracking table for user movement analysis
CREATE TABLE IF NOT EXISTS location_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  store_id UUID REFERENCES stores(id),
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  accuracy DECIMAL(8, 2),
  location_method TEXT CHECK (location_method IN ('gps', 'network', 'manual')),
  detected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  session_id TEXT,
  battery_level DECIMAL(3, 2),
  is_within_geofence BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add offline operations tracking table
CREATE TABLE IF NOT EXISTS offline_operations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  operation_type TEXT NOT NULL CHECK (operation_type IN ('create', 'update', 'delete')),
  entity_type TEXT NOT NULL,
  entity_id UUID,
  store_id UUID REFERENCES stores(id),
  operation_data JSONB NOT NULL,
  sync_status TEXT DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed', 'conflict')),
  retry_count INTEGER DEFAULT 0,
  error_message TEXT,
  offline_created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  synced_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_sync_metadata_entity ON sync_metadata(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_sync_metadata_store ON sync_metadata(store_id);
CREATE INDEX IF NOT EXISTS idx_sync_metadata_last_sync ON sync_metadata(last_sync_time);

CREATE INDEX IF NOT EXISTS idx_user_store_preferences_user ON user_store_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_user_store_preferences_store ON user_store_preferences(store_id);
CREATE INDEX IF NOT EXISTS idx_user_store_preferences_favorite ON user_store_preferences(user_id, is_favorite);

CREATE INDEX IF NOT EXISTS idx_location_tracking_user ON location_tracking(user_id);
CREATE INDEX IF NOT EXISTS idx_location_tracking_store ON location_tracking(store_id);
CREATE INDEX IF NOT EXISTS idx_location_tracking_detected_at ON location_tracking(detected_at);
CREATE INDEX IF NOT EXISTS idx_location_tracking_session ON location_tracking(session_id);

CREATE INDEX IF NOT EXISTS idx_offline_operations_user ON offline_operations(user_id);
CREATE INDEX IF NOT EXISTS idx_offline_operations_sync_status ON offline_operations(sync_status);
CREATE INDEX IF NOT EXISTS idx_offline_operations_store ON offline_operations(store_id);
CREATE INDEX IF NOT EXISTS idx_offline_operations_offline_created ON offline_operations(offline_created_at);

-- Create triggers for updated_at columns
CREATE TRIGGER IF NOT EXISTS update_sync_metadata_updated_at 
  BEFORE UPDATE ON sync_metadata
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER IF NOT EXISTS update_user_store_preferences_updated_at 
  BEFORE UPDATE ON user_store_preferences
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add RLS policies for multi-tenant security
ALTER TABLE sync_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_store_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE location_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE offline_operations ENABLE ROW LEVEL SECURITY;

-- Policies for sync_metadata (users can only see their store's data)
CREATE POLICY "Users can view sync metadata for their stores" ON sync_metadata
  FOR SELECT USING (
    store_id IN (
      SELECT store_id FROM user_roles WHERE user_id = auth.uid()
    )
  );

-- Policies for user_store_preferences
CREATE POLICY "Users can manage their own store preferences" ON user_store_preferences
  FOR ALL USING (user_id = auth.uid());

-- Policies for location_tracking (users can only see their own location data)
CREATE POLICY "Users can view their own location tracking" ON location_tracking
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own location tracking" ON location_tracking
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- Policies for offline_operations
CREATE POLICY "Users can manage their own offline operations" ON offline_operations
  FOR ALL USING (user_id = auth.uid());

-- Update existing stores with geolocation data (example coordinates for France)
UPDATE stores SET 
  latitude = CASE 
    WHEN name = 'Magasin Principal' THEN 48.8566  -- Paris coordinates
    ELSE 48.8566 + (RANDOM() - 0.5) * 0.1  -- Random coordinates around Paris
  END,
  longitude = CASE
    WHEN name = 'Magasin Principal' THEN 2.3522
    ELSE 2.3522 + (RANDOM() - 0.5) * 0.1
  END
WHERE latitude IS NULL OR longitude IS NULL;

-- Insert sample user preferences for testing
INSERT INTO user_store_preferences (user_id, store_id, is_favorite, visit_count)
SELECT 
  auth.uid(),
  s.id,
  CASE WHEN s.name = 'Magasin Principal' THEN true ELSE false END,
  CASE WHEN s.name = 'Magasin Principal' THEN 5 ELSE 1 END
FROM stores s
WHERE auth.uid() IS NOT NULL
ON CONFLICT (user_id, store_id) DO NOTHING;

-- Add helpful comments for developers
COMMENT ON TABLE sync_metadata IS 'Tracks synchronization metadata for offline/online data consistency';
COMMENT ON TABLE user_store_preferences IS 'Stores user preferences and favorites for each store';
COMMENT ON TABLE location_tracking IS 'Tracks user location movements for automatic store detection';
COMMENT ON TABLE offline_operations IS 'Tracks operations performed offline for later synchronization';

COMMENT ON COLUMN stores.latitude IS 'Store latitude coordinate for geolocation features';
COMMENT ON COLUMN stores.longitude IS 'Store longitude coordinate for geolocation features';
COMMENT ON COLUMN stores.geofence_radius IS 'Radius in meters for automatic store detection (default: 50m)';

-- Record this migration
INSERT INTO schema_migrations (version, name) VALUES ('004', 'multi_store_features');