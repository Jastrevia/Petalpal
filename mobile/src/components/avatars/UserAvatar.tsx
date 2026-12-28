import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { GOAT_FRAME } from '../../services/yearLambs';
import { AvatarFrame } from './AvatarFrame';
import { avatarArt } from './avatarArt';

// A library portrait, or the legacy emoji avatar for accounts that have not chosen one.
// `frame`: the frame its owner wears around it (User.avatarFrame); it reaches a little past `size`.
export function UserAvatar({ avatar, frame, size, radius = size / 2, fallback = '🦋', style }: {
  avatar?: string | null; frame?: string | null; size: number; radius?: number; fallback?: string; style?: StyleProp<ViewStyle>;
}) {
  // An id this version has no picture for (a newer portrait a friend wears) shows the fallback, never its letters.
  const art = avatarArt(avatar);
  // Medallion portraits carry their own rim and clear corners, so only emoji get the lilac ground.
  const portrait = <View style={[styles.frame, { width: size, height: size, borderRadius: radius }, art ? styles.clear : null, frame === GOAT_FRAME ? null : style]}>
    {art ? <Image source={art} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
      : <Text style={{ fontSize: size * 0.5 }}>{avatar && !/^[a-z0-9-]+$/.test(avatar) ? avatar : fallback}</Text>}
  </View>;
  if (frame !== GOAT_FRAME) return portrait;
  return <View style={{ width: size, height: size }}>
    {portrait}
    <AvatarFrame size={size} />
  </View>;
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEE7F6' },
  clear: { backgroundColor: 'transparent' },
});
