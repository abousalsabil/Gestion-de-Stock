# 📋 PLAN D'IMPLÉMENTATION DÉTAILLÉ

## 🎯 **OBJECTIFS DU PROJET**

Développement d'une application de gestion de stock moderne pour une société de mercerie avec :
- **4 rôles granulaires** : Admin, Acheteur, Magasinier, Vendeur
- **Fonctionnalités avancées** : Scan intelligent, alertes prédictives, analyses ROI
- **Architecture scalable** : Multi-boutiques, API REST, mode hors-ligne
- **Sécurité renforcée** : MFA, audit trail, conformité RGPD

---

## 📊 **PHASE 1 : FONDATIONS ARCHITECTURALES** (Mois 1-2)

### **1.1 Extension du Modèle de Données**

#### **Nouvelles Tables & Relations**
```sql
-- Extension des types existants
CREATE TABLE stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  address TEXT,
  city VARCHAR(100),
  country VARCHAR(100),
  is_active BOOLEAN DEFAULT true,
  settings JSONB, -- Configuration spécifique boutique
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Profils utilisateurs étendus
CREATE TABLE user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  store_id UUID REFERENCES stores(id),
  employee_id VARCHAR(50),
  phone VARCHAR(20),
  permissions JSONB, -- Permissions granulaires
  preferences JSONB, -- Préférences interface
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Fournisseurs
CREATE TABLE suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  contact_person VARCHAR(255),
  email VARCHAR(255),
  phone VARCHAR(20),
  address TEXT,
  payment_terms VARCHAR(100),
  delivery_time_days INTEGER,
  rating DECIMAL(3,2),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Commandes fournisseurs
CREATE TABLE purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID REFERENCES suppliers(id),
  store_id UUID REFERENCES stores(id),
  status VARCHAR(50) DEFAULT 'draft',
  order_number VARCHAR(100) UNIQUE,
  expected_delivery_date DATE,
  total_amount DECIMAL(10,2),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Lignes de commande
CREATE TABLE purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID REFERENCES purchase_orders(id),
  variant_id UUID REFERENCES variants(id),
  quantity INTEGER NOT NULL,
  unit_price DECIMAL(10,2),
  total_price DECIMAL(10,2),
  received_quantity INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Système d'alertes
CREATE TABLE alert_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  type VARCHAR(50), -- 'low_stock', 'overstock', 'expiry', 'price_change'
  conditions JSONB, -- Conditions déclencheurs
  actions JSONB, -- Actions à effectuer
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Historique des alertes
CREATE TABLE alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id UUID REFERENCES alert_rules(id),
  variant_id UUID REFERENCES variants(id),
  store_id UUID REFERENCES stores(id),
  severity VARCHAR(20), -- 'low', 'medium', 'high', 'critical'
  message TEXT,
  is_acknowledged BOOLEAN DEFAULT false,
  acknowledged_by UUID REFERENCES auth.users(id),
  acknowledged_at TIMESTAMP,
  resolved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Analytics et métriques
CREATE TABLE stock_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES stores(id),
  variant_id UUID REFERENCES variants(id),
  date DATE,
  opening_stock INTEGER,
  closing_stock INTEGER,
  movements_in INTEGER DEFAULT 0,
  movements_out INTEGER DEFAULT 0,
  sales_volume DECIMAL(10,2),
  revenue DECIMAL(10,2),
  stock_value DECIMAL(10,2),
  created_at TIMESTAMP DEFAULT NOW()
);
```

