import { apiConfig } from '@/api/translate';
import { useSettings } from '@/store/settings';

/**
 * The server addresses in use. Components call this instead of reading `apiConfig` directly,
 * so they redraw when the addresses are changed in the settings.
 */
export function useApiConfig() {
  const { settings } = useSettings();
  void settings.dgsUrl; // subscribe: the settings context changes whenever an address does
  return { dgsUrl: apiConfig.dgsUrl, videoUrl: apiConfig.videoUrl };
}
