import { Tabs } from 'expo-router';
import { ColorValue, StyleSheet, View } from 'react-native';
import { AuronVoiceButton, useAuron } from '../../utils/auron';
import { CurrencyToggle } from '../../utils/currency';

function DashboardIcon({ color }: { color: ColorValue }) {
  return (
    <View style={styles.grid}>
      <View style={[styles.cell, { backgroundColor: color }]} />
      <View style={[styles.cell, { backgroundColor: color }]} />
      <View style={[styles.cell, { backgroundColor: color }]} />
      <View style={[styles.cell, { backgroundColor: color }]} />
    </View>
  );
}

function ItemsIcon({ color }: { color: ColorValue }) {
  return (
    <View style={styles.bars}>
      <View style={[styles.bar, { backgroundColor: color }]} />
      <View style={[styles.bar, { backgroundColor: color }]} />
      <View style={[styles.barShort, { backgroundColor: color }]} />
    </View>
  );
}

function AuronIcon({ color }: { color: ColorValue }) {
  return (
    <View style={styles.waves}>
      <View style={[styles.waveShort, { backgroundColor: color }]} />
      <View style={[styles.waveTall, { backgroundColor: color }]} />
      <View style={[styles.waveMid, { backgroundColor: color }]} />
      <View style={[styles.waveShort, { backgroundColor: color }]} />
    </View>
  );
}

export default function TabLayout() {
  const { announce } = useAuron();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#4f46e5',
        tabBarInactiveTintColor: '#64748b',
        tabBarStyle: { borderTopColor: '#e2e8f0', backgroundColor: '#ffffff' },
        headerStyle: { backgroundColor: '#ffffff' },
        headerShadowVisible: false,
        headerRight: () => (
          <View style={styles.headerRight}>
            <AuronVoiceButton />
            <CurrencyToggle
              onChange={(next) =>
                announce(
                  `Switched display currency to ${next === 'INR' ? 'Indian Rupees' : 'US Dollars'}.`,
                  'info'
                )
              }
            />
          </View>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => <DashboardIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="items"
        options={{
          title: 'Items',
          tabBarIcon: ({ color }) => <ItemsIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="auron"
        options={{
          title: 'AURON',
          tabBarIcon: ({ color }) => <AuronIcon color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grid: { width: 18, height: 18, flexDirection: 'row', flexWrap: 'wrap', gap: 2, padding: 1 },
  cell: { width: 7, height: 7, borderRadius: 1.5 },
  bars: { width: 18, height: 16, justifyContent: 'space-between', paddingVertical: 1 },
  bar: { height: 2.5, width: 18, borderRadius: 1.5 },
  barShort: { height: 2.5, width: 12, borderRadius: 1.5 },
  waves: { width: 18, height: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  waveShort: { width: 2.5, height: 7, borderRadius: 1.5 },
  waveMid: { width: 2.5, height: 12, borderRadius: 1.5 },
  waveTall: { width: 2.5, height: 16, borderRadius: 1.5 },
});
