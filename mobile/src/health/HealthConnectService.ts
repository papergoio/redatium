/**
 * Health Connect Service
 * Provides methods to interact with Google Health Connect API
 */

import {
  initialize,
  requestPermission,
  readRecords,
  getSdkStatus,
  SdkAvailabilityStatus,
  openHealthConnectSettings,
  getGrantedPermissions,
} from 'react-native-health-connect';
import { TimeRangeFilter } from 'react-native-health-connect/lib/typescript/types';

// Health Connect record types - organized by category
export const HealthRecordTypes = {
  // Activity
  STEPS: 'Steps',
  DISTANCE: 'Distance',
  ACTIVE_CALORIES_BURNED: 'ActiveCaloriesBurned',
  TOTAL_CALORIES_BURNED: 'TotalCaloriesBurned',
  EXERCISE_SESSION: 'ExerciseSession',
  SPEED: 'Speed',
  CYCLING_PEDALING_CADENCE: 'CyclingPedalingCadence',
  ELEVATION_GAINED: 'ElevationGained',
  FLOORS_CLIMBED: 'FloorsClimbed',
  POWER: 'Power',
  SEXUAL_ACTIVITY: 'SexualActivity',
  VO2_MAX: 'Vo2Max',
  WHEELCHAIR_PUSHES: 'WheelchairPushes',
  PLANNED_EXERCISE: 'PlannedExercise',

  // Body Measurements
  WEIGHT: 'Weight',
  HEIGHT: 'Height',
  BASAL_METABOLIC_RATE: 'BasalMetabolicRate',
  BODY_FAT: 'BodyFat',
  BODY_WATER_MASS: 'BodyWaterMass',
  BONE_MASS: 'BoneMass',
  LEAN_BODY_MASS: 'LeanBodyMass',

  // Cycle Tracking
  BASAL_BODY_TEMPERATURE: 'BasalBodyTemperature',
  CERVICAL_MUCUS: 'CervicalMucus',
  INTERMENSTRUAL_BLEEDING: 'IntermenstrualBleeding',
  MENSTRUATION_FLOW: 'MenstruationFlow',
  MENSTRUATION_PERIOD: 'MenstruationPeriod',
  OVULATION_TEST: 'OvulationTest',

  // Nutrition
  HYDRATION: 'Hydration',
  NUTRITION: 'Nutrition',

  // Sleep
  SLEEP_SESSION: 'SleepSession',

  // Vitals
  HEART_RATE: 'HeartRate',
  RESTING_HEART_RATE: 'RestingHeartRate',
  HEART_RATE_VARIABILITY_RMSSD: 'HeartRateVariabilityRmssd',
  BLOOD_PRESSURE: 'BloodPressure',
  BLOOD_GLUCOSE: 'BloodGlucose',
  BODY_TEMPERATURE: 'BodyTemperature',
  OXYGEN_SATURATION: 'OxygenSaturation',
  RESPIRATORY_RATE: 'RespiratoryRate',
  BASAL_BODY_TEMPERATURE_VITALS: 'BasalBodyTemperature',
} as const;

export type HealthRecordType = typeof HealthRecordTypes[keyof typeof HealthRecordTypes];

export interface HealthDataResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

class HealthConnectService {
  private initialized: boolean = false;

