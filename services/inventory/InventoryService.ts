import { supabase } from '../supabase';
import { RealtimeChannel } from '@supabase/supabase-js';

export interface Product {
  id: string;
  name: string;
  description?: string;
  category_id?: string;
  supplier_id?: string;
  barcode?: string;
  image_url?: string;
  status: 'active' | 'inactive' | 'discontinued';
  created_at: string;
  updated_at: string;
}

export interface Variant {
  id: string;
  product_id: string;
  sku: string;
  name: string;
  size?: string;
  color?: string;
  material?: string;
  price_buy: number;
  price_sell: number;
  min_stock: number;
  max_stock: number;
  weight?: number;
  dimensions?: {
    length: number;
    width: number;
    height: number;
  };
  image_url?: string;
  status: 'active' | 'inactive' | 'discontinued';
  created_at: string;
  updated_at: string;
}

export interface StockLevel {
  id: string;
  variant_id: string;
  store_id: string;
  quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  last_updated: string;
}

export interface StockMovement {
  id: string;
  variant_id: string;
  store_id: string;
  type: 'in' | 'out' | 'transfer' | 'adjustment' | 'return' | 'damage';
  quantity: number;
  unit_price?: number;
  total_price?: number;
  reference?: string;
  notes?: string;
  user_id: string;
  status: 'pending' | 'validated' | 'rejected';
  validation_required: boolean;
  validated_by?: string;
  validated_at?: string;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  parent_id?: string;
  color?: string;
  icon?: string;
  sort_order: number;
  status: 'active' | 'inactive';
  created_at: string;
}

export interface Alert {
  id: string;
  store_id: string;
  variant_id?: string;
  type: 'low_stock' | 'overstock' | 'expiry' | 'price_change' | 'movement';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  status: 'active' | 'resolved' | 'acknowledged';
  threshold_value?: number;
  current_value?: number;
  created_at: string;
  resolved_at?: string;
}

export interface InventoryView {
  id: string;
  user_id: string;
  name: string;
  type: 'products' | 'variants' | 'stock_levels' | 'movements';
  filters: {
    categories?: string[];
    status?: string[];
    stock_status?: string[];
    price_range?: { min: number; max: number };
    supplier?: string;
  };
  sorting: {
    field: string;
    direction: 'asc' | 'desc';
  };
  grouping?: {
    field: string;
  };
  display_mode: 'list' | 'grid' | 'table';
  columns?: string[];
  custom_fields?: Record<string, any>;
  is_default: boolean;
  created_at: string;
}

export interface RealTimeUpdate {
  type: 'stock_update' | 'movement_created' | 'alert_created' | 'validation_required';
  data: any;
  timestamp: string;
}

class InventoryService {
  private channels: Map<string, RealtimeChannel> = new Map();

