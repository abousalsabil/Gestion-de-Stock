import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, TouchableOpacity } from 'react-native';
import { Ionicons, MaterialIcons, Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import ScannerInterface from '../../components/scanner/ScannerInterface';
import ScanHistory from '../../components/scanner/ScanHistory';
import ScannerService, { ScanResult } from '../../services/scanner/ScannerService';
import InventoryService from '../../services/inventory/InventoryService';
import { useAuth } from '../../hooks/useAuth';
import { useStore } from '../../hooks/useStore';

type ScannerTab = 'scan' | 'history' | 'analytics';

export default function ScannerScreen() {
  const [activeTab, setActiveTab] = useState<ScannerTab>('scan');
  const [lastScan, setLastScan] = useState<ScanResult | null>(null);
  const { user } = useAuth();
  const { currentStore } = useStore();

  const handleScanResult = async (result: ScanResult) => {
    setLastScan(result);
    
    // Si c'est un scan de produit, afficher les détails
    if (result.product_id) {
      try {
        const variants = await InventoryService.getVariants({
          product_id: result.product_id,
        });
        
        if (variants.length > 0) {
          Alert.alert(
            'Produit détecté',
            `${variants[0].name}\nCode: ${result.code}\nConfiance: ${Math.round((result.confidence || 0) * 100)}%`,
            [
              { text: 'Voir détails', onPress: () => showProductDetails(variants[0]) },
              { text: 'Nouveau scan', style: 'default' }
            ]
          );
        }
      } catch (error) {
        console.error('Erreur lors de la récupération du produit:', error);
      }
    } else {
      // Scan manuel ou non reconnu
      Alert.alert(
        'Code détecté',
        `Code: ${result.code}\nFormat: ${result.format}\nType: ${result.type}`,
        [
          { text: 'Rechercher produit', onPress: () => searchProduct(result.code) },
          { text: 'Ajouter manuellement', onPress: () => addManualProduct(result) },
          { text: 'Fermer', style: 'cancel' }
        ]
      );
    }
  };

  const handleScanError = (error: string) => {
    Alert.alert('Erreur de scan', error);
  };

  const showProductDetails = (variant: any) => {
    // Navigation vers les détails du produit
    console.log('Navigation vers les détails du produit:', variant);
  };

  const searchProduct = async (code: string) => {
    try {
      const variants = await InventoryService.getVariants({
        search: code,
      });

      if (variants.length > 0) {
        Alert.alert(
          'Produit trouvé',
          `${variants.length} produit(s) trouvé(s)`,
          [
            { text: 'Voir liste', onPress: () => console.log('Voir liste produits') },
            { text: 'Fermer', style: 'cancel' }
          ]
        );
      } else {
        Alert.alert(
          'Aucun produit trouvé',
          'Aucun produit ne correspond à ce code',
          [
            { text: 'Créer nouveau produit', onPress: () => createNewProduct(code) },
            { text: 'Fermer', style: 'cancel' }
          ]
        );
      }
    } catch (error) {
      console.error('Erreur lors de la recherche:', error);
      Alert.alert('Erreur', 'Impossible de rechercher le produit');
    }
  };

  const addManualProduct = (scanResult: ScanResult) => {
    Alert.alert(
      'Ajouter manuellement',
      'Fonctionnalité à implémenter: création de produit manuel',
      [{ text: 'OK', style: 'default' }]
    );
  };

  const createNewProduct = (code: string) => {
    Alert.alert(
      'Nouveau produit',
      'Fonctionnalité à implémenter: création de nouveau produit',
      [{ text: 'OK', style: 'default' }]
    );
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'scan':
        return (
          <ScannerInterface
            onScanResult={handleScanResult}
            onError={handleScanError}
            enableAI={true}
            showHistory={true}
          />
        );
      case 'history':
        return (
          <ScanHistory
            onScanPress={(scan) => {
              Alert.alert('Détails du scan', `Code: ${scan.code}\nFormat: ${scan.format}`);
            }}
            onStatisticsPress={() => setActiveTab('analytics')}
            enableExport={true}
          />
        );
      case 'analytics':
        return (
          <View style={styles.analyticsContainer}>
            <Text style={styles.analyticsTitle}>Analytics des scans</Text>
            <Text style={styles.analyticsText}>
              Statistiques détaillées des scans, performance du scanner IA, 
              tendances d'utilisation et métriques avancées.
            </Text>
            <TouchableOpacity
              style={styles.analyticsButton}
              onPress={() => Alert.alert('Analytics', 'Fonctionnalité à implémenter')}
            >
              <Text style={styles.analyticsButtonText}>Voir statistiques détaillées</Text>
            </TouchableOpacity>
          </View>
        );
      default:
        return null;
    }
  };

  const renderTabBar = () => (
    <View style={styles.tabBar}>
      <TouchableOpacity
        style={[styles.tabItem, activeTab === 'scan' && styles.activeTabItem]}
        onPress={() => setActiveTab('scan')}
      >
        <Ionicons
          name="scan"
          size={24}
          color={activeTab === 'scan' ? '#007AFF' : '#666'}
        />
        <Text style={[styles.tabLabel, activeTab === 'scan' && styles.activeTabLabel]}>
          Scanner
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tabItem, activeTab === 'history' && styles.activeTabItem]}
        onPress={() => setActiveTab('history')}
      >
        <Ionicons
          name="time-outline"
          size={24}
          color={activeTab === 'history' ? '#007AFF' : '#666'}
        />
        <Text style={[styles.tabLabel, activeTab === 'history' && styles.activeTabLabel]}>
          Historique
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tabItem, activeTab === 'analytics' && styles.activeTabItem]}
        onPress={() => setActiveTab('analytics')}
      >
        <Ionicons
          name="stats-chart"
          size={24}
          color={activeTab === 'analytics' ? '#007AFF' : '#666'}
        />
        <Text style={[styles.tabLabel, activeTab === 'analytics' && styles.activeTabLabel]}>
          Analytics
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      {renderTabContent()}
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
    paddingBottom: 20, // Pour l'indicateur de home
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  analyticsTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  analyticsText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  analyticsButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  analyticsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});