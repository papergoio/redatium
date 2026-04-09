/**
 * Service for saving and managing health data files on the device filesystem
 */

import RNFS from 'react-native-fs';

export interface HealthDataFile {
  id: string;
  fileName: string;
  filePath: string;
  timestamp: string;
  dataTypes: string[];
  recordCount: number;
  size: number; // in bytes
  // User customization fields
  requestName?: string;
  price?: number;
  monetizationEnabled?: boolean;
  monetizationType?: 'monthly' | 'yearly' | 'one-time' | null;
}

class HealthDataFileService {
  private healthDataDirectory: string;

  constructor() {
    // Use DocumentDirectoryPath for user data that should be backed up
    // This follows data protection rules and keeps data on the device
    this.healthDataDirectory = `${RNFS.DocumentDirectoryPath}/data/health_data`;
  }

  /**
   * Initialize the health data directory
   */
  async initialize(): Promise<void> {
    try {
      const exists = await RNFS.exists(this.healthDataDirectory);
      if (!exists) {
        await RNFS.mkdir(this.healthDataDirectory);
        console.log('📁 [HealthDataFileService] Created health data directory');
      }
    } catch (error) {
      console.error('❌ [HealthDataFileService] Failed to initialize directory:', error);
      throw error;
    }
  }

  /**
   * Save health data to a JSON file
   */
  async saveHealthData(
    data: any,
    options?: {
      requestName?: string;
      price?: number;
      monetizationEnabled?: boolean;
      monetizationType?: 'monthly' | 'yearly' | 'one-time' | null;
      dataTypes?: string[];
    }
  ): Promise<HealthDataFile> {
    try {
      await this.initialize();

      // Generate unique filename with timestamp
      const timestamp = new Date().toISOString();
      const id = `health_${Date.now()}`;
      const fileName = `${id}.json`;
      const filePath = `${this.healthDataDirectory}/${fileName}`;

      // Prepare data with metadata including user customizations
      const fileContent = {
        metadata: {
          id,
          timestamp,
          version: '1.0',
          // User customization fields
          requestName: options?.requestName,
          price: options?.price,
          monetizationEnabled: options?.monetizationEnabled,
          monetizationType: options?.monetizationType,
          dataTypes: options?.dataTypes, // Save user-selected data types
        },
        data,
      };

      // Convert to JSON string
      const jsonString = JSON.stringify(fileContent, null, 2);

      // Write to file
      await RNFS.writeFile(filePath, jsonString, 'utf8');

      // Get file stats
      const stats = await RNFS.stat(filePath);

      // Analyze data types
      const dataTypes = this.analyzeDataTypes(data);
      const recordCount = this.countRecords(data);

      console.log('✅ [HealthDataFileService] Saved health data:', {
        id,
        fileName,
        size: stats.size,
        dataTypes,
        recordCount,
      });

      return {
        id,
        fileName,
        filePath,
        timestamp,
        dataTypes,
        recordCount,
        size: stats.size,
        requestName: options?.requestName,
        price: options?.price,
        monetizationEnabled: options?.monetizationEnabled,
        monetizationType: options?.monetizationType,
      };
    } catch (error) {
      console.error('❌ [HealthDataFileService] Failed to save health data:', error);
      throw error;
    }
  }

  /**
   * Read health data from a file
   */
  async readHealthData(filePath: string): Promise<any> {
    try {
      const exists = await RNFS.exists(filePath);
      if (!exists) {
        throw new Error('File not found');
      }

      const content = await RNFS.readFile(filePath, 'utf8');
      const parsed = JSON.parse(content);

      return parsed.data;
    } catch (error) {
      console.error('❌ [HealthDataFileService] Failed to read health data:', error);
      throw error;
    }
  }

  /**
   * Delete a health data file
   */
  async deleteHealthData(filePath: string): Promise<void> {
    try {
      const exists = await RNFS.exists(filePath);

      if (exists) {
        await RNFS.unlink(filePath);

        // Verify deletion
        const stillExists = await RNFS.exists(filePath);
        if (stillExists) {
          console.error('❌ [HealthDataFileService] File still exists after deletion!');
          throw new Error('File deletion verification failed');
        } else {
          console.log('✅ [HealthDataFileService] Verified file no longer exists');
        }
      } else {
        console.warn('⚠️ [HealthDataFileService] File does not exist:', filePath);
      }
    } catch (error) {
      console.error('❌ [HealthDataFileService] Failed to delete health data:', error);
      throw error;
    }
  }

  /**
   * Delete all health data files (used on logout)
   */
  async deleteAllHealthData(): Promise<void> {
    try {
      console.log('🗑️ [HealthDataFileService] Deleting all health data...');

      const exists = await RNFS.exists(this.healthDataDirectory);
      if (exists) {
        // Get all files in the directory
        const files = await RNFS.readDir(this.healthDataDirectory);
        console.log('📊 [HealthDataFileService] Found', files.length, 'files to delete');

        // Delete each file
        for (const file of files) {
          try {
            await RNFS.unlink(file.path);
            console.log('✅ [HealthDataFileService] Deleted:', file.name);
          } catch (error) {
            console.error('❌ [HealthDataFileService] Failed to delete:', file.name, error);
          }
        }

        // Optionally, delete the entire directory
        // await RNFS.unlink(this.healthDataDirectory);
        // console.log('✅ [HealthDataFileService] Deleted health data directory');

        console.log('✅ [HealthDataFileService] All health data files deleted');
      } else {
        console.log('⚠️ [HealthDataFileService] Health data directory does not exist');
      }
    } catch (error) {
      console.error('❌ [HealthDataFileService] Failed to delete all health data:', error);
      throw error;
    }
  }

