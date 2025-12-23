import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Store } from '../../types/extended';
import { useStore } from '../../hooks/useStore';
import { Colors } from '../../constants/Colors';
import { StoreSelector } from './StoreSelector';

interface StoreIndicatorProps {
  onStoreChange?: (store: Store) => void;
  showLocationInfo?: boolean;
  compact?: boolean;
}

export function StoreIndicator({
  onStoreChange,
  showLocationInfo = false,
  compact = false,
}: StoreIndicatorProps) {
  const {
    currentStore,
    isLocationEnabled,
    nearestStore,
    isLocationLoading,
    selectStore,
    hasPermission,
  } = useStore();

  const [showStoreSelector, setShowStoreSelector] = useState(false);
  const [locationInfo, setLocationInfo] = useState<{
    distance?: number;
    accuracy?: string;
  }>({});

  const handleStoreSelect = async (store: Store) => {
    const success = await selectStore(store.id);
    if (success) {
      onStoreChange?.(store);
    } else {
      Alert.alert(
        'Erreur',
        'Impossible de changer de magasin. Vérifiez vos permissions.'
      );
    }
  };

  const getStoreDistance = () => {
    if (!nearestStore?.distance) return null;
    
    const distance = nearestStore.distance;
    if (distance < 1000) {
      return `${Math.round(distance)}m`;
    } else {
      return `${(distance / 1000).toFixed(1)}km`;
    }
  };

  const getLocationStatus = () => {
    if (isLocationLoading) return 'localisation...';
    if (!isLocationEnabled) return 'localisation désactivée';
    if (nearestStore && getStoreDistance()) {
      return `${getStoreDistance()} • ${nearestStore.name}`;
    }
    return 'Position inconnue';
  };

  if (!currentStore) {
    return (
      <TouchableOpacity
        style={[styles.container, styles.noStoreContainer]}
        onPress={() => setShowStoreSelector(true)}
      >
        <Ionicons name="business-outline" size={20} color={Colors.light.gray} />
        <Text style={styles.noStoreText}>Sélectionner un magasin</Text>
        <Ionicons name="chevron-down" size={16} color={Colors.light.gray} />
      </TouchableOpacity>
    );
  }

  if (compact) {
    return (
      <>
        <TouchableOpacity
          style={styles.compactContainer}
          onPress={() => setShowStoreSelector(true)}
        >
          <View style={styles.compactContent}>
            <Ionicons name="business" size={16} color={Colors.light.primary} />
            <Text style={styles.compactText} numberOfLines={1}>
              {currentStore.name}
            </Text>
            {isLocationEnabled && nearestStore && getStoreDistance() && (
              <Text style={styles.compactDistance}>
                {getStoreDistance()}
              </Text>
            )}
          </View>
          <Ionicons name="chevron-down" size={14} color={Colors.light.gray} />
        </TouchableOpacity>

        <StoreSelector
          visible={showStoreSelector}
          onClose={() => setShowStoreSelector(false)}
          onStoreSelect={handleStoreSelect}
          title="Changer de magasin"
        />
      </>
    );
  }

  return (
    <>
      <TouchableOpacity
        style={styles.container}
        onPress={() => setShowStoreSelector(true)}
      >
        <View style={styles.content}>
          <View style={styles.storeInfo}>
            <Ionicons name="business" size={20} color={Colors.light.primary} />
            <View style={styles.storeDetails}>
              <Text style={styles.storeName} numberOfLines={1}>
                {currentStore.name}
              </Text>
              
              {showLocationInfo && isLocationEnabled && (
                <View style={styles.locationInfo}>
                  <Ionicons name="location" size={12} color={Colors.light.gray} />
                  <Text style={styles.locationText}>
                    {getLocationStatus()}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.actions}>
            {hasPermission('can_manage_users') && (
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => {
                  // TODO: Ouvrir les paramètres du magasin
                  console.log('Paramètres magasin');
                }}
              >
                <Ionicons name="settings-outline" size={16} color={Colors.light.gray} />
              </TouchableOpacity>
            )}
            
            <Ionicons name="chevron-down" size={16} color={Colors.light.gray} />
          </View>
        </View>

        {currentStore.address && (
          <Text style={styles.storeAddress} numberOfLines={1}>
            {currentStore.address}
            {currentStore.city && `, ${currentStore.city}`}
          </Text>
        )}
      </TouchableOpacity>

      <StoreSelector
        visible={showStoreSelector}
        onClose={() => setShowStoreSelector(false)}
        onStoreSelect={handleStoreSelect}
        title="Changer de magasin"
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.light.surface,
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 16,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  noStoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noStoreText: {
    marginLeft: 8,
    color: Colors.light.gray,
    fontSize: 14,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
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
    marginBottom: 2,
  },
  storeAddress: {
    fontSize: 12,
    color: Colors.light.gray,
    marginTop: 4,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: 12,
    color: Colors.light.gray,
    marginLeft: 4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    padding: 4,
    marginRight: 8,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  compactContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.light.text,
    marginLeft: 6,
    marginRight: 4,
    maxWidth: 100,
  },
  compactDistance: {
    fontSize: 10,
    color: Colors.light.gray,
    backgroundColor: Colors.light.border,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
});