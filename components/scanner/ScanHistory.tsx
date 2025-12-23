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
  ScrollView,
} from 'react-native';
import { Ionicons, MaterialIcons, Feather, AntDesign } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { format, startOfDay, endOfDay, subDays, isWithinInterval } from 'date-fns';
import { fr } from 'date-fns/locale';

import ScannerService, { ScanResult, ScanStatistics } from '../../services/scanner/ScannerService';

interface ScanHistoryProps {
  onScanPress?: (scan: ScanResult) => void;
  onStatisticsPress?: () => void;
  enableExport?: boolean;
  maxItems?: number;
}

interface FilterState {
  dateFrom: string | null;
  dateTo: string | null;
  formats: string[];
  types: string[];
  searchText: string;
}

const FORMAT_OPTIONS = [
  { value: 'qr', label: 'QR Code', icon: 'qr-code' },
  { value: 'datamatrix', label: 'DataMatrix', icon: 'grid' },
  { value: 'ean13', label: 'EAN-13', icon: 'barcode' },
  { value: 'ean8', label: 'EAN-8', icon: 'barcode-outline' },
  { value: 'code128', label: 'Code 128', icon: 'code-working' },
  { value: 'visual_ai', label: 'Reconnaissance IA', icon: 'eye' },
  { value: 'manual', label: 'Saisie manuelle', icon: 'create' },
];

const TYPE_OPTIONS = [
  { value: 'barcode', label: 'Code-barres', icon: 'barcode' },
  { value: 'qr', label: 'QR Code', icon: 'qr-code' },
  { value: 'datamatrix', label: 'DataMatrix', icon: 'grid' },
  { value: 'visual_ai', label: 'Reconnaissance IA', icon: 'eye' },
  { value: 'manual', label: 'Manuel', icon: 'create' },
];

