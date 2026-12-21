import { DataStatus } from '@/lib/providers/types';

export type AirQualityLevel = 'very_good' | 'good' | 'moderate' | 'sensitive' | 'unhealthy';

export interface AirQualityStation {
  stationId: string;
  nameTh: string;
  areaTh: string;
  provinceTh: string;
  pm25: number;
  aqi: number;
  level: AirQualityLevel;
  levelLabelTh: string;
  colorClass: string;
  observedAt: string;
}

export interface AirQualitySummary {
  status: DataStatus;
  source: string;
  observedAt: string | null;
  totalStations: number;
  averagePm25: number | null;
  maxStation: AirQualityStation | null;
  topWorst: AirQualityStation[];
  topCleanest: AirQualityStation[];
  stations: AirQualityStation[];
}

export interface StormItem {
  id: string;
  name: string;
  category: string;
  strengthTh: string;
  windKmh: number | null;
  pressureHpa: number | null;
  lat: number | null;
  lng: number | null;
  observedAt: string | null;
  detail?: string;
}

export interface StormSummary {
  status: DataStatus;
  source: string;
  activeCount: number;
  storms: StormItem[];
  observedAt: string | null;
}

export interface ChaoPhrayaDamItem {
  id: string;
  nameTh: string;
  provinceTh: string;
  storageMcm: number;
  normalStorageMcm: number;
  storagePercent: number;
  usableWaterMcm: number | null;
  usablePercent: number | null;
  inflowMcmDay: number;
  releasedMcmDay: number;
  observedAt: string;
  statusLabel: string;
  severity: 'normal' | 'watch' | 'high' | 'low';
}

export interface ChaoPhrayaDamsSummary {
  status: DataStatus;
  source: string;
  observedAt: string | null;
  dams: ChaoPhrayaDamItem[];
  totalStorageMcm: number;
  totalNormalStorageMcm: number;
  totalStoragePercent: number;
  totalUsableWaterMcm: number | null;
  totalInflowMcmDay: number;
  totalReleasedMcmDay: number;
}

export interface RegionalRainRisk3d {
  regionId: string;
  regionNameTh: string;
  sampleCityTh: string;
  rainSum3dMm: number;
  maxDailyMm: number;
  maxProbPercent: number;
  peakDayLabel: string;
  riskLevel: 'normal' | 'moderate' | 'high' | 'severe';
  riskLabelTh: string;
}

export interface RainForecast3dSummary {
  status: DataStatus;
  source: string;
  observedAt: string | null;
  regions: RegionalRainRisk3d[];
  highestRiskRegion: RegionalRainRisk3d | null;
}

export interface LowWaterDamItem {
  id: string;
  nameTh: string;
  provinceTh: string;
  storagePercent: number;
  usableWaterMcm: number | null;
  status: 'critical_low' | 'watch_low';
}

export interface DroughtWatchSummary {
  status: DataStatus;
  source: string;
  observedAt: string | null;
  totalDamsChecked: number;
  criticalLowDamsCount: number;
  watchLowDamsCount: number;
  lowDams: LowWaterDamItem[];
}

export interface InsightsApiResponse {
  airQuality: AirQualitySummary;
  storms: StormSummary;
  chaoPhrayaDams: ChaoPhrayaDamsSummary;
  rainForecast3d: RainForecast3dSummary;
  droughtWatch: DroughtWatchSummary;
  generatedAt: string;
}