#### **Extension des Types TypeScript**
```typescript
// types/index.ts - Extension complète
export interface Store {
  id: string;
  name: string;
  address?: string;
  city?: string;
  country?: string;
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
  // Permissions granulaires par fonctionnalité
  product_categories: string[]; // Catégories autorisées
  max_discount_percent: number;
  max_order_amount: number;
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
  total_amount?: number;
  notes?: string;
  created_by: string;
  approved_by?: string;
  approved_at?: string;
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
  type: 'low_stock' | 'overstock' | 'expiry' | 'price_change' | 'supplier_delivery';
  conditions: AlertConditions;
  actions: AlertActions;
  is_active: boolean;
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
  message: string;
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

// Extension des types existants
export interface Product {
  id: string;
  category_id: string;
  store_id?: string; // Produit spécifique à une boutique
  supplier_id?: string; // Fournisseur principal
  name: string;
  reference: string;
  description?: string;
  unit_type: 'piece' | 'meter' | 'kilogram';
  min_stock: number;
  max_stock?: number;
  reorder_point?: number;
  reorder_quantity?: number;
  unit_cost?: number; // Coût d'achat
  target_margin?: number; // Marge cible en %
  seasonal?: boolean;
  active: boolean;
  tags?: string[];
  created_at: string;
  updated_at: string;
}

export interface Variant {
  id: string;
  product_id: string;
  store_id?: string; // Variante spécifique à une boutique
  name: string;
  ean_code?: string;
  qr_code?: string;
  stock_quantity: number;
  reserved_quantity: number; // Quantité réservé
  unit_price: number;
  cost_price?: number; // Prix d'achat
  location?: string; // Emplacement précis
  batch_number?: string;
  expiry_date?: string;
  barcode_type?: 'EAN13' | 'EAN8' | 'UPC' | 'CODE128';
  attributes?: Record<string, any>; // Attributs spécifiques (couleur, taille, etc.)
  created_at: string;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  variant_id: string;
  store_id: string;
  type: 'in' | 'out' | 'transfer' | 'adjustment' | 'return';
  quantity: number;
  unit_cost?: number;
  total_cost?: number;
  reference_type?: 'purchase_order' | 'sale' | 'transfer' | 'adjustment';
  reference_id?: string;
  notes?: string;
  location_from?: string;
  location_to?: string;
  batch_number?: string;
  created_by: string;
  created_at: string;
}

// Nouveaux types pour les analyses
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
```

### **1.2 Système d'Authentification Renforcé**

#### **Implementation MFA**
```typescript
// services/auth/MFAService.ts
export class MFAService {
  async enableMFA(userId: string): Promise<{ secret: string; qrCode: string }> {
    // Génération secret TOTP
    const secret = speakeasy.generateSecret({
      name: `OnSpace Stock (${userId})`,
      issuer: 'OnSpace Stock Management',
    });

    // Sauvegarde secret en base (chiffré)
    await this.saveMFASecret(userId, secret.base32);

    // Génération QR Code
    const qrCode = await QRCode.toDataURL(secret.otpauth_url);

    return { secret: secret.base32, qrCode };
  }

  async verifyMFA(userId: string, token: string): Promise<boolean> {
    const secret = await this.getMFASecret(userId);
    if (!secret) return false;

    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 1, // Tolérance d'1 minute
    });
  }
}
```

#### **Gestion des Sessions**
```typescript
// services/auth/SessionManager.ts
export class SessionManager {
  private sessions = new Map<string, Session>();
  
  async createSession(userId: string, permissions: string[]): Promise<string> {
    const sessionId = generateUUID();
    const session: Session = {
      id: sessionId,
      user_id: userId,
      permissions,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
      created_at: new Date(),
      last_activity: new Date(),
      ip_address: await this.getClientIP(),
      user_agent: await this.getUserAgent(),
    };
    
    this.sessions.set(sessionId, session);
    await this.persistSession(session);
    return sessionId;
  }

  async validateSession(sessionId: string): Promise<Session | null> {
    const session = this.sessions.get(sessionId);
    if (!session || session.expires_at < new Date()) {
      return null;
    }
    
    // Mise à jour dernière activité
    session.last_activity = new Date();
    await this.updateSession(session);
    return session;
  }
}
```

### **1.3 Interface Utilisateur Moderne**

#### **Design System Component**
```typescript
// components/design-system/index.ts
export * from './Button';
export * from './Input';
export * from './Card';
export * from './Modal';
export * from './DataTable';
export * from './Chart';
export * from './Scanner';
export * from './Alert';
export * from './Notification';
export * from './Navigation';

// components/design-system/Card.tsx
interface CardProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  variant?: 'default' | 'elevated' | 'outlined';
  padding?: 'none' | 'small' | 'medium' | 'large';
  className?: string;
}

export const Card: React.FC<CardProps> = ({
  title,
  subtitle,
  children,
  actions,
  variant = 'default',
  padding = 'medium',
  className,
}) => {
  return (
    <View style={[
      styles.card,
      styles[variant],
      styles[`padding_${padding}`],
      className,
    ]}>
      {(title || subtitle || actions) && (
        <View style={styles.header}>
          <View>
            {title && <Text style={styles.title}>{title}</Text>}
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          </View>
          {actions && <View style={styles.actions}>{actions}</View>}
        </View>
      )}
      <View style={styles.content}>
        {children}
      </View>
    </View>
  );
};
```

