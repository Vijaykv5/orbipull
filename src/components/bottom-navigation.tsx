import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeIcon, TicketIcon, UserAddIcon } from './hicon-nav-icons';
import { lotteryTheme } from '@/theme';

const tabs = [
  ['/tickets', 'Tickets', TicketIcon],
  ['/', 'Home', HomeIcon],
  ['/profile', 'Profile', UserAddIcon],
] as const;

export function BottomNavigation() {
  const path = usePathname();
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        backgroundColor: lotteryTheme.screen,
        paddingBottom: Math.max(bottom, 10),
        paddingTop: 8,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-evenly',
          width: '100%',
          maxWidth: 500,
          alignSelf: 'center',
        }}
      >
        {tabs.map(([href, label, Icon]) => {
          const selected = path === href;
          return (
            <Pressable
              key={href}
              accessibilityLabel={label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => router.navigate(href)}
            >
              <LinearGradient
                colors={
                  selected ? ['#57bcff', '#227dff', '#153ab1'] : ['transparent', 'transparent']
                }
                start={{ x: 1, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{
                  height: 66,
                  width: 66,
                  borderRadius: 33,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={28} color={selected ? 'white' : lotteryTheme.navMuted} />
              </LinearGradient>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
