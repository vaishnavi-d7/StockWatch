import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../api/client';
import { ItemInput } from '../../types';

export default function ItemForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;
  const router = useRouter();

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [quantity, setQuantity] = useState('0');
  const [threshold, setThreshold] = useState('5');
  const [unit, setUnit] = useState('');

  useEffect(() => {
    if (!id) return;
    api.getItem(Number(id))
      .then((i: any) => {
        setName(i.name);
        setSku(i.sku);
        setQuantity(String(i.quantity));
        setThreshold(String(i.lowStockThreshold));
        setUnit(i.unit ?? '');
      })
      .catch((e: any) => Alert.alert('Error', e.message));
  }, [id]);

  async function save() {
    if (!name.trim() || !sku.trim()) {
      Alert.alert('Missing info', 'Name and SKU are required.');
      return;
    }
    const data: ItemInput = {
      name: name.trim(),
      sku: sku.trim(),
      quantity: Number(quantity) || 0,
      lowStockThreshold: Number(threshold) || 0,
      unit: unit.trim(),
    };
    try {
      if (editing) await api.updateItem(Number(id), data);
      else await api.createItem(data);
      router.back();
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.label}>Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} />
      <Text style={styles.label}>SKU</Text>
      <TextInput style={styles.input} value={sku} onChangeText={setSku} autoCapitalize="characters" />
      <Text style={styles.label}>{editing ? 'Quantity (change it with +/- on the item page)' : 'Starting quantity'}</Text>
      <TextInput
        style={[styles.input, editing && styles.disabled]}
        value={quantity}
        onChangeText={setQuantity}
        keyboardType="number-pad"
        editable={!editing}
      />
      <Text style={styles.label}>Low-stock threshold</Text>
      <TextInput style={styles.input} value={threshold} onChangeText={setThreshold} keyboardType="number-pad" />
      <Text style={styles.label}>Unit (optional)</Text>
      <TextInput style={styles.input} value={unit} onChangeText={setUnit} />
      <Pressable style={styles.save} onPress={save}>
        <Text style={styles.saveText}>{editing ? 'Save changes' : 'Create item'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  label: { marginTop: 12, marginBottom: 4, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10 },
  disabled: { backgroundColor: '#f1f5f9', color: '#777' },
  save: { marginTop: 24, backgroundColor: '#4f46e5', borderRadius: 8, padding: 14, alignItems: 'center' },
  saveText: { color: 'white', fontWeight: '700' },
});