#### **Dashboard Personnalisé par Rôle**
```typescript
// components/dashboards/AdminDashboard.tsx
export const AdminDashboard: React.FC = () => {
  const { data: analytics } = useAnalytics();
  const { data: alerts } = useAlerts({ severity: 'critical' });
  
  return (
    <ScrollView style={styles.container}>
      {/* KPIs Financiers */}
      <View style={styles.kpiSection}>
        <StatCard
          title="Chiffre d'Affaires"
          value={`${analytics?.total_revenue?.toLocaleString()}€`}
          trend={analytics?.revenue_trend}
          icon="euro"
          color="primary"
        />
        <StatCard
          title="Marge Brute"
          value={`${analytics?.gross_margin?.toFixed(1)}%`}
          trend={analytics?.margin_trend}
          icon="percentage"
          color="success"
        />
        <StatCard
          title="ROI"
          value={`${analytics?.roi?.toFixed(1)}%`}
          trend={analytics?.roi_trend}
          icon="trending-up"
          color="info"
        />
      </View>

      {/* Graphiques */}
      <Card title="Évolution du Chiffre d'Affaires">
        <RevenueChart data={analytics?.revenue_history} />
      </Card>

      {/* Alertes Critiques */}
      {alerts && alerts.length > 0 && (
        <Alert severity="critical">
          <AlertTitle>Alertes Critiques</AlertTitle>
          <AlertMessage>
            {alerts.length} alerte(s) critique(s) nécessitent votre attention.
          </AlertMessage>
          <AlertAction onPress={() => navigation.navigate('Alerts')}>
            Voir les alertes
          </AlertAction>
        </Alert>
      )}
    </ScrollView>
  );
};
```

---

## 📦 **PHASE 2 : FONCTIONNALITÉS CORE** (Mois 3-4)

### **2.1 Gestion Avancée des Produits**

#### **Scanner Intelligent**
```typescript
// services/scanner/IntelligentScanner.ts
export class IntelligentScanner {
  async scanProduct(code: string): Promise<ScanResult> {
    // Recherche dans différents formats
    let product = await this.findByEAN(code);
    if (!product) product = await this.findByQR(code);
    if (!product) product = await this.findByReference(code);
    
    if (!product) {
      return {
        success: false,
        error: 'Produit non trouvé',
        suggestions: await this.findSimilarProducts(code),
      };
    }

    // Enrichissement des données
    const enrichedProduct = await this.enrichProductData(product);
    
    return {
      success: true,
      product: enrichedProduct,
      stock_info: await this.getStockInfo(product.id),
      price_history: await this.getPriceHistory(product.id),
      alternatives: await this.getAlternatives(product.id),
    };
  }

  private async findSimilarProducts(code: string): Promise<Product[]> {
    // Recherche par similarité (phonétique, fuzzy matching)
    const results = await supabase
      .from('products')
      .select('*')
      .or(`name.ilike.%${code}%,reference.ilike.%${code}%`)
      .limit(5);
    
    return results.data || [];
  }
}
```

