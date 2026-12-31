import * as Location from 'expo-location';
import { saveWeatherLocation } from './gardenWeather';

/**
 * Turns the owner's Garden weather on (Me → Garden weather, or the question when the Garden first opens): asks for location
 * permission (approximate is enough), reads one rough position (the lowest accuracy, about 3 km) and sends it once.
 * `onAsked`: the phone's own question has been answered. Resolves to whether it is on, or 'denied'.
 */
export async function turnOnWeather(onAsked?: () => void): Promise<boolean | 'denied'> {
  const permission = await Location.requestForegroundPermissionsAsync();
  onAsked?.();
  if (!permission.granted) return 'denied';
  const position = await Location.getLastKnownPositionAsync({ maxAge: 60 * 60 * 1000 })
    // A phone may never answer (indoors, or without Google's services): then it is a failure to try again, not a wait without end.
    ?? await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }),
      new Promise<never>((_, reject) => { setTimeout(() => reject(new Error('No position')), 20000); })]);
  // Rounded here too, so not even the request carries more than a rough place.
  const round = (value: number) => Math.round(value * 10) / 10;
  return (await saveWeatherLocation({ lat: round(position.coords.latitude), lon: round(position.coords.longitude) })).enabled;
}
