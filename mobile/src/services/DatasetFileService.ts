import { store } from '../core/store';
import RNFS from 'react-native-fs';

export interface DatasetFileInfo {
  filePath: string;
  fileName: string;
  fileSize: number;
  fileBuffer: Buffer;
}

/**
 * DatasetFileService
 *
 * Retrieves dataset files for P2P transfer from Redux store using blockchainDataId.
 * The blockchainDataId matches the dataset.id in Redux slices (banking/health).
 */
class DatasetFileService {
  /**
   * Get dataset file by blockchainDataId
   *
   * Automatically detects type from ID prefix:
   * - health_{timestamp} → Health data
   * - nbg-combined-{timestamp} → Banking data
   *
   * @param blockchainDataId - The blockchain data ID from backend (matches Redux dataset.id)
   * @returns File info with buffer ready for torrent creation
   */
  async getDatasetFile(blockchainDataId: string): Promise<DatasetFileInfo> {
    console.log('📂 [DatasetFileService] Getting file for blockchainDataId:', blockchainDataId);

    const state = store.getState();

    try {
      // Check if health data (starts with 'health_')
      if (blockchainDataId.startsWith('health_')) {
        console.log('🔍 [DatasetFileService] Searching in health data...');
        const healthDataset = state.healthData.storedHealthData.find(
          d => d.id === blockchainDataId
        );

        if (!healthDataset) {
          const availableIds = state.healthData.storedHealthData.map(d => d.id);
          console.warn('⚠️ [DatasetFileService] Health dataset not found in Redux, using dummy placeholder for testing');
          console.warn('Available health IDs:', availableIds);
          const dataBuffer = Buffer.from(JSON.stringify({ placeholder: true, id: blockchainDataId, note: 'Health data not in Redux, dummy data for testing' }, null, 2));
          const fileName = `${blockchainDataId}.json`;
          return {
            filePath: '',
            fileName,
            fileSize: dataBuffer.length,
            fileBuffer: dataBuffer,
          };
        }

        console.log('✅ [DatasetFileService] Found health dataset:', healthDataset.requestName);

        let dataBuffer: Buffer;

        // Prefer Redux data, but fall back to filesystem if data is null/empty
        if (healthDataset.data && Object.keys(healthDataset.data).length > 0) {
          console.log('📦 [DatasetFileService] Using data from Redux store');
          dataBuffer = Buffer.from(JSON.stringify(healthDataset.data, null, 2));
        } else if (healthDataset.filePath) {
          console.log('📂 [DatasetFileService] Redux data is empty, reading from filesystem:', healthDataset.filePath);
          const fileExists = await RNFS.exists(healthDataset.filePath);
          if (fileExists) {
            const fileContent = await RNFS.readFile(healthDataset.filePath, 'utf8');
            dataBuffer = Buffer.from(fileContent);
          } else {
            console.warn('⚠️ [DatasetFileService] File not found on filesystem, using dummy placeholder for testing');
            dataBuffer = Buffer.from(JSON.stringify({ placeholder: true, id: blockchainDataId, note: 'File was deleted, dummy data for testing' }, null, 2));
          }
        } else {
          // Fallback: create dummy data for testing when file was deleted
          console.warn('⚠️ [DatasetFileService] No data or file found, using dummy placeholder for testing');
          dataBuffer = Buffer.from(JSON.stringify({ placeholder: true, id: blockchainDataId, note: 'File was deleted, dummy data for testing' }, null, 2));
        }

        return {
          filePath: healthDataset.filePath,
          fileName: healthDataset.fileName,
          fileSize: healthDataset.fileSize || dataBuffer.length,
          fileBuffer: dataBuffer,
        };
      }

      // Check if banking data (contains bank identifier)
      if (blockchainDataId.includes('-combined-') || blockchainDataId.startsWith('nbg-')) {
        console.log('🔍 [DatasetFileService] Searching in banking data...');
        const bankingDataset = state.banking.storedTransactionData.find(
          d => d.id === blockchainDataId
        );

        if (!bankingDataset) {
          const availableIds = state.banking.storedTransactionData.map(d => d.id);
          console.error('❌ [DatasetFileService] Banking dataset not found');
          console.error('Available banking IDs:', availableIds);
          throw new Error(`Banking data not found with ID: ${blockchainDataId}`);
        }

        console.log('✅ [DatasetFileService] Found banking dataset:', bankingDataset.requestName);

        let dataBuffer: Buffer;

        if (bankingDataset.data && Object.keys(bankingDataset.data).length > 0) {
          console.log('📦 [DatasetFileService] Using data from Redux store');
          dataBuffer = Buffer.from(JSON.stringify(bankingDataset.data, null, 2));
        } else if (bankingDataset.filePath) {
          console.log('📂 [DatasetFileService] Redux data is empty, reading from filesystem:', bankingDataset.filePath);
          const fileExists = await RNFS.exists(bankingDataset.filePath);
          if (fileExists) {
            const fileContent = await RNFS.readFile(bankingDataset.filePath, 'utf8');
            dataBuffer = Buffer.from(fileContent);
          } else {
            console.error('❌ [DatasetFileService] File not found on filesystem:', bankingDataset.filePath);
            throw new Error(`Banking data file not found at: ${bankingDataset.filePath}`);
          }
        } else {
          throw new Error(`Banking data has no data and no file path for ID: ${blockchainDataId}`);
        }

        return {
          filePath: bankingDataset.filePath,
          fileName: bankingDataset.fileName,
          fileSize: bankingDataset.fileSize || dataBuffer.length,
          fileBuffer: dataBuffer,
        };
      }

      // Unknown ID format
      throw new Error(`Unknown dataset type for ID: ${blockchainDataId}. Expected format: 'health_*' or 'nbg-combined-*'`);
    } catch (error) {
      console.error('❌ [DatasetFileService] Failed to get dataset file:', error);
      throw error;
    }
  }

