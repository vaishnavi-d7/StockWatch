import { AssistantResponse, CurrencyCode, Dashboard, Item, ItemInput, Movement, SeedResponse } from '../types';
import { formatMoney } from '../utils/currency';

const BASE = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${BASE}/api${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body.errors && typeof body.errors === 'object') {
        const details = Object.entries(body.errors)
          .map(([field, err]) => `${field}: ${String(err)}`)
          .join(', ');
        message = details || body.message || message;
      } else {
        message = body.message ?? message;
      }
    } catch {}
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function normalizeItem(item: Partial<Item>): Item {
  return {
    id: Number(item.id ?? 0),
    name: item.name ?? '',
    sku: item.sku ?? '',
    quantity: Number(item.quantity ?? 0),
    lowStockThreshold: Number(item.lowStockThreshold ?? 0),
    unit: item.unit ?? null,
    category: item.category || 'General',
    supplier: item.supplier ?? null,
    unitPrice: Number(item.unitPrice ?? 0),
    currency: item.currency === 'INR' ? 'INR' : 'USD',
    totalValue: Number(item.totalValue ?? 0),
    lowStock: Boolean(item.lowStock),
    outOfStock: Boolean(item.outOfStock ?? Number(item.quantity ?? 0) === 0),
    updatedAt: item.updatedAt ?? '',
  };
}

function normalizeDashboard(d: Partial<Dashboard>): Dashboard {
  const totalUsd = Number(d.totalInventoryValue ?? 0);
  return {
    totalItems: Number(d.totalItems ?? 0),
    lowStockCount: Number(d.lowStockCount ?? 0),
    outOfStockCount: Number(d.outOfStockCount ?? 0),
    totalUnits: Number(d.totalUnits ?? 0),
    totalInventoryValue: totalUsd,
    totalInventoryValueInr: Number(d.totalInventoryValueInr ?? totalUsd * 85),
    lowStockItems: Array.isArray(d.lowStockItems) ? d.lowStockItems.map(normalizeItem) : [],
    categoryBreakdown: Array.isArray(d.categoryBreakdown) ? d.categoryBreakdown : [],
    categories: Array.isArray(d.categories) ? d.categories : [],
    recentMovements: Array.isArray(d.recentMovements) ? d.recentMovements : [],
  };
}

