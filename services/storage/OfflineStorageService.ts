import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { SyncOperation, SyncResult } from '../../types/extended';

export interface CacheConfig {
  maxCacheSize: number; // Taille maximale en MB
  ttlMinutes: number; // Time to live en minutes
  compressData: boolean;
  autoCleanup: boolean;
  criticalEntities: string[]; // Entités critiques à synchroniser en priorité
}

export interface OfflineData {
  [key: string]: {
    data: any;
    timestamp: number;
    version: number;
    compressed: boolean;
  };
}

export interface SyncMetrics {
  lastSyncTime: number;
  totalOperations: number;
  successfulOperations: number;
  failedOperations: number;
  averageSyncTime: number;
  dataSize: number;
  conflictsDetected: number;
}

export class OfflineStorageService {
  private static instance: OfflineStorageService;
  private cache: OfflineData = {};
  private pendingOperations: SyncOperation[] = [];
  private config: CacheConfig = {
    maxCacheSize: 50, // 50MB
    ttlMinutes: 24 * 60, // 24h
    compressData: true,
    autoCleanup: true,
    criticalEntities: ['stores', 'user_roles', 'products', 'variants'],
  };

  private constructor() {
    this.initializeCache();
  }

  public static getInstance(): OfflineStorageService {
    if (!OfflineStorageService.instance) {
      OfflineStorageService.instance = new OfflineStorageService();
    }
    return OfflineStorageService.instance;
  }

  /**
   * Initialise le cache offline
   */
  private async initializeCache(): Promise<void> {
    try {
      // Charger le cache depuis le stockage persistant
      const cachedData = await this.loadFromStorage();
      if (cachedData) {
        this.cache = cachedData;
      }

      // Charger les opérations en attente
      this.pendingOperations = await this.loadPendingOperations();

      // Nettoyer automatiquement si nécessaire
      if (this.config.autoCleanup) {
        await this.cleanupExpiredData();
      }
    } catch (error) {
      console.error('Erreur initialisation cache offline:', error);
    }
  }

  /**
   * Stocke des données dans le cache
   */
  public async cacheData(
    entity: string, 
    id: string, 
    data: any, 
    priority: 'high' | 'medium' | 'low' = 'medium'
  ): Promise<boolean> {
    try {
      const key = `${entity}:${id}`;
      const timestamp = Date.now();
      const version = (this.cache[key]?.version || 0) + 1;

      // Compression optionnelle
      let processedData = data;
      if (this.config.compressData && this.shouldCompress(data)) {
        processedData = await this.compressData(data);
      }

      this.cache[key] = {
        data: processedData,
        timestamp,
        version,
        compressed: this.config.compressData && this.shouldCompress(data),
      };

      // Gestion de la taille du cache
      await this.manageCacheSize();

      // Sauvegarder dans le stockage persistant
      await this.saveToStorage();

      // Si l'entité est critique, marquer pour synchronisation prioritaire
      if (this.config.criticalEntities.includes(entity) && priority === 'high') {
        await this.addPendingOperation('update', entity, { id, ...data });
      }

      return true;
    } catch (error) {
      console.error('Erreur stockage cache:', error);
      return false;
    }
  }

  /**
   * Récupère des données du cache
   */
  public async getCachedData(entity: string, id: string): Promise<any> {
    try {
      const key = `${entity}:${id}`;
      const cached = this.cache[key];

      if (!cached) {
        return null;
      }

      // Vérifier l'expiration
      const isExpired = this.isExpired(cached.timestamp);
      if (isExpired) {
        delete this.cache[key];
        await this.saveToStorage();
        return null;
      }

      // Décompression si nécessaire
      if (cached.compressed) {
        return await this.decompressData(cached.data);
      }

      return cached.data;
    } catch (error) {
      console.error('Erreur récupération cache:', error);
      return null;
    }
  }

  /**
   * Récupère plusieurs données du cache
   */
  public async getMultipleCachedData(
    entity: string, 
    ids: string[]
  ): Promise<{ [key: string]: any }> {
    const results: { [key: string]: any } = {};
    
    for (const id of ids) {
      const data = await this.getCachedData(entity, id);
      if (data) {
        results[id] = data;
      }
    }

    return results;
  }

