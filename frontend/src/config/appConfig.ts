/**
 * Centralised configuration for ROADWISE AI post-login application.
 * Connects to the FastAPI backend at VITE_API_BASE_URL unless VITE_USE_MOCK=true.
 */

const useMock =
  (import.meta.env.VITE_USE_MOCK ?? 'false') === 'true' ||
  import.meta.env.VITE_REPOSITORY_MODE === 'mock';

const rawApiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000').replace(
  /\/+$/,
  ''
);

export const appConfig = {
  // Offline repository toggle (data only; auth always uses real backend JWT unless mocked explicitly in tests)
  useMock,
  demoMode: (import.meta.env.VITE_DEMO_MODE ?? 'false') === 'true',

  // Data repository mode ('mock' | 'http')
  repositoryMode: (useMock ? 'mock' : 'http') as 'mock' | 'http',
  apiBaseUrl: rawApiBaseUrl,

  // AI detection provider ('mock' | 'http')
  aiProviderMode: (useMock || import.meta.env.VITE_AI_PROVIDER === 'mock' ? 'mock' : 'http') as
    | 'mock'
    | 'http',
  aiEndpointUrl:
    import.meta.env.VITE_AI_ENDPOINT || `${rawApiBaseUrl}/detect`,
  aiTimeoutMs: 15000,

  // Map tile configuration
  mapTileUrl:
    import.meta.env.VITE_MAP_TILE_URL ??
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  mapAttribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',

  // Image upload constraints
  maxUploadBytes: 15 * 1024 * 1024, // 15 MB
  acceptedImageMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] as const,

  // Recurrence matching
  recurrenceRadiusMeters: 50,

  // Prototype priority scoring weights & mappings (subject to review)
  priority: {
    weights: {
      severity: 35,
      roadImportance: 25,
      sensitivePlaces: 15,
      recurrence: 15,
      waitingTime: 10,
    },
    severityPoints: {
      Low: 10,
      Moderate: 22,
      High: 35,
    },
    roadImportancePoints: {
      Low: 8,
      Medium: 16,
      High: 25,
    },
    sensitivePlacePoints: 15,
    recurrencePoints: 15,
    waitingTimeMaxDays: 14,
    bands: [
      { band: 'Critical' as const, min: 80, max: 100 },
      { band: 'High' as const, min: 60, max: 79 },
      { band: 'Medium' as const, min: 35, max: 59 },
      { band: 'Low' as const, min: 0, max: 34 },
    ],
  },
} as const;

/**
 * Resolves image URLs for `<img src>`:
 * - Static frontend assets (`/images/...`), `blob:`, `data:`, and `http(s)://` pass through as-is.
 * - Backend-served signed URLs (`/uploads/...` or `/api/v1/uploads/...`) are prefixed with `apiBaseUrl`.
 */
export function resolveMediaUrl(url: string | undefined | null): string {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:')
  ) {
    return url;
  }
  if (url.startsWith('/uploads/') || url.startsWith('/api/v1/uploads/')) {
    return `${appConfig.apiBaseUrl}${url}`;
  }
  return url;
}