async function answerLocally(question: string, preferredCurrency: CurrencyCode): Promise<AssistantResponse> {
  const q = question.trim();
  const lower = q.toLowerCase();
  const [dash, all] = await Promise.all([api.dashboard(), api.listItems()]);

  if (all.length === 0) {
    return {
      answer: 'Your inventory is currently empty. Add an item or click Load sample inventory on the Dashboard.',
      matchedItems: [],
      suggestions: ['What is low on stock?', 'What is the total inventory value?'],
    };
  }

  if (lower.includes('out of stock') || lower.includes('zero stock') || lower.includes('finished')) {
    const out = all.filter((i) => i.outOfStock);
    if (out.length === 0) {
      return { answer: 'Good news — no items are completely out of stock right now.', matchedItems: [], suggestions: [] };
    }
    const names = out.map((i) => `${i.name} (${i.sku})`).join(', ');
    return {
      answer: `${out.length} ${out.length === 1 ? 'item is' : 'items are'} out of stock: ${names}.`,
      matchedItems: out,
      suggestions: [],
    };
  }

  if (lower.includes('low') || lower.includes('restock') || lower.includes('reorder') || lower.includes('alert')) {
    const low = all.filter((i) => i.lowStock).sort((a, b) => a.quantity - b.quantity);
    if (low.length === 0) {
      return { answer: `All ${dash.totalItems} items are well stocked.`, matchedItems: [], suggestions: [] };
    }
    const summary = low.slice(0, 5).map((i) => `${i.name} (${i.quantity}${i.unit ? ` ${i.unit}` : ''})`).join(', ');
    return {
      answer: `${low.length} ${low.length === 1 ? 'item needs' : 'items need'} restocking (${dash.outOfStockCount} out of stock): ${summary}.`,
      matchedItems: low,
      suggestions: [],
    };
  }

  if (lower.includes('value') || lower.includes('worth') || lower.includes('total item') || lower.includes('total unit') || lower.includes('summary')) {
    const preferInr = preferredCurrency === 'INR' || lower.includes('inr') || lower.includes('rupee');
    const primary = preferInr
      ? `${formatMoney(dash.totalInventoryValueInr, 'INR')} (about ${formatMoney(dash.totalInventoryValue, 'USD')})`
      : `${formatMoney(dash.totalInventoryValue, 'USD')} (about ${formatMoney(dash.totalInventoryValueInr, 'INR')})`;
    return {
      answer: `You have ${dash.totalItems} items totaling ${dash.totalUnits} units, with a total inventory value of ${primary}. ${dash.lowStockCount} items are currently low on stock.`,
      matchedItems: [],
      suggestions: [],
    };
  }

  if (lower.includes('categor') || lower.includes('breakdown')) {
    const cats = dash.categoryBreakdown
      .map((c) => `${c.category}: ${c.itemCount} items, ${c.totalUnits} units, ${preferredCurrency === 'INR' ? formatMoney(c.totalValueInr, 'INR') : formatMoney(c.totalValue, 'USD')}`)
      .join('; ');
    return { answer: `Category breakdown — ${cats || 'No categories yet'}.`, matchedItems: [], suggestions: [] };
  }

  if (lower.includes('recent') || lower.includes('activity') || lower.includes('movement') || lower.includes('happened')) {
    const moves = dash.recentMovements
      .slice(0, 4)
      .map((m) => `${m.itemName} ${m.delta > 0 ? `+${m.delta}` : m.delta} (${m.reason})`)
      .join('; ');
    return { answer: moves ? `Latest stock movements: ${moves}.` : 'No stock movements recorded yet.', matchedItems: [], suggestions: [] };
  }

  const stopWords = new Set([
    'what', 'which', 'who', 'how', 'many', 'much', 'is', 'are', 'the', 'of', 'in', 'for', 'from',
    'do', 'we', 'have', 'any', 'show', 'me', 'check', 'tell', 'about', 'stock', 'price',
    'item', 'items', 'sku', 'status', 'total', 'units', 'unit', 'with', 'and', 'or',
  ]);
  const tokens = lower
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));
  const matched = tokens.length === 0 ? [] : all.filter((i) => {
    const hay = `${i.name} ${i.sku} ${i.category} ${i.supplier ?? ''}`.toLowerCase();
    return hay.includes(lower) || tokens.some((t) => hay.includes(t));
  });
  if (matched.length > 0) {
    if (matched.length === 1) {
      const i = matched[0];
      const status = i.outOfStock ? 'Out of stock' : i.lowStock ? 'Low stock' : 'In stock';
      return {
        answer: `${i.name} (SKU ${i.sku}, ${i.category}) has ${i.quantity}${i.unit ? ` ${i.unit}` : ''} — status: ${status}. Unit price: ${formatMoney(i.unitPrice, i.currency)}, total value: ${formatMoney(i.totalValue, i.currency)}.`,
        matchedItems: matched,
        suggestions: [],
      };
    }
    return {
      answer: `Found ${matched.length} matching items: ${matched.slice(0, 4).map((i) => i.name).join(', ')}.`,
      matchedItems: matched,
      suggestions: [],
    };
  }

  return {
    answer: `You have ${dash.totalItems} items (${dash.totalUnits} units) with ${dash.lowStockCount} low-stock alerts. Ask about low stock, total value, categories, recent activity, or any item/SKU.`,
    matchedItems: [],
    suggestions: [],
  };
}

export const api = {
  listItems: async (search = '', lowStock = false, category = '') => {
    const params = new URLSearchParams({
      search,
      lowStock: String(lowStock),
    });
    if (category && category !== 'All') {
      params.set('category', category);
    }
    const list = await request<Item[]>(`/items?${params.toString()}`);
    return Array.isArray(list) ? list.map(normalizeItem) : [];
  },
  getItem: async (id: number) => normalizeItem(await request<Item>(`/items/${id}`)),
  createItem: async (data: ItemInput) =>
    normalizeItem(await request<Item>('/items', { method: 'POST', body: JSON.stringify(data) })),
  updateItem: async (id: number, data: ItemInput) =>
    normalizeItem(await request<Item>(`/items/${id}`, { method: 'PUT', body: JSON.stringify(data) })),
  deleteItem: (id: number) => request<void>(`/items/${id}`, { method: 'DELETE' }),
  adjust: async (id: number, delta: number, reason: string) =>
    normalizeItem(await request<Item>(`/items/${id}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ delta, reason }),
    })),
  movements: async (id: number) => {
    const list = await request<Movement[]>(`/items/${id}/movements`);
    return Array.isArray(list) ? list : [];
  },
  dashboard: async () => normalizeDashboard(await request<Dashboard>('/dashboard')),
  seedDemo: () => request<SeedResponse>('/items/seed', { method: 'POST' }),
  exportCsvUrl: () => `${BASE}/api/items/export`,
  askAuron: async (question: string, preferredCurrency: CurrencyCode) => {
    try {
      const res = await request<AssistantResponse>('/assistant/ask', {
        method: 'POST',
        body: JSON.stringify({ question, preferredCurrency }),
      });
      return {
        answer: res.answer ?? '',
        matchedItems: Array.isArray(res.matchedItems) ? res.matchedItems.map(normalizeItem) : [],
        suggestions: Array.isArray(res.suggestions) ? res.suggestions : [],
      };
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      if (msg.includes('404') || msg.includes('No static resource')) {
        return answerLocally(question, preferredCurrency);
      }
      throw e;
    }
  },
};
