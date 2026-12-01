import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../api/client';
import { Item, Movement } from '../../types';
import { confirmAction, showAlert } from '../../utils/alerts';
import { useAuron } from '../../utils/auron';
import { formatConvertedMoney, formatMoney, useCurrency } from '../../utils/currency';
import { getStockStatus, REASON_PRESETS } from '../../utils/format';

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currency } = useCurrency();
  const { announce } = useAuron();
  const itemId = Number(id);
  const validId = Number.isInteger(itemId) && itemId > 0;
  const router = useRouter();
  const [item, setItem] = useState<Item | null>(null);
  const [history, setHistory] = useState<Movement[]>([]);
  const [reason, setReason] = useState('');
  const [customAmount, setCustomAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!validId) {
      setError('Invalid item ID');
      return;
    }
    try {
      const [i, h] = await Promise.all([api.getItem(itemId), api.movements(itemId)]);
      setItem(i);
      setHistory(h);
      setError(null);
    } catch (e: any) {
      setError(e.message ?? 'Failed to load item');
    }
  }, [itemId, validId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function adjust(delta: number, overrideReason?: string) {
    if (busy || !validId) return;
    setBusy(true);
    try {
      const usedReason = overrideReason ?? (reason.trim() || 'Manual adjustment');
      const updated = await api.adjust(itemId, delta, usedReason);
      setReason('');
      setCustomAmount('');
      await load();
      const deltaLabel = delta > 0 ? `+${delta}` : String(delta);
      const alertSuffix = updated.outOfStock
        ? ' Alert: item is now out of stock.'
        : updated.lowStock
          ? ' Reminder: item is still low on stock.'
          : '';
      announce(
        `Updated ${updated.name} by ${deltaLabel} for ${usedReason}. Stock is now ${updated.quantity}.${alertSuffix}`,
        updated.lowStock ? 'alert' : 'action'
      );
    } catch (e: any) {
      showAlert('Could not update stock', e.message ?? 'Unknown error');
    } finally {
      setBusy(false);
    }
  }

  function handleCustomAdjust(sign: 1 | -1) {
    const qty = Number(customAmount);
    if (!Number.isInteger(qty) || qty <= 0) {
      showAlert('Invalid amount', 'Enter a positive whole number.');
      return;
    }
    void adjust(sign * qty);
  }

  function confirmDelete() {
    if (busy || !validId) return;
    const deletedName = item?.name ?? 'item';
    confirmAction('Delete item?', 'This also deletes its history.', async () => {
      setBusy(true);
      try {
        await api.deleteItem(itemId);
        announce(`Deleted ${deletedName} from inventory.`, 'action');
        router.back();
      } catch (e: any) {
        showAlert('Error', e.message ?? 'Failed to delete item');
      } finally {
        setBusy(false);
      }
    });
  }

  if (error) return <Text style={styles.error}>{error}</Text>;
  if (!item) return <Text style={[styles.muted, { padding: 16 }]}>Loading...</Text>;

  const status = getStockStatus(item);
  const restockTarget = item.lowStockThreshold + 5;
  const restockDelta = Math.max(0, restockTarget - item.quantity);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{item.name}</Text>
            <Text style={styles.muted}>
              SKU {item.sku} · {item.category}{item.supplier ? ` · ${item.supplier}` : ''}
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: status.bg }]}>
            <Text style={[styles.badgeText, { color: status.fg }]}>{status.label}</Text>
          </View>
        </View>

        <Text style={[styles.qty, item.lowStock && styles.low]}>
          {item.quantity}{item.unit ? ` ${item.unit}` : ''}
        </Text>

        <View style={styles.metaGrid}>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Unit price</Text>
            <Text style={styles.metaVal}>
              {formatConvertedMoney(item.unitPrice, item.currency, currency)}
            </Text>
            {item.currency !== currency && (
              <Text style={styles.metaSub}>{formatMoney(item.unitPrice, item.currency)} native</Text>
            )}
          </View>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Total value</Text>
            <Text style={styles.metaVal}>
              {formatConvertedMoney(item.totalValue, item.currency, currency)}
            </Text>
            {item.currency !== currency && (
              <Text style={styles.metaSub}>{formatMoney(item.totalValue, item.currency)} native</Text>
            )}
          </View>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Alert threshold</Text>
            <Text style={styles.metaVal}>≤ {item.lowStockThreshold}</Text>
          </View>
        </View>

        {item.lowStock && restockDelta > 0 && (
          <Pressable
            style={[styles.restockBanner, busy && styles.disabled]}
            onPress={() => adjust(restockDelta, 'Restock to target')}
            disabled={busy}
          >
            <Text style={styles.restockBannerText}>
              Quick restock +{restockDelta} to reach target ({restockTarget})
            </Text>
          </Pressable>
        )}

        <Text style={styles.subHeading}>Adjust stock</Text>
        <View style={styles.presets}>
          {REASON_PRESETS.map((preset) => {
            const active = reason.trim().toLowerCase() === preset.toLowerCase();
            return (
              <Pressable
                key={preset}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setReason(preset)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{preset}</Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          style={styles.input}
          placeholder="Reason (e.g. Sold, Restock)"
          value={reason}
          onChangeText={setReason}
        />

        <View style={styles.row}>
          {[-5, -1, 1, 5].map((d) => (
            <Pressable
              key={d}
              style={[styles.btn, d < 0 && styles.btnMinus, busy && styles.disabled]}
              onPress={() => adjust(d)}
              disabled={busy}
            >
              <Text style={styles.btnText}>{d > 0 ? `+${d}` : d}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.customRow}>
          <TextInput
            style={styles.customInput}
            placeholder="Custom qty"
            value={customAmount}
            onChangeText={setCustomAmount}
            keyboardType="number-pad"
          />
          <Pressable
            style={[styles.customBtnMinus, busy && styles.disabled]}
            onPress={() => handleCustomAdjust(-1)}
            disabled={busy}
          >
            <Text style={styles.btnText}>Remove</Text>
          </Pressable>
          <Pressable
            style={[styles.customBtnPlus, busy && styles.disabled]}
            onPress={() => handleCustomAdjust(1)}
            disabled={busy}
          >
            <Text style={styles.btnText}>Add</Text>
          </Pressable>
        </View>

        <View style={styles.row}>
          <Pressable
            style={styles.secondary}
            onPress={() => router.push({ pathname: '/item/form', params: { id: String(item.id) } })}
            disabled={busy}
          >
            <Text style={styles.secondaryText}>Edit item</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={confirmDelete} disabled={busy}>
            <Text style={{ color: '#b91c1c', fontWeight: '600' }}>Delete</Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.card, { marginTop: 16 }]}>
        <Text style={styles.heading}>History</Text>
        {history.length === 0 && <Text style={styles.muted}>No movements yet.</Text>}
        {history.slice(0, 50).map((m) => (
          <View key={m.id} style={styles.historyRow}>
            <Text style={{ fontWeight: '700', minWidth: 44, color: m.delta > 0 ? '#15803d' : '#b91c1c' }}>
              {m.delta > 0 ? `+${m.delta}` : m.delta}
            </Text>
            <Text style={{ flex: 1, marginLeft: 8, color: '#0f172a' }}>{m.reason}</Text>
            <Text style={styles.muted}>{new Date(m.createdAt).toLocaleString()}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, width: '100%', maxWidth: 720, alignSelf: 'center', paddingBottom: 32 },
  card: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  badge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { fontWeight: '700', fontSize: 12 },
  qty: { fontSize: 38, fontWeight: '700', marginVertical: 10, color: '#0f172a' },
  low: { color: '#b91c1c' },
  metaGrid: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  metaBox: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  metaLabel: { fontSize: 12, color: '#64748b' },
  metaVal: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginTop: 2 },
  metaSub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  restockBanner: {
    backgroundColor: '#eef2ff',
    borderColor: '#c7d2fe',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  restockBannerText: { color: '#4338ca', fontWeight: '700' },
  subHeading: { fontSize: 14, fontWeight: '700', color: '#0f172a', marginTop: 4, marginBottom: 8 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipActive: { backgroundColor: '#4f46e5', borderColor: '#4f46e5' },
  chipText: { fontSize: 12, color: '#334155', fontWeight: '500' },
  chipTextActive: { color: '#ffffff', fontWeight: '600' },
  muted: { color: '#64748b', fontSize: 13 },
  error: { color: '#b91c1c', padding: 16 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, marginTop: 10 },
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btn: { flex: 1, backgroundColor: '#4f46e5', borderRadius: 8, padding: 12, alignItems: 'center' },
  btnMinus: { backgroundColor: '#0f172a' },
  disabled: { opacity: 0.6 },
  btnText: { color: 'white', fontWeight: '700' },
  customRow: { flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center' },
  customInput: {
    flex: 1.2,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
  },
  customBtnMinus: { flex: 1, backgroundColor: '#b91c1c', borderRadius: 8, padding: 11, alignItems: 'center' },
  customBtnPlus: { flex: 1, backgroundColor: '#15803d', borderRadius: 8, padding: 11, alignItems: 'center' },
  secondary: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  secondaryText: { color: '#0f172a', fontWeight: '600' },
  heading: { fontSize: 17, fontWeight: '700', color: '#0f172a', marginBottom: 8 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#e2e8f0',
  },
});
