import { useFonts } from 'expo-font';
import { monumentFonts } from '@/theme/fonts';
import { Tabs } from 'expo-router';
import { BottomNavigation } from '@/components/bottom-navigation';
import { GameProvider } from '@/components/game';
import * as SystemUI from 'expo-system-ui';

import { colors } from '@/theme';

void SystemUI.setBackgroundColorAsync(colors.brand.ink);

export default function RootLayout() {
  const [loaded, error] = useFonts(monumentFonts);
  if (!loaded && !error && Object.keys(monumentFonts).length) return null;
  return (
    <GameProvider>
      <Tabs screenOptions={{ headerShown: false }} tabBar={() => <BottomNavigation />}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="tickets" />
        <Tabs.Screen name="profile" />
        <Tabs.Screen name="play" options={{ href: null }} />
      </Tabs>
    </GameProvider>
  );
}
