import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { backgroundSyncService } from '../../services/sync/BackgroundSyncService';
import { SyncStatus } from '../../services/sync/BackgroundSyncService';

interface SyncStatusIndicatorProps {
  onPress?: () => void;
  showDetails?: boolean;
  size?: 'small' | 'medium' | 'large';
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
}

export function SyncStatusIndicator({
  onPress,
  showDetails = false,
  size = 'medium',
  position = 'top-right',
}: SyncStatusIndicatorProps) {
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [fadeAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    loadSyncStatus();
    
    // Animation d'apparition
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, []);

  const loadSyncStatus = () => {
    const status = backgroundSyncService.getSyncStatus();
    setSyncStatus(status);
  };

  const getStatusIcon = () => {
    if (!syncStatus) return 'sync';
    
    if (syncStatus.isSyncing) return 'sync';
    if (syncStatus.errors.length > 0) return 'sync-alert';
    if (syncStatus.pendingOperations > 0) return 'sync-circle';
    return 'checkmark-circle';
  };

  const getStatusColor = () => {
    if (!syncStatus) return Colors.light.gray;
    
    if (syncStatus.isSyncing) return Colors.light.primary;
    if (syncStatus.errors.length > 0) return Colors.light.error;
    if (syncStatus.pendingOperations > 0) return Colors.light.warning;
    return Colors.light.success;
  };

  const getStatusText = () => {
    if (!syncStatus) return 'Chargement...';
    
    if (syncStatus.isSyncing) {
      const progress = Math.round(syncStatus.syncProgress);
      return `Synchronisation ${progress}%`;
    }
    
    if (syncStatus.errors.length > 0) {
      return `${syncStatus.errors.length} erreur${syncStatus.errors.length > 1 ? 's' : ''}`;
    }
    
    if (syncStatus.pendingOperations > 0) {
      return `${syncStatus.pendingOperations} opération${syncStatus.pendingOperations > 1 ? 's' : ''} en attente`;
    }
    
    return 'Synchronisé';
  };

  const getPositionStyle = () => {
    switch (position) {
      case 'top-left':
        return styles.topLeft;
      case 'top-right':
        return styles.topRight;
      case 'bottom-left':
        return styles.bottomLeft;
      case 'bottom-right':
        return styles.bottomRight;
      default:
        return styles.topRight;
    }
  };

  const getSizeStyle = () => {
    switch (size) {
      case 'small':
        return {
          padding: 8,
          iconSize: 16,
          textSize: 10,
        };
      case 'large':
        return {
          padding: 16,
          iconSize: 24,
          textSize: 14,
        };
      default:
        return {
          padding: 12,
          iconSize: 20,
          textSize: 12,
        };
    }
  };

  const sizeStyle = getSizeStyle();
  const isLarge = size === 'large';

  return (
    <Animated.View 
      style={[
        styles.container,
        getPositionStyle(),
        { opacity: fadeAnim },
      ]}
    >
      <TouchableOpacity
        style={[
          styles.indicator,
          {
            padding: sizeStyle.padding,
            backgroundColor: getStatusColor() + '20',
            borderColor: getStatusColor(),
          },
        ]}
        onPress={() => {
          if (onPress) {
            onPress();
          } else {
            loadSyncStatus();
          }
        }}
        activeOpacity={0.7}
      >
        <View style={styles.content}>
          <Ionicons
            name={getStatusIcon() as any}
            size={sizeStyle.iconSize}
            color={getStatusColor()}
            style={[
              styles.icon,
              syncStatus?.isSyncing && styles.spinning,
            ]}
          />
          
          {isLarge && (
            <View style={styles.textContainer}>
              <Text style={[styles.statusText, { fontSize: sizeStyle.textSize }]}>
                {getStatusText()}
              </Text>
              
              {syncStatus && syncStatus.lastSyncTime > 0 && (
                <Text style={[styles.lastSyncText, { fontSize: sizeStyle.textSize - 2 }]}>
                  Dernière sync: {new Date(syncStatus.lastSyncTime).toLocaleTimeString()}
                </Text>
              )}
            </View>
          )}
        </View>

        {showDetails && syncStatus && (
          <View style={styles.detailsContainer}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Opérations en attente:</Text>
              <Text style={styles.detailValue}>{syncStatus.pendingOperations}</Text>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Conflits détectés:</Text>
              <Text style={styles.detailValue}>{syncStatus.conflictsDetected}</Text>
            </View>
            
            {syncStatus.errors.length > 0 && (
              <View style={styles.errorsContainer}>
                <Text style={styles.errorsTitle}>Erreurs:</Text>
                {syncStatus.errors.slice(0, 3).map((error, index) => (
                  <Text key={index} style={styles.errorText}>
                    • {error}
                  </Text>
                ))}
                {syncStatus.errors.length > 3 && (
                  <Text style={styles.errorText}>
                    ... et {syncStatus.errors.length - 3} autre{syncStatus.errors.length > 4 ? 's' : ''}
                  </Text>
                )}
              </View>
            )}
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Statut:</Text>
              <Text style={[
                styles.detailValue,
                { color: syncStatus.isOnline ? Colors.light.success : Colors.light.error }
              ]}>
                {syncStatus.isOnline ? 'En ligne' : 'Hors ligne'}
              </Text>
            </View>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 1000,
  },
  topRight: {
    top: 50,
    right: 16,
  },
  topLeft: {
    top: 50,
    left: 16,
  },
  bottomRight: {
    bottom: 50,
    right: 16,
  },
  bottomLeft: {
    bottom: 50,
    left: 16,
  },
  indicator: {
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 4,
  },
  spinning: {
    // Animation de rotation sera gérée par Animated
  },
  textContainer: {
    marginLeft: 8,
  },
  statusText: {
    fontWeight: '600',
    color: Colors.light.text,
    marginBottom: 2,
  },
  lastSyncText: {
    color: Colors.light.gray,
  },
  detailsContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
    minWidth: 200,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  detailLabel: {
    fontSize: 12,
    color: Colors.light.gray,
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.light.text,
  },
  errorsContainer: {
    marginTop: 8,
    marginBottom: 8,
  },
  errorsTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.light.error,
    marginBottom: 4,
  },
  errorText: {
    fontSize: 11,
    color: Colors.light.error,
    marginBottom: 2,
  },
});

// Animation pour l'icône de synchronisation
export const createSyncAnimation = () => {
  const rotation = new Animated.Value(0);
  return {
    rotation,
    startSpin: () => {
      Animated.loop(
        Animated.timing(rotation, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        })
      ).start();
    },
    stopSpin: () => {
      rotation.stopAnimation();
    },
  };
};