  /**
   * List all health data files
   */
  async listHealthDataFiles(): Promise<HealthDataFile[]> {
    try {
      await this.initialize();

      const files = await RNFS.readDir(this.healthDataDirectory);
      const healthDataFiles: HealthDataFile[] = [];

      for (const file of files) {
        if (file.name.endsWith('.json')) {
          try {
            const content = await RNFS.readFile(file.path, 'utf8');
            const parsed = JSON.parse(content);
            // Prefer metadata dataTypes (user-selected) over analyzed ones
            const dataTypes = parsed.metadata.dataTypes || this.analyzeDataTypes(parsed.data);
            const recordCount = this.countRecords(parsed.data);

            healthDataFiles.push({
              id: parsed.metadata.id,
              fileName: file.name,
              filePath: file.path,
              timestamp: parsed.metadata.timestamp,
              dataTypes,
              recordCount,
              size: file.size,
              // Include user customization fields from metadata
              requestName: parsed.metadata.requestName,
              price: parsed.metadata.price,
              monetizationEnabled: parsed.metadata.monetizationEnabled,
              monetizationType: parsed.metadata.monetizationType,
            });
          } catch (error) {
            console.error('Failed to parse file:', file.name, error);
          }
        }
      }

      return healthDataFiles.sort((a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    } catch (error) {
      console.error('❌ [HealthDataFileService] Failed to list files:', error);
      return [];
    }
  }

  /**
   * Get the total size of all health data files
   */
  async getTotalStorageUsed(): Promise<number> {
    try {
      const files = await this.listHealthDataFiles();
      return files.reduce((total, file) => total + file.size, 0);
    } catch (error) {
      console.error('❌ [HealthDataFileService] Failed to get total storage:', error);
      return 0;
    }
  }

  /**
   * Analyze data types in the health data
   */
  private analyzeDataTypes(data: any): string[] {
    const dataTypes: string[] = [];

    if (!data || !data.comprehensive) {
      return dataTypes;
    }

    const { comprehensive } = data;

    // Activity data types
    if (comprehensive.activity) {
      if (comprehensive.activity.steps?.data?.length > 0) dataTypes.push('Steps');
      if (comprehensive.activity.distance?.data?.length > 0) dataTypes.push('Distance');
      if (comprehensive.activity.activeCalories?.data?.length > 0) dataTypes.push('Active Calories');
      if (comprehensive.activity.totalCalories?.data?.length > 0) dataTypes.push('Total Calories');
      if (comprehensive.activity.exercise?.data?.length > 0) dataTypes.push('Exercise');
      if (comprehensive.activity.speed?.data?.length > 0) dataTypes.push('Speed');
      if (comprehensive.activity.elevationGained?.data?.length > 0) dataTypes.push('Elevation');
      if (comprehensive.activity.floorsClimbed?.data?.length > 0) dataTypes.push('Floors Climbed');
    }

    // Vitals data types
    if (comprehensive.vitals) {
      if (comprehensive.vitals.heartRate?.data?.length > 0) dataTypes.push('Heart Rate');
      if (comprehensive.vitals.restingHeartRate?.data?.length > 0) dataTypes.push('Resting Heart Rate');
      if (comprehensive.vitals.heartRateVariability?.data?.length > 0) dataTypes.push('HRV');
      if (comprehensive.vitals.bloodPressure?.data?.length > 0) dataTypes.push('Blood Pressure');
      if (comprehensive.vitals.bloodGlucose?.data?.length > 0) dataTypes.push('Blood Glucose');
      if (comprehensive.vitals.oxygenSaturation?.data?.length > 0) dataTypes.push('Oxygen Saturation');
      if (comprehensive.vitals.bodyTemperature?.data?.length > 0) dataTypes.push('Body Temperature');
      if (comprehensive.vitals.respiratoryRate?.data?.length > 0) dataTypes.push('Respiratory Rate');
    }

    // Body measurements
    if (comprehensive.body) {
      if (comprehensive.body.weight?.data?.length > 0) dataTypes.push('Weight');
      if (comprehensive.body.height?.data?.length > 0) dataTypes.push('Height');
      if (comprehensive.body.bodyFat?.data?.length > 0) dataTypes.push('Body Fat');
      if (comprehensive.body.leanBodyMass?.data?.length > 0) dataTypes.push('Lean Body Mass');
    }

    // Sleep data
    if (comprehensive.sleep?.data?.length > 0) dataTypes.push('Sleep');

    // Nutrition
    if (comprehensive.nutrition) {
      if (comprehensive.nutrition.hydration?.data?.length > 0) dataTypes.push('Hydration');
      if (comprehensive.nutrition.nutrition?.data?.length > 0) dataTypes.push('Nutrition');
    }

    return dataTypes;
  }

  /**
   * Count total number of records in the health data
   */
  private countRecords(data: any): number {
    if (!data || !data.comprehensive) {
      return 0;
    }

    let count = 0;
    const { comprehensive } = data;

    // Helper to count records in a category
    const countCategory = (category: any) => {
      if (!category) return;
      Object.values(category).forEach((item: any) => {
        if (item?.data?.length > 0) {
          count += item.data.length;
        }
      });
    };

    countCategory(comprehensive.activity);
    countCategory(comprehensive.vitals);
    countCategory(comprehensive.body);
    countCategory(comprehensive.nutrition);

    if (comprehensive.sleep?.data?.length > 0) {
      count += comprehensive.sleep.data.length;
    }

    return count;
  }

  /**
   * Format file size for display
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }
}

export default new HealthDataFileService();
