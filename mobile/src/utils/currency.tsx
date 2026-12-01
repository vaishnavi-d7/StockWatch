import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { CurrencyCode } from '../types';

export const USD_TO_INR = 85;
const STORAGE_KEY = 'stockwatch_display_currency';

type CurrencyContextValue = {
  currency: CurrencyCode;
  setCurrency: (next: CurrencyCode) => void;
};

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: 'INR',
  setCurrency: () => {},
});

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyCode>('INR');

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'USD' || saved === 'INR') {
        setCurrencyState(saved);
      }
    }
  }, []);

  function setCurrency(next: CurrencyCode) {
    setCurrencyState(next);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  }

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}

export function convertCurrency(
  amount: number | null | undefined,
  from: CurrencyCode,
  to: CurrencyCode
): number {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return 0;
  if (from === to) return num;
  return from === 'USD' ? num * USD_TO_INR : num / USD_TO_INR;
}

export function formatMoney(
  amount: number | null | undefined,
  currency: CurrencyCode = 'USD'
): string {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  if (currency === 'INR') {
    return `₹${safe.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatConvertedMoney(
  amount: number | null | undefined,
  from: CurrencyCode,
  displayCurrency: CurrencyCode
): string {
  return formatMoney(convertCurrency(amount, from, displayCurrency), displayCurrency);
}

export function CurrencyToggle({ onChange }: { onChange?: (next: CurrencyCode) => void }) {
  const { currency, setCurrency } = useCurrency();
  return (
    <View style={styles.wrap}>
      {(['INR', 'USD'] as const).map((code) => {
        const active = currency === code;
        return (
          <Pressable
            key={code}
            style={[styles.btn, active && styles.btnActive]}
            onPress={() => {
              if (code !== currency) {
                setCurrency(code);
                onChange?.(code);
              }
            }}
          >
            <Text style={[styles.text, active && styles.textActive]}>
              {code === 'INR' ? '₹ INR' : '$ USD'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 16,
    padding: 2,
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  btn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  btnActive: {
    backgroundColor: '#4f46e5',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  textActive: {
    color: '#ffffff',
  },
});
