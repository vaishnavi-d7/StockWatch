import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, FlatList, Linking, Platform, Pressable, RefreshControl,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '../../api/client';
import { Item } from '../../types';
import { showAlert } from '../../utils/alerts';
import { useAuron } from '../../utils/auron';
import { formatConvertedMoney, formatMoney, useCurrency } from '../../utils/currency';
import { CATEGORY_PRESETS, getStockStatus } from '../../utils/format';

export default function ItemsScreen() {
  const router = useRouter();
  const { currency } = useCurrency();
  const { announce } = useAuron();
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [categories, setCategories] = useState<string[]>(['All', ...CATEGORY_PRESETS]);
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchItems = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const list = await api.listItems(debouncedSearch, lowOnly, category);
      setItems(list);
      setError(null);
    } catch (e: any) {
      setError(e.message ?? 'Failed to load items');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [debouncedSearch, lowOnly, category]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      Promise.all([
        api.listItems(debouncedSearch, lowOnly, category),
        api.dashboard().catch(() => null),
      ])
        .then(([list, dash]) => {
          if (!active) return;
          setItems(list);
          if (dash?.categories) {
            const merged = Array.from(new Set(['All', ...CATEGORY_PRESETS, ...dash.categories]));
            setCategories(merged);
          }
          setError(null);
        })
        .catch((e: any) => {
          if (!active) return;
          setError(e.message ?? 'Failed to load items');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [debouncedSearch, lowOnly, category])
  );

  async function handleExportCsv() {
    const url = api.exportCsvUrl();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Export failed (${res.status})`);
        const blob = await res.blob();
        const objectUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = 'stockwatch-inventory.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(objectUrl);
        announce('Exported inventory report to CSV.', 'action');
      } catch (e: any) {
        showAlert('Export failed', e.message ?? 'Could not download CSV');
      }
      return;
    }
    await Linking.openURL(url);
    announce('Opened inventory CSV export.', 'action');
  }

  async function handleSeedDemo() {
    if (seeding) return;
    setSeeding(true);
    try {
      const res = await api.seedDemo();
      await fetchItems();
      announce(`Loaded ${res.createdCount} sample inventory items.`, 'action');
    } catch (e: any) {
      showAlert('Error', e.message ?? 'Failed to load sample inventory');
    } finally {
      setSeeding(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.container}>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.input}
            placeholder="Search by name or SKU"
            value={search}
            onChangeText={setSearch}
          />
          <Pressable style={styles.exportBtn} onPress={handleExportCsv}>
            <Text style={styles.exportBtnText}>Export CSV</Text>
          </Pressable>
        </View>

        <View style={styles.chipsRow}>
          {categories.map((cat) => {
            const active = cat === category;
            return (
              <Pressable
                key={cat}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setCategory(cat)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.filter}>
          <Text style={styles.filterLabel}>Low stock only</Text>
          <Switch value={lowOnly} onValueChange={setLowOnly} />
        </View>

        {error && <Text style={styles.error}>{error}</Text>}
        {loading && <ActivityIndicator style={{ marginVertical: 12 }} />}

        <FlatList
          data={items}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchItems(true)} />}
          ListEmptyComponent={
            loading ? undefined : (
              <View style={styles.emptyWrap}>
                <Text style={styles.muted}>No items found.</Text>
                {!search && !lowOnly && category === 'All' && (
                  <Pressable style={styles.seedBtn} onPress={handleSeedDemo} disabled={seeding}>
                    <Text style={styles.seedBtnText}>
                      {seeding ? 'Loading...' : 'Load sample inventory'}
                    </Text>
                  </Pressable>
                )}
              </View>
            )
          }
          renderItem={({ item }) => {
            const status = getStockStatus(item);
            return (
              <Pressable
                style={styles.card}
                onPress={() => router.push({ pathname: '/item/[id]', params: { id: String(item.id) } })}
              >
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.muted}>
                    {item.sku} · {item.category}{item.supplier ? ` · ${item.supplier}` : ''}
                  </Text>
                  {item.unitPrice > 0 && (
                    <Text style={styles.priceText}>
                      {formatConvertedMoney(item.unitPrice, item.currency, currency)} / unit · Value {formatConvertedMoney(item.totalValue, item.currency, currency)}
                      {item.currency !== currency ? ` (${formatMoney(item.unitPrice, item.currency)} native)` : ''}
                    </Text>
                  )}
                </View>
                <View style={styles.rightCol}>
                  <View style={[styles.badge, { backgroundColor: status.bg }]}>
                    <Text style={[styles.badgeText, { color: status.fg }]}>
                      {item.quantity}{item.unit ? ` ${item.unit}` : ''}
                    </Text>
                  </View>
                  <Text style={[styles.statusMini, { color: status.fg }]}>{status.label}</Text>
                </View>
              </Pressable>
            );
          }}
        />

        <Pressable style={styles.fab} onPress={() => router.push('/item/form')}>
          <Text style={styles.fabText}>+ Add item</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  container: { flex: 1, padding: 16, width: '100%', maxWidth: 960, alignSelf: 'center' },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 10,
  },
  exportBtn: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  exportBtnText: { fontWeight: '600', color: '#0f172a' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: { backgroundColor: '#4f46e5', borderColor: '#4f46e5' },
  chipText: { color: '#334155', fontSize: 13, lineHeight: 18, fontWeight: '500' },
  chipTextActive: { color: '#ffffff', fontWeight: '600' },
  filter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 12 },
  filterLabel: { color: '#0f172a', fontWeight: '500' },
  listContent: { paddingBottom: 88 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
  },
  name: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  muted: { color: '#64748b', fontSize: 13, marginTop: 2 },
  priceText: { color: '#475569', fontSize: 12, marginTop: 4 },
  rightCol: { alignItems: 'flex-end', gap: 4 },
  badge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontWeight: '700' },
  statusMini: { fontSize: 11, fontWeight: '600' },
  emptyWrap: { alignItems: 'center', paddingVertical: 24, gap: 12 },
  seedBtn: { backgroundColor: '#eef2ff', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 },
  seedBtnText: { color: '#4f46e5', fontWeight: '600' },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    backgroundColor: '#4f46e5',
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  fabText: { color: 'white', fontWeight: '600' },
  error: { color: '#b91c1c', marginBottom: 8 },
});
