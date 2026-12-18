import { AppText as Text } from '@/components/app-text';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { fontFamilies, lotteryTheme } from '@/theme';

const ROUND_SECONDS = 24 * 60 * 60 + 4 * 60 + 54;

type TimeUnitProps = {
  label: string;
  value: number;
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
  const [secondsRemaining, setSecondsRemaining] = useState(ROUND_SECONDS);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsRemaining((current) => (current <= 0 ? ROUND_SECONDS : current - 1));
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const time = useMemo(() => {
    const hours = Math.floor(secondsRemaining / 3600);
    const minutes = Math.floor((secondsRemaining % 3600) / 60);
    const seconds = secondsRemaining % 60;

    return { hours, minutes, seconds };
  }, [secondsRemaining]);

  return (
    <View
      accessible
      accessibilityLabel={`${time.hours} hours, ${time.minutes} minutes, ${time.seconds} seconds remaining`}
      style={styles.row}>
      <TimeUnit label="Hour" value={time.hours} />
      <Text accessible={false} style={styles.separator}>
        :
      </Text>
      <TimeUnit label="Min" value={time.minutes} />
      <Text accessible={false} style={styles.separator}>
        :
      </Text>
      <TimeUnit label="Sec" value={time.seconds} />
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
