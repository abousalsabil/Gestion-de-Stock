import { AppState } from 'react-native';
// import NetInfo from '@react-native-netinfo/netinfo';
import { SyncOperation, SyncResult, Store, Product, Variant } from '../../types/extended';
import { supabase } from '../supabase';
import { offlineStorageService } from '../storage/OfflineStorageService';

export interface SyncConfig {
  intervalMinutes: number;
  maxRetries: number;
  batchSize: number;
  enableConflictResolution: boolean;
  enableAutoSync: boolean;
  priorityEntities: string[];
  syncOnWifiOnly: boolean;
  batteryOptimization: boolean;
}

export interface ConflictResolution {
  strategy: 'server_wins' | 'client_wins' | 'manual' | 'timestamp_based';
  resolvedConflicts: number;
  manualConflicts: any[];
}

export interface SyncStatus {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncTime: number;
  nextSyncTime: number;
  pendingOperations: number;
  conflictsDetected: number;
  syncProgress: number; // 0-100
  errors: string[];
}

export class BackgroundSyncService {
  private static instance: BackgroundSyncService;
  private isInitialized = false;
  private isSyncing = false;
  private intervalId: number | null = null;
  private appStateSubscription: any = null;
  // private netInfoSubscription: any = null;
  
  private config: SyncConfig = {
    intervalMinutes: 5,
    maxRetries: 3,
    batchSize: 50,
    enableConflictResolution: true,
    enableAutoSync: true,
    priorityEntities: ['stores', 'user_roles', 'products', 'variants'],
    syncOnWifiOnly: false,
    batteryOptimization: true,
  };

  private status: SyncStatus = {
    isOnline: false,
    isSyncing: false,
    lastSyncTime: 0,
    nextSyncTime: 0,
    pendingOperations: 0,
    conflictsDetected: 0,
    syncProgress: 0,
    errors: [],
  };

  private constructor() {}

  public static getInstance(): BackgroundSyncService {
    if (!BackgroundSyncService.instance) {
      BackgroundSyncService.instance = new BackgroundSyncService();
    }
    return BackgroundSyncService.instance;
  }

  /**
   * Initialise le service de synchronisation
   */
  public async initialize(): Promise<boolean> {
    if (this.isInitialized) return true;

    try {
      // Surveiller l'état de l'application
      this.appStateSubscription = AppState.addEventListener(
        'change',
        this.handleAppStateChange.bind(this)
      );

      // Surveiller la connectivité réseau (simulé pour l'instant)
      this.status.isOnline = true;

      // Charger les opérations en attente
      this.updatePendingOperationsCount();

      // Démarrer la synchronisation automatique si activée
      if (this.config.enableAutoSync) {
        this.startAutoSync();
      }

      this.isInitialized = true;
      console.log('Service de synchronisation initialisé');
      return true;
    } catch (error) {
      console.error('Erreur initialisation sync service:', error);
      return false;
    }
  }

  /**
   * Démarre la synchronisation automatique
   */
  private startAutoSync(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }

    this.intervalId = setInterval(async () => {
      if (this.shouldSync()) {
        await this.performSync();
      }
    }, this.config.intervalMinutes * 60 * 1000);