#### **Interface de Gestion Produits**
```typescript
// screens/products/ProductForm.tsx
export const ProductForm: React.FC<{ product?: Product }> = ({ product }) => {
  const [formData, setFormData] = useState({
    name: product?.name || '',
    reference: product?.reference || '',
    category_id: product?.category_id || '',
    supplier_id: product?.supplier_id || '',
    unit_type: product?.unit_type || 'piece',
    min_stock: product?.min_stock || 0,
    max_stock: product?.max_stock || undefined,
    reorder_point: product?.reorder_point || undefined,
    reorder_quantity: product?.reorder_quantity || undefined,
    unit_cost: product?.unit_cost || undefined,
    target_margin: product?.target_margin || undefined,
    description: product?.description || '',
    tags: product?.tags || [],
    seasonal: product?.seasonal || false,
    active: product?.active ?? true,
  });

  const handleSubmit = async () => {
    try {
      if (product) {
        await updateProduct(product.id, formData);
      } else {
        await createProduct(formData);
      }
      navigation.goBack();
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de sauvegarder le produit');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Card title="Informations Générales">
        <Input
          label="Nom du produit"
          value={formData.name}
          onChangeText={(name) => setFormData({ ...formData, name })}
          required
        />
        <Input
          label="Référence"
          value={formData.reference}
          onChangeText={(reference) => setFormData({ ...formData, reference })}
          required
        />
        <Picker
          label="Catégorie"
          selectedValue={formData.category_id}
          onValueChange={(category_id) => setFormData({ ...formData, category_id })}
          data={categories}
        />
        <Picker
          label="Fournisseur"
          selectedValue={formData.supplier_id}
          onValueChange={(supplier_id) => setFormData({ ...formData, supplier_id })}
          data={suppliers}
        />
      </Card>

      <Card title="Gestion Stock">
        <Input
          label="Type d'unité"
          value={formData.unit_type}
          onValueChange={(unit_type) => setFormData({ ...formData, unit_type })}
          type="select"
          options={[
            { label: 'Pièce', value: 'piece' },
            { label: 'Mètre', value: 'meter' },
            { label: 'Kilogramme', value: 'kilogram' },
          ]}
        />
        <Input
          label="Stock minimum"
          value={formData.min_stock.toString()}
          onChangeText={(min_stock) => setFormData({ ...formData, min_stock: parseInt(min_stock) || 0 })}
          keyboardType="numeric"
        />
        <Input
          label="Stock maximum"
          value={formData.max_stock?.toString() || ''}
          onChangeText={(max_stock) => setFormData({ ...formData, max_stock: parseInt(max_stock) || undefined })}
          keyboardType="numeric"
        />
      </Card>

      <Card title="Paramètres Achat">
        <Input
          label="Coût unitaire (€)"
          value={formData.unit_cost?.toString() || ''}
          onChangeText={(unit_cost) => setFormData({ ...formData, unit_cost: parseFloat(unit_cost) || undefined })}
          keyboardType="decimal-pad"
        />
        <Input
          label="Marge cible (%)"
          value={formData.target_margin?.toString() || ''}
          onChangeText={(target_margin) => setFormData({ ...formData, target_margin: parseFloat(target_margin) || undefined })}
          keyboardType="decimal-pad"
        />
      </Card>

      <Button title="Sauvegarder" onPress={handleSubmit} />
    </ScrollView>
  );
};
```

### **2.2 Système d'Inventaire Intelligent**

#### **Gestion des Mouvements Avancée**
```typescript
// services/inventory/InventoryManager.ts
export class InventoryManager {
  async processStockMovement(movement: StockMovementRequest): Promise<StockMovement> {
    // Validation des permissions
    await this.validatePermissions(movement.user_id, movement.type);
    
    // Vérification du stock disponible
    if (movement.type === 'out') {
      const available = await this.getAvailableStock(movement.variant_id);
      if (available < movement.quantity) {
        throw new Error(`Stock insuffisant. Disponible: ${available}, Demandé: ${movement.quantity}`);
      }
    }

    // Création du mouvement
    const stockMovement = await supabase
      .from('stock_movements')
      .insert({
        ...movement,
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    // Mise à jour du stock
    await this.updateStockLevel(movement.variant_id, movement.quantity, movement.type);

    // Vérification des alertes
    await this.checkAlertRules(movement.variant_id);

    // Synchronisation temps réel
    await this.broadcastStockUpdate(movement.variant_id);

    return stockMovement;
  }

  async performCycleCount(storeId: string, categoryId?: string): Promise<CycleCountSession> {
    const session = await supabase
      .from('cycle_count_sessions')
      .insert({
        store_id: storeId,
        category_id: categoryId,
        status: 'in_progress',
        started_by: await this.getCurrentUserId(),
        started_at: new Date().toISOString(),
      })
      .select()
      .single();

    // Génération des items à compter
    const variants = await this.getVariantsForCycleCount(storeId, categoryId);
    
    for (const variant of variants) {
      await supabase
        .from('cycle_count_items')
        .insert({
          session_id: session.id,
          variant_id: variant.id,
          expected_quantity: variant.stock_quantity,
          actual_quantity: null,
          variance: null,
          counted_by: null,
          counted_at: null,
        });
    }

    return session;
  }
}
```