  /**
   * Get a specific file by its ID (blockchainDataId)
   */
  private async getFileById(
    fileId: string,
    normalizedType: string
  ): Promise<DatasetFileInfo> {
    try {
      let filePath: string;
      let fileName: string;
      let fileSize: number;

      // Determine file type from the file ID prefix or dataset type
      if (fileId.startsWith('health_') || normalizedType.includes('health')) {
        const files = await HealthDataFileService.listHealthDataFiles();
        const matchingFile = files.find(f => f.id === fileId);

        if (!matchingFile) {
          throw new Error(`Health data file not found with ID: ${fileId}`);
        }

        filePath = matchingFile.filePath;
        fileName = matchingFile.fileName;
        fileSize = matchingFile.size;
      } else if (fileId.startsWith('banking_') || normalizedType.includes('bank')) {
        const files = await BankingDataFileService.listBankingDataFiles();
        const matchingFile = files.find(f => f.id === fileId);

        if (!matchingFile) {
          throw new Error(`Banking data file not found with ID: ${fileId}`);
        }

        filePath = matchingFile.filePath;
        fileName = matchingFile.fileName;
        fileSize = matchingFile.size;
      } else {
        throw new Error(`Unknown file type for fileId: ${fileId}`);
      }

      // Read file content as buffer
      const fileContent = await RNFS.readFile(filePath, 'base64');
      const fileBuffer = Buffer.from(fileContent, 'base64');

      console.log('✅ [DatasetFileService] Retrieved file by blockchainDataId:', {
        fileId,
        fileName,
        size: fileSize,
      });

      return {
        filePath,
        fileName,
        fileSize,
        fileBuffer,
      };
    } catch (error) {
      console.error('❌ [DatasetFileService] Failed to get file by ID:', error);
      throw error;
    }
  }

  /**
   * Get the most recent health data file
   */
  private async getHealthDatasetFile(): Promise<DatasetFileInfo> {
    const files = await HealthDataFileService.listHealthDataFiles();

    if (files.length === 0) {
      throw new Error('No health data files found');
    }

    // Get the most recent file (files are already sorted by timestamp)
    const mostRecentFile = files[0];

    console.log('📄 [DatasetFileService] Using health data file:', {
      fileName: mostRecentFile.fileName,
      size: mostRecentFile.size,
      timestamp: mostRecentFile.timestamp,
    });

    // Read file content as buffer
    const fileContent = await RNFS.readFile(mostRecentFile.filePath, 'base64');
    const fileBuffer = Buffer.from(fileContent, 'base64');

    return {
      filePath: mostRecentFile.filePath,
      fileName: mostRecentFile.fileName,
      fileSize: mostRecentFile.size,
      fileBuffer,
    };
  }

  /**
   * Get the most recent banking data file
   */
  private async getBankingDatasetFile(): Promise<DatasetFileInfo> {
    const files = await BankingDataFileService.listBankingDataFiles();

    if (files.length === 0) {
      throw new Error('No banking data files found');
    }

    // Get the most recent file (files are already sorted by timestamp)
    const mostRecentFile = files[0];

    console.log('📄 [DatasetFileService] Using banking data file:', {
      fileName: mostRecentFile.fileName,
      size: mostRecentFile.size,
      timestamp: mostRecentFile.timestamp,
    });

    // Read file content as buffer
    const fileContent = await RNFS.readFile(mostRecentFile.filePath, 'base64');
    const fileBuffer = Buffer.from(fileContent, 'base64');

    return {
      filePath: mostRecentFile.filePath,
      fileName: mostRecentFile.fileName,
      fileSize: mostRecentFile.size,
      fileBuffer,
    };
  }

  /**
   * Check if a dataset file exists for the given type
   */
  async datasetFileExists(datasetTypeName: string): Promise<boolean> {
    const normalizedType = datasetTypeName.toLowerCase();

    try {
      if (normalizedType.includes('health')) {
        const files = await HealthDataFileService.listHealthDataFiles();
        return files.length > 0;
      } else if (normalizedType.includes('bank')) {
        const files = await BankingDataFileService.listBankingDataFiles();
        return files.length > 0;
      }
      return false;
    } catch (error) {
      console.error('❌ [DatasetFileService] Failed to check file existence:', error);
      return false;
    }
  }
}

export const datasetFileService = new DatasetFileService();