  /**
   * Recherche dans le cache par entités
   */
  public async searchInCache(
    entity: string, 
    query: string, 
    fields: string[]
  ): Promise<any[]> {
    try {
      const results: any[] = [];
      const prefix = `${entity}:`;

      for (const [key, cached] of Object.entries(this.cache)) {
        if (key.startsWith(prefix)) {
          const data = cached.compressed ? 
            await this.decompressData(cached.data) : 
            cached.data;

          // Vérifier si les données correspondent à la recherche
          const matches = fields.some(field => {
            const value = this.getNestedValue(data, field);
            return value && value.toString().toLowerCase().includes(query.toLowerCase());
          });

          if (matches) {
            results.push(data);
          }
        }
      }

      return results;
    } catch (error) {
      console.error('Erreur recherche cache:', error);
      return [];
    }
  }

  /**
   * Supprime des données du cache
   */
  public async removeFromCache(entity: string, id: string): Promise<boolean> {
    try {
      const key = `${entity}:${id}`;
      delete this.cache[key];
      await this.saveToStorage();
      return true;
    } catch (error) {
      console.error('Erreur suppression cache:', error);
      return false;
    }
  }

  /**
   * Vide le cache pour une entité spécifique
   */
  public async clearEntityCache(entity: string): Promise<boolean> {
    try {
      const prefix = `${entity}:`;
      for (const key of Object.keys(this.cache)) {
        if (key.startsWith(prefix)) {
          delete this.cache[key];
        }
      }
      await this.saveToStorage();
      return true;
    } catch (error) {
      console.error('Erreur nettoyage cache entité:', error);
      return false;
    }
  }

  /**
   * Ajoute une opération en attente de synchronisation
   */
  public async addPendingOperation(
    type: 'create' | 'update' | 'delete',
    entity: string,
    data: any
  ): Promise<boolean> {
    try {
      const operation: SyncOperation = {
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        type,
        entity,
        data,
        timestamp: new Date(),
        synced: false,
        retry_count: 0,
      };

      this.pendingOperations.push(operation);
      await this.savePendingOperations();
      return true;
    } catch (error) {
      console.error('Erreur ajout opération:', error);
      return false;
    }
  }

  /**
   * Récupère les opérations en attente
   */
  public getPendingOperations(): SyncOperation[] {
    return [...this.pendingOperations];
  }

  /**
   * Marque une opération comme synchronisée
   */
  public async markOperationSynced(operationId: string): Promise<boolean> {
    try {
      const operation = this.pendingOperations.find(op => op.id === operationId);
      if (operation) {
        operation.synced = true;
        // Supprimer après 24h
        setTimeout(() => {
          this.removeOperation(operationId);
        }, 24 * 60 * 60 * 1000);
        await this.savePendingOperations();
      }
      return true;
    } catch (error) {
      console.error('Erreur marquage opération:', error);
      return false;
    }
  }

  /**
   * Supprime une opération
   */
  public async removeOperation(operationId: string): Promise<boolean> {
    try {
      this.pendingOperations = this.pendingOperations.filter(op => op.id !== operationId);
      await this.savePendingOperations();
      return true;
    } catch (error) {
      console.error('Erreur suppression opération:', error);
      return false;
    }
  }

  /**
   * Obtient les métriques de synchronisation
   */
  public getSyncMetrics(): SyncMetrics {
    const syncedOps = this.pendingOperations.filter(op => op.synced);
    const failedOps = this.pendingOperations.filter(op => 
      op.error && !op.synced
    );

    return {
      lastSyncTime: Math.max(...this.pendingOperations.map(op => op.timestamp.getTime())),
      totalOperations: this.pendingOperations.length,
      successfulOperations: syncedOps.length,
      failedOperations: failedOps.length,
      averageSyncTime: 0, // À calculer côté serveur
      dataSize: this.calculateCacheSize(),
      conflictsDetected: 0, // À implémenter
    };
  }

  /**
   * Sauvegarde le cache dans le stockage persistant
   */
  private async saveToStorage(): Promise<void> {
    try {
      const storageKey = 'offline_cache';
      await AsyncStorage.setItem(storageKey, JSON.stringify(this.cache));
    } catch (error) {
      console.error('Erreur sauvegarde cache:', error);
      throw error;
    }
  }

  /**
   * Charge le cache depuis le stockage persistant
   */
  private async loadFromStorage(): Promise<OfflineData | null> {
    try {
      const storageKey = 'offline_cache';
      const cached = await AsyncStorage.getItem(storageKey);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error('Erreur chargement cache:', error);
      return null;
    }
  }

  /**
   * Sauvegarde les opérations en attente
   */
  private async savePendingOperations(): Promise<void> {
    try {
      const storageKey = 'pending_operations';
      await AsyncStorage.setItem(storageKey, JSON.stringify(this.pendingOperations));
    } catch (error) {
      console.error('Erreur sauvegarde opérations:', error);
    }
  }

