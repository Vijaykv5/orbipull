import { memo, useId } from 'react';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';

const palettes = [
  ['#bffffb', '#50e5ee', '#138acd', '#073956', '#9afaff'],
  ['#c3f8ff', '#329cff', '#0649c5', '#041b63', '#59dfff'],
  ['#f6d7ff', '#db65f9', '#7d35e5', '#2036a3', '#e7adff'],
  ['#a7a09a', '#34303a', '#15151d', '#07090f', '#edc65e'],
] as const;

export const RewardCapsule = memo(function RewardCapsule({ tier, size = 133 }: { tier: number; size?: number }) {
  const [shine, light, body, dark, rim] = palettes[tier];
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ball = `${id}ball`, halo = `${id}halo`, shadow = `${id}shadow`;
  const metal = tier === 3 ? '#d7ad45' : '#bacbd9';
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160" accessible={false}>
      <Defs>
        <RadialGradient id={ball} cx="30%" cy="23%" r="80%">
          <Stop offset="0" stopColor={shine} /><Stop offset=".18" stopColor={light} />
          <Stop offset=".54" stopColor={body} /><Stop offset="1" stopColor={dark} />
        </RadialGradient>
        <RadialGradient id={halo}><Stop offset=".65" stopColor={rim} stopOpacity=".23" /><Stop offset="1" stopColor={rim} stopOpacity="0" /></RadialGradient>
        <RadialGradient id={shadow}><Stop offset="0" stopColor="#14233b" stopOpacity=".2" /><Stop offset="1" stopColor="#14233b" stopOpacity="0" /></RadialGradient>
      </Defs>
      <Ellipse cx="80" cy="145" rx="47" ry="10" fill={`url(#${shadow})`} />
      <Circle cx="80" cy="73" r="67" fill={`url(#${halo})`} />
      <Circle cx="80" cy="73" r="53" fill={`url(#${ball})`} stroke={rim} strokeWidth="1.5" />
      <Path d="M36 53C39 31 61 19 82 23" fill="none" stroke={shine} strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <Ellipse cx="60" cy="37" rx="17" ry="7" fill="white" opacity={tier === 3 ? 0.38 : 0.73} transform="rotate(-22 60 37)" />
      <Ellipse cx="103" cy="90" rx="8" ry="21" fill={light} opacity=".22" transform="rotate(24 103 90)" />
      <Path d="M29 86C53 106 111 83 132 59" fill="none" stroke={tier === 3 ? '#5e4319' : '#0d243a'} strokeWidth="4" />
      <Path d="M29 84C53 104 111 81 132 57" fill="none" stroke={metal} strokeWidth="2.3" />
      <Path d="M32 86C54 102 109 80 129 59" fill="none" stroke={tier === 3 ? '#fff0ac' : '#f0f9ff'} strokeWidth=".8" opacity=".9" />
      <Path d="M45 111C66 131 102 127 120 102" fill="none" stroke={rim} strokeWidth="2" strokeLinecap="round" opacity=".42" />
      {tier === 1 && <Ellipse cx="80" cy="74" rx="68" ry="19" transform="rotate(-24 80 74)" fill="none" stroke="#61daef" strokeWidth="1.7" opacity=".62" />}
    </Svg>
  );
});