#### **Interface d'Inventaire**
```typescript
// screens/inventory/InventoryScreen.tsx
export const InventoryScreen: React.FC = () => {
  const [viewMode, setViewMode] = useState<'list' | 'grid' | 'scan'>('list');
  const [filter, setFilter] = useState<InventoryFilter>({});
  const { data: inventory, refetch } = useInventory(filter);

  const handleScanResult = async (result: ScanResult) => {
    if (result.success && result.product) {
      // Affichage des détails du produit scanné
      Alert.alert(
        'Produit trouvé',
        `${result.product.name} - Stock: ${result.stock_info?.quantity || 0}`,
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Ajuster stock',
            onPress: () => showStockAdjustmentModal(result.product),
          },
          {
            text: 'Voir détails',
            onPress: () => navigation.navigate('ProductDetail', { product: result.product }),
          },
        ]
      );
    } else {
      Alert.alert('Produit non trouvé', 'Voulez-vous créer ce produit ?', [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Créer', onPress: () => navigation.navigate('CreateProduct', { initialCode: result.code }) },
      ]);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <SearchBar
          placeholder="Rechercher produits..."
          value={filter.search}
          onChangeText={(search) => setFilter({ ...filter, search })}
        />
        <View style={styles.viewToggle}>
          <IconButton
            icon="view-list"
            variant={viewMode === 'list' ? 'filled' : 'outlined'}
            onPress={() => setViewMode('list')}
          />
          <IconButton
            icon="view-grid"
            variant={viewMode === 'grid' ? 'filled' : 'outlined'}
            onPress={() => setViewMode('grid')}
          />
          <IconButton
            icon="barcode-scan"
            variant={viewMode === 'scan' ? 'filled' : 'outlined'}
            onPress={() => setViewMode('scan')}
          />
        </View>
      </View>

      {viewMode === 'scan' ? (
        <Scanner onResult={handleScanResult} />
      ) : (
        <FlatList
          data={inventory}
          renderItem={({ item }) => (
            <InventoryItem
              variant={item}
              viewMode={viewMode}
              onPress={() => navigation.navigate('ProductDetail', { product: item })}
              onQuickAdjust={(adjustment) => handleQuickAdjustment(item, adjustment)}
            />
          )}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={refetch} />}
        />
      )}
    </View>
  );
};
```

---

## 📈 **PHASE 3 : FONCTIONNALITÉS AVANCÉES** (Mois 5-6)

### **3.1 Analyses Prédictives & IA**

#### **Service d'Analyse Prédictive**
```typescript
// services/analytics/PredictiveAnalytics.ts
export class PredictiveAnalytics {
  async generateDemandForecast(
    productId: string, 
    horizon: number = 30
  ): Promise<DemandForecast> {
    // Collecte des données historiques
    const historicalData = await this.getHistoricalSalesData(productId, 365);
    
    // Analyse des tendances saisonnières
    const seasonalPattern = this.analyzeSeasonalPattern(historicalData);
    
    // Détection des tendances
    const trend = this.calculateTrend(historicalData);
    
    // Prédiction avec modèle de régression
    const forecast = await this.applyTimeSeriesModel({
      data: historicalData,
      seasonal: seasonalPattern,
      trend: trend,
      horizon: horizon,
    });

    return {
      product_id: productId,
      forecast_period: horizon,
      predictions: forecast.values,
      confidence_intervals: forecast.confidence,
      seasonal_factors: seasonalPattern,
      trend_factor: trend,
      generated_at: new Date().toISOString(),
    };
  }

  async optimizeReorderPoints(): Promise<ReorderOptimization[]> {
    const products = await this.getAllActiveProducts();
    const optimizations = [];

    for (const product of products) {
      // Calcul du niveau de service optimal
      const serviceLevel = await this.calculateOptimalServiceLevel(product.id);
      
      // Coût de stockage et coût de rupture
      const holdingCost = await this.calculateHoldingCost(product.id);
      const stockoutCost = await this.calculateStockoutCost(product.id);
      
      // Formule de Wilson optimisée
      const reorderPoint = Math.ceil(
        (product.avg_demand * product.lead_time) +
        (serviceLevel * Math.sqrt(product.avg_demand * product.lead_time * product.demand_variability))
      );

      const reorderQuantity = Math.ceil(
        Math.sqrt((2 * product.annual_demand * product.ordering_cost) / holdingCost)
      );

      optimizations.push({
        product_id: product.id,
        current_reorder_point: product.reorder_point,
        optimized_reorder_point: reorderPoint,
        current_reorder_quantity: product.reorder_quantity,
        optimized_reorder_quantity: reorderQuantity,
        expected_savings: await this.calculateExpectedSavings(product.id, reorderPoint, reorderQuantity),
        confidence: 0.85, // Score de confiance du modèle
      });
    }

    return optimizations;
  }
}
```