  /**
   * Charge les opérations en attente
   */
  private async loadPendingOperations(): Promise<SyncOperation[]> {
    try {
      const storageKey = 'pending_operations';
      const cached = await AsyncStorage.getItem(storageKey);
      if (cached) {
        const operations = JSON.parse(cached);
        return operations.map((op: any) => ({
          ...op,
          timestamp: new Date(op.timestamp),
        }));
      }
      return [];
    } catch (error) {
      console.error('Erreur chargement opérations:', error);
      return [];
    }
  }

  /**
   * Nettoie les données expirées
   */
  private async cleanupExpiredData(): Promise<void> {
    const now = Date.now();
    const ttlMs = this.config.ttlMinutes * 60 * 1000;

    for (const [key, cached] of Object.entries(this.cache)) {
      if (now - cached.timestamp > ttlMs) {
        delete this.cache[key];
      }
    }

    await this.saveToStorage();
  }

  /**
   * Gère la taille du cache
   */
  private async manageCacheSize(): Promise<void> {
    const currentSize = this.calculateCacheSize();
    const maxSizeBytes = this.config.maxCacheSize * 1024 * 1024; // Convert MB to bytes

    if (currentSize > maxSizeBytes) {
      // Supprimer les données les plus anciennes
      const sortedEntries = Object.entries(this.cache)
        .sort(([, a], [, b]) => a.timestamp - b.timestamp);

      let sizeToRemove = currentSize - maxSizeBytes;
      for (const [key] of sortedEntries) {
        delete this.cache[key];
        sizeToRemove -= this.estimateDataSize(this.cache[key]);
        
        if (sizeToRemove <= 0) break;
      }

      await this.saveToStorage();
    }
  }

  /**
   * Calcule la taille estimée du cache
   */
  private calculateCacheSize(): number {
    return JSON.stringify(this.cache).length;
  }

  /**
   * Estime la taille d'une donnée
   */
  private estimateDataSize(data: any): number {
    return JSON.stringify(data).length;
  }

  /**
   * Vérifie si les données doivent être compressées
   */
  private shouldCompress(data: any): boolean {
    const size = this.estimateDataSize(data);
    return size > 1024; // Compresser si > 1KB
  }

  /**
   * Compresse les données (implémentation simple)
   */
  private async compressData(data: any): Promise<string> {
    // Pour l'instant, simple conversion JSON
    // Dans un vrai projet, utiliser une vraie compression
    return JSON.stringify(data);
  }

  /**
   * Décompresse les données
   */
  private async decompressData(data: any): Promise<any> {
    if (typeof data === 'string') {
      try {
        return JSON.parse(data);
      } catch {
        return data;
      }
    }
    return data;
  }

  /**
   * Vérifie si des données sont expirées
   */
  private isExpired(timestamp: number): boolean {
    const now = Date.now();
    const ttlMs = this.config.ttlMinutes * 60 * 1000;
    return now - timestamp > ttlMs;
  }

  /**
   * Récupère une valeur imbriquée dans un objet
   */
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  /**
   * Configure les paramètres du cache
   */
  public updateConfig(config: Partial<CacheConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Obtient la configuration actuelle
   */
  public getConfig(): CacheConfig {
    return { ...this.config };
  }

  /**
   * Nettoie toutes les données
   */
  public async clearAll(): Promise<boolean> {
    try {
      this.cache = {};
      this.pendingOperations = [];
      
      await AsyncStorage.removeItem('offline_cache');
      await AsyncStorage.removeItem('pending_operations');
      
      return true;
    } catch (error) {
      console.error('Erreur nettoyage complet:', error);
      return false;
    }
  }

  /**
   * Exporte les données du cache
   */
  public async exportCache(): Promise<string> {
    try {
      const exportData = {
        cache: this.cache,
        pendingOperations: this.pendingOperations,
        exportTime: Date.now(),
        version: '1.0',
      };
      return JSON.stringify(exportData);
    } catch (error) {
      console.error('Erreur export cache:', error);
      return '';
    }
  }

  /**
   * Importe les données du cache
   */
  public async importCache(exportData: string): Promise<boolean> {
    try {
      const data = JSON.parse(exportData);
      if (data.cache) {
        this.cache = data.cache;
      }
      if (data.pendingOperations) {
        this.pendingOperations = data.pendingOperations.map((op: any) => ({
          ...op,
          timestamp: new Date(op.timestamp),
        }));
      }
      
      await this.saveToStorage();
      await this.savePendingOperations();
      
      return true;
    } catch (error) {
      console.error('Erreur import cache:', error);
      return false;
    }
  }
}

// Export singleton instance
export const offlineStorageService = OfflineStorageService.getInstance();