import Constants from 'expo-constants';

export function getApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  // Derive the PC's LAN IP automatically from Metro's hostUri during local dev
  if (__DEV__) {
    const hostUri = Constants.expoConfig?.hostUri;
    if (hostUri) {
      const host = hostUri.split(':')[0];
      if (host && !host.endsWith('.exp.direct') && !host.endsWith('.expo.dev')) {
        return `http://${host}:3000`;
      }
    }
  }

  return 'https://filmflex-backend.vercel.app';
}
