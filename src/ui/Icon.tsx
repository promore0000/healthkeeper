import React from 'react';
import Svg, { Path } from 'react-native-svg';
const P = {
  today: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', diary: 'M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3v18M10 8h5M10 12h5', coach: 'M4 5h16v11H11l-5 4v-4H4zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01', stats: 'M4 20h16M7 16v-4M12 16V6M17 16V9', me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5',
  rise: 'M4 18h16M7 18a5 5 0 0 1 10 0M12 5v4M5 11l1.5 1.5M19 11l-1.5 1.5', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4', moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z', apple: 'M12 8c-2-1.5-7-1.5-7 4.5 0 4 3 7.5 5 7.5 1 0 1-.5 2-.5s1 .5 2 .5c2 0 5-3.5 5-7.5 0-6-5-6-7-4.5zM12 8c0-2 1-4 3-4.5',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.5 4.5',
  camera: 'M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', image: 'M4 5h16v14H4zM4 16l4.5-4.5 4 4L15 13l5 4M15.5 9h.01', pen: 'M4 20l1-4L16 5l3 3L8 19z', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', drop: 'M12 3.5c3 4 6 7 6 10.5a6 6 0 0 1-12 0c0-3.5 3-6.5 6-10.5z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2', bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4', dumbbell: 'M7 8v8M17 8v8M4 10v4M20 10v4M7 12h10', scale: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 10a5 5 0 0 1 8 0l-2 1.5h-4zM12 11.5l1-2', pill: 'M8.5 20a4.5 4.5 0 0 1-3-8l6.5-6.5a4.5 4.5 0 0 1 6.5 6.5L12 18.5A4.5 4.5 0 0 1 8.5 20zM8.5 9l6.5 6.5', heart: 'M12 20S4 15 4 9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15 12 20 12 20z', spark: 'M12 3l2 6.5L20.5 12 14 14l-2 7-2-7-6.5-2L10 9.5z', send: 'M12 19V5M6 11l6-6 6 6', walk: 'M13 5.5h.01M10 21l2-6-2.5-2.5L11 8l3 2.5 3 .5M12 15l3 2 .5 4M9.5 12.5L7 11l1-2.5L11 8',
};
export type IconName = keyof typeof P;
export const Icon = ({ name, size = 22, color, width = 2 }: { name: IconName; size?: number; color: string; width?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none"><Path d={P[name]} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" /></Svg>
);
