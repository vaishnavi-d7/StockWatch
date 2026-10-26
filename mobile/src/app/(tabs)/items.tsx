import { useCallback, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '../../api/client';
import { Item } from '../../types';

export default function ItemsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      api.listItems(search, lowOnly)
        .then((list: Item[]) => { setItems(list); setError(null); })
        .catch((e: any) => setError(e.message))
        .finally(() => setLoading(false));
    }, [search, lowOnly])
  );

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder="Search by name or SKU"
        value={search}
        onChangeText={setSearch}
      />
      <View style={styles.filter}>
        <Text>Low stock only</Text>
        <Switch value={lowOnly} onValueChange={setLowOnly} />
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
      {loading && <ActivityIndicator />}

      <FlatList
        data={items}
        keyExtractor={(i) => String(i.id)}
        ListEmptyComponent={loading ? undefined : <Text style={styles.muted}>No items found.</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => router.push({ pathname: '/item/[id]', params: { id: String(item.id) } })}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.muted}>{item.sku}</Text>
            </View>
            <View style={item.lowStock ? styles.badgeLow : styles.badgeOk}>
              <Text style={styles.badgeText}>
                {item.quantity} {item.unit ?? ''}
              </Text>
            </View>
          </Pressable>
        )}
      />

      <Pressable style={styles.fab} onPress={() => router.push('/item/form')}>
        <Text style={styles.fabText}>+ Add item</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10 },
  filter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 12 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 10, backgroundColor: '#f8fafc', marginBottom: 8 },
  name: { fontSize: 16, fontWeight: '600' },
  muted: { color: '#777' },
  badgeOk: { backgroundColor: '#dcfce7', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  badgeLow: { backgroundColor: '#fee2e2', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontWeight: '600' },
  fab: { position: 'absolute', right: 16, bottom: 16, backgroundColor: '#4f46e5', borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12 },
  fabText: { color: 'white', fontWeight: '600' },
  error: { color: '#b91c1c', marginBottom: 8 },
});