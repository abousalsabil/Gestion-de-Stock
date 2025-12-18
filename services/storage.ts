import AsyncStorage from '@react-native-async-storage/async-storage';
import { Category, Product, Variant, StockMovement } from '../types';

const KEYS = {
  CATEGORIES: '@mercerie_categories',
  PRODUCTS: '@mercerie_products',
  VARIANTS: '@mercerie_variants',
  MOVEMENTS: '@mercerie_movements',
};

export async function loadCategories(): Promise<Category[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.CATEGORIES);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading categories:', error);
    return [];
  }
}

export async function saveCategories(categories: Category[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.CATEGORIES, JSON.stringify(categories));
  } catch (error) {
    console.error('Error saving categories:', error);
  }
}

export async function loadProducts(): Promise<Product[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.PRODUCTS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading products:', error);
    return [];
  }
}

export async function saveProducts(products: Product[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.PRODUCTS, JSON.stringify(products));
  } catch (error) {
    console.error('Error saving products:', error);
  }
}

export async function loadVariants(): Promise<Variant[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.VARIANTS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading variants:', error);
    return [];
  }
}

export async function saveVariants(variants: Variant[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.VARIANTS, JSON.stringify(variants));
  } catch (error) {
    console.error('Error saving variants:', error);
  }
}

export async function loadMovements(): Promise<StockMovement[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.MOVEMENTS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading movements:', error);
    return [];
  }
}

export async function saveMovements(movements: StockMovement[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.MOVEMENTS, JSON.stringify(movements));
  } catch (error) {
    console.error('Error saving movements:', error);
  }
}

export async function initializeDemoData(): Promise<void> {
  const categories = await loadCategories();
  if (categories.length === 0) {
    const demoCategories: Category[] = [
      { id: '1', name: 'Tissus', icon: 'content-cut', createdAt: new Date().toISOString() },
      { id: '2', name: 'Fils', icon: 'hexagon-multiple', createdAt: new Date().toISOString() },
      { id: '3', name: 'Boutons', icon: 'circle', createdAt: new Date().toISOString() },
      { id: '4', name: 'Aiguilles', icon: 'needle', createdAt: new Date().toISOString() },
    ];
    await saveCategories(demoCategories);

    const demoProducts: Product[] = [
      {
        id: 'p1',
        categoryId: '2',
        name: 'Fil Guttermann',
        reference: 'GUT-100',
        description: 'Fil polyester haute qualité',
        unitType: 'piece',
        minStock: 5,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'p2',
        categoryId: '1',
        name: 'Tissu Coton Bio',
        reference: 'COT-001',
        description: 'Coton biologique certifié',
        unitType: 'meter',
        minStock: 10,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'p3',
        categoryId: '3',
        name: 'Boutons Nacre',
        reference: 'BTN-NAC',
        description: 'Boutons en nacre naturelle',
        unitType: 'piece',
        minStock: 20,
        createdAt: new Date().toISOString(),
      },
    ];
    await saveProducts(demoProducts);

    const demoVariants: Variant[] = [
      {
        id: 'v1',
        productId: 'p1',
        name: 'Rouge Cardinal',
        eanCode: '4005500110040',
        stockQuantity: 15,
        unitPrice: 3.50,
        location: 'A1-R3',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'v2',
        productId: 'p1',
        name: 'Bleu Marine',
        eanCode: '4005500110057',
        stockQuantity: 8,
        unitPrice: 3.50,
        location: 'A1-R3',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'v3',
        productId: 'p1',
        name: 'Noir',
        eanCode: '4005500110064',
        stockQuantity: 3,
        unitPrice: 3.50,
        location: 'A1-R3',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'v4',
        productId: 'p2',
        name: 'Blanc Naturel',
        eanCode: '3661234567890',
        stockQuantity: 25.5,
        unitPrice: 12.90,
        location: 'B2-E1',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'v5',
        productId: 'p3',
        name: '12mm',
        eanCode: '3760123456789',
        stockQuantity: 45,
        unitPrice: 0.80,
        location: 'C3-T2',
        createdAt: new Date().toISOString(),
      },
    ];
    await saveVariants(demoVariants);
  }
}