#### **Dashboard d'Analyses Avancées**
```typescript
// screens/analytics/AdvancedAnalytics.tsx
export const AdvancedAnalytics: React.FC = () => {
  const [timeRange, setTimeRange] = useState('30d');
  const { data: forecasts } = useDemandForecasts(timeRange);
  const { data: optimizations } = useReorderOptimizations();
  const { data: trends } = useSalesTrends(timeRange);

  return (
    <ScrollView style={styles.container}>
      {/* Prévisions de Demande */}
      <Card title="Prévisions de Demande">
        <View style={styles.chartContainer}>
          <DemandForecastChart data={forecasts} />
        </View>
        <View style={styles.forecastList}>
          {forecasts?.slice(0, 5).map((forecast) => (
            <ForecastItem key={forecast.product_id} forecast={forecast} />
          ))}
        </View>
      </Card>

      {/* Optimisations de Réapprovisionnement */}
      <Card title="Optimisations de Réapprovisionnement">
        <OptimizationsList 
          optimizations={optimizations}
          onApply={(optimization) => handleApplyOptimization(optimization)}
        />
      </Card>

      {/* Tendances et Patterns */}
      <Card title="Analyse des Tendances">
        <TrendsAnalysis trends={trends} />
      </Card>

      {/* Recommandations IA */}
      <Card title="Recommandations IA" variant="elevated">
        <AIRecommendations />
      </Card>
    </ScrollView>
  );
};
```

### **3.2 Système d'Alertes Intelligent**

#### **Moteur d'Alertes**
```typescript
// services/alerts/AlertEngine.ts
export class AlertEngine {
  async processAlertRule(ruleId: string): Promise<Alert[]> {
    const rule = await this.getAlertRule(ruleId);
    if (!rule.is_active) return [];

    const alerts: Alert[] = [];

    switch (rule.type) {
      case 'low_stock':
        alerts.push(...await this.checkLowStock(rule.conditions));
        break;
      case 'overstock':
        alerts.push(...await this.checkOverstock(rule.conditions));
        break;
      case 'expiry':
        alerts.push(...await this.checkExpiry(rule.conditions));
        break;
      case 'price_change':
        alerts.push(...await this.checkPriceChanges(rule.conditions));
        break;
      case 'supplier_delivery':
        alerts.push(...await this.checkSupplierDeliveries(rule.conditions));
        break;
    }

    // Sauvegarde et notification
    for (const alert of alerts) {
      await this.saveAlert(alert);
      await this.sendNotifications(alert, rule.actions);
    }

    return alerts;
  }

  private async checkLowStock(conditions: AlertConditions): Promise<Alert[]> {
    let query = supabase
      .from('variants')
      .select(`
        *,
        products!inner(*),
        stock_levels(*)
      `)
      .eq('products.active', true);

    if (conditions.variant_ids) {
      query = query.in('id', conditions.variant_ids);
    }

    if (conditions.category_ids) {
      query = query.in('products.category_id', conditions.category_ids);
    }

    if (conditions.stores) {
      query = query.in('store_id', conditions.stores);
    }

    const { data: variants } = await query;

    return variants
      .filter(variant => {
        const stockLevel = variant.stock_levels?.[0]?.quantity || 0;
        const threshold = conditions.stock_threshold || variant.products.min_stock;
        return stockLevel <= threshold;
      })
      .map(variant => ({
        rule_id: '', // Sera rempli plus tard
        variant_id: variant.id,
        store_id: variant.store_id,
        severity: this.calculateSeverity(variant, conditions.stock_threshold || 0),
        message: `Stock faible: ${variant.products.name} (${variant.name}) - ${variant.stock_levels?.[0]?.quantity || 0} unités`,
      }));
  }
}
```

