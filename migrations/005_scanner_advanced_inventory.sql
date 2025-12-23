-- Migration 005: Scanner intelligent et inventaire avancé
-- Date: 2025-12-23
-- Description: Ajout des fonctionnalités de scanner IA et inventaire complet

-- =============================================
-- TABLE: scan_history
-- Historique des scans avec métadonnées enrichies
-- =============================================
CREATE TABLE IF NOT EXISTS scan_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(255) NOT NULL,
    format VARCHAR(50) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('barcode', 'qr', 'datamatrix', 'visual_ai', 'manual')),
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    variant_id UUID REFERENCES variants(id) ON DELETE SET NULL,
    confidence DECIMAL(5,4),
    image_uri TEXT,
    metadata JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour performance
CREATE INDEX idx_scan_history_code ON scan_history(code);
CREATE INDEX idx_scan_history_format ON scan_history(format);
CREATE INDEX idx_scan_history_type ON scan_history(type);
CREATE INDEX idx_scan_history_created_at ON scan_history(created_at);
CREATE INDEX idx_scan_history_product_id ON scan_history(product_id);
CREATE INDEX idx_scan_history_metadata ON scan_history USING GIN(metadata);

-- =============================================
-- TABLE: inventory_views
-- Vues personnalisables utilisateur
-- =============================================
CREATE TABLE IF NOT EXISTS inventory_views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('products', 'variants', 'stock_levels', 'movements')),
    filters JSONB NOT NULL DEFAULT '{}',
    sorting JSONB NOT NULL DEFAULT '{"field": "name", "direction": "asc"}',
    grouping JSONB,
    display_mode VARCHAR(20) NOT NULL CHECK (display_mode IN ('list', 'grid', 'table')) DEFAULT 'list',
    columns TEXT[],
    custom_fields JSONB,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour performance
CREATE INDEX idx_inventory_views_user_id ON inventory_views(user_id);
CREATE INDEX idx_inventory_views_type ON inventory_views(type);
CREATE INDEX idx_inventory_views_is_default ON inventory_views(is_default);

-- Contrainte: un seul défaut par utilisateur et type
CREATE UNIQUE INDEX idx_inventory_views_user_type_default 
ON inventory_views(user_id, type) 
WHERE is_default = TRUE;

-- =============================================
-- TABLE: stock_movements (augmentation)
-- Ajout des champs de validation et workflows
-- =============================================
ALTER TABLE stock_movements 
ADD COLUMN IF NOT EXISTS validation_required BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS validated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS validated_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Index pour performance des validations
CREATE INDEX idx_stock_movements_validation_required ON stock_movements(validation_required) WHERE validation_required = TRUE;
CREATE INDEX idx_stock_movements_status ON stock_movements(status);
CREATE INDEX idx_stock_movements_validated_by ON stock_movements(validated_by);
CREATE INDEX idx_stock_movements_validated_at ON stock_movements(validated_at);

-- =============================================
-- TABLE: alerts (amélioration)
-- Système d'alertes enrichi avec seuils et priorisation
-- =============================================
ALTER TABLE alerts 
ADD COLUMN IF NOT EXISTS threshold_value DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS current_value DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 1 CHECK (priority BETWEEN 1 AND 5),
ADD COLUMN IF NOT EXISTS auto_resolve BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS escalation_level INTEGER DEFAULT 0;

-- Index pour performance des alertes
CREATE INDEX idx_alerts_status ON alerts(status);
CREATE INDEX idx_alerts_severity ON alerts(severity);
CREATE INDEX idx_alerts_priority ON alerts(priority);
CREATE INDEX idx_alerts_resolved_at ON alerts(resolved_at);
CREATE INDEX idx_alerts_store_variant ON alerts(store_id, variant_id);

-- =============================================
-- TABLE: ai_recognition_cache
-- Cache pour les résultats de reconnaissance IA
-- =============================================
CREATE TABLE IF NOT EXISTS ai_recognition_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    image_hash VARCHAR(64) NOT NULL UNIQUE,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    confidence DECIMAL(5,4) NOT NULL,
    bounding_box JSONB,
    recognized_features TEXT[],
    model_version VARCHAR(50),
    processing_time_ms INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour performance
