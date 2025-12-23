// MonitoringService.ts - Service de monitoring et observabilité enterprise
import { supabase } from '../supabase';

export interface PerformanceMetric {
  name: string;
  value: number;
  unit: string;
  timestamp: Date;
  tags?: Record<string, string>;
}

export interface AlertCondition {
  metric: string;
  operator: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  threshold: number;
  duration: number;
}

export interface SystemHealth {
  status: 'healthy' | 'warning' | 'critical';
  score: number;
  uptime: number;
  lastCheck: Date;
  issues: string[];
}

/**
 * Service de monitoring et observabilité enterprise-grade
 */
export class MonitoringService {
  private static metricsBuffer: PerformanceMetric[] = [];
  private static flushInterval: NodeJS.Timeout | null = null;

  static initialize(): void {
    this.startMetricsFlush();
    this.startAppPerformanceMonitoring();
  }

  static recordMetric(metric: PerformanceMetric): void {
    try {
      this.metricsBuffer.push({
        ...metric,
        timestamp: metric.timestamp || new Date()
      });

      if (metric.name.includes('error') || metric.name.includes('critical')) {
        this.flushMetrics();
      }
    } catch (error) {
      console.error('Erreur lors de l\'enregistrement de métrique:', error);
    }
  }

  static async measureExecutionTime<T>(
    name: string,
    operation: () => Promise<T>,
    tags?: Record<string, string>
  ): Promise<T> {
    const startTime = performance.now();
    
    try {
      const result = await operation();
      const duration = performance.now() - startTime;
      
      this.recordMetric({
        name: `execution_time.${name}`,
        value: duration,
        unit: 'ms',
        timestamp: new Date(),
        tags: { ...tags, status: 'success' }
      });

      return result;
    } catch (error) {
      const duration = performance.now() - startTime;
      
      this.recordMetric({
        name: `execution_time.${name}`,
        value: duration,
        unit: 'ms',
        timestamp: new Date(),
        tags: { ...tags, status: 'error' }
      });

      this.recordMetric({
        name: 'error.count',
        value: 1,
        unit: 'count',
        timestamp: new Date(),
        tags: { error_type: 'unknown' }
      });

      throw error;
    }
  }

  static async getSystemHealth(): Promise<SystemHealth> {
    const health: SystemHealth = {
      status: 'healthy',
      score: 100,
      uptime: Date.now(),
      lastCheck: new Date(),
      issues: []
    };

    try {
      // Vérifier la connectivité réseau
      const networkHealthy = await this.checkNetworkHealth();
      if (!networkHealthy) {
        health.status = 'warning';
        health.score -= 20;
        health.issues.push('Connectivité réseau dégradée');
      }

      // Vérifier la performance de la base de données
      const dbHealthy = await this.checkDatabaseHealth();
      if (!dbHealthy) {
        health.status = 'warning';
        health.score -= 30;
        health.issues.push('Performance base de données dégradée');
      }

      // Vérifier l'utilisation mémoire
      const memoryInfo = this.checkMemoryUsage();
      if (!memoryInfo.healthy) {
        health.status = memoryInfo.critical ? 'critical' : 'warning';
        health.score -= memoryInfo.critical ? 40 : 20;
        health.issues.push('Utilisation mémoire élevée');
      }

      if (health.score < 30) {
        health.status = 'critical';
      } else if (health.score < 70) {
        health.status = 'warning';
      }

      this.recordMetric({
        name: 'system.health_score',
        value: health.score,
        unit: 'score',
        timestamp: new Date(),
        tags: { status: health.status }
      });

      return health;
    } catch (error) {
      return {
        status: 'critical',
        score: 0,
        uptime: 0,
        lastCheck: new Date(),
        issues: ['Erreur lors de la vérification de santé']
      };
    }
  }

