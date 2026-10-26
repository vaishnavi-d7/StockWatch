import { Dashboard, Item, ItemInput, Movement } from '../types';

const BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body.message ?? message;
    } catch {}
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  listItems: (search = '', lowStock = false) =>
    request<Item[]>(`/items?search=${encodeURIComponent(search)}&lowStock=${lowStock}`),
  getItem: (id: number) => request<Item>(`/items/${id}`),
  createItem: (data: ItemInput) =>
    request<Item>('/items', { method: 'POST', body: JSON.stringify(data) }),
  updateItem: (id: number, data: ItemInput) =>
    request<Item>(`/items/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteItem: (id: number) => request<void>(`/items/${id}`, { method: 'DELETE' }),
  adjust: (id: number, delta: number, reason: string) =>
    request<Item>(`/items/${id}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ delta, reason }),
    }),
  movements: (id: number) => request<Movement[]>(`/items/${id}/movements`),
  dashboard: () => request<Dashboard>('/dashboard'),
};