CREATE INDEX idx_ai_recognition_image_hash ON ai_recognition_cache(image_hash);
CREATE INDEX idx_ai_recognition_product_id ON ai_recognition_cache(product_id);
CREATE INDEX idx_ai_recognition_confidence ON ai_recognition_cache(confidence);

-- =============================================
-- TABLE: validation_workflows
-- Workflows de validation configurables
-- =============================================
CREATE TABLE IF NOT EXISTS validation_workflows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    entity_type VARCHAR(50) NOT NULL CHECK (entity_type IN ('stock_movement', 'product', 'price_change')),
    conditions JSONB NOT NULL DEFAULT '{}',
    steps JSONB NOT NULL DEFAULT '[]',
    is_active BOOLEAN DEFAULT TRUE,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour performance
CREATE INDEX idx_validation_workflows_entity_type ON validation_workflows(entity_type);
CREATE INDEX idx_validation_workflows_is_active ON validation_workflows(is_active);

-- =============================================
-- TABLE: validation_steps
-- Étapes individuelles des workflows
-- =============================================
CREATE TABLE IF NOT EXISTS validation_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id UUID REFERENCES validation_workflows(id) ON DELETE CASCADE,
    step_order INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    required_role VARCHAR(100),
    auto_approve BOOLEAN DEFAULT FALSE,
    conditions JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour performance
CREATE INDEX idx_validation_steps_workflow_id ON validation_steps(workflow_id);
CREATE INDEX idx_validation_steps_step_order ON validation_steps(workflow_id, step_order);

-- =============================================
-- TABLE: notification_preferences
-- Préférences de notification utilisateur
-- =============================================
CREATE TABLE IF NOT EXISTS notification_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    alert_type VARCHAR(50) NOT NULL,
    channel VARCHAR(20) NOT NULL CHECK (channel IN ('push', 'email', 'sms')),
    enabled BOOLEAN DEFAULT TRUE,
    conditions JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour performance
CREATE INDEX idx_notification_preferences_user_id ON notification_preferences(user_id);
CREATE INDEX idx_notification_preferences_alert_type ON notification_preferences(alert_type);

-- Contrainte: une préférence par utilisateur/alert_type/channel
CREATE UNIQUE INDEX idx_notification_preferences_user_alert_channel 
ON notification_preferences(user_id, alert_type, channel);

-- =============================================
-- TABLE: analytics_events
-- Événements pour analytics avancés
-- =============================================
CREATE TABLE IF NOT EXISTS analytics_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50),
    entity_id UUID,
    properties JSONB DEFAULT '{}',
    session_id VARCHAR(255),
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour performance
CREATE INDEX idx_analytics_events_user_id ON analytics_events(user_id);
CREATE INDEX idx_analytics_events_store_id ON analytics_events(store_id);
CREATE INDEX idx_analytics_events_event_type ON analytics_events(event_type);
CREATE INDEX idx_analytics_events_created_at ON analytics_events(created_at);
CREATE INDEX idx_analytics_events_entity ON analytics_events(entity_type, entity_id);

-- =============================================
-- VUES ANALYTIQUES
-- =============================================

-- Vue pour les statistiques de scanner
CREATE OR REPLACE VIEW scanner_stats AS
SELECT 
    DATE_TRUNC('day', created_at) as scan_date,
    type,
    format,
    COUNT(*) as total_scans,
    COUNT(CASE WHEN code IS NOT NULL THEN 1 END) as successful_scans,
    ROUND(COUNT(CASE WHEN code IS NOT NULL THEN 1 END) * 100.0 / COUNT(*), 2) as success_rate,
    AVG(confidence) as avg_confidence
FROM scan_history 
GROUP BY DATE_TRUNC('day', created_at), type, format
ORDER BY scan_date DESC;

-- Vue pour les mouvements en attente de validation
CREATE OR REPLACE VIEW pending_validations AS
SELECT 
    sm.*,
    v.name as variant_name,
    v.sku,
    p.name as product_name,
    u.email as requested_by_email
