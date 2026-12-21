import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText as Text } from './app-text';

export function ErrorToast({ message }: { message: string }) {
  const { bottom } = useSafeAreaInsets();
  const [visible, setVisible] = useState('');
  useEffect(() => {
    const show = setTimeout(() => setVisible(message), 0);
    const hide = setTimeout(() => setVisible(''), 5500);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, [message]);
  if (!visible) return null;
  return (
    <View pointerEvents="box-none" style={[styles.position, { bottom: bottom + 92 }]}>
      <Pressable accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityLabel={visible}
        onPress={() => setVisible('')} style={styles.toast}>
        <View style={styles.dot} />
        <Text style={styles.text}>{visible}</Text>
        <Text style={styles.close}>×</Text>
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  position: { position: 'absolute', left: 20, right: 20, alignItems: 'center', zIndex: 100 },
  toast: { width: '100%', maxWidth: 420, flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#192337', borderColor: '#58657e', borderWidth: 1, borderRadius: 18, padding: 16,
    boxShadow: '0 8px 24px #00000055' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#ffb3a8' },
  text: { color: '#fff', flex: 1, fontSize: 13, lineHeight: 19 },
  close: { color: '#c2cddd', fontSize: 22 },
});
