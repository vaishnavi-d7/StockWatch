export type CurrencyCode = 'USD' | 'INR';

export type Item = {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  lowStockThreshold: number;
  unit: string | null;
  category: string;
  supplier: string | null;
  unitPrice: number;
  currency: CurrencyCode;
  totalValue: number;
  lowStock: boolean;
  outOfStock: boolean;
  updatedAt: string;
};

export type ItemInput = {
  name: string;
  sku: string;
  quantity: number;
  lowStockThreshold: number;
  unit: string;
  category: string;
  supplier: string;
  unitPrice: number;
  currency: CurrencyCode;
};

export type Movement = {
  id: number;
  itemId: number;
  itemName: string;
  delta: number;
  reason: string;
  createdAt: string;
};

export type CategorySummary = {
  category: string;
  itemCount: number;
  totalUnits: number;
  totalValue: number;
  totalValueInr: number;
};

export type Dashboard = {
  totalItems: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalUnits: number;
  totalInventoryValue: number;
  totalInventoryValueInr: number;
  lowStockItems: Item[];
  categoryBreakdown: CategorySummary[];
  categories: string[];
  recentMovements: Movement[];
};

export type SeedResponse = {
  createdCount: number;
  items: Item[];
};

export type AssistantResponse = {
  answer: string;
  matchedItems: Item[];
  suggestions: string[];
};
