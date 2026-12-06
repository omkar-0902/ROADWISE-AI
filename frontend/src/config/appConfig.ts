/**
 * Centralised configuration for ROADWISE AI post-login application.
 * Prototype values are explicitly marked and surfaced read-only in Settings.
 */

export const appConfig = {
  // Authentication & demo mode
  enableDemoAuth: (import.meta.env.VITE_ENABLE_DEMO_AUTH ?? 'true') !== 'false',

  // Data repository mode ('mock' | 'http')
  repositoryMode: (import.meta.env.VITE_REPOSITORY_MODE ?? 'mock') as 'mock' | 'http',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? '',

  // AI detection provider ('mock' | 'http')
  aiProviderMode: (import.meta.env.VITE_AI_PROVIDER ?? 'mock') as 'mock' | 'http',
  aiEndpointUrl: import.meta.env.VITE_AI_ENDPOINT ?? '',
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
