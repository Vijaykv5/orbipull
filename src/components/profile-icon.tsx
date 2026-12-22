import Svg, { Path } from 'react-native-svg';

const paths = {
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  refresh: 'M20 7v5h-5M19.4 12a7.5 7.5 0 1 0-2 5.3M20 12l-3-3',
  wallet: 'M3 7V5a2 2 0 0 1 2-2h13v4M3 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm12 4h6v6h-6v-6Zm2.5 3h.01',
  sound: 'M11 4 6 8H3v8h3l5 4V4Zm4 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  logout: 'M9 4H5v16h4m5-13 5 5-5 5m-5-5h10',
  chevron: 'm8 10 4 4 4-4',
} as const;

export function ProfileIcon({ name, color = '#b9dbff', size = 22 }: {
  name: keyof typeof paths; color?: string; size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path d={paths[name]} stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
