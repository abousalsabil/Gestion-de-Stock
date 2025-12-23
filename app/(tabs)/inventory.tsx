import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, TouchableOpacity } from 'react-native';
import { Ionicons, MaterialIcons, Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import InventoryInterface from '../../components/inventory/InventoryInterface';
import InventoryService, {
  Product,
  Variant,
  StockMovement,
  Alert as InventoryAlert,
} from '../../services/inventory/InventoryService';
import { useAuth } from '../../hooks/useAuth';
import { useStore } from '../../hooks/useStore';

type InventoryTab = 'products' | 'movements' | 'alerts' | 'analytics';

export default function InventoryScreen() {
  const [activeTab, setActiveTab] = useState<InventoryTab>('products');
  const [selectedItem, setSelectedItem] = useState<Variant | Product | null>(null);
  const [showValidationQueue, setShowValidationQueue] = useState(false);
  const { user } = useAuth();
  const { currentStore } = useStore();

  const handleItemPress = (item: Variant | Product) => {
    setSelectedItem(item);
    
    if ('sku' in item) {
      // C'est une variante
      showVariantDetails(item);
    } else {
      // C'est un produit
      showProductDetails(item);
    }
  };

  const handleMovementPress = (movement: StockMovement) => {
    const buttons = [];
    
    if (movement.status === 'pending' && user) {
      buttons.push({
        text: 'Valider',
        onPress: () => validateMovement(movement.id, true)
      });
      buttons.push({
        text: 'Rejeter',
        onPress: () => validateMovement(movement.id, false)
      });
    }
    
    buttons.push({ text: 'Fermer', style: 'cancel' as const });
    
    Alert.alert(
      'Détails du mouvement',
      `Type: ${movement.type}\nQuantité: ${movement.quantity}\nStatut: ${movement.status}\nDate: ${new Date(movement.created_at).toLocaleString('fr-FR')}`,
      buttons
    );
  };

  const handleAlertPress = (alert: InventoryAlert) => {
    Alert.alert(
      'Détails de l\'alerte',
      `${alert.title}\n\n${alert.message}\n\nSévérité: ${alert.severity}\nDate: ${new Date(alert.created_at).toLocaleString('fr-FR')}`,
      [
        { text: 'Voir produit', onPress: () => showAlertProduct(alert) },
        { text: 'Résoudre', onPress: () => resolveAlert(alert.id) },
        { text: 'Fermer', style: 'cancel' as const }
      ]
    );
  };

  const showVariantDetails = (variant: Variant) => {
    Alert.alert(
      'Détails de la variante',
      `Nom: ${variant.name}\nSKU: ${variant.sku}\nPrix d'achat: ${variant.price_buy.toFixed(2)}€\nPrix de vente: ${variant.price_sell.toFixed(2)}€\nStock minimum: ${variant.min_stock}\nStock maximum: ${variant.max_stock}`,
      [
        { text: 'Modifier', onPress: () => editVariant(variant) },
        { text: 'Voir historique', onPress: () => showVariantHistory(variant) },
        { text: 'Fermer', style: 'cancel' as const }
      ]
    );
  };

  const showProductDetails = (product: Product) => {
    Alert.alert(
      'Détails du produit',
      `Nom: ${product.name}\nDescription: ${product.description || 'Aucune'}\nCode-barres: ${product.barcode || 'Non défini'}\nStatut: ${product.status}`,
      [
        { text: 'Modifier', onPress: () => editProduct(product) },
        { text: 'Voir variantes', onPress: () => showProductVariants(product) },
        { text: 'Fermer', style: 'cancel' as const }
      ]
    );
  };

  const validateMovement = async (movementId: string, approved: boolean) => {
    if (!user) return;

    try {
      await InventoryService.validateMovement(movementId, user.id, approved);
      Alert.alert(
        'Validation',
        approved ? 'Mouvement approuvé avec succès' : 'Mouvement rejeté',
        [{ text: 'OK', style: 'default' as const }]
      );
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de valider le mouvement');
    }
  };

  const resolveAlert = async (alertId: string) => {
    if (!user) return;

    try {
      await InventoryService.resolveAlert(alertId, user.id);
      Alert.alert('Succès', 'Alerte résolue avec succès');
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de résoudre l\'alerte');
    }
  };

  const showAlertProduct = (alert: InventoryAlert) => {
    if (alert.variant_id) {
      Alert.alert('Navigation', 'Redirection vers les détails du produit');
    }
  };

  const editVariant = (variant: Variant) => {
    Alert.alert('Modification', 'Fonctionnalité de modification à implémenter');
  };

  const editProduct = (product: Product) => {
    Alert.alert('Modification', 'Fonctionnalité de modification à implémenter');
  };

  const showVariantHistory = (variant: Variant) => {
    Alert.alert('Historique', 'Fonctionnalité d\'historique à implémenter');
  };

  const showProductVariants = (product: Product) => {
    Alert.alert('Variantes', 'Liste des variantes du produit');
  };

  const renderTabBar = () => (
    <View style={styles.tabBar}>
      <TouchableOpacity
        style={[styles.tabItem, activeTab === 'products' && styles.activeTabItem]}
        onPress={() => setActiveTab('products')}
      >
        <Ionicons
          name="cube-outline"
          size={24}
          color={activeTab === 'products' ? '#007AFF' : '#666'}
        />
        <Text style={[styles.tabLabel, activeTab === 'products' && styles.activeTabLabel]}>
          Produits
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tabItem, activeTab === 'movements' && styles.activeTabItem]}
        onPress={() => setActiveTab('movements')}
      >
        <Ionicons
          name="swap-horizontal"
          size={24}
          color={activeTab === 'movements' ? '#007AFF' : '#666'}
        />
        <Text style={[styles.tabLabel, activeTab === 'movements' && styles.activeTabLabel]}>
          Mouvements
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tabItem, activeTab === 'alerts' && styles.activeTabItem]}
        onPress={() => setActiveTab('alerts')}
      >
        <Ionicons
          name="notifications-outline"
          size={24}
          color={activeTab === 'alerts' ? '#007AFF' : '#666'}
        />
        <Text style={[styles.tabLabel, activeTab === 'alerts' && styles.activeTabLabel]}>
          Alertes
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tabItem, activeTab === 'analytics' && styles.activeTabItem]}
        onPress={() => setActiveTab('analytics')}
      >
        <Ionicons
          name="analytics"
          size={24}
          color={activeTab === 'analytics' ? '#007AFF' : '#666'}
        />
        <Text style={[styles.tabLabel, activeTab === 'analytics' && styles.activeTabLabel]}>
          Analytics
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderAnalytics = () => (
    <View style={styles.analyticsContainer}>
      <Text style={styles.analyticsTitle}>Analytics d'inventaire</Text>
      
      <TouchableOpacity style={styles.analyticsCard}>
        <Text style={styles.analyticsCardTitle}>Performance du stock</Text>
        <Text style={styles.analyticsCardText}>
          Taux de rotation, articles à faible rotation, valeurs de stock
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.analyticsCard}>
        <Text style={styles.analyticsCardTitle}>Prévisions de demande</Text>
        <Text style={styles.analyticsCardText}>
          Algorithmes ML pour prédire les besoins futurs
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.analyticsCard}>
        <Text style={styles.analyticsCardTitle}>Optimisation des coûts</Text>
        <Text style={styles.analyticsCardText}>
          Analyse des coûts, marges et rentabilité par produit
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.analyticsButton}>
        <Text style={styles.analyticsButtonText}>Rapport détaillé</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      {activeTab === 'analytics' ? (
        renderAnalytics()
      ) : (
        <InventoryInterface
          onItemPress={handleItemPress}
          onMovementPress={handleMovementPress}
          onAlertPress={handleAlertPress}
          enableRealTime={true}
          showAnalytics={false}
        />
      )}
      
      {renderTabBar()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingBottom: 20,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  activeTabItem: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
  },
  tabLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  activeTabLabel: {
    color: '#007AFF',
    fontWeight: '600',
  },
  analyticsContainer: {
    flex: 1,
    padding: 20,
  },
  analyticsTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 24,
    textAlign: 'center',
  },
  analyticsCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  analyticsCardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  analyticsCardText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  analyticsButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  analyticsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
