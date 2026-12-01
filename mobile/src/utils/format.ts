import { Item } from '../types';

export const CATEGORY_PRESETS = [
  'General',
  'Electronics',
  'Office Supplies',
  'Packaging',
  'Hardware',
  'Consumables',
];

export const REASON_PRESETS = ['Restock', 'Sold', 'Damaged', 'Audit', 'Return'];

export function getStockStatus(item: Pick<Item, 'outOfStock' | 'lowStock'>): {
  label: string;
  bg: string;
  fg: string;
} {
  if (item.outOfStock) {
    return { label: 'Out of stock', bg: '#fee2e2', fg: '#991b1b' };
  }
  if (item.lowStock) {
    return { label: 'Low stock', bg: '#fef3c7', fg: '#92400e' };
  }
  return { label: 'In stock', bg: '#dcfce7', fg: '#166534' };
}
