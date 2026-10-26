import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api } from '../../api/client';
import { Dashboard } from '../../types';

function Stat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <View style={[styles.stat, warn && styles.statWarn]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function DashboardScreen() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      api.dashboard()
        .then((d: Dashboard) => { setData(d); setError(null); })
        .catch((e: any) => setError(e.message));
    }, [])
  );

  if (error) return <Text style={styles.error}>{error}</Text>;
  if (!data) return <ActivityIndicator style={{ marginTop: 40 }} />;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Stat label="Total items" value={data.totalItems} />
        <Stat label="Low stock" value={data.lowStockCount} warn={data.lowStockCount > 0} />
      </View>
      <Text style={styles.heading}>Recent activity</Text>
      <FlatList
        data={data.recentMovements}
        keyExtractor={(m) => String(m.id)}
        ListEmptyComponent={<Text style={styles.muted}>No activity yet.</Text>}
        renderItem={({ item: m }) => (
          <View style={styles.activity}>
            <Text style={styles.activityName}>{m.itemName}</Text>
            <Text style={m.delta > 0 ? styles.plus : styles.minus}>
              {m.delta > 0 ? `+${m.delta}` : m.delta} · {m.reason}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  row: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, padding: 16, borderRadius: 12, backgroundColor: '#eef2ff' },
  statWarn: { backgroundColor: '#fee2e2' },
  statValue: { fontSize: 28, fontWeight: '700' },
  statLabel: { color: '#555' },
  heading: { fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 8 },
  activity: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ccc' },
  activityName: { fontWeight: '600' },
  plus: { color: '#15803d' },
  minus: { color: '#b91c1c' },
  muted: { color: '#777' },
  error: { color: '#b91c1c', padding: 16 },
});