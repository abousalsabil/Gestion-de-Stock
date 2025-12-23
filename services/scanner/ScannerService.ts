import { Camera, CameraView, CameraCapturedPicture, BarcodeScanningResult } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { supabase } from '../supabase';
import { Alert } from 'react-native';

export interface ScanResult {
  id: string;
  code: string;
  format: string;
  type: 'barcode' | 'qr' | 'datamatrix' | 'visual_ai' | 'manual';
  product_id?: string;
  variant_id?: string;
  confidence?: number;
  image_uri?: string;
  metadata: {
    timestamp: string;
    location?: {
      latitude: number;
      longitude: number;
      accuracy: number;
    };
    device_info: {
      model: string;
      platform: string;
      app_version: string;
    };
    environment: {
      lighting: 'bright' | 'medium' | 'low' | 'dark';
      distance: number; // en cm
      angle: number; // en degrés
    };
  };
}

export interface ProductRecognition {
  product_id: string;
  confidence: number;
  bounding_box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  recognized_features: string[];
  suggested_products: Array<{
    id: string;
    name: string;
    confidence: number;
    image_url?: string;
  }>;
}

export interface ScanHistory {
  id: string;
  scan_results: ScanResult[];
  total_scans: number;
  success_rate: number;
  date_range: {
    start: string;
    end: string;
  };
  filters: {
    formats?: string[];
    types?: string[];
    date_from?: string;
    date_to?: string;
    location?: string;
  };
}

export interface ScanStatistics {
  total_scans: number;
  success_rate: number;
  format_distribution: Record<string, number>;
  daily_trends: Array<{
    date: string;
    count: number;
    success_rate: number;
  }>;
  performance_metrics: {
    average_scan_time: number;
    recognition_accuracy: number;
    battery_impact: number;
  };
}

class ScannerService {
  private isScanning = false;
  private scanHistory: ScanResult[] = [];
  private aiModel: any = null;

  constructor() {
    this.initializeAIModel();
  }

  /**
   * Initialise le modèle IA pour la reconnaissance visuelle
   */
  private async initializeAIModel(): Promise<void> {
    try {
      // Simulation d'initialisation du modèle IA
      // En production, cela chargerait un modèle TensorFlow Lite ou ML Kit
      console.log('🔄 Initialisation du modèle IA de reconnaissance...');
      
      // Simuler le chargement d'un modèle pré-entraîné
      this.aiModel = {
        isLoaded: true,
        version: '2.1.0',
        supported_categories: [
          'textile', 'accessoires', 'fournitures', 'emballages'
        ]
      };
      
      console.log('✅ Modèle IA initialisé avec succès');
    } catch (error) {
      console.error('❌ Erreur lors de l\'initialisation du modèle IA:', error);
      throw error;
    }
  }

  /**
   * Démarre le scanner avec configuration optimisée
   */
  async startScanner(): Promise<CameraView> {
    try {
      if (this.isScanning) {
        throw new Error('Le scanner est déjà en cours d\'utilisation');
      }

      const cameraPermission = await Camera.requestCameraPermissionsAsync();
      if (!cameraPermission.granted) {
        throw new Error('Permission caméra refusée');
      }

      this.isScanning = true;
      
      return new Promise((resolve) => {
        resolve(new CameraView({
          barcodeScannerSettings: {
            barcodeTypes: [
              'qr', 'pdf417', 'aztec', 'datamatrix', 'code128',
              'code39', 'code93', 'codabar', 'ean13', 'ean8',
              'upc_a', 'upc_e', 'itf14'
            ],
          },
          autofocus: 'on',
          zoom: 1,
        }));
      });
    } catch (error) {
      this.isScanning = false;
      throw error;
    }
  }

  /**
   * Arrête le scanner
   */
  async stopScanner(): Promise<void> {
    this.isScanning = false;
  }

