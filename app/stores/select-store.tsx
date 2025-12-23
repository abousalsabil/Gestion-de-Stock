import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Store } from '../../types/extended';
import { useStore } from '../../hooks/useStore';
import { StoreSelector } from '../../components/stores/StoreSelector';
import { Colors } from '../../constants/Colors';

export default function SelectStoreScreen() {
  const router = useRouter();
  const {
    currentStore,
    availableStores,
    isLoading,
    isLocationEnabled,
    isLocationLoading,
    nearestStore,
    favoriteStores,
    storeHistory,
    enableLocation,
    detectNearestStore,
    selectStore,
    toggleFavoriteStore,
    syncStoreData,
  } = useStore();

  const [showStoreSelector, setShowStoreSelector] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const handleStoreSelect = async (store: Store) => {
    const success = await selectStore(store.id);
    if (success) {
      Alert.alert(
        'Magasin sélectionné',
        `Vous travaillez maintenant avec le magasin ${store.name}`,
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ]
      );
    } else {
      Alert.alert(
        'Erreur',
        'Impossible de changer de magasin. Vérifiez vos permissions.'
      );
    }
  };

  const handleEnableLocation = async () => {
    const granted = await enableLocation();
    if (granted) {
      Alert.alert(
        'Localisation activée',
        'La géolocalisation a été activée avec succès.'
      );
    } else {
      Alert.alert(
        'Localisation refusée',
        'Veuillez activer la géolocalisation dans les paramètres de votre appareil.'
      );
    }
  };

  const handleDetectNearest = async () => {
    if (!isLocationEnabled) {
      Alert.alert(
        'Localisation requise',
        'Veuillez d\'abord activer la géolocalisation pour détecter automatiquement le magasin le plus proche.',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Activer', onPress: handleEnableLocation },
        ]
      );
      return;
    }

    const detectedStore = await detectNearestStore();
    if (detectedStore) {
      Alert.alert(
        'Magasin détecté',
        `Le magasin le plus proche est : ${detectedStore.name}`,
        [
          {
            text: 'Sélectionner',
            onPress: () => handleStoreSelect(detectedStore),
          },
          { text: 'Annuler', style: 'cancel' },
        ]
      );
    } else {
      Alert.alert(
        'Aucun magasin détecté',
        'Aucun magasin n\'a pu être détecté automatiquement.'
      );
    }
  };

  const handleSyncData = async () => {
    setSyncing(true);
    try {
      const success = await syncStoreData();
      if (success) {
        Alert.alert('Succès', 'Les données ont été synchronisées avec succès.');
      } else {
        Alert.alert('Erreur', 'Échec de la synchronisation. Réessayez plus tard.');
      }
    } catch (error) {
      Alert.alert('Erreur', 'Une erreur est survenue lors de la synchronisation.');
    } finally {
      setSyncing(false);
    }
  };

  const renderStoreCard = (store: Store, isCompact: boolean = false) => {
    const isCurrentStore = currentStore?.id === store.id;
    const isFavorite = favoriteStores.some(fav => fav.id === store.id);
    const isRecent = storeHistory.some(hist => hist.id === store.id);

    return (
      <TouchableOpacity
        key={store.id}
        style={[
          styles.storeCard,
          isCurrentStore && styles.currentStoreCard,
        ]}
        onPress={() => handleStoreSelect(store)}
      >
        <View style={styles.storeCardHeader}>
          <View style={styles.storeInfo}>
            <Ionicons name="business" size={24} color={Colors.light.primary} />
            <View style={styles.storeDetails}>
              <Text style={styles.storeName}>{store.name}</Text>
              {store.address && (
                <Text style={styles.storeAddress} numberOfLines={2}>
                  {store.address}
                  {store.city && `, ${store.city}`}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.storeActions}>
            {isCurrentStore && (
              <View style={styles.currentStoreBadge}>
                <Text style={styles.currentStoreText}>Actuel</Text>
              </View>
            )}
            
            <TouchableOpacity
              style={styles.favoriteButton}
              onPress={() => toggleFavoriteStore(store.id)}
            >
              <Ionicons
                name={isFavorite ? 'heart' : 'heart-outline'}
                size={20}
                color={isFavorite ? Colors.light.error : Colors.light.gray}
              />
            </TouchableOpacity>
          </View>
        </View>

        {(isFavorite || isRecent) && (
          <View style={styles.storeMeta}>
            {isFavorite && (
              <View style={styles.metaItem}>
                <Ionicons name="heart" size={12} color={Colors.light.error} />
                <Text style={styles.metaText}>Favori</Text>
              </View>
            )}
            {isRecent && (
              <View style={styles.metaItem}>
                <Ionicons name="time" size={12} color={Colors.light.primary} />
                <Text style={styles.metaText}>Récemment utilisé</Text>
              </View>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
        <Text style={styles.loadingText}>Chargement des magasins...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={Colors.light.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Sélectionner un magasin</Text>
        <TouchableOpacity style={styles.syncButton} onPress={handleSyncData} disabled={syncing}>
          {syncing ? (
            <ActivityIndicator size="small" color={Colors.light.primary} />
          ) : (
            <Ionicons name="sync" size={20} color={Colors.light.primary} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Auto-detection section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Détection automatique</Text>
          <TouchableOpacity
            style={styles.autoDetectCard}
            onPress={handleDetectNearest}
            disabled={isLocationLoading}
          >
            <View style={styles.autoDetectContent}>
              <Ionicons 
                name="location" 
                size={24} 
                color={isLocationEnabled ? Colors.light.primary : Colors.light.gray} 
              />
              <View style={styles.autoDetectText}>
                <Text style={styles.autoDetectTitle}>
                  {isLocationEnabled ? 'Détecter le magasin le plus proche' : 'Activer la géolocalisation'}
                </Text>
                <Text style={styles.autoDetectSubtitle}>
                  {isLocationEnabled 
                    ? 'Utilise votre position pour trouver automatiquement le bon magasin'
                    : 'Activez la géolocalisation pour une sélection automatique'
                  }
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.light.gray} />
            </View>
          </TouchableOpacity>
          
          {isLocationEnabled && nearestStore && (
            <View style={styles.nearestStoreInfo}>
              <Text style={styles.nearestStoreText}>
                Proche : {nearestStore.name}
                {nearestStore.distance && (
                  <Text> ({(nearestStore.distance / 1000).toFixed(1)}km)</Text>
                )}
              </Text>
            </View>
          )}
        </View>

        {/* Current store */}
        {currentStore && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Magasin actuel</Text>
            {renderStoreCard(currentStore)}
          </View>
        )}

        {/* Available stores */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Tous les magasins</Text>
            <TouchableOpacity
              style={styles.manageButton}
              onPress={() => setShowStoreSelector(true)}
            >
              <Text style={styles.manageButtonText}>Gérer</Text>
            </TouchableOpacity>
          </View>
          
          {availableStores.map(store => renderStoreCard(store, true))}
        </View>

        {/* Favorites */}
        {favoriteStores.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Magasins favoris</Text>
            {favoriteStores.map(store => renderStoreCard(store, true))}
          </View>
        )}

        {/* Recent stores */}
        {storeHistory.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Récemment utilisés</Text>
            {storeHistory.slice(0, 5).map(store => renderStoreCard(store, true))}
          </View>
        )}
      </ScrollView>

      <StoreSelector
        visible={showStoreSelector}
        onClose={() => setShowStoreSelector(false)}
        onStoreSelect={handleStoreSelect}
        title="Sélectionner un magasin"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: Colors.light.gray,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
    backgroundColor: Colors.light.surface,
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.light.text,
    flex: 1,
    textAlign: 'center',
  },
  syncButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.light.text,
    marginBottom: 12,
  },
  manageButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: Colors.light.primary + '20',
    borderRadius: 16,
  },
  manageButtonText: {
    fontSize: 12,
    color: Colors.light.primary,
    fontWeight: '500',
  },
  autoDetectCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  autoDetectContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  autoDetectText: {
    flex: 1,
    marginLeft: 12,
  },
  autoDetectTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: Colors.light.text,
    marginBottom: 2,
  },
  autoDetectSubtitle: {
    fontSize: 12,
    color: Colors.light.gray,
  },
  nearestStoreInfo: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: Colors.light.primary + '10',
    borderRadius: 8,
  },
  nearestStoreText: {
    fontSize: 12,
    color: Colors.light.primary,
    fontWeight: '500',
  },
  storeCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  currentStoreCard: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.primary + '10',
  },
  storeCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  storeInfo: {
    flexDirection: 'row',
    flex: 1,
  },
  storeDetails: {
    marginLeft: 12,
    flex: 1,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.light.text,
    marginBottom: 4,
  },
  storeAddress: {
    fontSize: 14,
    color: Colors.light.gray,
    lineHeight: 18,
  },
  storeActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currentStoreBadge: {
    backgroundColor: Colors.light.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 8,
  },
  currentStoreText: {
    fontSize: 10,
    color: Colors.light.white,
    fontWeight: '500',
  },
  favoriteButton: {
    padding: 4,
  },
  storeMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  metaText: {
    fontSize: 12,
    color: Colors.light.gray,
    marginLeft: 4,
  },
});