export const ScanHistory: React.FC<ScanHistoryProps> = ({
  onScanPress,
  onStatisticsPress,
  enableExport = true,
  maxItems = 50,
}) => {
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [filteredScans, setFilteredScans] = useState<ScanResult[]>([]);
  const [statistics, setStatistics] = useState<ScanStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showStats, setShowStats] = useState(false);
  
  const [filters, setFilters] = useState<FilterState>({
    dateFrom: null,
    dateTo: null,
    formats: [],
    types: [],
    searchText: '',
  });

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [sortBy, setSortBy] = useState<'date' | 'format' | 'confidence'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    loadScanHistory();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [scans, filters, sortBy, sortOrder]);

  const loadScanHistory = async () => {
    try {
      setLoading(true);
      
      const history = await ScannerService.getScanHistory();
      const stats = await ScannerService.getScanStatistics();
      
      setScans(history);
      setStatistics(stats);
    } catch (error) {
      console.error('Erreur lors du chargement de l\'historique:', error);
      Alert.alert('Erreur', 'Impossible de charger l\'historique des scans');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadScanHistory();
    setRefreshing(false);
  }, []);

  const applyFilters = () => {
    let filtered = [...scans];

    // Filtre par texte de recherche
    if (filters.searchText) {
      const searchLower = filters.searchText.toLowerCase();
      filtered = filtered.filter(scan => 
        scan.code.toLowerCase().includes(searchLower) ||
        scan.format.toLowerCase().includes(searchLower) ||
        scan.type.toLowerCase().includes(searchLower)
      );
    }

    // Filtre par dates
    if (filters.dateFrom) {
      const fromDate = startOfDay(new Date(filters.dateFrom));
      filtered = filtered.filter(scan => 
        new Date(scan.metadata.timestamp) >= fromDate
      );
    }

    if (filters.dateTo) {
      const toDate = endOfDay(new Date(filters.dateTo));
      filtered = filtered.filter(scan => 
        new Date(scan.metadata.timestamp) <= toDate
      );
    }

    // Filtre par formats
    if (filters.formats.length > 0) {
      filtered = filtered.filter(scan => 
        filters.formats.includes(scan.format)
      );
    }

    // Filtre par types
    if (filters.types.length > 0) {
      filtered = filtered.filter(scan => 
        filters.types.includes(scan.type)
      );
    }

    // Tri
    filtered.sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case 'date':
          comparison = new Date(a.metadata.timestamp).getTime() - new Date(b.metadata.timestamp).getTime();
          break;
        case 'format':
          comparison = a.format.localeCompare(b.format);
          break;
        case 'confidence':
          comparison = (a.confidence || 0) - (b.confidence || 0);
          break;
      }
      
      return sortOrder === 'desc' ? -comparison : comparison;
    });

    // Limiter le nombre d'éléments
    if (maxItems) {
      filtered = filtered.slice(0, maxItems);
    }

    setFilteredScans(filtered);
  };

  const handleExport = async (format: 'csv' | 'json') => {
    try {
      const filePath = await ScannerService.exportScanData(format, {
        date_from: filters.dateFrom || undefined,
        date_to: filters.dateTo || undefined,
        formats: filters.formats.length > 0 ? filters.formats : undefined,
        types: filters.types.length > 0 ? filters.types : undefined,
      });

      Alert.alert(
        'Export réussi',
        `Données exportées avec succès vers:\n${filePath}`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Erreur export:', error);
      Alert.alert('Erreur', 'Impossible d\'exporter les données');
    }
  };

  const clearFilters = () => {
    setFilters({
      dateFrom: null,
      dateTo: null,
      formats: [],
      types: [],
      searchText: '',
    });
  };

  const formatDate = (dateString: string) => {
    return format(new Date(dateString), 'dd/MM/yyyy HH:mm', { locale: fr });
  };

  const getFormatIcon = (format: string): keyof typeof Ionicons.glyphMap => {
    const option = FORMAT_OPTIONS.find(opt => opt.value === format);
    return (option?.icon as keyof typeof Ionicons.glyphMap) || 'document-text';
  };

  const renderScanItem = ({ item }: { item: ScanResult }) => (
    <TouchableOpacity
      style={styles.scanItem}
      onPress={() => onScanPress?.(item)}
    >
      <View style={styles.scanItemHeader}>
        <View style={styles.scanItemLeft}>
          <Ionicons
            name={getFormatIcon(item.format)}
            size={24}
            color="#007AFF"
          />
          <View style={styles.scanItemInfo}>
            <Text style={styles.scanCode}>
              {item.code || 'Scan IA'}
            </Text>
            <Text style={styles.scanFormat}>
              {FORMAT_OPTIONS.find(f => f.value === item.format)?.label || item.format}
            </Text>
          </View>
        </View>
        
        <View style={styles.scanItemRight}>
          {item.confidence && (
            <View style={styles.confidenceBadge}>
              <Text style={styles.confidenceText}>
                {Math.round(item.confidence * 100)}%
              </Text>
            </View>
          )}
          <Text style={styles.scanTime}>
            {formatDate(item.metadata.timestamp)}
          </Text>
        </View>
      </View>

      <View style={styles.scanItemFooter}>
        <View style={styles.scanMetadata}>
          <Ionicons name="location-outline" size={16} color="#666" />
          <Text style={styles.scanLocation}>
            {item.metadata.environment.lighting}
          </Text>
        </View>
        
        <View style={styles.scanActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleDeleteScan(item.id)}
          >
            <Ionicons name="trash-outline" size={16} color="#FF3B30" />
          </TouchableOpacity>
          
          {item.image_uri && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => {/* Ouvrir l'image */}}
            >
              <Ionicons name="image-outline" size={16} color="#007AFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderFiltersModal = () => (
    <Modal
      visible={showFilters}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowFilters(false)}
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Filtres</Text>
          <TouchableOpacity onPress={() => setShowFilters(false)}>
            <Ionicons name="close" size={24} color="#333" />
          </TouchableOpacity>
        </View>

        <View style={styles.modalContent}>
          {/* Recherche */}
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Recherche</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Code, format ou type..."
              value={filters.searchText}
              onChangeText={(text) => setFilters(prev => ({ ...prev, searchText: text }))}
            />
          </View>

          {/* Période */}
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Période</Text>
            <View style={styles.dateInputs}>
              <TextInput
                style={styles.dateInput}
                placeholder="Date début (YYYY-MM-DD)"
                value={filters.dateFrom || ''}
                onChangeText={(text) => setFilters(prev => ({ ...prev, dateFrom: text || null }))}
              />
              <Text style={styles.dateSeparator}>à</Text>
              <TextInput
                style={styles.dateInput}
                placeholder="Date fin (YYYY-MM-DD)"
                value={filters.dateTo || ''}
                onChangeText={(text) => setFilters(prev => ({ ...prev, dateTo: text || null }))}
              />
            </View>
          </View>

          {/* Formats */}
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Formats</Text>
            <View style={styles.chipContainer}>
              {FORMAT_OPTIONS.map((format) => (
                <TouchableOpacity
                  key={format.value}
                  style={[
                    styles.chip,
                    filters.formats.includes(format.value) && styles.chipSelected
                  ]}
                  onPress={() => {
                    setFilters(prev => ({
                      ...prev,
                      formats: prev.formats.includes(format.value)
                        ? prev.formats.filter(f => f !== format.value)
                        : [...prev.formats, format.value]
                    }));
                  }}
                >
                  <Text style={[
                    styles.chipText,
                    filters.formats.includes(format.value) && styles.chipTextSelected
                  ]}>
                    {format.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Types */}
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Types</Text>
            <View style={styles.chipContainer}>
              {TYPE_OPTIONS.map((type) => (
                <TouchableOpacity
                  key={type.value}
                  style={[
                    styles.chip,
                    filters.types.includes(type.value) && styles.chipSelected
                  ]}
                  onPress={() => {
                    setFilters(prev => ({
                      ...prev,
                      types: prev.types.includes(type.value)
                        ? prev.types.filter(t => t !== type.value)
                        : [...prev.types, type.value]
                    }));
                  }}
                >
                  <Text style={[
                    styles.chipText,
                    filters.types.includes(type.value) && styles.chipTextSelected
                  ]}>
                    {type.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.modalFooter}>
          <TouchableOpacity
            style={styles.clearButton}
            onPress={clearFilters}
          >
            <Text style={styles.clearButtonText}>Effacer tout</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.applyButton}
            onPress={() => setShowFilters(false)}
          >
            <Text style={styles.applyButtonText}>Appliquer</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  const renderStatisticsModal = () => (
    <Modal
      visible={showStats}
      animationType="slide"
      onRequestClose={() => setShowStats(false)}
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Statistiques</Text>
          <TouchableOpacity onPress={() => setShowStats(false)}>
            <Ionicons name="close" size={24} color="#333" />
          </TouchableOpacity>
        </View>

        {statistics && (
          <ScrollView style={styles.modalContent}>
            {/* Vue d'ensemble */}
            <View style={styles.statsSection}>
              <Text style={styles.statsTitle}>Vue d'ensemble</Text>
              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <Text style={styles.statNumber}>{statistics.total_scans}</Text>
                  <Text style={styles.statLabel}>Total scans</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statNumber}>
                    {statistics.success_rate.toFixed(1)}%
                  </Text>
                  <Text style={styles.statLabel}>Taux de réussite</Text>
                </View>
              </View>
            </View>

            {/* Distribution des formats */}
            <View style={styles.statsSection}>
              <Text style={styles.statsTitle}>Formats utilisés</Text>
              {Object.entries(statistics.format_distribution).map(([format, count]) => (
                <View key={format} style={styles.formatStat}>
                  <Text style={styles.formatName}>
                    {FORMAT_OPTIONS.find(f => f.value === format)?.label || format}
                  </Text>
                  <View style={styles.formatBar}>
                    <View
                      style={[
                        styles.formatBarFill,
                        { width: `${(count / statistics.total_scans) * 100}%` }
                      ]}
                    />
                  </View>
                  <Text style={styles.formatCount}>{count}</Text>
                </View>
              ))}
            </View>

            {/* Métriques de performance */}
            <View style={styles.statsSection}>
              <Text style={styles.statsTitle}>Performance</Text>
              <View style={styles.performanceStats}>
                <View style={styles.performanceItem}>
                  <Text style={styles.performanceLabel}>Temps moyen</Text>
                  <Text style={styles.performanceValue}>
                    {statistics.performance_metrics.average_scan_time}s
                  </Text>
                </View>
                <View style={styles.performanceItem}>
                  <Text style={styles.performanceLabel}>Précision IA</Text>
                  <Text style={styles.performanceValue}>
                    {statistics.performance_metrics.recognition_accuracy}%
                  </Text>
                </View>
                <View style={styles.performanceItem}>
                  <Text style={styles.performanceLabel}>Impact batterie</Text>
                  <Text style={styles.performanceValue}>
                    {statistics.performance_metrics.battery_impact}%
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>
        )}
      </View>
    </Modal>
  );

  const handleDeleteScan = async (scanId: string) => {
    Alert.alert(
      'Supprimer le scan',
      'Êtes-vous sûr de vouloir supprimer ce scan ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await ScannerService.deleteScan(scanId);
              setScans(prev => prev.filter(scan => scan.id !== scanId));
            } catch (error) {
              Alert.alert('Erreur', 'Impossible de supprimer le scan');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Chargement de l'historique...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* En-tête avec contrôles */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Historique des scans</Text>
          <Text style={styles.subtitle}>
            {filteredScans.length} scan{filteredScans.length > 1 ? 's' : ''}
          </Text>
        </View>

        <View style={styles.headerControls}>
          {onStatisticsPress && (
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => setShowStats(true)}
            >
              <Ionicons name="stats-chart" size={20} color="#007AFF" />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => setShowFilters(true)}
          >
            <Ionicons name="filter" size={20} color="#007AFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => setViewMode(viewMode === 'list' ? 'grid' : 'list')}
          >
            <Ionicons
              name={viewMode === 'list' ? 'grid-outline' : 'list-outline'}
              size={20}
              color="#007AFF"
            />
          </TouchableOpacity>

          {enableExport && (
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => {
                Alert.alert(
                  'Export',
                  'Format d\'export souhaité ?',
                  [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'CSV', onPress: () => handleExport('csv') },
                    { text: 'JSON', onPress: () => handleExport('json') },
                  ]
                );
              }}
            >
              <Ionicons name="download-outline" size={20} color="#007AFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Tri et ordre */}
      <View style={styles.sortContainer}>
        <TouchableOpacity
          style={styles.sortButton}
          onPress={() => {
            const options = ['date', 'format', 'confidence'];
            const currentIndex = options.indexOf(sortBy);
            const nextIndex = (currentIndex + 1) % options.length;
            setSortBy(options[nextIndex] as any);
          }}
        >
          <Text style={styles.sortText}>
            Tri: {sortBy === 'date' ? 'Date' : sortBy === 'format' ? 'Format' : 'Confiance'}
          </Text>
          <Ionicons name="chevron-down" size={16} color="#666" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.sortButton}
          onPress={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
        >
          <Ionicons
            name={sortOrder === 'desc' ? 'arrow-down' : 'arrow-up'}
            size={16}
            color="#666"
          />
        </TouchableOpacity>
      </View>

      {/* Liste des scans */}
      <FlatList
        data={filteredScans}
        renderItem={renderScanItem}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      {renderFiltersModal()}
      {renderStatisticsModal()}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    padding: 8,
    marginLeft: 8,
  },
  sortContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#f0f0f0',
    borderRadius: 16,
  },
  sortText: {
    fontSize: 14,
    color: '#666',
    marginRight: 4,
  },
  listContent: {
    padding: 16,
  },
  scanItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  scanItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  scanItemLeft: {
    flexDirection: 'row',
    flex: 1,
  },
  scanItemInfo: {
    marginLeft: 12,
    flex: 1,
  },
  scanCode: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  scanFormat: {
    fontSize: 14,
    color: '#666',
  },
  scanItemRight: {
    alignItems: 'flex-end',
  },
  confidenceBadge: {
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 4,
  },
  confidenceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1976D2',
  },
  scanTime: {
    fontSize: 12,
    color: '#999',
  },
  scanItemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scanMetadata: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scanLocation: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
    textTransform: 'capitalize',
  },
  scanActions: {
    flexDirection: 'row',
  },
  actionButton: {
    padding: 6,
    marginLeft: 8,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  filterSection: {
    marginBottom: 24,
  },
  filterLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  dateInputs: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  dateSeparator: {
    marginHorizontal: 8,
    color: '#666',
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    marginRight: 8,
    marginBottom: 8,
  },
  chipSelected: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  chipText: {
    fontSize: 14,
    color: '#666',
  },
  chipTextSelected: {
    color: '#fff',
  },
  clearButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
    marginRight: 8,
  },
  clearButtonText: {
    fontSize: 16,
    color: '#666',
  },
  applyButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    marginLeft: 8,
  },
  applyButtonText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
  statsSection: {
    marginBottom: 24,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  formatStat: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  formatName: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  formatBar: {
    width: 100,
    height: 8,
    backgroundColor: '#eee',
    borderRadius: 4,
    marginHorizontal: 8,
  },
  formatBarFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 4,
  },
  formatCount: {
    fontSize: 12,
    color: '#666',
    minWidth: 24,
    textAlign: 'right',
  },
  performanceStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  performanceItem: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  performanceLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  performanceValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#007AFF',
  },
});

export default ScanHistory;