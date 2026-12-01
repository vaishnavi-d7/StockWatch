import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '../../api/client';
import { Dashboard } from '../../types';
import { showAlert } from '../../utils/alerts';
import { useAuron } from '../../utils/auron';
import { formatMoney, useCurrency } from '../../utils/currency';
import { getStockStatus } from '../../utils/format';

function Stat({
  label,
  value,
  subValue,
  tone = 'indigo',
}: {
  label: string;
  value: string | number;
  subValue?: string;
  tone?: 'indigo' | 'warn' | 'emerald' | 'slate';
}) {
  return (
    <View
      style={[
        styles.stat,
        tone === 'warn' && styles.statWarn,
        tone === 'emerald' && styles.statEmerald,
        tone === 'slate' && styles.statSlate,
      ]}
    >
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {subValue ? <Text style={styles.statSub}>{subValue}</Text> : null}
    </View>
  );
}

export default function DashboardScreen() {
  const router = useRouter();
  const { currency } = useCurrency();
  const { announce } = useAuron();
  const lastAlertSignature = useRef<string>('');
  const [data, setData] = useState<Dashboard | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const announceLowStockIfChanged = useCallback(
    (d: Dashboard) => {
      const sig = `${d.totalItems}-${d.lowStockCount}-${d.outOfStockCount}`;
      if (d.lowStockCount > 0 && sig !== lastAlertSignature.current) {
        lastAlertSignature.current = sig;
        const outPart =
          d.outOfStockCount > 0 ? `, including ${d.outOfStockCount} out of stock` : '';
        announce(
          `Reminder: ${d.lowStockCount} ${d.lowStockCount === 1 ? 'item is' : 'items are'} low on stock${outPart}.`,
          'alert'
        );
      } else if (d.lowStockCount === 0) {
        lastAlertSignature.current = sig;
      }
    },
    [announce]
  );

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const d = await api.dashboard();
      setData(d);
      setError(null);
      if (isRefresh) {
        announce(`Dashboard refreshed. ${d.totalItems} items, ${d.lowStockCount} low-stock alerts.`, 'info');
      }
    } catch (e: any) {
      setError(e.message ?? 'Failed to load dashboard');
    } finally {
      if (isRefresh) setRefreshing(false);
    }
  }, [announce]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      api.dashboard()
        .then((d: Dashboard) => {
          if (!active) return;
          setData(d);
          setError(null);
          announceLowStockIfChanged(d);
        })
        .catch((e: any) => {
          if (!active) return;
          setError(e.message ?? 'Failed to load dashboard');
        });
      return () => {
        active = false;
      };
    }, [announceLowStockIfChanged])
  );

  async function handleSeedDemo() {
    if (seeding) return;
    setSeeding(true);
    try {
      const res = await api.seedDemo();
      await load();
      announce(
        `Loaded ${res.createdCount} sample inventory items. Check low stock alerts for restocking.`,
        'action'
      );
    } catch (e: any) {
      showAlert('Could not load sample inventory', e.message ?? 'Unknown error');
    } finally {
      setSeeding(false);
    }
  }

  if (error && !data) return <Text style={styles.error}>{error}</Text>;
  if (!data) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const categoryBreakdown = data.categoryBreakdown ?? [];
  const lowStockItems = data.lowStockItems ?? [];
  const recentMovements = data.recentMovements ?? [];

  const primaryValue =
    currency === 'INR'
      ? formatMoney(data.totalInventoryValueInr, 'INR')
      : formatMoney(data.totalInventoryValue, 'USD');
  const secondaryValue =
    currency === 'INR'
      ? `≈ ${formatMoney(data.totalInventoryValue, 'USD')} USD`
      : `≈ ${formatMoney(data.totalInventoryValueInr, 'INR')} INR`;

  const maxCategoryValue = Math.max(
    1,
    ...categoryBreakdown.map((c) =>
      Number(currency === 'INR' ? (c.totalValueInr ?? Number(c.totalValue ?? 0) * 85) : (c.totalValue ?? 0))
    )
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
    >
      {error && <Text style={styles.errorBanner}>{error}</Text>}

      <View style={styles.statsGrid}>
        <Stat label="Total items" value={data.totalItems} tone="indigo" />
        <Stat label="Total units" value={data.totalUnits} tone="slate" />
        <Stat
          label={data.outOfStockCount > 0 ? `Low stock (${data.outOfStockCount} out)` : 'Low stock'}
          value={data.lowStockCount}
          tone={data.lowStockCount > 0 ? 'warn' : 'slate'}
        />
        <Stat label="Inventory value" value={primaryValue} subValue={secondaryValue} tone="emerald" />
      </View>

      {data.totalItems === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Your inventory is empty</Text>
          <Text style={styles.muted}>
            Add your first item or load sample warehouse inventory to explore valuation, alerts, and stock history.
          </Text>
          <View style={styles.emptyActions}>
            <Pressable style={styles.primaryBtn} onPress={handleSeedDemo} disabled={seeding}>
              <Text style={styles.primaryBtnText}>{seeding ? 'Loading...' : 'Load sample inventory'}</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={() => router.push('/item/form')}>
              <Text style={styles.secondaryBtnText}>+ Create item</Text>
            </Pressable>
          </View>
        </View>
      )}

      {lowStockItems.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.heading}>Needs restock</Text>
            <Pressable onPress={() => router.push('/(tabs)/items')}>
              <Text style={styles.link}>View all items</Text>
            </Pressable>
          </View>
          {lowStockItems.map((item) => {
            const status = getStockStatus(item);
            return (
              <Pressable
                key={item.id}
                style={styles.alertRow}
                onPress={() => router.push({ pathname: '/item/[id]', params: { id: String(item.id) } })}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{item.name}</Text>
                  <Text style={styles.muted}>
                    {item.sku} · {item.category} · Alert at ≤ {item.lowStockThreshold}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: status.bg }]}>
                  <Text style={[styles.badgeText, { color: status.fg }]}>
                    {item.quantity}{item.unit ? ` ${item.unit}` : ''}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      {categoryBreakdown.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.heading}>Category breakdown</Text>
          <View style={styles.card}>
            {categoryBreakdown.map((cat) => {
              const catVal = Number(
                currency === 'INR' ? (cat.totalValueInr ?? Number(cat.totalValue ?? 0) * 85) : (cat.totalValue ?? 0)
              );
              const pct = Math.max(6, Math.round((catVal / maxCategoryValue) * 100));
              return (
                <View key={cat.category} style={styles.catRow}>
                  <View style={styles.catMeta}>
                    <Text style={styles.rowTitle}>{cat.category}</Text>
                    <Text style={styles.muted}>
                      {cat.itemCount} {cat.itemCount === 1 ? 'item' : 'items'} · {cat.totalUnits} units · {formatMoney(catVal, currency)}
                    </Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${pct}%` }]} />
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.heading}>Recent activity</Text>
        <View style={styles.card}>
          {recentMovements.length === 0 ? (
            <Text style={styles.muted}>No activity yet.</Text>
          ) : (
            recentMovements.map((m) => (
              <View key={m.id} style={styles.activity}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{m.itemName}</Text>
                  <Text style={styles.muted}>{m.reason}</Text>
                </View>
                <View style={styles.activityRight}>
                  <Text style={m.delta > 0 ? styles.plus : styles.minus}>
                    {m.delta > 0 ? `+${m.delta}` : m.delta}
                  </Text>
                  <Text style={styles.timeText}>{new Date(m.createdAt).toLocaleDateString()}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, width: '100%', maxWidth: 960, alignSelf: 'center', paddingBottom: 32 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stat: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 150,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#e0e7ff',
  },
  statWarn: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  statEmerald: { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' },
  statSlate: { backgroundColor: '#ffffff', borderColor: '#e2e8f0' },
  statValue: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  statLabel: { color: '#475569', marginTop: 4, fontSize: 13 },
  statSub: { color: '#047857', marginTop: 2, fontSize: 12, fontWeight: '500' },
  section: { marginTop: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  heading: { fontSize: 17, fontWeight: '700', color: '#0f172a', marginBottom: 8 },
  link: { color: '#4f46e5', fontWeight: '600', marginBottom: 8 },
  card: { backgroundColor: '#ffffff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  emptyCard: {
    marginTop: 20,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  emptyActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  primaryBtn: { backgroundColor: '#4f46e5', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10 },
  primaryBtnText: { color: '#ffffff', fontWeight: '600' },
  secondaryBtn: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10 },
  secondaryBtnText: { color: '#0f172a', fontWeight: '600' },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
  },
  rowTitle: { fontWeight: '600', color: '#0f172a' },
  badge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontWeight: '700', fontSize: 13 },
  catRow: { marginBottom: 12 },
  catMeta: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  barTrack: { height: 6, backgroundColor: '#e2e8f0', borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#4f46e5', borderRadius: 3 },
  activity: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#e2e8f0',
  },
  activityRight: { alignItems: 'flex-end' },
  plus: { color: '#15803d', fontWeight: '700', fontSize: 15 },
  minus: { color: '#b91c1c', fontWeight: '700', fontSize: 15 },
  timeText: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  muted: { color: '#64748b', fontSize: 13 },
  error: { color: '#b91c1c', padding: 16 },
  errorBanner: { color: '#b91c1c', marginBottom: 12 },
});
