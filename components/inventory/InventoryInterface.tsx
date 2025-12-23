import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialIcons, Feather, AntDesign } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Layout,
} from 'react-native-reanimated';

import InventoryService, {
  Product,
  Variant,
  StockLevel,
  StockMovement,
  Alert as InventoryAlert,
  InventoryView,
  RealTimeUpdate,
} from '../../services/inventory/InventoryService';
import { useStore } from '../../hooks/useStore';
import { useAuth } from '../../hooks/useAuth';

const { width: screenWidth } = Dimensions.get('window');

interface InventoryInterfaceProps {
  onItemPress?: (item: Variant | Product) => void;
  onMovementPress?: (movement: StockMovement) => void;
  onAlertPress?: (alert: InventoryAlert) => void;
  enableRealTime?: boolean;
  showAnalytics?: boolean;
}

interface ViewState {
  current: InventoryView;
  isCustomizing: boolean;
  showFilters: boolean;
  showViewSelector: boolean;
}

export const InventoryInterface: React.FC<InventoryInterfaceProps> = ({
  onItemPress,
  onMovementPress,
  onAlertPress,
  enableRealTime = true,
  showAnalytics = true,
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [stockLevels, setStockLevels] = useState<StockLevel[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [alerts, setAlerts] = useState<InventoryAlert[]>([]);
  const [userViews, setUserViews] = useState<InventoryView[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const [viewState, setViewState] = useState<ViewState>({
    current: {
      id: 'default',
      user_id: '',
      name: 'Vue par défaut',
      type: 'variants',
      filters: {},
      sorting: { field: 'name', direction: 'asc' },
      display_mode: 'list',
      is_default: true,
      created_at: new Date().toISOString(),
    },
    isCustomizing: false,
    showFilters: false,
    showViewSelector: false,
  });

  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [showMovements, setShowMovements] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);

  const { currentStore } = useStore();
  const { user } = useAuth();
  
  const animation = useSharedValue(0);
  const slideAnimation = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: animation.value },
    ],
  }));

  const slideStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: slideAnimation.value },
    ],
  }));

  useEffect(() => {
    if (user && currentStore) {
      loadInitialData();
      loadUserViews();
      setupRealTimeUpdates();
    }
  }, [user, currentStore]);

  useEffect(() => {
    // Animation d'entrée
    animation.value = withTiming(1, { duration: 800 });
  }, []);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      
      const [
        productsData,
        variantsData,
        stockData,
        movementsData,
        alertsData,
      ] = await Promise.all([
        InventoryService.getProducts(),
        InventoryService.getVariants(),
        InventoryService.getStockLevels(currentStore!.id),
        InventoryService.getStockMovements(currentStore!.id, { limit: 50 }),
        InventoryService.getAlerts(currentStore!.id, { status: 'active' }),
      ]);

      setProducts(productsData);
      setVariants(variantsData);
      setStockLevels(stockData);
      setMovements(movementsData);
      setAlerts(alertsData);
    } catch (error) {
      console.error('Erreur lors du chargement des données:', error);
      Alert.alert('Erreur', 'Impossible de charger les données de l\'inventaire');
    } finally {
      setLoading(false);
    }
  };

  const loadUserViews = async () => {
    if (!user) return;
    
    try {
      const views = await InventoryService.getUserViews(user.id);
      setUserViews(views);
      
      // Charger la vue par défaut si elle existe
      const defaultView = views.find(v => v.is_default);
      if (defaultView) {
        setViewState(prev => ({ ...prev, current: defaultView }));
      }
    } catch (error) {
      console.error('Erreur lors du chargement des vues:', error);
    }
  };

  const setupRealTimeUpdates = () => {
    if (!enableRealTime || !currentStore) return;

    const unsubscribe = InventoryService.subscribeToRealTimeUpdates(
      currentStore.id,
      (update: RealTimeUpdate) => {
        handleRealTimeUpdate(update);
      }
    );

    return unsubscribe;
  };

  const handleRealTimeUpdate = (update: RealTimeUpdate) => {
    switch (update.type) {
      case 'stock_update':
        // Mettre à jour les niveaux de stock
        loadInitialData();
        break;
      case 'movement_created':
        // Ajouter le nouveau mouvement
        setMovements(prev => [update.data.new, ...prev.slice(0, 49)]);
        break;
      case 'alert_created':
        // Ajouter la nouvelle alerte
        setAlerts(prev => [update.data.new, ...prev]);
        break;
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadInitialData();
    setRefreshing(false);
  }, [currentStore]);

  const filteredVariants = variants.filter(variant => {
    // Filtre de recherche
    if (searchText && !variant.name.toLowerCase().includes(searchText.toLowerCase()) &&
        !variant.sku.toLowerCase().includes(searchText.toLowerCase())) {
      return false;
    }

    // Filtre de catégorie
    if (selectedCategory) {
      const product = products.find(p => p.id === variant.product_id);
      if (product?.category_id !== selectedCategory) {
        return false;
      }
    }

    // Filtre de stock
    const stockLevel = stockLevels.find(s => s.variant_id === variant.id);
    if (stockFilter === 'low' && (!stockLevel || stockLevel.quantity > variant.min_stock)) {
      return false;
    }
    if (stockFilter === 'out' && (!stockLevel || stockLevel.quantity > 0)) {
      return false;
    }

    return true;
  });

  const handleViewModeChange = (mode: 'list' | 'grid' | 'table') => {
    setViewState(prev => ({
      ...prev,
      current: { ...prev.current, display_mode: mode },
    }));
  };

  const handleSortChange = (field: string) => {
    const currentDirection = viewState.current.sorting.field === field 
      ? (viewState.current.sorting.direction === 'asc' ? 'desc' : 'asc')
      : 'asc';

    setViewState(prev => ({
      ...prev,
      current: {
        ...prev.current,
        sorting: { field, direction: currentDirection },
      },
    }));
  };

  const renderProductCard = ({ item }: { item: Variant }) => {
    const stockLevel = stockLevels.find(s => s.variant_id === item.id);
    const stockStatus = getStockStatus(item, stockLevel);
    const product = products.find(p => p.id === item.product_id);

    return (
      <Animated.View
        layout={Layout.springify()}
        style={styles.productCard}
      >
        <TouchableOpacity
          style={styles.cardContent}
          onPress={() => onItemPress?.(item)}
          activeOpacity={0.7}
        >
          <View style={styles.productImage}>
            {item.image_url ? (
              <Animated.Image
                source={{ uri: item.image_url }}
                style={styles.image}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.placeholderImage}>
                <Ionicons name="image-outline" size={32} color="#ccc" />
              </View>
            )}
            
            <View style={[styles.stockBadge, { backgroundColor: stockStatus.color }]}>
              <Text style={styles.stockBadgeText}>{stockLevel?.quantity || 0}</Text>
            </View>
          </View>

          <View style={styles.productInfo}>
            <Text style={styles.productName} numberOfLines={2}>
              {item.name}
            </Text>
            <Text style={styles.productSku}>SKU: {item.sku}</Text>
            {product && (
              <Text style={styles.categoryName}>{product.name}</Text>
            )}
            
            <View style={styles.priceContainer}>
              <Text style={styles.buyPrice}>{item.price_buy.toFixed(2)}€</Text>
              <Text style={styles.sellPrice}>{item.price_sell.toFixed(2)}€</Text>
            </View>
          </View>
        </TouchableOpacity>

        {stockStatus.isLow && (
          <View style={styles.lowStockIndicator}>
            <Ionicons name="warning-outline" size={14} color="#FF9500" />
            <Text style={styles.lowStockText}>Stock faible</Text>
          </View>
        )}
      </Animated.View>
    );
  };

  const renderProductList = ({ item }: { item: Variant }) => {
    const stockLevel = stockLevels.find(s => s.variant_id === item.id);
    const stockStatus = getStockStatus(item, stockLevel);
    const product = products.find(p => p.id === item.product_id);

    return (
      <TouchableOpacity
        style={styles.listItem}
        onPress={() => onItemPress?.(item)}
        activeOpacity={0.7}
      >
        <View style={styles.listItemLeft}>
          <Text style={styles.listItemName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.listItemSku}>{item.sku}</Text>
          {product && (
            <Text style={styles.listItemCategory}>{product.name}</Text>
          )}
        </View>

        <View style={styles.listItemRight}>
          <View style={[styles.statusIndicator, { backgroundColor: stockStatus.color }]} />
          <Text style={styles.listItemStock}>
            {stockLevel?.quantity || 0} unités
          </Text>
          <Text style={styles.listItemPrice}>{item.price_sell.toFixed(2)}€</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderMovementItem = ({ item }: { item: StockMovement }) => {
    const variant = variants.find(v => v.id === item.variant_id);
    
    return (
      <TouchableOpacity
        style={styles.movementItem}
        onPress={() => onMovementPress?.(item)}
      >
        <View style={styles.movementIcon}>
          <Ionicons
            name={getMovementIcon(item.type)}
            size={20}
            color={getMovementColor(item.type)}
          />
        </View>
        
        <View style={styles.movementInfo}>
          <Text style={styles.movementVariant}>{variant?.name || 'Variante inconnue'}</Text>
          <Text style={styles.movementType}>{item.type}</Text>
          <Text style={styles.movementTime}>
            {new Date(item.created_at).toLocaleString('fr-FR')}
          </Text>
        </View>

        <View style={styles.movementQuantity}>
          <Text style={[styles.movementQuantityText, { color: getMovementColor(item.type) }]}>
            {item.quantity > 0 ? '+' : ''}{item.quantity}
          </Text>
          <Text style={styles.movementStatus}>{item.status}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderAlertItem = ({ item }: { item: InventoryAlert }) => (
    <TouchableOpacity
      style={styles.alertItem}
      onPress={() => onAlertPress?.(item)}
    >
      <View style={[styles.alertIcon, { backgroundColor: getAlertColor(item.severity) }]}>
        <Ionicons name={getAlertIcon(item.type)} size={20} color="#fff" />
      </View>
      
      <View style={styles.alertInfo}>
        <Text style={styles.alertTitle}>{item.title}</Text>
        <Text style={styles.alertMessage}>{item.message}</Text>
        <Text style={styles.alertTime}>
          {new Date(item.created_at).toLocaleString('fr-FR')}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.alertAction}
        onPress={() => resolveAlert(item.id)}
      >
        <Ionicons name="checkmark-circle-outline" size={20} color="#34C759" />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#666" />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un produit..."
          value={searchText}
          onChangeText={setSearchText}
        />
        {searchText.length > 0 && (
          <TouchableOpacity onPress={() => setSearchText('')}>
            <Ionicons name="close-circle" size={20} color="#666" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.quickFilters}>
        <TouchableOpacity
          style={[styles.filterChip, stockFilter === 'all' && styles.filterChipActive]}
          onPress={() => setStockFilter('all')}
        >
          <Text style={[styles.filterChipText, stockFilter === 'all' && styles.filterChipTextActive]}>
            Tout
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, stockFilter === 'low' && styles.filterChipActive]}
          onPress={() => setStockFilter('low')}
        >
          <Text style={[styles.filterChipText, stockFilter === 'low' && styles.filterChipTextActive]}>
            Stock faible
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, stockFilter === 'out' && styles.filterChipActive]}
          onPress={() => setStockFilter('out')}
        >
          <Text style={[styles.filterChipText, stockFilter === 'out' && styles.filterChipTextActive]}>
            Rupture
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.viewControls}>
        <View style={styles.viewModeSelector}>
          <TouchableOpacity
            style={[styles.viewModeButton, viewState.current.display_mode === 'list' && styles.viewModeButtonActive]}
            onPress={() => handleViewModeChange('list')}
          >
            <Ionicons name="list-outline" size={20} color="#007AFF" />
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.viewModeButton, viewState.current.display_mode === 'grid' && styles.viewModeButtonActive]}
            onPress={() => handleViewModeChange('grid')}
          >
            <Ionicons name="grid-outline" size={20} color="#007AFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => setShowMovements(!showMovements)}
          >
            <Ionicons name="swap-horizontal" size={20} color="#007AFF" />
            {movements.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{movements.length}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => setShowAlerts(!showAlerts)}
          >
            <Ionicons name="notifications-outline" size={20} color="#007AFF" />
            {alerts.length > 0 && (
              <View style={[styles.badge, styles.alertBadge]}>
                <Text style={styles.badgeText}>{alerts.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const getStockStatus = (variant: Variant, stockLevel?: StockLevel) => {
    const quantity = stockLevel?.quantity || 0;
    
    if (quantity === 0) {
      return { color: '#FF3B30', isLow: true, status: 'Rupture' };
    } else if (quantity <= variant.min_stock) {
      return { color: '#FF9500', isLow: true, status: 'Faible' };
    } else {
      return { color: '#34C759', isLow: false, status: 'OK' };
    }
  };

  const getMovementIcon = (type: string) => {
    switch (type) {
      case 'in': return 'arrow-down-circle';
      case 'out': return 'arrow-up-circle';
      case 'transfer': return 'swap-horizontal';
      case 'adjustment': return 'construct';
      case 'return': return 'return-down-back';
      case 'damage': return 'warning';
      default: return 'ellipse';
    }
  };

  const getMovementColor = (type: string) => {
    switch (type) {
      case 'in': return '#34C759';
      case 'out': return '#FF3B30';
      case 'transfer': return '#007AFF';
      case 'adjustment': return '#FF9500';
      case 'return': return '#5856D6';
      case 'damage': return '#FF3B30';
      default: return '#8E8E93';
    }
  };

  const getAlertIcon = (type: string) => {
    switch (type) {
      case 'low_stock': return 'warning';
      case 'overstock': return 'trending-up';
      case 'expiry': return 'time';
      case 'price_change': return 'pricetags';
      case 'movement': return 'swap-horizontal';
      default: return 'notifications';
    }
  };

  const getAlertColor = (severity: string) => {
    switch (severity) {
      case 'critical': return '#FF3B30';
      case 'high': return '#FF9500';
      case 'medium': return '#FFCC00';
      case 'low': return '#34C759';
      default: return '#8E8E93';
    }
  };

  const handleQuickStockUpdate = async (variantId: string, quantity: number) => {
    if (!user || !currentStore) return;

    try {
      await InventoryService.updateStockLevel(
        variantId,
        currentStore.id,
        quantity,
        user.id,
        quantity > 0 ? 'in' : 'out',
        'Ajustement rapide'
      );
      
      await loadInitialData();
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de mettre à jour le stock');
    }
  };

  const resolveAlert = async (alertId: string) => {
    if (!user) return;

    try {
      await InventoryService.resolveAlert(alertId, user.id);
      setAlerts(prev => prev.filter(alert => alert.id !== alertId));
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de résoudre l\'alerte');
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Chargement de l'inventaire...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderHeader()}

      <Animated.View style={[styles.content, animatedStyle]}>
        {showAlerts ? (
          <FlatList
            data={alerts}
            renderItem={renderAlertItem}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        ) : showMovements ? (
          <FlatList
            data={movements}
            renderItem={renderMovementItem}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <FlatList
            data={filteredVariants}
            renderItem={viewState.current.display_mode === 'grid' ? renderProductCard : renderProductList}
            keyExtractor={(item) => item.id}
            numColumns={viewState.current.display_mode === 'grid' ? 2 : 1}
            key={viewState.current.display_mode === 'grid' ? 2 : 1}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#333',
  },
  quickFilters: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  filterChipText: {
    fontSize: 14,
    color: '#666',
  },
  filterChipTextActive: {
    color: '#fff',
  },
  viewControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewModeSelector: {
    flexDirection: 'row',
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    padding: 2,
  },
  viewModeButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  viewModeButtonActive: {
    backgroundColor: '#007AFF',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    padding: 8,
    marginLeft: 8,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertBadge: {
    backgroundColor: '#FF9500',
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  listContent: {
    padding: 16,
  },
  productCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    margin: 4,
    flex: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardContent: {
    padding: 12,
  },
  productImage: {
    position: 'relative',
    width: '100%',
    height: 100,
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 8,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholderImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stockBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  stockBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  productSku: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  categoryName: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  priceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  buyPrice: {
    fontSize: 12,
    color: '#666',
  },
  sellPrice: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  lowStockIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  lowStockText: {
    fontSize: 12,
    color: '#FF9500',
    marginLeft: 4,
  },
  listItem: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  listItemLeft: {
    flex: 1,
  },
  listItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  listItemSku: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  listItemCategory: {
    fontSize: 12,
    color: '#999',
  },
  listItemRight: {
    alignItems: 'flex-end',
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginBottom: 4,
  },
  listItemStock: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  listItemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  movementItem: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  movementIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  movementInfo: {
    flex: 1,
  },
  movementVariant: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  movementType: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  movementTime: {
    fontSize: 12,
    color: '#999',
  },
  movementQuantity: {
    alignItems: 'flex-end',
  },
  movementQuantityText: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  movementStatus: {
    fontSize: 12,
    color: '#666',
    textTransform: 'capitalize',
  },
  alertItem: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  alertInfo: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  alertMessage: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  alertTime: {
    fontSize: 12,
    color: '#999',
  },
  alertAction: {
    padding: 4,
  },
});

export default InventoryInterface;