  /**
   * Gestion des produits
   */
  async getProducts(filters?: {
    category_id?: string;
    status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<Product[]> {
    try {
      let query = supabase
        .from('products')
        .select('*')
        .eq('status', 'active');

      if (filters?.category_id) {
        query = query.eq('category_id', filters.category_id);
      }

      if (filters?.status) {
        query = query.eq('status', filters.status);
      }

      if (filters?.search) {
        query = query.or(`name.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
      }

      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      if (filters?.offset) {
        query = query.range(filters.offset, filters.offset + (filters.limit || 10) - 1);
      }

      query = query.order('name');

      const { data, error } = await query;

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des produits:', error);
      throw error;
    }
  }

  async createProduct(product: Omit<Product, 'id' | 'created_at' | 'updated_at'>): Promise<Product> {
    try {
      const { data, error } = await supabase
        .from('products')
        .insert([{
          ...product,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Erreur lors de la création du produit:', error);
      throw error;
    }
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
    try {
      const { data, error } = await supabase
        .from('products')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Erreur lors de la mise à jour du produit:', error);
      throw error;
    }
  }

  /**
   * Gestion des variantes
   */
  async getVariants(filters?: {
    product_id?: string;
    status?: string;
    search?: string;
    category_id?: string;
    low_stock?: boolean;
    limit?: number;
  }): Promise<Variant[]> {
    try {
      let query = supabase
        .from('variants')
        .select(`
          *,
          products!inner(*),
          stock_levels(*)
        `);

      if (filters?.product_id) {
        query = query.eq('product_id', filters.product_id);
      }

      if (filters?.status) {
        query = query.eq('status', filters.status);
      }

      if (filters?.search) {
        query = query.or(`name.ilike.%${filters.search}%,sku.ilike.%${filters.search}%`);
      }

      if (filters?.category_id) {
        query = query.eq('products.category_id', filters.category_id);
      }

      if (filters?.low_stock) {
        query = query.lte('stock_levels.quantity', 'variants.min_stock');
      }

      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      query = query.order('name');

      const { data, error } = await query;

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des variantes:', error);
      throw error;
    }
  }

  async createVariant(variant: Omit<Variant, 'id' | 'created_at' | 'updated_at'>): Promise<Variant> {
    try {
      const { data, error } = await supabase
        .from('variants')
        .insert([{
          ...variant,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Erreur lors de la création de la variante:', error);
      throw error;
    }
  }

  /**
   * Gestion des niveaux de stock
   */
  async getStockLevels(storeId: string, filters?: {
    variant_id?: string;
    low_stock?: boolean;
    out_of_stock?: boolean;
  }): Promise<StockLevel[]> {
    try {
      let query = supabase
        .from('stock_levels')
        .select(`
          *,
          variants(*),
          stores(*)
        `)
        .eq('store_id', storeId);

      if (filters?.variant_id) {
        query = query.eq('variant_id', filters.variant_id);
      }

      if (filters?.low_stock) {
        query = query.lte('quantity', 'variants.min_stock');
      }

      if (filters?.out_of_stock) {
        query = query.eq('quantity', 0);
      }

      query = query.order('last_updated', { ascending: false });

      const { data, error } = await query;

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des niveaux de stock:', error);
      throw error;
    }
  }

  async updateStockLevel(
    variantId: string,
    storeId: string,
    quantity: number,
    userId: string,
    type: StockMovement['type'] = 'adjustment',
    notes?: string
  ): Promise<StockMovement> {
    try {
      // Créer le mouvement de stock
      const movement = await this.createStockMovement({
        variant_id: variantId,
        store_id: storeId,
        type,
        quantity,
        user_id: userId,
        notes,
        validation_required: Math.abs(quantity) > 100, // Validation requise pour gros ajustements
        status: 'pending',
      });

      // Mettre à jour le niveau de stock
      const { data: currentStock, error: fetchError } = await supabase
        .from('stock_levels')
        .select('quantity')
        .eq('variant_id', variantId)
        .eq('store_id', storeId)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') throw fetchError;

      const newQuantity = currentStock ? currentStock.quantity + quantity : quantity;

      const { error: updateError } = await supabase
        .from('stock_levels')
        .upsert({
          variant_id: variantId,
          store_id: storeId,
          quantity: newQuantity,
          reserved_quantity: 0,
          available_quantity: newQuantity,
          last_updated: new Date().toISOString(),
        });

      if (updateError) throw updateError;

      // Créer des alertes si nécessaire
      await this.checkStockAlerts(variantId, storeId, newQuantity);

      return movement;
    } catch (error) {
      console.error('Erreur lors de la mise à jour du stock:', error);
      throw error;
    }
  }

  /**
   * Gestion des mouvements de stock
   */
  async getStockMovements(storeId: string, filters?: {
    variant_id?: string;
    type?: string;
    status?: string;
    date_from?: string;
    date_to?: string;
    limit?: number;
  }): Promise<StockMovement[]> {
    try {
      let query = supabase
        .from('stock_movements')
        .select(`
          *,
          variants(*),
          users!stock_movements_user_id_fkey(*)
        `)
        .eq('store_id', storeId);

      if (filters?.variant_id) {
        query = query.eq('variant_id', filters.variant_id);
      }

      if (filters?.type) {
        query = query.eq('type', filters.type);
      }

      if (filters?.status) {
        query = query.eq('status', filters.status);
      }

      if (filters?.date_from) {
        query = query.gte('created_at', filters.date_from);
      }

      if (filters?.date_to) {
        query = query.lte('created_at', filters.date_to);
      }

      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      query = query.order('created_at', { ascending: false });

      const { data, error } = await query;

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des mouvements:', error);
      throw error;
    }
  }

  async createStockMovement(movement: Omit<StockMovement, 'id' | 'created_at'>): Promise<StockMovement> {
    try {
      const { data, error } = await supabase
        .from('stock_movements')
        .insert([{
          ...movement,
          created_at: new Date().toISOString(),
        }])
        .select()
        .single();

      if (error) throw error;

      // Envoyer notification temps réel
      this.broadcastRealTimeUpdate({
        type: 'movement_created',
        data,
        timestamp: new Date().toISOString(),
      });

      return data;
    } catch (error) {
      console.error('Erreur lors de la création du mouvement:', error);
      throw error;
    }
  }

  /**
   * Validation des mouvements
   */
  async validateMovement(movementId: string, validatorId: string, approved: boolean, notes?: string): Promise<StockMovement> {
    try {
      const status = approved ? 'validated' : 'rejected';
      const validatedAt = new Date().toISOString();

      const { data, error } = await supabase
        .from('stock_movements')
        .update({
          status,
          validated_by: validatorId,
          validated_at: validatedAt,
          notes: notes ? `${notes}\n[Validation: ${approved ? 'Approuvé' : 'Rejeté'} par ${validatorId}]` : undefined,
        })
        .eq('id', movementId)
        .select()
        .single();

      if (error) throw error;

      // Notifier le demandeur
      await this.notifyMovementValidation(data);

      return data;
    } catch (error) {
      console.error('Erreur lors de la validation:', error);
      throw error;
    }
  }

  async getPendingValidations(storeId: string): Promise<StockMovement[]> {
    try {
      const { data, error } = await supabase
        .from('stock_movements')
        .select(`
          *,
          variants(*),
          users!stock_movements_user_id_fkey(*)
        `)
        .eq('store_id', storeId)
        .eq('status', 'pending')
        .eq('validation_required', true)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des validations en attente:', error);
      throw error;
    }
  }

  /**
   * Gestion des catégories
   */
  async getCategories(): Promise<Category[]> {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('status', 'active')
        .order('sort_order');

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des catégories:', error);
      throw error;
    }
  }

  async createCategory(category: Omit<Category, 'id' | 'created_at'>): Promise<Category> {
    try {
      const { data, error } = await supabase
        .from('categories')
        .insert([{
          ...category,
          created_at: new Date().toISOString(),
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Erreur lors de la création de la catégorie:', error);
      throw error;
    }
  }

  /**
   * Système d'alertes
   */
  async getAlerts(storeId: string, filters?: {
    type?: string;
    severity?: string;
    status?: string;
    resolved?: boolean;
  }): Promise<Alert[]> {
    try {
      let query = supabase
        .from('alerts')
        .select(`
          *,
          variants(*)
        `)
        .eq('store_id', storeId);

      if (filters?.type) {
        query = query.eq('type', filters.type);
      }

      if (filters?.severity) {
        query = query.eq('severity', filters.severity);
      }

      if (filters?.status) {
        query = query.eq('status', filters.status);
      }

      if (filters?.resolved !== undefined) {
        query = filters.resolved 
          ? query.not('resolved_at', 'is', null)
          : query.is('resolved_at', null);
      }

      query = query.order('created_at', { ascending: false });

      const { data, error } = await query;

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des alertes:', error);
      throw error;
    }
  }

  async createAlert(alert: Omit<Alert, 'id' | 'created_at'>): Promise<Alert> {
    try {
      const { data, error } = await supabase
        .from('alerts')
        .insert([{
          ...alert,
          created_at: new Date().toISOString(),
        }])
        .select()
        .single();

      if (error) throw error;

      // Envoyer notification temps réel
      this.broadcastRealTimeUpdate({
        type: 'alert_created',
        data,
        timestamp: new Date().toISOString(),
      });

      return data;
    } catch (error) {
      console.error('Erreur lors de la création de l\'alerte:', error);
      throw error;
    }
  }

  async resolveAlert(alertId: string, userId: string): Promise<Alert> {
    try {
      const { data, error } = await supabase
        .from('alerts')
        .update({
          status: 'resolved',
          resolved_at: new Date().toISOString(),
        })
        .eq('id', alertId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Erreur lors de la résolution de l\'alerte:', error);
      throw error;
    }
  }

  /**
   * Vues personnalisables
   */
  async getUserViews(userId: string): Promise<InventoryView[]> {
    try {
      const { data, error } = await supabase
        .from('inventory_views')
        .select('*')
        .eq('user_id', userId)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des vues:', error);
      throw error;
    }
  }

  async createUserView(view: Omit<InventoryView, 'id' | 'created_at'>): Promise<InventoryView> {
    try {
      // Si c'est la vue par défaut, désactiver les autres
      if (view.is_default) {
        await supabase
          .from('inventory_views')
          .update({ is_default: false })
          .eq('user_id', view.user_id);
      }

      const { data, error } = await supabase
        .from('inventory_views')
        .insert([{
          ...view,
          created_at: new Date().toISOString(),
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Erreur lors de la création de la vue:', error);
      throw error;
    }
  }

  /**
   * Synchronisation temps réel
   */
  subscribeToRealTimeUpdates(storeId: string, callback: (update: RealTimeUpdate) => void): () => void {
    const channelName = `inventory-${storeId}`;
    
    // Supprimer l'ancien channel s'il existe
    const existingChannel = this.channels.get(channelName);
    if (existingChannel) {
      existingChannel.unsubscribe();
    }

    const channel = supabase.channel(channelName);

    channel
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'stock_levels',
        filter: `store_id=eq.${storeId}`,
      }, (payload) => {
        callback({
          type: 'stock_update',
          data: payload,
          timestamp: new Date().toISOString(),
        });
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'stock_movements',
        filter: `store_id=eq.${storeId}`,
      }, (payload) => {
        callback({
          type: 'movement_created',
          data: payload,
          timestamp: new Date().toISOString(),
        });
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'alerts',
        filter: `store_id=eq.${storeId}`,
      }, (payload) => {
        callback({
          type: 'alert_created',
          data: payload,
          timestamp: new Date().toISOString(),
        });
      })
      .subscribe();

    this.channels.set(channelName, channel);

    return () => {
      channel.unsubscribe();
      this.channels.delete(channelName);
    };
  }

  private broadcastRealTimeUpdate(update: RealTimeUpdate): void {
    // Implémentation pour envoyer les mises à jour temps réel
    console.log('Broadcasting real-time update:', update);
  }

  /**
   * Méthodes utilitaires
   */
  private async checkStockAlerts(variantId: string, storeId: string, currentQuantity: number): Promise<void> {
    try {
      // Récupérer les seuils de la variante
      const { data: variant, error } = await supabase
        .from('variants')
        .select('min_stock, max_stock')
        .eq('id', variantId)
        .single();

      if (error || !variant) return;

      // Alerte de stock faible
      if (currentQuantity <= variant.min_stock) {
        await this.createAlert({
          store_id: storeId,
          variant_id: variantId,
          type: 'low_stock',
          severity: currentQuantity === 0 ? 'critical' : 'high',
          title: 'Stock faible',
          message: `Le stock est faible (${currentQuantity} unités restantes)`,
          status: 'active',
          threshold_value: variant.min_stock,
          current_value: currentQuantity,
        });
      }

      // Alerte de surstock
      if (currentQuantity >= variant.max_stock) {
        await this.createAlert({
          store_id: storeId,
          variant_id: variantId,
          type: 'overstock',
          severity: 'medium',
          title: 'Surstock détecté',
          message: `Le stock dépasse le seuil maximum (${currentQuantity} unités)`,
          status: 'active',
          threshold_value: variant.max_stock,
          current_value: currentQuantity,
        });
      }
    } catch (error) {
      console.error('Erreur lors de la vérification des alertes:', error);
    }
  }

  private async notifyMovementValidation(movement: StockMovement): Promise<void> {
    try {
      // Implémentation des notifications (push, email, etc.)
      console.log('Movement validation notification:', movement);
    } catch (error) {
      console.error('Erreur lors de l\'envoi de la notification:', error);
    }
  }

  /**
   * Analytics et statistiques
   */
  async getInventoryAnalytics(storeId: string, dateRange?: { start: string; end: string }): Promise<{
    total_products: number;
    total_variants: number;
    total_stock_value: number;
    low_stock_items: number;
    out_of_stock_items: number;
    movements_today: number;
    top_moving_items: Array<{
      variant_id: string;
      variant_name: string;
      movement_count: number;
    }>;
  }> {
    try {
      const startDate = dateRange?.start || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const endDate = dateRange?.end || new Date().toISOString();

      // Requêtes en parallèle pour optimiser les performances
      const [
        productsResult,
        variantsResult,
        stockLevelsResult,
        movementsResult,
      ] = await Promise.all([
        supabase.from('products').select('id', { count: 'exact', head: true }),
        supabase.from('variants').select('id', { count: 'exact', head: true }),
        supabase
          .from('stock_levels')
          .select('quantity, variants!inner(price_sell)')
          .eq('store_id', storeId),
        supabase
          .from('stock_movements')
          .select('variant_id, quantity, created_at')
          .eq('store_id', storeId)
          .gte('created_at', startDate)
          .lte('created_at', endDate),
      ]);

      const totalProducts = productsResult.count || 0;
      const totalVariants = variantsResult.count || 0;
      const stockLevels = stockLevelsResult.data || [];
      const movements = movementsResult.data || [];

      // Calculs
      const totalStockValue = stockLevels.reduce((sum, level) => {
        return sum + (level.quantity * (level.variants as any).price_sell);
      }, 0);

      const lowStockItems = stockLevels.filter(level => 
        level.quantity <= 10 // Seuil de stock faible
      ).length;

      const outOfStockItems = stockLevels.filter(level => 
        level.quantity === 0
      ).length;

      const today = new Date().toISOString().split('T')[0];
      const movementsToday = movements.filter(movement => 
        movement.created_at.startsWith(today)
      ).length;

      // Top des articles en mouvement
      const movementCounts = movements.reduce((acc, movement) => {
        acc[movement.variant_id] = (acc[movement.variant_id] || 0) + Math.abs(movement.quantity);
        return acc;
      }, {} as Record<string, number>);

      const topMovingItems = Object.entries(movementCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 10)
        .map(([variantId, count]) => ({
          variant_id: variantId,
          variant_name: 'Nom de la variante', // À récupérer depuis la DB
          movement_count: count,
        }));

      return {
        total_products: totalProducts,
        total_variants: totalVariants,
        total_stock_value: totalStockValue,
        low_stock_items: lowStockItems,
        out_of_stock_items: outOfStockItems,
        movements_today: movementsToday,
        top_moving_items: topMovingItems,
      };
    } catch (error) {
      console.error('Erreur lors du calcul des analytics:', error);
      throw error;
    }
  }

  /**
   * Nettoyage
   */
  disconnect(): void {
    this.channels.forEach(channel => {
      channel.unsubscribe();
    });
    this.channels.clear();
  }
}

export default new InventoryService();