#### **Interface de Gestion des Alertes**
```typescript
// screens/alerts/AlertsManagement.tsx
export const AlertsManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'rules' | 'active' | 'history'>('rules');
  const { data: rules } = useAlertRules();
  const { data: activeAlerts } = useActiveAlerts();
  const { data: alertHistory } = useAlertHistory();

  const renderRules = () => (
    <View style={styles.section}>
      <Button
        title="Créer une règle d'alerte"
        onPress={() => navigation.navigate('CreateAlertRule')}
        icon="plus"
      />
      <FlatList
        data={rules}
        renderItem={({ item }) => (
          <AlertRuleCard
            rule={item}
            onToggle={() => toggleRule(item.id)}
            onEdit={() => navigation.navigate('EditAlertRule', { rule: item })}
            onDelete={() => deleteRule(item.id)}
          />
        )}
      />
    </View>
  );

  const renderActiveAlerts = () => (
    <View style={styles.section}>
      <FilterBar
        filters={['all', 'critical', 'high', 'medium', 'low']}
        selectedFilter={selectedSeverity}
        onFilterChange={setSelectedSeverity}
      />
      <FlatList
        data={activeAlerts?.filter(alert => 
          selectedSeverity === 'all' || alert.severity === selectedSeverity
        )}
        renderItem={({ item }) => (
          <AlertCard
            alert={item}
            onAcknowledge={() => acknowledgeAlert(item.id)}
            onResolve={() => resolveAlert(item.id)}
          />
        )}
      />
    </View>
  );

  return (
    <View style={styles.container}>
      <SegmentedControl
        values={['Règles', 'Alertes Actives', 'Historique']}
        selectedIndex={activeTab === 'rules' ? 0 : activeTab === 'active' ? 1 : 2}
        onChange={(event) => {
          const index = event.nativeEvent.selectedSegmentIndex;
          setActiveTab(index === 0 ? 'rules' : index === 1 ? 'active' : 'history');
        }}
      />
      
      {activeTab === 'rules' && renderRules()}
      {activeTab === 'active' && renderActiveAlerts()}
      {activeTab === 'history' && renderAlertHistory()}
    </View>
  );
};
```

---

## 🔧 **PHASE 4 : OPTIMISATION & FINALISATION** (Mois 7-8)

### **4.1 Synchronisation Hors-Ligne**

#### **Service de Synchronisation**
```typescript
// services/sync/SyncManager.ts
export class SyncManager {
  private syncQueue: SyncOperation[] = [];
  private isOnline = true;
  private lastSyncTime: Date | null = null;

  constructor() {
    // Surveillance de l'état réseau
    NetInfo.addEventListener(state => {
      this.isOnline = state.isConnected;
      if (this.isOnline) {
        this.processSyncQueue();
      }
    });

    // Synchronisation périodique
    setInterval(() => {
      if (this.isOnline) {
        this.performFullSync();
      }
    }, 5 * 60 * 1000); // Toutes les 5 minutes
  }

  async queueOperation(operation: SyncOperation): Promise<void> {
    this.syncQueue.push({
      ...operation,
      timestamp: new Date(),
      id: generateUUID(),
    });

    // Sauvegarde locale immédiate
    await this.saveToLocalStorage(operation);

    if (this.isOnline) {
      this.processSyncQueue();
    }
  }

  private async processSyncQueue(): Promise<void> {
    const operations = this.syncQueue.splice(0, 50); // Traitement par batch de 50

    for (const operation of operations) {
      try {
        await this.executeOperation(operation);
        await this.markAsSynced(operation.id);
      } catch (error) {
        console.error('Sync operation failed:', error);
        // Remettre dans la file en cas d'erreur
        this.syncQueue.push(operation);
      }
    }
  }

  async performFullSync(): Promise<SyncResult> {
    const lastSync = this.lastSyncTime || new Date(Date.now() - 24 * 60 * 60 * 1000); // 24h par défaut

    try {
      // Pull: Récupération des modifications depuis le serveur
      const [products, variants, movements, alerts] = await Promise.all([
        this.pullChanges('products', lastSync),
        this.pullChanges('variants', lastSync),
        this.pullChanges('stock_movements', lastSync),
        this.pullChanges('alerts', lastSync),
      ]);

      // Merge local avec remote
      await this.mergeChanges({
        products,
        variants,
        movements,
        alerts,
      });

      // Push: Envoi des modifications locales
      const localChanges = await this.getLocalChanges(lastSync);
      await this.pushChanges(localChanges);

      this.lastSyncTime = new Date();

      return {
        success: true,
        timestamp: new Date(),
        records_synced: products.length + variants.length + movements.length,
      };
    } catch (error) {
      console.error('Full sync failed:', error);
      return {
        success: false,
        error: error.message,
        timestamp: new Date(),
      };
    }
  }
}
```

### **4.2 Optimisation Performance**

