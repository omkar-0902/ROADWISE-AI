import { appConfig } from '../config/appConfig';
import { HttpDetectionProvider } from './detection/HttpDetectionProvider';
import { MockDetectionProvider } from './detection/MockDetectionProvider';
import type { DetectionProvider } from './detection/DetectionProvider';
import type { DataRepository } from './repository/DataRepository';
import { MockRepository } from './repository/MockRepository';

/**
 * Single service container for the frontend.
 * Swap MockRepository -> HttpRepository or MockDetectionProvider -> HttpDetectionProvider
 * via environment variables without changing any UI component.
 */
export const dataRepository: DataRepository = new MockRepository(true);

export const detectionProvider: DetectionProvider =
  appConfig.aiProviderMode === 'http' && appConfig.aiEndpointUrl
    ? new HttpDetectionProvider()
    : new MockDetectionProvider();
