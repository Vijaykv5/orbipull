import { AppText as Text } from '@/components/app-text';
import { useDraw } from './draw-banner';
import { StyleSheet, View } from 'react-native';

import { fontFamilies, lotteryTheme } from '@/theme';

type TimeUnitProps = {
  label: string;
  value: string;
};

function TimeUnit({ label, value }: TimeUnitProps) {
  return (
    <View style={styles.unit}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.valueBox}>
        <Text style={styles.value}>{String(value).padStart(2, '0')}</Text>
      </View>
    </View>
  );
}

export function Countdown() {
  const { timer } = useDraw();
  const [hours, minutes, seconds] = timer.split(':');

  return (
    <View
      accessible
      accessibilityLabel={`Next draw in ${timer}`}
      style={styles.row}>
      <TimeUnit label="Hour" value={hours} />
      <Text accessible={false} style={styles.separator}>
        :
      </Text>
      <TimeUnit label="Min" value={minutes} />
      <Text accessible={false} style={styles.separator}>
        :
      </Text>
      <TimeUnit label="Sec" value={seconds} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    top: 264,
    left: 35,
    right: 35,
    height: 72,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  unit: {
    width: 48,
    alignItems: 'center',
    gap: 7,
  },
  label: {
    color: lotteryTheme.cardMuted,
    fontFamily: fontFamilies.body,
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 17,
  },
  valueBox: {
    width: 48,
    height: 47,
    borderWidth: 1,
    borderColor: lotteryTheme.timerBorder,
    borderRadius: 14,
    backgroundColor: lotteryTheme.timerSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    color: lotteryTheme.cardText,
    fontFamily: fontFamilies.display,
    fontSize: 19,
    fontWeight: '700',
    lineHeight: 23,
    fontVariant: ['tabular-nums'],
  },
  separator: {
    width: 12,
    height: 47,
    color: lotteryTheme.timerColon,
    fontFamily: fontFamilies.display,
    fontSize: 25,
    fontWeight: '700',
    lineHeight: 39,
    textAlign: 'center',
  },
});