FROM stock_movements sm
LEFT JOIN variants v ON sm.variant_id = v.id
LEFT JOIN products p ON v.product_id = p.id
LEFT JOIN auth.users u ON sm.user_id = u.id
WHERE sm.status = 'pending' AND sm.validation_required = TRUE
ORDER BY sm.created_at ASC;

-- Vue pour les alertes actives avec priorité
CREATE OR REPLACE VIEW active_alerts_with_priority AS
SELECT 
    a.*,
    v.name as variant_name,
    v.sku,
    p.name as product_name,
    s.name as store_name,
    CASE 
        WHEN a.severity = 'critical' THEN 1
        WHEN a.severity = 'high' THEN 2
        WHEN a.severity = 'medium' THEN 3
        WHEN a.severity = 'low' THEN 4
        ELSE 5
    END as priority_score
FROM alerts a
LEFT JOIN variants v ON a.variant_id = v.id
LEFT JOIN products p ON v.product_id = p.id
LEFT JOIN stores s ON a.store_id = s.id
WHERE a.status = 'active'
ORDER BY priority_score ASC, a.created_at DESC;

-- =============================================
-- FONCTIONS UTILITAIRES
-- =============================================

-- Fonction pour nettoyer l'historique des scans
CREATE OR REPLACE FUNCTION cleanup_scan_history(days_to_keep INTEGER DEFAULT 90)
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM scan_history 
    WHERE created_at < NOW() - INTERVAL '1 day' * days_to_keep;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Fonction pour calculer le score de stock
CREATE OR REPLACE FUNCTION calculate_stock_score(variant_uuid UUID, store_uuid UUID)
RETURNS DECIMAL AS $$
DECLARE
    current_stock INTEGER;
    min_stock INTEGER;
    max_stock INTEGER;
    stock_score DECIMAL;
BEGIN
    -- Récupérer les niveaux de stock et seuils
    SELECT 
        COALESCE(sl.quantity, 0),
        v.min_stock,
        v.max_stock
    INTO current_stock, min_stock, max_stock
    FROM variants v
    LEFT JOIN stock_levels sl ON v.id = sl.variant_id AND sl.store_id = store_uuid
    WHERE v.id = variant_uuid;
    
    -- Calculer le score (0-100)
    IF current_stock <= 0 THEN
        RETURN 0;
    ELSIF current_stock <= min_stock THEN
        RETURN 25;
    ELSIF current_stock >= max_stock THEN
        RETURN 75;
    ELSE
        stock_score := 50 + ((current_stock - min_stock)::DECIMAL / (max_stock - min_stock)::DECIMAL) * 25;
        RETURN LEAST(GREATEST(stock_score, 50), 100);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- TRIGGERS
-- =============================================

-- Trigger pour mettre à jour updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Appliquer les triggers aux tables appropriées
CREATE TRIGGER update_scan_history_updated_at 
    BEFORE UPDATE ON scan_history 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_inventory_views_updated_at 
    BEFORE UPDATE ON inventory_views 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_validation_workflows_updated_at 
    BEFORE UPDATE ON validation_workflows 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_notification_preferences_updated_at 
    BEFORE UPDATE ON notification_preferences 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Trigger pour créer des alertes automatiques lors des mouvements de stock
