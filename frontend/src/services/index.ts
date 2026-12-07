import { appConfig } from '../config/appConfig';
import { HttpDetectionProvider } from './detection/HttpDetectionProvider';
import { MockDetectionProvider } from './detection/MockDetectionProvider';
import type { DetectionProvider } from './detection/DetectionProvider';
import type { DataRepository } from './repository/DataRepository';
import { HttpRepository } from './repository/HttpRepository';
import { MockRepository } from './repository/MockRepository';

/**
 * Single service container for the frontend.
 * Uses HttpRepository against VITE_API_BASE_URL by default; set VITE_USE_MOCK=true for offline mock mode.
 */
export const httpRepository = new HttpRepository(appConfig.apiBaseUrl);
export const mockRepository = new MockRepository(true);

export const dataRepository: DataRepository = appConfig.useMock
  ? mockRepository
  : httpRepository;

export const detectionProvider: DetectionProvider =
  appConfig.aiProviderMode === 'http' && appConfig.aiEndpointUrl
    ? new HttpDetectionProvider()
    : new MockDetectionProvider();
