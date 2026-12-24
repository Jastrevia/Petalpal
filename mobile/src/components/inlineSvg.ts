import { Platform } from 'react-native';

// A small drawing kept in the code, as an address an Image can open. Android's image loader reads only the base64 form
// and showed nothing for the other: back arrows, menu icons and the padlocks were missing there. ASCII drawings only.
export const inlineSvg = (svg: string) => Platform.OS === 'android'
  ? `data:image/svg+xml;base64,${btoa(svg)}` : `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
