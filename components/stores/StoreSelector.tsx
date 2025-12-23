import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  Dimensions,
} from 'react-native';
import { Store } from '../../types/extended';
import { useStore } from '../../hooks/useStore';
import { Colors } from '../../constants/Colors';
import { Ionicons } from '@expo/vector-icons';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface StoreSelectorProps {
  visible: boolean;
  onClose: () => void;
  onStoreSelect: (store: Store) => void;
  allowAutoDetection?: boolean;
  showFavoritesOnly?: boolean;
  title?: string;
}

type FilterType = 'all' | 'favorites' | 'recent' | 'nearby';

interface StoreWithDistance extends Store {
  distance?: number;
  isFavorite?: boolean;
  isRecent?: boolean;
}

export function StoreSelector({
  visible,
  onClose,
  onStoreSelect,
  allowAutoDetection = true,
  showFavoritesOnly = false,
  title = 'Sélectionner un magasin',
}: StoreSelectorProps) {
  const {
    currentStore,
    availableStores,
    storeHistory,
    favoriteStores,
    isLocationEnabled,
    isLocationLoading,
    nearestStore,
    enableLocation,
    detectNearestStore,
    selectStore,
    toggleFavoriteStore,
    getStoreHistory,
    canAccessStore,
  } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [autoDetecting, setAutoDetecting] = useState(false);

  // Filtrer et trier les magasins
  const filteredStores = useMemo(() => {
    let stores: StoreWithDistance[] = [...availableStores];

    // Appliquer le filtre de favoris
    if (showFavoritesOnly || activeFilter === 'favorites') {
      const favoriteIds = new Set(favoriteStores.map(s => s.id));
      stores = stores.filter(store => favoriteIds.has(store.id));
    }

    // Appliquer le filtre récent
    if (activeFilter === 'recent') {
      const recentIds = new Set(storeHistory.map(s => s.id));
      stores = stores.filter(store => recentIds.has(store.id));
    }

    // Appliquer la recherche
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      stores = stores.filter(store => 
        store.name.toLowerCase().includes(query) ||
        store.address?.toLowerCase().includes(query) ||
        store.city?.toLowerCase().includes(query)
      );
    }

    // Ajouter les métadonnées
    stores = stores.map(store => ({
      ...store,
      isFavorite: favoriteStores.some(fav => fav.id === store.id),
      isRecent: storeHistory.some(hist => hist.id === store.id),
    }));

    // Trier par pertinence
    stores.sort((a, b) => {
      // Priorité 1: Magasin actuel
      if (currentStore && a.id === currentStore.id) return -1;
      if (currentStore && b.id === currentStore.id) return 1;

      // Priorité 2: Favoris
      if (a.isFavorite && !b.isFavorite) return -1;
      if (!a.isFavorite && b.isFavorite) return 1;

      // Priorité 3: Récents
      if (a.isRecent && !b.isRecent) return -1;
      if (!a.isRecent && b.isRecent) return 1;

      // Priorité 4: Distance (si disponible)
      if (a.distance !== undefined && b.distance !== undefined) {
        return a.distance - b.distance;
      }

      // Priorité 5: Nom
      return a.name.localeCompare(b.name);
    });

    return stores;
  }, [availableStores, favoriteStores, storeHistory, searchQuery, activeFilter, currentStore]);

  const handleStorePress = async (store: Store) => {
    if (!canAccessStore(store.id)) {
      Alert.alert(
        'Accès refusé',
        'Vous n\'avez pas les permissions nécessaires pour accéder à ce magasin.'
      );
      return;
    }

    await selectStore(store.id);
    onStoreSelect(store);
    onClose();
  };

  const handleAutoDetect = async () => {
    setAutoDetecting(true);
    try {
      if (!isLocationEnabled) {
        const granted = await enableLocation();
        if (!granted) {
          Alert.alert(
            'Localisation refusée',
            'Veuillez autoriser l\'accès à la localisation pour détecter automatiquement le magasin le plus proche.'
          );
          setAutoDetecting(false);
          return;
        }
      }

      const detectedStore = await detectNearestStore();
      if (detectedStore) {
        Alert.alert(
          'Magasin détecté',
          `Le magasin le plus proche est : ${detectedStore.name}`,
          [
            { text: 'Annuler', style: 'cancel' },
            { 
              text: 'Sélectionner', 
              onPress: () => {
                handleStorePress(detectedStore);
              }
            },
          ]
        );
      } else {
        Alert.alert(
          'Aucun magasin trouvé',
          'Aucun magasin n\'a pu être détecté automatiquement. Veuillez sélectionner manuellement.'
        );
      }
    } catch (error) {
      console.error('Erreur détection automatique:', error);
      Alert.alert(
        'Erreur',
        'Impossible de détecter automatiquement le magasin. Veuillez réessayer.'
      );
    } finally {
      setAutoDetecting(false);
    }
  };

  const handleToggleFavorite = async (storeId: string, event: any) => {
    event.stopPropagation();
    await toggleFavoriteStore(storeId);
  };

  const renderStoreItem = ({ item: store }: { item: StoreWithDistance }) => (
    <TouchableOpacity
      style={[
        styles.storeItem,
        currentStore?.id === store.id && styles.currentStoreItem,
      ]}
      onPress={() => handleStorePress(store)}
    >
      <View style={styles.storeInfo}>
        <View style={styles.storeHeader}>
          <Text style={styles.storeName} numberOfLines={1}>
            {store.name}
          </Text>
          {currentStore?.id === store.id && (
            <View style={styles.currentStoreBadge}>
              <Text style={styles.currentStoreText}>Actuel</Text>
            </View>
          )}
          {store.isFavorite && (
            <Ionicons name="heart" size={16} color={Colors.error} />
          )}
        </View>

        {store.address && (
          <Text style={styles.storeAddress} numberOfLines={1}>
            {store.address}
            {store.city && `, ${store.city}`}
          </Text>
        )}

        <View style={styles.storeMeta}>
          {store.distance !== undefined && (
            <Text style={styles.distanceText}>
              {store.distance < 1000 
                ? `${Math.round(store.distance)}m` 
                : `${(store.distance / 1000).toFixed(1)}km`
              }
            </Text>
          )}
          {store.isRecent && (
            <Text style={styles.recentText}>Récemment utilisé</Text>
          )}
        </View>
      </View>

      <TouchableOpacity
        style={styles.favoriteButton}
        onPress={(e) => handleToggleFavorite(store.id, e)}
      >
        <Ionicons 
          name={store.isFavorite ? "heart" : "heart-outline"} 
          size={20} 
          color={store.isFavorite ? Colors.error : Colors.gray} 
        />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const renderFilterButton = (filter: FilterType, label: string, icon: string) => (
    <TouchableOpacity
      style={[
        styles.filterButton,
        activeFilter === filter && styles.activeFilterButton,
      ]}
      onPress={() => setActiveFilter(filter)}
    >
      <Ionicons 
        name={icon as any} 
        size={16} 
        color={activeFilter === filter ? Colors.white : Colors.gray} 
      />
      <Text
        style={[
          styles.filterButtonText,
          activeFilter === filter && styles.activeFilterButtonText,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={24} color={Colors.gray} />
          </TouchableOpacity>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.placeholder} />
        </View>

        {/* Auto-detection section */}
        {allowAutoDetection && isLocationEnabled && (
          <TouchableOpacity
            style={styles.autoDetectSection}
            onPress={handleAutoDetect}
            disabled={autoDetecting || isLocationLoading}
          >
            {autoDetecting || isLocationLoading ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Ionicons name="location" size={20} color={Colors.primary} />
            )}
            <Text style={styles.autoDetectText}>
              {autoDetecting 
                ? 'Détection en cours...'
                : isLocationLoading
                ? 'Activation de la localisation...'
                : nearestStore 
                ? `Proche: ${nearestStore.name}`
                : 'Détection automatique'
              }
            </Text>
          </TouchableOpacity>
        )}

        {/* Search bar */}
        <View style={styles.searchSection}>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color={Colors.gray} />
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher un magasin..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor={Colors.gray}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color={Colors.gray} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Filter buttons */}
        <View style={styles.filtersSection}>
          <FlatList
            data={[
              { key: 'all', label: 'Tous', icon: 'grid' },
              { key: 'favorites', label: 'Favoris', icon: 'heart' },
              { key: 'recent', label: 'Récents', icon: 'time' },
              { key: 'nearby', label: 'Proches', icon: 'location' },
            ]}
            renderItem={({ item }) => 
              renderFilterButton(item.key as FilterType, item.label, item.icon)
            }
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtersList}
          />
        </View>

        {/* Stores list */}
        <FlatList
          data={filteredStores}
          renderItem={renderStoreItem}
          keyExtractor={(item) => item.id}
          style={styles.storesList}
          contentContainerStyle={styles.storesListContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="business" size={48} color={Colors.gray} />
              <Text style={styles.emptyText}>
                {searchQuery 
                  ? 'Aucun magasin trouvé'
                  : 'Aucun magasin disponible'
                }
              </Text>
              {searchQuery && (
                <Text style={styles.emptySubtext}>
                  Essayez de modifier votre recherche
                </Text>
              )}
            </View>
          }
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  closeButton: {
    padding: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text,
  },
  placeholder: {
    width: 40,
  },
  autoDetectSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.primary + '10',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 8,
  },
  autoDetectText: {
    marginLeft: 8,
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '500',
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: Colors.text,
  },
  filtersSection: {
    paddingVertical: 8,
  },
  filtersList: {
    paddingHorizontal: 16,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  activeFilterButton: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterButtonText: {
    marginLeft: 4,
    fontSize: 12,
    color: Colors.gray,
    fontWeight: '500',
  },
  activeFilterButtonText: {
    color: Colors.white,
  },
  storesList: {
    flex: 1,
  },
  storesListContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  storeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  currentStoreItem: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '10',
  },
  storeInfo: {
    flex: 1,
  },
  storeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
  },
  currentStoreBadge: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  currentStoreText: {
    fontSize: 10,
    color: Colors.white,
    fontWeight: '500',
  },
  storeAddress: {
    fontSize: 14,
    color: Colors.gray,
    marginBottom: 4,
  },
  storeMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  distanceText: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '500',
    marginRight: 12,
  },
  recentText: {
    fontSize: 12,
    color: Colors.gray,
    fontStyle: 'italic',
  },
  favoriteButton: {
    padding: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: Colors.gray,
    marginTop: 12,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: Colors.gray,
    marginTop: 4,
    textAlign: 'center',
  },
});