  /**
   * Initialize Health Connect SDK
   */
  async initializeHealthConnect(): Promise<HealthDataResult<boolean>> {
    try {
      const result = await initialize();
      this.initialized = result;
      return {
        success: true,
        data: result,
      };
    } catch (error) {
      console.error('Failed to initialize Health Connect:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Check if Health Connect is available on the device
   */
  async checkAvailability(): Promise<HealthDataResult<{
    available: boolean;
    status: SdkAvailabilityStatus;
  }>> {
    try {
      const status = await getSdkStatus();
      const available = status === SdkAvailabilityStatus.SDK_AVAILABLE;

      return {
        success: true,
        data: {
          available,
          status,
        },
      };
    } catch (error) {
      console.error('Failed to check Health Connect availability:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Request permissions for specific health data types
   */
  async requestHealthPermissions(
    recordTypes: HealthRecordType[]
  ): Promise<HealthDataResult<boolean>> {
    try {
      if (!this.initialized) {
        await this.initializeHealthConnect();
      }

      const permissions = recordTypes.map(type => ({
        accessType: 'read' as const,
        recordType: type,
      }));

      const granted = await requestPermission(permissions);

      return {
        success: true,
        data: granted,
      };
    } catch (error) {
      console.error('Failed to request Health Connect permissions:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get all granted permissions
   */
  async getGrantedPermissions(): Promise<HealthDataResult<any[]>> {
    try {
      if (!this.initialized) {
        await this.initializeHealthConnect();
      }

      const grantedPermissions = await getGrantedPermissions();

      return {
        success: true,
        data: grantedPermissions || [],
      };
    } catch (error) {
      console.error('Failed to get granted permissions:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        data: [],
      };
    }
  }

  /**
   * Check if specific permissions are granted
   */
  async checkPermissions(recordTypes: HealthRecordType[]): Promise<HealthDataResult<boolean>> {
    try {
      if (!this.initialized) {
        await this.initializeHealthConnect();
      }

      // Use getGrantedPermissions to check which permissions are granted
      const result = await this.getGrantedPermissions();
      const grantedPermissions = result.data || [];

      // Check if all required record types are in the granted permissions
      for (const recordType of recordTypes) {
        const hasReadPermission = grantedPermissions.some(
          (perm: any) => perm.recordType === recordType && perm.accessType === 'read'
        );

        if (!hasReadPermission) {
          return {
            success: true,
            data: false,
          };
        }
      }

      // If we got here, all permissions are granted
      return {
        success: true,
        data: true,
      };
    } catch (error) {
      // If there's an error, permissions likely aren't granted
      return {
        success: true,
        data: false,
      };
    }
  }

  /**
   * Open Health Connect settings
   */
  async openSettings(): Promise<void> {
    try {
      await openHealthConnectSettings();
    } catch (error) {
      console.error('Failed to open Health Connect settings:', error);
    }
  }

  /**
   * Open Play Store to install Health Connect
   * (Required for Android 13 and lower)
   */
  async openPlayStoreForHealthConnect(): Promise<void> {
    try {
      const { Linking } = require('react-native');
      const healthConnectPackage = 'com.google.android.apps.healthdata';
      const playStoreUrl = `market://details?id=${healthConnectPackage}`;
      const webUrl = `https://play.google.com/store/apps/details?id=${healthConnectPackage}`;

      // Try to open Play Store app first
      const canOpen = await Linking.canOpenURL(playStoreUrl);
      if (canOpen) {
        await Linking.openURL(playStoreUrl);
      } else {
        // Fallback to web browser
        await Linking.openURL(webUrl);
      }
    } catch (error) {
      console.error('Failed to open Play Store:', error);
    }
  }

  /**
   * Read health records for a specific type and time range
   */
  async readHealthRecords<T = any>(
    recordType: HealthRecordType,
    timeRangeFilter: TimeRangeFilter
  ): Promise<HealthDataResult<T[]>> {
    try {
      if (!this.initialized) {
        await this.initializeHealthConnect();
      }

      console.log('📊 [HealthConnect] Fetching records:', {
        type: recordType,
        timeRange: {
          start: new Date(timeRangeFilter.startTime).toLocaleString(),
          end: new Date(timeRangeFilter.endTime).toLocaleString(),
        },
      });

      // The API requires the filter to be wrapped in a timeRangeFilter property
      const options = {
        timeRangeFilter: {
          operator: timeRangeFilter.operator,
          startTime: timeRangeFilter.startTime,
          endTime: timeRangeFilter.endTime,
        },
      };

      const result = await readRecords(recordType, options);

      // readRecords returns an object with a 'records' property, not a direct array
      const records = (result as any)?.records || [];

      console.log(`✅ [HealthConnect] Fetched ${records.length} ${recordType} record(s)`);

      // Log detailed data for key health metrics
      if (records.length > 0) {
        const keyTypes = ['Steps', 'HeartRate', 'ActiveCaloriesBurned', 'Distance'];
        if (keyTypes.indexOf(recordType) !== -1) {
          console.log(`📊 [DEBUG] === ${recordType} DATA START ===`);
          console.log(`📊 [DEBUG] Total records: ${records.length}`);
          console.log(`📊 [DEBUG] Full data:`, JSON.stringify(records, null, 2));
          console.log(`📊 [DEBUG] === ${recordType} DATA END ===`);
        } else {
          console.log(`📋 [HealthConnect] Sample data:`, records[0]);
        }
      }

      return {
        success: true,
        data: records as T[],
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ [HealthConnect] Failed to read ${recordType} records:`, errorMessage);
      return {
        success: false,
        error: errorMessage,
        data: [],
      };
    }
  }

  /**
   * Get steps data for a time range
   */
  async getSteps(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.STEPS, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get heart rate data for a time range
   */
  async getHeartRate(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.HEART_RATE, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get sleep data for a time range
   */
  async getSleep(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.SLEEP_SESSION, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get exercise data for a time range
   */
  async getExercise(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.EXERCISE_SESSION, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get calories burned for a time range
   */
  async getCalories(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.ACTIVE_CALORIES_BURNED, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get distance data for a time range
   */
  async getDistance(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.DISTANCE, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get weight data for a time range
   */
  async getWeight(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.WEIGHT, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  // ============ Activity Methods ============

  /**
   * Get cycling pedaling cadence for a time range
   */
  async getCyclingCadence(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.CYCLING_PEDALING_CADENCE, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get elevation gained for a time range
   */
  async getElevationGained(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.ELEVATION_GAINED, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get floors climbed for a time range
   */
  async getFloorsClimbed(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.FLOORS_CLIMBED, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get power data for a time range
   */
  async getPower(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.POWER, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get speed data for a time range
   */
  async getSpeed(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.SPEED, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get VO2 Max data for a time range
   */
  async getVo2Max(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.VO2_MAX, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get wheelchair pushes for a time range
   */
  async getWheelchairPushes(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.WHEELCHAIR_PUSHES, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  // ============ Body Measurements Methods ============

  /**
   * Get height data for a time range
   */
  async getHeight(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.HEIGHT, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get basal metabolic rate for a time range
   */
  async getBasalMetabolicRate(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.BASAL_METABOLIC_RATE, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get body fat percentage for a time range
   */
  async getBodyFat(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.BODY_FAT, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get body water mass for a time range
   */
  async getBodyWaterMass(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.BODY_WATER_MASS, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get bone mass for a time range
   */
  async getBoneMass(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.BONE_MASS, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get lean body mass for a time range
   */
  async getLeanBodyMass(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.LEAN_BODY_MASS, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  // ============ Cycle Tracking Methods ============

  /**
   * Get basal body temperature for a time range
   */
  async getBasalBodyTemperature(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.BASAL_BODY_TEMPERATURE, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get cervical mucus data for a time range
   */
  async getCervicalMucus(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.CERVICAL_MUCUS, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get intermenstrual bleeding data for a time range
   */
  async getIntermenstrualBleeding(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.INTERMENSTRUAL_BLEEDING, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get menstruation flow data for a time range
   */
  async getMenstruationFlow(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.MENSTRUATION_FLOW, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get menstruation period data for a time range
   */
  async getMenstruationPeriod(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.MENSTRUATION_PERIOD, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get ovulation test results for a time range
   */
  async getOvulationTest(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.OVULATION_TEST, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  // ============ Nutrition Methods ============

  /**
   * Get hydration data for a time range
   */
  async getHydration(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.HYDRATION, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get nutrition records for a time range
   */
  async getNutrition(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.NUTRITION, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  // ============ Vitals Methods ============

  /**
   * Get resting heart rate for a time range
   */
  async getRestingHeartRate(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.RESTING_HEART_RATE, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get heart rate variability (RMSSD) for a time range
   */
  async getHeartRateVariability(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.HEART_RATE_VARIABILITY_RMSSD, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get blood pressure data for a time range
   */
  async getBloodPressure(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.BLOOD_PRESSURE, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get blood glucose data for a time range
   */
  async getBloodGlucose(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.BLOOD_GLUCOSE, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get body temperature data for a time range
   */
  async getBodyTemperature(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.BODY_TEMPERATURE, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get oxygen saturation data for a time range
   */
  async getOxygenSaturation(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.OXYGEN_SATURATION, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get respiratory rate for a time range
   */
  async getRespiratoryRate(startTime: string, endTime: string): Promise<HealthDataResult<any[]>> {
    return this.readHealthRecords(HealthRecordTypes.RESPIRATORY_RATE, {
      operator: 'between',
      startTime,
      endTime,
    });
  }

  /**
   * Get today's health summary - fetches ALL available health data types
   */
  async getTodaysSummary() {
    try {
      console.log('📊 [HealthConnect] Fetching comprehensive today\'s summary...');

      // Get today's date at midnight (start of day) until now in local timezone
      const now = new Date();
      const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const endDate = now; // Current time

      const startOfDay = startDate.toISOString();
      const endOfDay = endDate.toISOString();

      // Use the comprehensive data fetch
      const comprehensiveData = await this.getComprehensiveHealthData(startOfDay, endOfDay);

      console.log('✅ [HealthConnect] Today\'s summary fetched successfully');
      console.log('📋 [HealthConnect] Data categories available:', Object.keys(comprehensiveData).filter(k => k !== 'timeRange'));

      // Return in both old format (for backward compatibility) and new comprehensive format
      return {
        // Old format - keep for backward compatibility
        steps: comprehensiveData.activity.steps,
        heartRate: comprehensiveData.vitals.heartRate,
        calories: comprehensiveData.activity.activeCalories.data && comprehensiveData.activity.activeCalories.data.length > 0
          ? comprehensiveData.activity.activeCalories
          : comprehensiveData.activity.totalCalories,
        distance: comprehensiveData.activity.distance,
        date: endDate.toISOString(),

        // New comprehensive format - all data types organized by category
        comprehensive: comprehensiveData,
      };
    } catch (error) {
      console.error('❌ [HealthConnect] Error fetching today\'s summary:', error);
      // Return empty data structure instead of throwing
      return {
        steps: { success: false, data: [] },
        heartRate: { success: false, data: [] },
        calories: { success: false, data: [] },
        distance: { success: false, data: [] },
        date: new Date().toISOString(),
        comprehensive: null,
      };
    }
  }

  /**
   * Get last 7 days health summary
   */
  async getWeeklySummary() {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 7);

    const startTime = startDate.toISOString();
    const endTime = endDate.toISOString();

    const [steps, heartRate, calories, distance, sleep, exercise] = await Promise.all([
      this.getSteps(startTime, endTime),
      this.getHeartRate(startTime, endTime),
      this.getCalories(startTime, endTime),
      this.getDistance(startTime, endTime),
      this.getSleep(startTime, endTime),
      this.getExercise(startTime, endTime),
    ]);

    return {
      steps,
      heartRate,
      calories,
      distance,
      sleep,
      exercise,
      startDate: startTime,
      endDate: endTime,
    };
  }

  /**
   * Get comprehensive health data for a time range
   * Includes all available data types
   */
  async getComprehensiveHealthData(startTime: string, endTime: string) {
    const [
      // Activity
      steps, distance, activeCalories, totalCalories, exercise, speed,
      cyclingCadence, elevationGained, floorsClimbed, power, vo2Max, wheelchairPushes,
      // Body Measurements
      weight, height, basalMetabolicRate, bodyFat, bodyWaterMass, boneMass, leanBodyMass,
      // Nutrition
      hydration, nutrition,
      // Sleep
      sleep,
      // Vitals
      heartRate, restingHeartRate, heartRateVariability,
      bloodPressure, bloodGlucose, bodyTemperature, oxygenSaturation, respiratoryRate,
      // Cycle Tracking
      basalBodyTemperature, cervicalMucus, intermenstrualBleeding,
      menstruationFlow, menstruationPeriod, ovulationTest,
    ] = await Promise.all([
      // Activity
      this.getSteps(startTime, endTime),
      this.getDistance(startTime, endTime),
      this.getCalories(startTime, endTime),
      this.readHealthRecords(HealthRecordTypes.TOTAL_CALORIES_BURNED, {
        operator: 'between',
        startTime,
        endTime,
      }),
      this.getExercise(startTime, endTime),
      this.getSpeed(startTime, endTime),
      this.getCyclingCadence(startTime, endTime),
      this.getElevationGained(startTime, endTime),
      this.getFloorsClimbed(startTime, endTime),
      this.getPower(startTime, endTime),
      this.getVo2Max(startTime, endTime),
      this.getWheelchairPushes(startTime, endTime),
      // Body Measurements
      this.getWeight(startTime, endTime),
      this.getHeight(startTime, endTime),
      this.getBasalMetabolicRate(startTime, endTime),
      this.getBodyFat(startTime, endTime),
      this.getBodyWaterMass(startTime, endTime),
      this.getBoneMass(startTime, endTime),
      this.getLeanBodyMass(startTime, endTime),
      // Nutrition
      this.getHydration(startTime, endTime),
      this.getNutrition(startTime, endTime),
      // Sleep
      this.getSleep(startTime, endTime),
      // Vitals
      this.getHeartRate(startTime, endTime),
      this.getRestingHeartRate(startTime, endTime),
      this.getHeartRateVariability(startTime, endTime),
      this.getBloodPressure(startTime, endTime),
      this.getBloodGlucose(startTime, endTime),
      this.getBodyTemperature(startTime, endTime),
      this.getOxygenSaturation(startTime, endTime),
      this.getRespiratoryRate(startTime, endTime),
      // Cycle Tracking
      this.getBasalBodyTemperature(startTime, endTime),
      this.getCervicalMucus(startTime, endTime),
      this.getIntermenstrualBleeding(startTime, endTime),
      this.getMenstruationFlow(startTime, endTime),
      this.getMenstruationPeriod(startTime, endTime),
      this.getOvulationTest(startTime, endTime),
    ]);

    return {
      activity: {
        steps,
        distance,
        activeCalories,
        totalCalories,
        exercise,
        speed,
        cyclingCadence,
        elevationGained,
        floorsClimbed,
        power,
        vo2Max,
        wheelchairPushes,
      },
      bodyMeasurements: {
        weight,
        height,
        basalMetabolicRate,
        bodyFat,
        bodyWaterMass,
        boneMass,
        leanBodyMass,
      },
      nutrition: {
        hydration,
        nutrition,
      },
      sleep: {
        sleep,
      },
      vitals: {
        heartRate,
        restingHeartRate,
        heartRateVariability,
        bloodPressure,
        bloodGlucose,
        bodyTemperature,
        oxygenSaturation,
        respiratoryRate,
      },
      cycleTracking: {
        basalBodyTemperature,
        cervicalMucus,
        intermenstrualBleeding,
        menstruationFlow,
        menstruationPeriod,
        ovulationTest,
      },
      timeRange: {
        startTime,
        endTime,
      },
    };
  }

  /**
   * Get all available record types grouped by category
   */
  getRecordTypesByCategory() {
    return {
      activity: [
        HealthRecordTypes.STEPS,
        HealthRecordTypes.DISTANCE,
        HealthRecordTypes.ACTIVE_CALORIES_BURNED,
        HealthRecordTypes.TOTAL_CALORIES_BURNED,
        HealthRecordTypes.EXERCISE_SESSION,
        HealthRecordTypes.SPEED,
        HealthRecordTypes.CYCLING_PEDALING_CADENCE,
        HealthRecordTypes.ELEVATION_GAINED,
        HealthRecordTypes.FLOORS_CLIMBED,
        HealthRecordTypes.POWER,
        HealthRecordTypes.VO2_MAX,
        HealthRecordTypes.WHEELCHAIR_PUSHES,
        HealthRecordTypes.PLANNED_EXERCISE,
      ],
      bodyMeasurements: [
        HealthRecordTypes.WEIGHT,
        HealthRecordTypes.HEIGHT,
        HealthRecordTypes.BASAL_METABOLIC_RATE,
        HealthRecordTypes.BODY_FAT,
        HealthRecordTypes.BODY_WATER_MASS,
        HealthRecordTypes.BONE_MASS,
        HealthRecordTypes.LEAN_BODY_MASS,
      ],
      cycleTracking: [
        HealthRecordTypes.BASAL_BODY_TEMPERATURE,
        HealthRecordTypes.CERVICAL_MUCUS,
        HealthRecordTypes.INTERMENSTRUAL_BLEEDING,
        HealthRecordTypes.MENSTRUATION_FLOW,
        HealthRecordTypes.MENSTRUATION_PERIOD,
        HealthRecordTypes.OVULATION_TEST,
      ],
      nutrition: [
        HealthRecordTypes.HYDRATION,
        HealthRecordTypes.NUTRITION,
      ],
      sleep: [
        HealthRecordTypes.SLEEP_SESSION,
      ],
      vitals: [
        HealthRecordTypes.HEART_RATE,
        HealthRecordTypes.RESTING_HEART_RATE,
        HealthRecordTypes.HEART_RATE_VARIABILITY_RMSSD,
        HealthRecordTypes.BLOOD_PRESSURE,
        HealthRecordTypes.BLOOD_GLUCOSE,
        HealthRecordTypes.BODY_TEMPERATURE,
        HealthRecordTypes.OXYGEN_SATURATION,
        HealthRecordTypes.RESPIRATORY_RATE,
      ],
      wellness: [
        HealthRecordTypes.SEXUAL_ACTIVITY,
      ],
    };
  }
}

// Export singleton instance
export default new HealthConnectService();
