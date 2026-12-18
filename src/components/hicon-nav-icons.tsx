import Svg, { Circle, Path } from 'react-native-svg';

import { lotteryTheme } from '@/theme';

type IconProps = {
  color: string;
  size?: number;
};

export function TicketIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg accessible={false} fill="none" height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M3 3C3.39922 3.5978 4.14539 4 5 4C5.85461 4 6.60078 3.5978 7 3C7.29941 2.4022 7.85904 2 8.5 2C9.14096 2 9.70059 2.4022 10 3C10.3992 3.5978 11.1454 4 12 4C12.8546 4 13.6008 3.5978 14 3C14.2994 2.4022 14.859 2 15.5 2C16.141 2 16.7006 2.4022 17 3C17.3992 3.5978 18.1454 4 19 4C19.8546 4 20.6008 3.5978 21 3V21C20.6008 20.4022 19.8546 20 19 20C18.1454 20 17.3992 20.4022 17 21C16.7006 21.5978 16.141 22 15.5 22C14.859 22 14.2994 21.5978 14 21C13.6008 20.4022 12.8546 20 12 20C11.1454 20 10.3992 20.4022 10 21C9.70059 21.5978 9.14096 22 8.5 22C7.85904 22 7.29941 21.5978 7 21C6.60078 20.4022 5.85461 20 5 20C4.14539 20 3.39922 20.4022 3 21V3Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
    </Svg>
  );
}

export function HomeIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg accessible={false} fill="none" height={size} viewBox="0 0 24 24" width={size}>
      <Path
        d="M4 8.65714L12 3L20 8.65714V21H4V8.65714Z"
        fill={color}
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
      <Circle cx="12" cy="16.5" fill={lotteryTheme.homeIconCutout} r="1.5" />
    </Svg>
  );
}

export function UserAddIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg accessible={false} fill="none" height={size} viewBox="0 0 24 24" width={size}>
      <Circle
        cx="9"
        cy="7"
        r="3"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
      <Path
        d="M11 13H7C4.79086 13 3 14.7909 3 17C3 18.6569 4.34315 20 6 20H12C13.6569 20 15 18.6569 15 17C15 14.7909 13.2091 13 11 13Z"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
      <Path
        d="M20.7249 9.25H15.7751M18.25 6.77515V11.7249"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={2}
      />
    </Svg>
  );
}