    // Calculer la prochaine synchronisation
    this.status.nextSyncTime = Date.now() + (this.config.intervalMinutes * 60 * 1000);
  }

  /**
   * Arrête la synchronisation automatique
   */
  public stopAutoSync(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  /**
   * Force une synchronisation manuelle
   */
  public async forceSync(): Promise<SyncResult> {
    if (this.isSyncing) {
      return {
        success: false,
        timestamp: new Date(),
        records_synced: 0,
        errors: ['Synchronisation déjà en cours'],
      };
    }

    return await this.performSync();
  }

  /**
   * Effectue la synchronisation
   */
  private async performSync(): Promise<SyncResult> {
    this.isSyncing = true;
    this.status.isSyncing = true;
    this.status.syncProgress = 0;
    this.status.errors = [];

    const startTime = Date.now();
    let totalRecords = 0;
    let successfulRecords = 0;
    const errors: string[] = [];

    try {
      console.log('Début de la synchronisation...');

      // 1. Synchroniser les opérations en attente (client -> serveur)
      const clientToServerResult = await this.syncClientToServer();
      totalRecords += clientToServerResult.recordsProcessed;
      successfulRecords += clientToServerResult.successful;
      errors.push(...clientToServerResult.errors);

      this.status.syncProgress = 30;

      // 2. Synchroniser les données critiques (serveur -> client)
      const serverToClientResult = await this.syncServerToClient();
      totalRecords += serverToClientResult.recordsProcessed;
      successfulRecords += serverToClientResult.successful;
      errors.push(...serverToClientResult.errors);

      this.status.syncProgress = 70;

      // 3. Résoudre les conflits si activé
      if (this.config.enableConflictResolution) {
        const conflictResult = await this.resolveConflicts();
        this.status.conflictsDetected = conflictResult.detectedConflicts;
        this.status.syncProgress = 90;
      }

      // 4. Nettoyer les données obsolètes
      await this.cleanupObsoleteData();

      this.status.syncProgress = 100;
      this.status.lastSyncTime = Date.now();
      this.updatePendingOperationsCount();

      const duration = Date.now() - startTime;
      console.log(`Synchronisation terminée en ${duration}ms`);

      return {
        success: errors.length === 0,
        timestamp: new Date(),
        records_synced: successfulRecords,
        errors: errors.length > 0 ? errors : undefined,
      };
    } catch (error: any) {
      const errorMsg = `Erreur synchronisation: ${error.message}`;
      this.status.errors.push(errorMsg);
      console.error(errorMsg);
      
      return {
        success: false,
        timestamp: new Date(),
        records_synced: successfulRecords,
        errors: [errorMsg],
      };
    } finally {
      this.isSyncing = false;
      this.status.isSyncing = false;
      this.status.syncProgress = 0;
    }
  }

  /**
   * Synchronise les opérations en attente vers le serveur
   */
  private async syncClientToServer(): Promise<{
    recordsProcessed: number;
    successful: number;
    errors: string[];
  }> {
    const operations = offlineStorageService.getPendingOperations();
    const unSyncedOps = operations.filter(op => !op.synced);
    
    let processed = 0;
    let successful = 0;
    const errors: string[] = [];

    // Traiter par batch
    for (let i = 0; i < unSyncedOps.length; i += this.config.batchSize) {
      const batch = unSyncedOps.slice(i, i + this.config.batchSize);
      
      for (const operation of batch) {
        try {
          await this.processOperation(operation);
          await offlineStorageService.markOperationSynced(operation.id);
          successful++;
        } catch (error: any) {
          operation.retry_count++;
          operation.error = error.message;
          
          if (operation.retry_count >= this.config.maxRetries) {
            errors.push(`Opération ${operation.id} échouée définitivement: ${error.message}`);
          }
        }
        processed++;
      }
    }

    return { recordsProcessed: processed, successful, errors };
  }

  /**
   * Traite une opération de synchronisation
   */
  private async processOperation(operation: SyncOperation): Promise<void> {
    const { type, entity, data } = operation;

    switch (type) {
      case 'create':
        await this.createEntity(entity, data);
        break;
      case 'update':
        await this.updateEntity(entity, data);
        break;
      case 'delete':
        await this.deleteEntity(entity, data.id);
        break;
      default:
        throw new Error(`Type d'opération non supporté: ${type}`);
    }
  }

  /**
   * Synchronise les données critiques du serveur vers le client
   */
  private async syncServerToClient(): Promise<{
    recordsProcessed: number;
    successful: number;
    errors: string[];
  }> {
    let processed = 0;
    let successful = 0;
    const errors: string[] = [];

    for (const entityType of this.config.priorityEntities) {
      try {
        const serverData = await this.fetchEntityFromServer(entityType);
        
        for (const item of serverData) {
          await offlineStorageService.cacheData(entityType, item.id, item, 'high');
          successful++;
        }
        
        processed += serverData.length;
      } catch (error: any) {
        errors.push(`Erreur sync ${entityType}: ${error.message}`);
      }
    }

    return { recordsProcessed: processed, successful, errors };
  }

  /**
   * Récupère les données d'une entité depuis le serveur
   */
  private async fetchEntityFromServer(entityType: string): Promise<any[]> {
    switch (entityType) {
      case 'stores':
        const { data: stores, error: storesError } = await supabase
          .from('stores')
          .select('*')
          .eq('is_active', true);
        if (storesError) throw storesError;
        return stores || [];

      case 'user_roles':
        const { data: roles, error: rolesError } = await supabase
          .from('user_roles')
          .select('*, roles(*), stores(*)')
          .eq('expires_at', null);
        if (rolesError) throw rolesError;
        return roles || [];

      case 'products':
        const { data: products, error: productsError } = await supabase
          .from('products')
          .select('*, categories(*)')
          .eq('active', true)
          .limit(1000); // Limiter pour éviter la surcharge
        if (productsError) throw productsError;
        return products || [];

      case 'variants':
        const { data: variants, error: variantsError } = await supabase
          .from('variants')
          .select('*, products(*)')
          .limit(2000); // Limiter pour éviter la surcharge
        if (variantsError) throw variantsError;
        return variants || [];

      default:
        throw new Error(`Type d'entité non supporté: ${entityType}`);
    }
  }

  /**
   * Résout les conflits de données
   */
  private async resolveConflicts(): Promise<{
    detectedConflicts: number;
    resolvedConflicts: number;
  }> {
    let detected = 0;
    let resolved = 0;

    // Logique de résolution des conflits basique
    // Dans un vrai projet, cette logique serait plus sophistiquée
    const conflicts = await this.detectConflicts();
    
    for (const conflict of conflicts) {
      detected++;
      
      const resolution = await this.resolveConflict(conflict);
      if (resolution) {
        resolved++;
      }
    }

    return { detectedConflicts: detected, resolvedConflicts: resolved };
  }

  /**
   * Détecte les conflits entre données locales et serveur
   */
  private async detectConflicts(): Promise<any[]> {
    // Implémentation basique - détecter les timestamps de modification
    const conflicts: any[] = [];
    
    // Cette méthode devrait comparer les versions locales et serveur
    // Pour l'instant, retourne un tableau vide
    return conflicts;
  }

  /**
   * Résout un conflit spécifique
   */
  private async resolveConflict(conflict: any): Promise<boolean> {
    // Stratégie par défaut : serveur gagne
    if (this.config.enableConflictResolution) {
      // Logique de résolution selon la stratégie configurée
      return true;
    }
    return false;
  }

  /**
   * Nettoie les données obsolètes
   */
  private async cleanupObsoleteData(): Promise<void> {
    // Supprimer les opérations anciennes synchronisées
    const operations = offlineStorageService.getPendingOperations();
    const oldOperations = operations.filter(op => 
      op.synced && (Date.now() - op.timestamp.getTime()) > (24 * 60 * 60 * 1000) // 24h
    );

    for (const op of oldOperations) {
      await offlineStorageService.removeOperation(op.id);
    }
  }

  /**
   * Crée une entité sur le serveur
   */
  private async createEntity(entityType: string, data: any): Promise<void> {
    const { error } = await supabase
      .from(entityType)
      .insert([data]);

    if (error) throw error;
  }

  /**
   * Met à jour une entité sur le serveur
   */
  private async updateEntity(entityType: string, data: any): Promise<void> {
    const { id, ...updateData } = data;
    const { error } = await supabase
      .from(entityType)
      .update(updateData)
      .eq('id', id);

    if (error) throw error;
  }

  /**
   * Supprime une entité sur le serveur
   */
  private async deleteEntity(entityType: string, id: string): Promise<void> {
    const { error } = await supabase
      .from(entityType)
      .delete()
      .eq('id', id);

    if (error) throw error;
  }

  /**
   * Gère le changement d'état de l'application
   */
  private handleAppStateChange(nextAppState: string): void {
    if (nextAppState === 'active') {
      // Reprendre la synchronisation
      if (this.config.enableAutoSync) {
        this.startAutoSync();
      }
      
      // Synchronisation immédiate au retour en foreground
      setTimeout(() => {
        this.performSync();
      }, 2000);
    } else if (nextAppState === 'background') {
      // Arrêter la synchronisation automatique intensive
      this.stopAutoSync();
      
      // Redémarrer avec un intervalle plus long
      this.intervalId = setInterval(async () => {
        if (this.shouldSync()) {
          await this.performSync();
        }
      }, this.config.intervalMinutes * 2 * 60 * 1000);
    }
  }

  /**
   * Gère le changement de connectivité réseau
   */
  private handleNetInfoChange(state: any): void {
    const wasOnline = this.status.isOnline;
    this.status.isOnline = state.isConnected && state.isInternetReachable;

    // Si on passe en online, lancer une synchronisation
    if (!wasOnline && this.status.isOnline) {
      setTimeout(() => {
        this.performSync();
      }, 1000);
    }

    // Si on passe en offline et qu'on a des opérations critiques
    if (wasOnline && !this.status.isOnline) {
      console.log('Passage en mode offline - données stockées localement');
    }
  }

  /**
   * Détermine si une synchronisation doit avoir lieu
   */
  private shouldSync(): boolean {
    // Vérifier la connectivité
    if (!this.status.isOnline) return false;

    // Vérifier les contraintes WiFi
    if (this.config.syncOnWifiOnly) {
      // Implémentation de vérification WiFi
    }

    // Vérifier l'optimisation batterie
    if (this.config.batteryOptimization) {
      // Implémentation de vérification batterie
    }

    // Vérifier s'il y a des opérations en attente
    return this.status.pendingOperations > 0;
  }

  /**
   * Met à jour le nombre d'opérations en attente
   */
  private updatePendingOperationsCount(): void {
    const operations = offlineStorageService.getPendingOperations();
    this.status.pendingOperations = operations.filter(op => !op.synced).length;
    this.status.nextSyncTime = Date.now() + (this.config.intervalMinutes * 60 * 1000);
  }

  /**
   * Obtient le statut actuel de la synchronisation
   */
  public getSyncStatus(): SyncStatus {
    return { ...this.status };
  }

  /**
   * Configure les paramètres de synchronisation
   */
  public updateConfig(config: Partial<SyncConfig>): void {
    this.config = { ...this.config, ...config };
    
    // Redémarrer la synchronisation automatique si nécessaire
    if (this.config.enableAutoSync) {
      this.stopAutoSync();
      this.startAutoSync();
    }
  }

  /**
   * Nettoie les ressources
   */
  public dispose(): void {
    this.stopAutoSync();
    
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
    }
    
    // if (this.netInfoSubscription) {
    //   this.netInfoSubscription();
    // }
    
    this.isInitialized = false;
  }

  /**
   * Exporte les métriques de synchronisation
   */
  public exportMetrics(): any {
    const metrics = offlineStorageService.getSyncMetrics();
    return {
      ...metrics,
      status: this.status,
      config: this.config,
    };
  }
}

// Export singleton instance
export const backgroundSyncService = BackgroundSyncService.getInstance();