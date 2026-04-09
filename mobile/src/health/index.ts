/**
 * Health Connect module exports
 */

export { default as HealthConnectService, HealthRecordTypes } from './HealthConnectService';
export type { HealthRecordType, HealthDataResult } from './HealthConnectService';

export {
  useHealthConnect,
  useHealthData,
  useTodaysHealthSummary,
  useWeeklyHealthSummary,
  useStepsData,
  useHeartRateData,
} from './useHealthConnect';
export type { HealthConnectState } from './useHealthConnect';
