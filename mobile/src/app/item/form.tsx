import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../api/client';
import { CurrencyCode, ItemInput } from '../../types';
import { showAlert } from '../../utils/alerts';
import { useAuron } from '../../utils/auron';
import { useCurrency } from '../../utils/currency';
import { CATEGORY_PRESETS } from '../../utils/format';

export default function ItemForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;
  const router = useRouter();
  const { currency: activeDisplayCurrency } = useCurrency();
  const { announce } = useAuron();

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('General');
  const [supplier, setSupplier] = useState('');
  const [unitPrice, setUnitPrice] = useState('0');
  const [itemCurrency, setItemCurrency] = useState<CurrencyCode>(activeDisplayCurrency);
  const [quantity, setQuantity] = useState('0');
  const [threshold, setThreshold] = useState('5');
  const [unit, setUnit] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    api.getItem(Number(id))
      .then((i) => {
        if (!active) return;
        setName(i.name);
        setSku(i.sku);
        setCategory(i.category || 'General');
        setSupplier(i.supplier ?? '');
        setUnitPrice(String(i.unitPrice ?? 0));
        setItemCurrency(i.currency ?? 'USD');
        setQuantity(String(i.quantity));
        setThreshold(String(i.lowStockThreshold));
        setUnit(i.unit ?? '');
      })
      .catch((e: any) => {
        if (active) showAlert('Error', e.message ?? 'Failed to load item');
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function save() {
    if (saving) return;
    if (!name.trim() || !sku.trim()) {
      showAlert('Missing info', 'Name and SKU are required.');
      return;
    }
    const parsedQuantity = quantity.trim() === '' ? 0 : Number(quantity);
    const parsedThreshold = threshold.trim() === '' ? 0 : Number(threshold);
    const parsedPrice = unitPrice.trim() === '' ? 0 : Number(unitPrice);

    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 0) {
      showAlert('Invalid quantity', 'Quantity must be a non-negative whole number.');
      return;
    }
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      showAlert('Invalid threshold', 'Low-stock threshold must be a non-negative whole number.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      showAlert('Invalid price', 'Unit price must be 0 or greater.');
      return;
    }

    const data: ItemInput = {
      name: name.trim(),
      sku: sku.trim(),
      quantity: parsedQuantity,
      lowStockThreshold: parsedThreshold,
      unit: unit.trim(),
      category: category.trim() || 'General',
      supplier: supplier.trim(),
      unitPrice: Number(parsedPrice.toFixed(2)),
      currency: itemCurrency,
    };
    setSaving(true);
    try {
      if (editing) {
        const updated = await api.updateItem(Number(id), data);
        announce(`Updated item ${updated.name} in ${updated.category}.`, 'action');
      } else {
        const created = await api.createItem(data);
        announce(
          `Added new item ${created.name}, quantity ${created.quantity}, in ${created.category}.`,
          created.lowStock ? 'alert' : 'action'
        );
      }
      router.back();
    } catch (e: any) {
      showAlert('Could not save', e.message ?? 'Unknown error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.label}>Name</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. A4 Paper Ream" />

        <Text style={styles.label}>SKU</Text>
        <TextInput
          style={styles.input}
          value={sku}
          onChangeText={setSku}
          autoCapitalize="characters"
          placeholder="e.g. PAP-001"
        />

        <Text style={styles.label}>Category</Text>
        <View style={styles.chips}>
          {CATEGORY_PRESETS.map((preset) => {
            const active = category.trim().toLowerCase() === preset.toLowerCase();
            return (
              <Pressable
                key={preset}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setCategory(preset)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{preset}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          style={[styles.input, { marginTop: 8 }]}
          value={category}
          onChangeText={setCategory}
          placeholder="Or type a custom category"
        />

        <Text style={styles.label}>Supplier (optional)</Text>
        <TextInput style={styles.input} value={supplier} onChangeText={setSupplier} placeholder="e.g. Staples Direct" />

        <Text style={styles.label}>Unit price ({itemCurrency === 'INR' ? '₹' : '$'})</Text>
        <View style={styles.priceRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={unitPrice}
            onChangeText={setUnitPrice}
            keyboardType="decimal-pad"
            placeholder="0.00"
          />
          <View style={styles.currencyGroup}>
            {(['INR', 'USD'] as const).map((code) => {
              const active = itemCurrency === code;
              return (
                <Pressable
                  key={code}
                  style={[styles.currencyBtn, active && styles.currencyBtnActive]}
                  onPress={() => setItemCurrency(code)}
                >
                  <Text style={[styles.currencyBtnText, active && styles.currencyBtnTextActive]}>
                    {code === 'INR' ? '₹ INR' : '$ USD'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={styles.label}>
          {editing ? 'Quantity (change it with +/- on the item page)' : 'Starting quantity'}
        </Text>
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
        <TextInput style={styles.input} value={unit} onChangeText={setUnit} placeholder="e.g. pcs, box, ream" />

        <Pressable style={[styles.save, saving && styles.saveDisabled]} onPress={save} disabled={saving}>
          <Text style={styles.saveText}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Create item'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, width: '100%', maxWidth: 680, alignSelf: 'center', paddingBottom: 32 },
  card: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  label: { marginTop: 12, marginBottom: 4, fontWeight: '600', color: '#0f172a' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, backgroundColor: '#ffffff' },
  disabled: { backgroundColor: '#f1f5f9', color: '#64748b' },
  priceRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  currencyGroup: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#f8fafc',
  },
  currencyBtn: { paddingHorizontal: 12, paddingVertical: 10 },
  currencyBtnActive: { backgroundColor: '#4f46e5' },
  currencyBtnText: { fontWeight: '600', color: '#334155', fontSize: 13 },
  currencyBtnTextActive: { color: '#ffffff' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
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
  save: { marginTop: 24, backgroundColor: '#4f46e5', borderRadius: 8, padding: 14, alignItems: 'center' },
  saveDisabled: { opacity: 0.6 },
  saveText: { color: 'white', fontWeight: '700' },
});
