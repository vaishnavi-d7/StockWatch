export type Item = {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  lowStockThreshold: number;
  unit: string | null;
  lowStock: boolean;
  updatedAt: string;
};

export type ItemInput = {
  name: string;
  sku: string;
  quantity: number;
  lowStockThreshold: number;
  unit: string;
};

export type Movement = {
  id: number;
  itemId: number;
  itemName: string;
  delta: number;
  reason: string;
  createdAt: string;
};

export type Dashboard = {
  totalItems: number;
  lowStockCount: number;
  recentMovements: Movement[];
};