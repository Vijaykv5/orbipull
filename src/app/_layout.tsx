import { useFonts } from 'expo-font';
import { appFonts } from '@/theme/fonts';
import { Tabs } from 'expo-router';
import { BottomNavigation } from '@/components/bottom-navigation';
import { GameProvider } from '@/components/game';
import * as SystemUI from 'expo-system-ui';

import { colors } from '@/theme';

void SystemUI.setBackgroundColorAsync(colors.brand.ink);

export default function RootLayout() {
  const [loaded, error] = useFonts(appFonts);
  if (!loaded && !error) return null;
  return (
    <GameProvider>
      <Tabs detachInactiveScreens={false} screenOptions={{ headerShown: false, lazy: false, freezeOnBlur: false, animation: 'none' }} tabBar={() => <BottomNavigation />}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="tickets" />
        <Tabs.Screen name="profile" />
        <Tabs.Screen name="play" />
      </Tabs>
    </GameProvider>
  );
}