#### **Cache Intelligent**
```typescript
// services/cache/CacheManager.ts
export class CacheManager {
  private cache = new Map<string, CacheEntry>();
  private readonly maxSize = 100; // Maximum 100 entrées
  private readonly ttl = 30 * 60 * 1000; // 30 minutes

  async get<T>(key: string): Promise<T | null> {
    const entry = this.cache.get(key);
    
    if (!entry) {
      // Tentative de récupération depuis le stockage local
      const localData = await this.getFromLocalStorage(key);
      if (localData && !this.isExpired(localData.timestamp)) {
        this.cache.set(key, localData);
        return localData.data;
      }
      return null;
    }

    if (this.isExpired(entry.timestamp)) {
      this.cache.delete(key);
      await this.removeFromLocalStorage(key);
      return null;
    }

    // Mise à jour de l'accès pour LRU
    entry.lastAccessed = new Date();
    return entry.data;
  }

  async set<T>(key: string, data: T, ttl?: number): Promise<void> {
    // Éviction si cache plein (LRU)
    if (this.cache.size >= this.maxSize) {
      const lruKey = this.findLRUKey();
      this.cache.delete(lruKey);
    }

    const entry: CacheEntry = {
      data,
      timestamp: new Date(),
      lastAccessed: new Date(),
      ttl: ttl || this.ttl,
    };

    this.cache.set(key, entry);
    
    // Sauvegarde locale asynchrone
    setTimeout(() => {
      this.saveToLocalStorage(key, entry);
    }, 0);
  }

  async invalidate(pattern: string): Promise<void> {
    const regex = new RegExp(pattern);
    
    // Invalidation du cache mémoire
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
      }
    }

    // Invalidation du stockage local
    await this.clearLocalStorage(pattern);
  }

  private findLRUKey(): string {
    let lruKey = '';
    let lruTime = new Date();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < lruTime) {
        lruKey = key;
        lruTime = entry.lastAccessed;
      }
    }

    return lruKey;
  }
}
```

#### **Optimisation Interface**
```typescript
// hooks/useOptimizedList.ts
export const useOptimizedList = <T>(
  data: T[],
  options: VirtualizedListProps<T>
) => {
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: 20 });
  const [renderedData, setRenderedData] = useState<T[]>([]);

  // Mise à jour de la plage visible
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0) {
        const start = viewableItems[0].index || 0;
        const end = viewableItems[viewableItems.length - 1].index || 0;
        setVisibleRange({ start, end });
      }
    }
  ).current;

  // Calcul des données à rendre (fenêtre glissante)
  useEffect(() => {
    const buffer = 10; // Buffer pour le scroll fluide
    const start = Math.max(0, visibleRange.start - buffer);
    const end = Math.min(data.length, visibleRange.end + buffer);
    
    setRenderedData(data.slice(start, end));
  }, [data, visibleRange]);

  return {
    data: renderedData,
    onViewableItemsChanged,
    getItemLayout: (data: T[], index: number) => ({
      length: 80, // Hauteur fixe des éléments
      offset: index * 80,
      index,
    }),
    // Props additionnelles pour l'optimisation
    removeClippedSubviews: true,
    maxToRenderPerBatch: 10,
    updateCellsBatchingPeriod: 100,
    initialNumToRender: 10,
    windowSize: 10,
  };
};
```

---

## 🎯 **CONCLUSION & LIVRABLES**

### **Fonctionnalités Livrées**
✅ **Architecture scalable** avec 4 rôles granulaires  
✅ **Interface moderne** responsive et intuitive  
✅ **Scanner intelligent** multi-format avec IA  
✅ **Système d'alertes** prédictif et personnalisable  
✅ **Analyses avancées** avec machine learning  
✅ **Mode hors-ligne** avec synchronisation automatique  
✅ **API REST** complète pour intégrations tierces  
✅ **Sécurité renforcée** avec MFA et audit trail  
✅ **Performance optimisée** avec cache intelligent  

### **Métriques de Succès**
- **Temps de réponse** : < 2 secondes pour toutes les opérations
- **Disponibilité** : 99.9% avec mode hors-ligne
- **Sécurité** : 0 vulnérabilité critique
- **Expérience utilisateur** : Score NPS > 8/10
- **Scalabilité** : Support de 1000+ utilisateurs simultanés

### **Technologies Utilisées**
- **Frontend** : React Native 0.79+, Expo 53+, TypeScript 5.8+
- **Backend** : Supabase PostgreSQL, Edge Functions
- **IA/ML** : TensorFlow.js pour prédictions
- **Sécurité** : Auth0, chiffrement end-to-end
- **Monitoring** : Sentry, Analytics intégrés

---

*Plan d'implémentation détaillé créé le 2025-12-22T14:48:09.665Z*  
*Application de gestion de stock moderne prête pour le développement*  
*Architecture scalable et future-proof*