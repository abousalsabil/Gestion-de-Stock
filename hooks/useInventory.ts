import { useState, useEffect, useCallback } from 'react';
import { Category, Product, Variant, StockMovement, DashboardStats } from '../types';
import * as storage from '../services/storage';

export function useInventory() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      await storage.initializeDemoData();
      const [cats, prods, vars, movs] = await Promise.all([
        storage.loadCategories(),
        storage.loadProducts(),
        storage.loadVariants(),
        storage.loadMovements(),
      ]);
      setCategories(cats);
      setProducts(prods);
      setVariants(vars);
      setMovements(movs);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addStockMovement = useCallback(async (
    variantId: string,
    type: 'in' | 'out',
    quantity: number,
    notes?: string
  ) => {
    const movement: StockMovement = {
      id: Date.now().toString(),
      variantId,
      type,
      quantity,
      notes,
      createdAt: new Date().toISOString(),
    };

    const updatedVariants = variants.map(v => {
      if (v.id === variantId) {
        const newQuantity = type === 'in' 
          ? v.stockQuantity + quantity 
          : Math.max(0, v.stockQuantity - quantity);
        return { ...v, stockQuantity: newQuantity };
      }
      return v;
    });

    const updatedMovements = [movement, ...movements];
    
    setVariants(updatedVariants);
    setMovements(updatedMovements);
    
    await Promise.all([
      storage.saveVariants(updatedVariants),
      storage.saveMovements(updatedMovements),
    ]);
  }, [variants, movements]);

  const getVariantByCode = useCallback((code: string): Variant | undefined => {
    return variants.find(v => v.eanCode === code || v.qrCode === code);
  }, [variants]);

  const getDashboardStats = useCallback((): DashboardStats => {
    const lowStockVariants = variants.filter(v => {
      const product = products.find(p => p.id === v.productId);
      return product && v.stockQuantity < product.minStock;
    });

    const totalValue = variants.reduce((sum, v) => sum + (v.stockQuantity * v.unitPrice), 0);

    return {
      totalProducts: products.length,
      totalVariants: variants.length,
      lowStockCount: lowStockVariants.length,
      totalValue,
      recentMovements: movements.slice(0, 5),
    };
  }, [products, variants, movements]);

  const getProductWithVariants = useCallback((productId: string) => {
    const product = products.find(p => p.id === productId);
    const productVariants = variants.filter(v => v.productId === productId);
    return { product, variants: productVariants };
  }, [products, variants]);

  return {
    categories,
    products,
    variants,
    movements,
    loading,
    addStockMovement,
    getVariantByCode,
    getDashboardStats,
    getProductWithVariants,
    refresh: loadData,
  };
}