  static setupAlert(
    condition: AlertCondition,
    callback: (metric: PerformanceMetric) => void
  ): () => void {
    const checkInterval = setInterval(async () => {
      try {
        const recentMetrics = await this.getRecentMetrics(condition.metric);
        const relevantMetrics = recentMetrics.filter(m => 
          m.timestamp > new Date(Date.now() - condition.duration * 1000)
        );

        if (relevantMetrics.length > 0) {
          const latestValue = relevantMetrics[relevantMetrics.length - 1].value;
          const shouldAlert = this.evaluateCondition(latestValue, condition);

          if (shouldAlert) {
            callback({
              name: `alert.${condition.metric}`,
              value: latestValue,
              unit: 'value',
              timestamp: new Date(),
              tags: { threshold: condition.threshold.toString() }
            });
          }
        }
      } catch (error) {
        console.error('Erreur lors de la vérification d\'alerte:', error);
      }
    }, 5000);

    return () => clearInterval(checkInterval);
  }

  static async getRecentMetrics(
    metricName?: string,
    timeRange: number = 3600
  ): Promise<PerformanceMetric[]> {
    try {
      const since = new Date(Date.now() - timeRange * 1000);
      
      let query = supabase
        .from('performance_metrics')
        .select('*')
        .gte('timestamp', since.toISOString())
        .order('timestamp', { ascending: false });

      if (metricName) {
        query = query.eq('name', metricName);
      }

      const { data, error } = await query.limit(1000);

      if (error) {
        throw new Error(`Erreur lors de la récupération des métriques: ${error.message}`);
      }

      return data.map(row => ({
        name: row.name,
        value: row.value,
        unit: row.unit,
        timestamp: new Date(row.timestamp),
        tags: row.tags
      }));
    } catch (error) {
      console.error('Erreur getRecentMetrics:', error);
      return [];
    }
  }

  static async generatePerformanceReport(timeRange: number = 86400): Promise<{
    summary: Record<string, any>;
    metrics: PerformanceMetric[];
    recommendations: string[];
  }> {
    try {
      const metrics = await this.getRecentMetrics(undefined, timeRange);
      const summary = this.calculateMetricsSummary(metrics);
      const recommendations = this.generateRecommendations(summary);

      return {
        summary,
        metrics,
        recommendations
      };
    } catch (error) {
      console.error('Erreur generatePerformanceReport:', error);
      throw new Error(`Échec de la génération du rapport: ${error}`);
    }
  }

  private static startAppPerformanceMonitoring(): void {
    if (typeof window !== 'undefined' && window.performance) {
      const originalAddEventListener = window.addEventListener;
      window.addEventListener = function(type: string, listener: any, options?: any) {
        if (type === 'focus') {
          const startTime = performance.now();
          const endListener = () => {
            const duration = performance.now() - startTime;
            MonitoringService.recordMetric({
              name: 'app.focus_duration',
              value: duration,
              unit: 'ms',
              timestamp: new Date()
            });
            listener.call(this, endListener);
          };
          return originalAddEventListener.call(this, type, endListener, options);
        }
        return originalAddEventListener.call(this, type, listener, options);
      };
    }

    if (typeof process !== 'undefined' && process.memoryUsage) {
      setInterval(() => {
        const memory = process.memoryUsage();
        this.recordMetric({
          name: 'memory.heap_used',
          value: memory.heapUsed,
          unit: 'bytes',
          timestamp: new Date()
        });
      }, 30000);
    }
  }

  private static async checkNetworkHealth(): Promise<boolean> {
    try {
      const start = performance.now();
      await fetch('/api/health', { method: 'HEAD' });
      const latency = performance.now() - start;
      return latency < 1000;
    } catch (error) {
      return false;
    }
  }

  private static async checkDatabaseHealth(): Promise<boolean> {
    try {
      const start = performance.now();
      const { error } = await supabase.from('stores').select('id').limit(1);
      const responseTime = performance.now() - start;
      return !error && responseTime < 500;
    } catch (error) {
      return false;
    }
  }

