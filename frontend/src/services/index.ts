import { appConfig } from '../config/appConfig';
import { HttpDetectionProvider } from './detection/HttpDetectionProvider';
import type { DetectionProvider } from './detection/DetectionProvider';
import type { DataRepository } from './repository/DataRepository';
import { HttpRepository } from './repository/HttpRepository';

/**
 * Single service container for the frontend.
 * Connects exclusively to the live FastAPI backend at VITE_API_BASE_URL.
 */
export const httpRepository = new HttpRepository(appConfig.apiBaseUrl);

export const dataRepository: DataRepository = httpRepository;

export const detectionProvider: DetectionProvider = new HttpDetectionProvider();