  /**
   * Capture et analyse une image avec reconnaissance IA
   */
  async captureAndAnalyze(cameraRef: CameraView): Promise<ScanResult> {
    try {
      const picture: CameraCapturedPicture = await cameraRef.takePictureAsync({
        quality: 0.8,
        base64: false,
        exif: false,
      });

      // Optimiser l'image pour l'analyse IA
      const optimizedImage = await this.optimizeImageForAI(picture.uri);

      // Analyser avec l'IA si disponible
      let aiRecognition: ProductRecognition | null = null;
      if (this.aiModel?.isLoaded) {
        aiRecognition = await this.performVisualRecognition(optimizedImage.uri);
      }

      // Scanner les codes-barres
      const barcodes = await this.scanBarcodes(optimizedImage.uri);

      // Construire le résultat de scan
      const scanResult: ScanResult = {
        id: `scan_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        code: barcodes.length > 0 ? barcodes[0].data : '',
        format: barcodes.length > 0 ? barcodes[0].type : 'visual_ai',
        type: barcodes.length > 0 ? 'barcode' : 'visual_ai',
        product_id: aiRecognition?.product_id,
        confidence: aiRecognition?.confidence || 0,
        image_uri: optimizedImage.uri,
        metadata: {
          timestamp: new Date().toISOString(),
          environment: {
            lighting: this.estimateLighting(picture),
            distance: await this.estimateDistance(cameraRef),
            angle: await this.estimateAngle(cameraRef),
          },
          device_info: {
            model: 'React Native Device',
            platform: 'ios',
            app_version: '1.0.0',
          },
        },
      };

      // Sauvegarder en base
      await this.saveScanResult(scanResult);
      
      // Ajouter à l'historique local
      this.scanHistory.push(scanResult);

      return scanResult;
    } catch (error) {
      console.error('Erreur lors de la capture et analyse:', error);
      throw error;
    }
  }

  /**
   * Optimise une image pour l'analyse IA
   */
  private async optimizeImageForAI(uri: string): Promise<CameraCapturedPicture> {
    try {
      const optimized = await ImageManipulator.manipulateAsync(
        uri,
        [
          { resize: { width: 640, height: 480 } }
        ],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
      );

      return {
        uri: optimized.uri,
        width: optimized.width || 640,
        height: optimized.height || 480,
        format: 'jpg'
      };
    } catch (error) {
      console.error('Erreur lors de l\'optimisation image:', error);
      return { uri, width: 640, height: 480, format: 'jpg' };
    }
  }

  /**
   * Effectue la reconnaissance visuelle IA
   */
  private async performVisualRecognition(imageUri: string): Promise<ProductRecognition | null> {
    try {
      // Simulation d'analyse IA
      // En production, cela appellerait une API ML ou TensorFlow Lite
      
      const mockRecognition: ProductRecognition = {
        product_id: `product_${Date.now()}`,
        confidence: 0.85,
        bounding_box: {
          x: 100,
          y: 50,
          width: 200,
          height: 150,
        },
        recognized_features: ['forme_carre', 'couleur_bleue', 'texture_lisse'],
        suggested_products: [
          {
            id: 'prod_001',
            name: 'Tissu Cotton Premium Bleu',
            confidence: 0.92,
            image_url: '/assets/images/tissu_bleu.jpg'
          },
          {
            id: 'prod_002', 
            name: 'Fil à coudre Bleu marine',
            confidence: 0.78,
            image_url: '/assets/images/fil_bleu.jpg'
          }
        ]
      };

      // Simuler un délai de traitement IA
      await new Promise(resolve => setTimeout(resolve, 1500));

      return Math.random() > 0.3 ? mockRecognition : null;
    } catch (error) {
      console.error('Erreur lors de la reconnaissance IA:', error);
      return null;
    }
  }

  /**
   * Scanne les codes-barres dans une image
   */
  private async scanBarcodes(imageUri: string): Promise<BarcodeScanningResult[]> {
    try {
      // Simulation du scan de codes-barres
      // En production, utiliserait expo-camera + ML Kit ou Vision API
      
      const mockBarcodes: BarcodeScanningResult[] = [
        {
          type: 'ean13',
          data: '1234567890123',
          bounds: { origin: { x: 100, y: 100 }, size: { width: 100, height: 50 } },
          cornerPoints: [
            { x: 100, y: 100 },
            { x: 200, y: 100 },
            { x: 200, y: 150 },
            { x: 100, y: 150 },
          ],
        }
      ];

      // Simuler un délai de traitement
      await new Promise(resolve => setTimeout(resolve, 500));

      return Math.random() > 0.2 ? mockBarcodes : [];
    } catch (error) {
      console.error('Erreur lors du scan des codes-barres:', error);
      return [];
    }
  }

  /**
   * Estime l'éclairage de l'environnement
   */
  private estimateLighting(picture: CameraCapturedPicture): 'bright' | 'medium' | 'low' | 'dark' {
    // Simulation d'analyse de luminosité
    // En production, analyserait les métadonnées EXIF ou utiliserait un algorithme
    const brightness = Math.random();
    
    if (brightness > 0.8) return 'bright';
    if (brightness > 0.6) return 'medium';
    if (brightness > 0.3) return 'low';
    return 'dark';
  }

  /**
   * Estime la distance de scan
   */
  private async estimateDistance(cameraRef: CameraView): Promise<number> {
    // Simulation d'estimation de distance
    // En production, utiliserait la mise au point automatique ou la taille des objets
    return Math.round(Math.random() * 50 + 10); // 10-60 cm
  }

  /**
   * Estime l'angle de scan
   */
  private async estimateAngle(cameraRef: CameraView): Promise<number> {
    // Simulation d'estimation d'angle
    // En production, analyserait la perspective de l'image
    return Math.round(Math.random() * 30 - 15); // -15° à +15°
  }

  /**
   * Sauvegarde un résultat de scan
   */
  private async saveScanResult(scanResult: ScanResult): Promise<void> {
    try {
      const { error } = await supabase
        .from('scan_history')
        .insert({
          id: scanResult.id,
          code: scanResult.code,
          format: scanResult.format,
          type: scanResult.type,
          product_id: scanResult.product_id,
          confidence: scanResult.confidence,
          image_uri: scanResult.image_uri,
          metadata: scanResult.metadata,
          created_at: scanResult.metadata.timestamp,
        });

      if (error) throw error;
    } catch (error) {
      console.error('Erreur lors de la sauvegarde du scan:', error);
    }
  }

  /**
   * Récupère l'historique des scans avec filtres
   */
  async getScanHistory(filters: Partial<ScanHistory['filters']> = {}): Promise<ScanResult[]> {
    try {
      let query = supabase
        .from('scan_history')
        .select('*')
        .order('created_at', { ascending: false });

      // Appliquer les filtres
      if (filters.formats?.length) {
        query = query.in('format', filters.formats);
      }
      
      if (filters.types?.length) {
        query = query.in('type', filters.types);
      }
      
      if (filters.date_from) {
        query = query.gte('created_at', filters.date_from);
      }
      
      if (filters.date_to) {
        query = query.lte('created_at', filters.date_to);
      }

      const { data, error } = await query;

      if (error) throw error;
      
      return data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération de l\'historique:', error);
      return [];
    }
  }

  /**
   * Génère les statistiques des scans
   */
  async getScanStatistics(dateRange?: { start: string; end: string }): Promise<ScanStatistics> {
    try {
      const scanResults = await this.getScanHistory();
      
      const totalScans = scanResults.length;
      const successfulScans = scanResults.filter(s => s.code || s.product_id).length;
      
      const formatDistribution = scanResults.reduce((acc, scan) => {
        acc[scan.format] = (acc[scan.format] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      // Simulation des tendances journalières
      const dailyTrends = Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - i);
        return {
          date: date.toISOString().split('T')[0],
          count: Math.floor(Math.random() * 50) + 10,
          success_rate: Math.round((Math.random() * 20 + 80) * 100) / 100,
        };
      });

      return {
        total_scans: totalScans,
        success_rate: totalScans > 0 ? (successfulScans / totalScans) * 100 : 0,
        format_distribution: formatDistribution,
        daily_trends: dailyTrends.reverse(),
        performance_metrics: {
          average_scan_time: 1.2, // secondes
          recognition_accuracy: 87.5,
          battery_impact: 15.2, // %
        },
      };
    } catch (error) {
      console.error('Erreur lors de la génération des statistiques:', error);
      throw error;
    }
  }

  /**
   * Exporte les données de scan
   */
  async exportScanData(
    format: 'csv' | 'json' | 'xlsx',
    filters: Partial<ScanHistory['filters']> = {}
  ): Promise<string> {
    try {
      const scanResults = await this.getScanHistory(filters);
      
      let exportData = '';
      let fileName = '';

      switch (format) {
        case 'json':
          exportData = JSON.stringify(scanResults, null, 2);
          fileName = `scan_history_${Date.now()}.json`;
          break;
          
        case 'csv':
          const headers = ['ID', 'Code', 'Format', 'Type', 'Confidence', 'Timestamp'];
          const rows = scanResults.map(scan => [
            scan.id,
            scan.code,
            scan.format,
            scan.type,
            scan.confidence?.toString() || '',
            scan.metadata.timestamp,
          ]);
          
          exportData = [headers, ...rows]
            .map(row => row.map(field => `"${field}"`).join(','))
            .join('\n');
          fileName = `scan_history_${Date.now()}.csv`;
          break;
          
        default:
          throw new Error(`Format d'export non supporté: ${format}`);
      }

      // Sauvegarder le fichier
      const filePath = `${FileSystem.documentDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(filePath, exportData);
      
      return filePath;
    } catch (error) {
      console.error('Erreur lors de l\'export:', error);
      throw error;
    }
  }

  /**
   * Obtient le statut du scanner
   */
  getScannerStatus(): {
    isScanning: boolean;
    aiModelLoaded: boolean;
    historyCount: number;
  } {
    return {
      isScanning: this.isScanning,
      aiModelLoaded: this.aiModel?.isLoaded || false,
      historyCount: this.scanHistory.length,
    };
  }

  /**
   * Nettoie l'historique local
   */
  clearLocalHistory(): void {
    this.scanHistory = [];
  }

  /**
   * Supprime un scan de l'historique
   */
  async deleteScan(scanId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('scan_history')
        .delete()
        .eq('id', scanId);

      if (error) throw error;

      // Supprimer de l'historique local
      this.scanHistory = this.scanHistory.filter(scan => scan.id !== scanId);
    } catch (error) {
      console.error('Erreur lors de la suppression du scan:', error);
      throw error;
    }
  }
}

export default new ScannerService();