  private static checkMemoryUsage(): { healthy: boolean; critical: boolean; usage?: number } {
    try {
      if (typeof process !== 'undefined' && process.memoryUsage) {
        const memory = process.memoryUsage();
        const totalMemory = 1024 * 1024 * 1024;
        const usagePercent = (memory.heapUsed / totalMemory) * 100;
        
        return {
          healthy: usagePercent < 80,
          critical: usagePercent > 90,
          usage: usagePercent
        };
      }
      
      return { healthy: true, critical: false };
    } catch (error) {
      return { healthy: false, critical: false };
    }
  }

  private static async getRecentErrorRate(): Promise<number> {
    try {
      const since = new Date(Date.now() - 300000);
      
      const { data, error } = await supabase
        .from('audit_logs')
        .select('action')
        .gte('created_at', since.toISOString())
        .like('action', '%ERROR%');

      if (error) return 0;

      const totalRequests = await this.getTotalRecentRequests(since);
      return totalRequests > 0 ? (data.length / totalRequests) * 100 : 0;
    } catch (error) {
      return 0;
    }
  }

  private static async getTotalRecentRequests(since: Date): Promise<number> {
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('id', { count: 'exact' })
        .gte('created_at', since.toISOString());

      if (error) return 0;
      return data?.length || 0;
    } catch (error) {
      return 0;
    }
  }

  private static startMetricsFlush(): void {
    this.flushInterval = setInterval(() => {
      this.flushMetrics();
    }, 10000) as unknown as NodeJS.Timeout;
  }

  private static async flushMetrics(): Promise<void> {
    if (this.metricsBuffer.length === 0) return;

    try {
      const metrics = [...this.metricsBuffer];
      this.metricsBuffer = [];

      const { error } = await supabase
        .from('performance_metrics')
        .insert(metrics.map(metric => ({
          name: metric.name,
          value: metric.value,
          unit: metric.unit,
          timestamp: metric.timestamp.toISOString(),
          tags: metric.tags
        })));

      if (error) {
        console.error('Erreur lors du flush des métriques:', error);
        this.metricsBuffer.unshift(...metrics);
      }
    } catch (error) {
      console.error('Erreur flushMetrics:', error);
    }
  }

  private static evaluateCondition(value: number, condition: AlertCondition): boolean {
    switch (condition.operator) {
      case 'gt': return value > condition.threshold;
      case 'gte': return value >= condition.threshold;
      case 'lt': return value < condition.threshold;
      case 'lte': return value <= condition.threshold;
      case 'eq': return value === condition.threshold;
      default: return false;
    }
  }

  private static calculateMetricsSummary(metrics: PerformanceMetric[]): Record<string, any> {
    const summary: Record<string, any> = {};
    
    metrics.forEach(metric => {
      if (!summary[metric.name]) {
        summary[metric.name] = {
          count: 0,
          sum: 0,
          min: Infinity,
          max: -Infinity,
          avg: 0
        };
      }
      
      const stat = summary[metric.name];
      stat.count++;
      stat.sum += metric.value;
      stat.min = Math.min(stat.min, metric.value);
      stat.max = Math.max(stat.max, metric.value);
      stat.avg = stat.sum / stat.count;
    });

    return summary;
  }

  private static generateRecommendations(summary: Record<string, any>): string[] {
    const recommendations: string[] = [];

    if (summary['execution_time.api_calls']?.avg > 1000) {
      recommendations.push('Optimiser les appels API - temps de réponse élevé détecté');
    }

    if (summary['memory.heap_used']?.avg > 500 * 1024 * 1024) {
      recommendations.push('Surveiller l\'utilisation mémoire - croissance détectée');
    }

    if (summary['error.count']?.count > 10) {
      recommendations.push('Investiguer les erreurs fréquentes');
    }

    return recommendations;
  }

  static cleanup(): void {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
    
    this.flushMetrics();
  }
}