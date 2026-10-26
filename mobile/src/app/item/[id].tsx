import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../api/client';
import { Item, Movement } from '../../types';

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const itemId = Number(id);
  const router = useRouter();
  const [item, setItem] = useState<Item | null>(null);
  const [history, setHistory] = useState<Movement[]>([]);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [i, h] = await Promise.all([api.getItem(itemId), api.movements(itemId)]);
      setItem(i);
      setHistory(h);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    }
  }, [itemId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function adjust(delta: number) {
    try {
      await api.adjust(itemId, delta, reason.trim() || 'Manual adjustment');
      setReason('');
      await load();
    } catch (e: any) {
      Alert.alert('Could not update stock', e.message);
    }
  }

  function confirmDelete() {
    Alert.alert('Delete item?', 'This also deletes its history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteItem(itemId);
            router.back();
          } catch (e: any) {
            Alert.alert('Error', e.message);
          }
        },
      },
    ]);
  }

  if (error) return <Text style={styles.error}>{error}</Text>;
  if (!item) return <Text style={styles.muted}>Loading...</Text>;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{item.name}</Text>
      <Text style={styles.muted}>SKU {item.sku}</Text>
      <Text style={[styles.qty, item.lowStock && styles.low]}>
        {item.quantity} {item.unit ?? ''}
      </Text>
      {item.lowStock && (
        <Text style={styles.low}>Low stock (alert at {item.lowStockThreshold} or fewer)</Text>
      )}

      <TextInput
        style={styles.input}
        placeholder="Reason (e.g. Sold, Restock)"
        value={reason}
        onChangeText={setReason}
      />
      <View style={styles.row}>
        {[-5, -1, 1, 5].map((d) => (
          <Pressable key={d} style={styles.btn} onPress={() => adjust(d)}>
            <Text style={styles.btnText}>{d > 0 ? `+${d}` : d}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.row}>
        <Pressable
          style={styles.secondary}
          onPress={() => router.push({ pathname: '/item/form', params: { id: String(item.id) } })}
        >
          <Text>Edit</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={confirmDelete}>
          <Text style={{ color: '#b91c1c' }}>Delete</Text>
        </Pressable>
      </View>

      <Text style={styles.heading}>History</Text>
      {history.length === 0 && <Text style={styles.muted}>No movements yet.</Text>}
      {history.slice(0, 50).map((m) => (
        <View key={m.id} style={styles.historyRow}>
          <Text style={{ fontWeight: '600', color: m.delta > 0 ? '#15803d' : '#b91c1c' }}>
            {m.delta > 0 ? `+${m.delta}` : m.delta}
          </Text>
          <Text style={{ flex: 1, marginLeft: 12 }}>{m.reason}</Text>
          <Text style={styles.muted}>{new Date(m.createdAt).toLocaleString()}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  qty: { fontSize: 40, fontWeight: '700', marginVertical: 8 },
  low: { color: '#b91c1c' },
  muted: { color: '#777' },
  error: { color: '#b91c1c', padding: 16 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, marginTop: 16 },
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btn: { flex: 1, backgroundColor: '#4f46e5', borderRadius: 8, padding: 12, alignItems: 'center' },
  btnText: { color: 'white', fontWeight: '700' },
  secondary: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, alignItems: 'center' },
  heading: { fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 8 },
  historyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ccc' },
});