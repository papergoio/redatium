import React from 'react';
import Svg, { Path, Circle, G, Rect } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

// Activity Icon - Running figure
export const ActivityIcon: React.FC<IconProps> = ({ size = 24, color = '#5B4FBF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="5" r="2" stroke={color} strokeWidth="2" fill="none" />
    <Path
      d="M12 8L10 9L8 12L10 13L12 11V16L10 21"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 11L14 10L16 13L14 16L16 21"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Body Measurements Icon - Human figure with height ruler
export const BodyMeasurementsIcon: React.FC<IconProps> = ({ size = 24, color = '#5B4FBF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* Head */}
    <Circle cx="9" cy="5" r="1.5" stroke={color} strokeWidth="1.5" fill="none" />

    {/* Body torso */}
    <Path
      d="M7 8C7 7.5 7.5 7 8 7H10C10.5 7 11 7.5 11 8V12C11 12.5 10.5 13 10 13H8C7.5 13 7 12.5 7 12V8Z"
      stroke={color}
      strokeWidth="1.5"
      strokeLinejoin="round"
      fill="none"
    />

    {/* Legs */}
    <Path d="M8 13V20.5M10 13V20.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />

    {/* Arms */}
    <Path d="M7 9V12.5M11 9V12.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />

    {/* Height measurement line */}
    <Path d="M3 4H14" stroke={color} strokeWidth="1.2" strokeLinecap="round" />

    {/* Ruler */}
    <Rect x="16" y="4" width="5" height="17" rx="0.5" fill={color} />
    {/* Ruler marks */}
    <Path d="M16.5 6H18M16.5 8H18M16.5 10H18M16.5 12H18M16.5 14H18M16.5 16H18M16.5 18H18M16.5 20H18" stroke="white" strokeWidth="0.8" strokeLinecap="round" />
  </Svg>
);

// Vitals Icon - Heart with pulse
export const VitalsIcon: React.FC<IconProps> = ({ size = 24, color = '#5B4FBF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20.42 4.58C19.9181 4.07728 19.3225 3.67914 18.6662 3.41044C18.0099 3.14173 17.3059 3.00793 16.595 3.00793C15.8841 3.00793 15.1801 3.14173 14.5238 3.41044C13.8675 3.67914 13.2719 4.07728 12.77 4.58L12 5.36L11.23 4.58C10.2175 3.56754 8.84398 3.00006 7.405 3.00006C5.96602 3.00006 4.59247 3.56754 3.58 4.58C2.56754 5.59247 2.00006 6.96602 2.00006 8.405C2.00006 9.84398 2.56754 11.2175 3.58 12.23L4.36 13L12 20.64L19.64 13L20.42 12.23C20.9227 11.7281 21.3209 11.1325 21.5896 10.4762C21.8583 9.81987 21.9921 9.11591 21.9921 8.405C21.9921 7.69409 21.8583 6.99013 21.5896 6.33383C21.3209 5.67754 20.9227 5.08192 20.42 4.58Z"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Sleep Icon - Moon and stars
export const SleepIcon: React.FC<IconProps> = ({ size = 24, color = '#5B4FBF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M21 12.79C20.8427 14.4922 20.2039 16.1144 19.1582 17.4668C18.1126 18.8192 16.7035 19.8458 15.0957 20.4265C13.4879 21.0073 11.748 21.1181 10.0795 20.7461C8.41104 20.3741 6.88302 19.5345 5.67425 18.3258C4.46548 17.117 3.62596 15.589 3.25393 13.9205C2.8819 12.252 2.99274 10.5121 3.57348 8.9043C4.15423 7.29651 5.18085 5.88737 6.53324 4.84175C7.88562 3.79614 9.50782 3.15731 11.21 3C10.2133 4.34827 9.73375 6.00945 9.85843 7.68141C9.98312 9.35338 10.7039 10.9251 11.8894 12.1106C13.0749 13.2961 14.6466 14.0169 16.3186 14.1416C17.9906 14.2662 19.6517 13.7867 21 12.79Z"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Nutrition Icon - Apple
export const NutritionIcon: React.FC<IconProps> = ({ size = 24, color = '#5B4FBF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2C12 2 10.5 2.5 10.5 4.5C10.5 5.5 11 6 11 6"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <Path
      d="M18 9C18 9 19 9 19 10C19 13 17 15 14 17C13 17.67 12 18 12 18C12 18 11 17.67 10 17C7 15 5 13 5 10C5 9 6 9 6 9C6 9 7 8 9 8C10 8 11 8.5 12 8.5C13 8.5 14 8 15 8C17 8 18 9 18 9Z"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Cycle Tracking Icon - Calendar with dots
export const CycleTrackingIcon: React.FC<IconProps> = ({ size = 24, color = '#5B4FBF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3" y="5" width="18" height="16" rx="2" stroke={color} strokeWidth="2" fill="none" />
    <Path d="M3 9H21" stroke={color} strokeWidth="2" />
    <Circle cx="8" cy="13" r="1" stroke={color} strokeWidth="1.5" fill="none" />
    <Circle cx="12" cy="13" r="1" stroke={color} strokeWidth="1.5" fill="none" />
    <Circle cx="16" cy="13" r="1" stroke={color} strokeWidth="1.5" fill="none" />
    <Circle cx="8" cy="17" r="1" stroke={color} strokeWidth="1.5" fill="none" />
    <Circle cx="12" cy="17" r="1" stroke={color} strokeWidth="1.5" fill="none" />
  </Svg>
);

// Wellness Icon - Meditation figure
export const WellnessIcon: React.FC<IconProps> = ({ size = 24, color = '#5B4FBF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="6" r="2" stroke={color} strokeWidth="2" fill="none" />
    <Path
      d="M12 9C10 9 8 10 8 12V14L6 17H8L9 19H15L16 17H18L16 14V12C16 10 14 9 12 9Z"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M8 12C7 11 5 10.5 4 11M16 12C17 11 19 10.5 20 11"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </Svg>
);

// Settings Icon - Gear
export const SettingsIcon: React.FC<IconProps> = ({ size = 24, color = '#5B4FBF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z"
      stroke={color}
      strokeWidth="2"
    />
    <Path
      d="M19.4 15C19.2669 15.3016 19.2272 15.6362 19.286 15.9606C19.3448 16.285 19.4995 16.5843 19.73 16.82L19.79 16.88C19.976 17.0657 20.1235 17.2863 20.2241 17.5291C20.3248 17.7719 20.3766 18.0322 20.3766 18.295C20.3766 18.5578 20.3248 18.8181 20.2241 19.0609C20.1235 19.3037 19.976 19.5243 19.79 19.71C19.6043 19.896 19.3837 20.0435 19.1409 20.1441C18.8981 20.2448 18.6378 20.2966 18.375 20.2966C18.1122 20.2966 17.8519 20.2448 17.6091 20.1441C17.3663 20.0435 17.1457 19.896 16.96 19.71L16.9 19.65C16.6643 19.4195 16.365 19.2648 16.0406 19.206C15.7162 19.1472 15.3816 19.1869 15.08 19.32C14.7842 19.4468 14.532 19.6572 14.3543 19.9255C14.1766 20.1938 14.0813 20.5082 14.08 20.83V21C14.08 21.5304 13.8693 22.0391 13.4942 22.4142C13.1191 22.7893 12.6104 23 12.08 23C11.5496 23 11.0409 22.7893 10.6658 22.4142C10.2907 22.0391 10.08 21.5304 10.08 21V20.91C10.0723 20.579 9.96512 20.258 9.77251 19.9887C9.5799 19.7194 9.31074 19.5143 9 19.4C8.69838 19.2669 8.36381 19.2272 8.03941 19.286C7.71502 19.3448 7.41568 19.4995 7.18 19.73L7.12 19.79C6.93425 19.976 6.71368 20.1235 6.47088 20.2241C6.22808 20.3248 5.96783 20.3766 5.705 20.3766C5.44217 20.3766 5.18192 20.3248 4.93912 20.2241C4.69632 20.1235 4.47575 19.976 4.29 19.79C4.10405 19.6043 3.95653 19.3837 3.85588 19.1409C3.75523 18.8981 3.70343 18.6378 3.70343 18.375C3.70343 18.1122 3.75523 17.8519 3.85588 17.6091C3.95653 17.3663 4.10405 17.1457 4.29 16.96L4.35 16.9C4.58054 16.6643 4.73519 16.365 4.794 16.0406C4.85282 15.7162 4.81312 15.3816 4.68 15.08C4.55324 14.7842 4.34276 14.532 4.07447 14.3543C3.80618 14.1766 3.49179 14.0813 3.17 14.08H3C2.46957 14.08 1.96086 13.8693 1.58579 13.4942C1.21071 13.1191 1 12.6104 1 12.08C1 11.5496 1.21071 11.0409 1.58579 10.6658C1.96086 10.2907 2.46957 10.08 3 10.08H3.09C3.42099 10.0723 3.742 9.96512 4.0113 9.77251C4.28059 9.5799 4.48572 9.31074 4.6 9C4.73312 8.69838 4.77282 8.36381 4.714 8.03941C4.65519 7.71502 4.50054 7.41568 4.27 7.18L4.21 7.12C4.02405 6.93425 3.87653 6.71368 3.77588 6.47088C3.67523 6.22808 3.62343 5.96783 3.62343 5.705C3.62343 5.44217 3.67523 5.18192 3.77588 4.93912C3.87653 4.69632 4.02405 4.47575 4.21 4.29C4.39575 4.10405 4.61632 3.95653 4.85912 3.85588C5.10192 3.75523 5.36217 3.70343 5.625 3.70343C5.88783 3.70343 6.14808 3.75523 6.39088 3.85588C6.63368 3.95653 6.85425 4.10405 7.04 4.29L7.1 4.35C7.33568 4.58054 7.63502 4.73519 7.95941 4.794C8.28381 4.85282 8.61838 4.81312 8.92 4.68H9C9.29577 4.55324 9.54802 4.34276 9.72569 4.07447C9.90337 3.80618 9.99872 3.49179 10 3.17V3C10 2.46957 10.2107 1.96086 10.5858 1.58579C10.9609 1.21071 11.4696 1 12 1C12.5304 1 13.0391 1.21071 13.4142 1.58579C13.7893 1.96086 14 2.46957 14 3V3.09C14.0013 3.41179 14.0966 3.72618 14.2743 3.99447C14.452 4.26276 14.7042 4.47324 15 4.6C15.3016 4.73312 15.6362 4.77282 15.9606 4.714C16.285 4.65519 16.5843 4.50054 16.82 4.27L16.88 4.21C17.0657 4.02405 17.2863 3.87653 17.5291 3.77588C17.7719 3.67523 18.0322 3.62343 18.295 3.62343C18.5578 3.62343 18.8181 3.67523 19.0609 3.77588C19.3037 3.87653 19.5243 4.02405 19.71 4.21C19.896 4.39575 20.0435 4.61632 20.1441 4.85912C20.2448 5.10192 20.2966 5.36217 20.2966 5.625C20.2966 5.88783 20.2448 6.14808 20.1441 6.39088C20.0435 6.63368 19.896 6.85425 19.71 7.04L19.65 7.1C19.4195 7.33568 19.2648 7.63502 19.206 7.95941C19.1472 8.28381 19.1869 8.61838 19.32 8.92V9C19.4468 9.29577 19.6572 9.54802 19.9255 9.72569C20.1938 9.90337 20.5082 9.99872 20.83 10H21C21.5304 10 22.0391 10.2107 22.4142 10.5858C22.7893 10.9609 23 11.4696 23 12C23 12.5304 22.7893 13.0391 22.4142 13.4142C22.0391 13.7893 21.5304 14 21 14H20.91C20.5882 14.0013 20.2738 14.0966 20.0055 14.2743C19.7372 14.452 19.5268 14.7042 19.4 15Z"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Health Cross Icon - Medical cross
export const HealthIcon: React.FC<IconProps> = ({ size = 24, color = '#5B4FBF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M9 3H15V9H21V15H15V21H9V15H3V9H9V3Z"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Watch/Wearable Icon - Smartwatch
export const WatchIcon: React.FC<IconProps> = ({ size = 24, color = '#5B4FBF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M9 2H15V6H9V2Z"
      stroke={color}
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <Rect x="6" y="6" width="12" height="12" rx="2" stroke={color} strokeWidth="2" fill="none" />
    <Path
      d="M9 18H15V22H9V18Z"
      stroke={color}
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <Circle cx="12" cy="12" r="2" stroke={color} strokeWidth="1.5" fill="none" />
  </Svg>
);
