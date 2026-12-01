import { Stack } from 'expo-router';
import { AuronBanner, AuronProvider, AuronVoiceButton } from '../utils/auron';
import { CurrencyProvider, CurrencyToggle } from '../utils/currency';

export default function RootLayout() {
  return (
    <CurrencyProvider>
      <AuronProvider>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="item/[id]"
            options={{
              title: 'Item',
              headerRight: () => (
                <>
                  <AuronVoiceButton />
                  <CurrencyToggle />
                </>
              ),
            }}
          />
          <Stack.Screen name="item/form" options={{ title: 'Item form' }} />
        </Stack>
        <AuronBanner />
      </AuronProvider>
    </CurrencyProvider>
  );
}