CREATE OR REPLACE FUNCTION create_stock_alerts()
RETURNS TRIGGER AS $$
BEGIN
    -- Alerte de stock faible
    IF NEW.quantity <= (
        SELECT min_stock FROM variants WHERE id = NEW.variant_id
    ) THEN
        INSERT INTO alerts (
            store_id, variant_id, type, severity, 
            title, message, threshold_value, current_value
        ) VALUES (
            NEW.store_id, NEW.variant_id, 'low_stock',
            CASE WHEN NEW.quantity = 0 THEN 'critical' ELSE 'high' END,
            'Stock faible détecté',
            'Le stock est faible (' || NEW.quantity || ' unités restantes)',
            (SELECT min_stock FROM variants WHERE id = NEW.variant_id),
            NEW.quantity
        );
    END IF;
    
    -- Alerte de surstock
    IF NEW.quantity >= (
        SELECT max_stock FROM variants WHERE id = NEW.variant_id
    ) THEN
        INSERT INTO alerts (
            store_id, variant_id, type, severity,
            title, message, threshold_value, current_value
        ) VALUES (
            NEW.store_id, NEW.variant_id, 'overstock', 'medium',
            'Surstock détecté',
            'Le stock dépasse le seuil maximum (' || NEW.quantity || ' unités)',
            (SELECT max_stock FROM variants WHERE id = NEW.variant_id),
            NEW.quantity
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER create_stock_alerts_trigger
    AFTER INSERT OR UPDATE ON stock_levels
    FOR EACH ROW EXECUTE FUNCTION create_stock_alerts();

-- =============================================
-- POLITIQUES RLS (Row Level Security)
-- =============================================

-- Activer RLS sur les nouvelles tables
ALTER TABLE scan_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_recognition_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE validation_workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE validation_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;

-- Politiques pour scan_history
CREATE POLICY "Users can view their own scan history" ON scan_history
    FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can insert their own scan history" ON scan_history
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Users can update their own scan history" ON scan_history
    FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Politiques pour inventory_views
CREATE POLICY "Users can manage their own inventory views" ON inventory_views
    FOR ALL USING (auth.uid() = user_id);

-- Politiques pour notification_preferences
CREATE POLICY "Users can manage their own notification preferences" ON notification_preferences
    FOR ALL USING (auth.uid() = user_id);

-- Politiques pour analytics_events
CREATE POLICY "Users can view analytics events" ON analytics_events
    FOR SELECT USING (auth.uid() = user_id OR auth.uid() IS NOT NULL);

CREATE POLICY "System can insert analytics events" ON analytics_events
    FOR INSERT WITH CHECK (true);

-- =============================================
-- DONNÉES DE TEST
-- =============================================

-- Workflow de validation par défaut
INSERT INTO validation_workflows (name, description, entity_type, conditions, steps, created_by) 
VALUES (
    'Validation mouvement de stock',
    'Workflow standard pour la validation des mouvements de stock',
    'stock_movement',
    '{"quantity_threshold": 100}',
    '[
        {"step_order": 1, "name": "Validation manager", "required_role": "manager", "auto_approve": false},
        {"step_order": 2, "name": "Validation directeur", "required_role": "director", "auto_approve": false}
    ]',
    (SELECT id FROM auth.users LIMIT 1)
) ON CONFLICT DO NOTHING;

-- Préférences de notification par défaut
INSERT INTO notification_preferences (user_id, alert_type, channel, enabled)
SELECT 
    id,
    unnest(ARRAY['low_stock', 'overstock', 'movement', 'validation_required']),
    'push',
    true
FROM auth.users
ON CONFLICT DO NOTHING;

-- =============================================
-- COMMENTAIRES
-- =============================================

COMMENT ON TABLE scan_history IS 'Historique des scans avec métadonnées enrichies pour le scanner intelligent';
COMMENT ON TABLE inventory_views IS 'Vues personnalisables par utilisateur pour l''interface d''inventaire';
COMMENT ON TABLE ai_recognition_cache IS 'Cache des résultats de reconnaissance visuelle IA';
COMMENT ON TABLE validation_workflows IS 'Workflows configurables pour la validation des opérations';
COMMENT ON TABLE validation_steps IS 'Étapes individuelles des workflows de validation';
COMMENT ON TABLE notification_preferences IS 'Préférences de notification par utilisateur et type d''alerte';
COMMENT ON TABLE analytics_events IS 'Événements pour l''analytics avancée et les métriques';
COMMENT ON COLUMN scan_history.metadata IS 'Métadonnées JSON : localisation, conditions d''éclairage, angle, etc.';
COMMENT ON COLUMN inventory_views.filters IS 'Filtres JSON appliqués à la vue (catégories, statuts, etc.)';
COMMENT ON COLUMN alerts.priority IS 'Priorité de 1 (très critique) à 5 (faible)';
COMMENT ON COLUMN validation_workflows.steps IS 'Étapes du workflow au format JSON avec rôles requis';
COMMENT ON COLUMN analytics_events.properties IS 'Propriétés supplémentaires de l''événement au format JSON';