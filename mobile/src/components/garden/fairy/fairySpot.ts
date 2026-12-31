import { makeMutable } from 'react-native-reanimated';

/** Where the Fairy's feet are in the Garden, in world units, for what is drawn over the finished scene and must not cross her. */
export const fairySpot = makeMutable({ x: -9999, y: -9999 });
