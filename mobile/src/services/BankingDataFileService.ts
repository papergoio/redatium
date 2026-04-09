/**
 * Service for managing banking data files on the device filesystem
 */

import RNFS from 'react-native-fs';

export interface BankingDataFile {
  id: string;
  fileName: string;
  filePath: string;
  timestamp: string;
  transactionCount: number;
  size: number; // in bytes
}

class BankingDataFileService {
  private bankingDataDirectory: string;

  constructor() {
    // Use DocumentDirectoryPath for user data that should be backed up
    // This follows data protection rules and keeps data on the device
    this.bankingDataDirectory = `${RNFS.DocumentDirectoryPath}/data/banking_data`;
  }

  /**
   * Initialize the banking data directory
   */
  async initialize(): Promise<void> {
    try {
      const exists = await RNFS.exists(this.bankingDataDirectory);
      if (!exists) {
        await RNFS.mkdir(this.bankingDataDirectory);
        console.log('📁 [BankingDataFileService] Created banking data directory');
      }
    } catch (error) {
      console.error('❌ [BankingDataFileService] Failed to initialize directory:', error);
      throw error;
    }
  }

  /**
   * Save banking data to a JSON file
   */
  async saveBankingData(data: any): Promise<BankingDataFile> {
    try {
      await this.initialize();

      // Generate unique filename with timestamp
      const timestamp = new Date().toISOString();
      const id = `banking_${Date.now()}`;
      const fileName = `${id}.json`;
      const filePath = `${this.bankingDataDirectory}/${fileName}`;

      // Prepare data with metadata
      const fileContent = {
        metadata: {
          id,
          timestamp,
          version: '1.0',
        },
        data,
      };

      // Convert to JSON string
      const jsonString = JSON.stringify(fileContent, null, 2);

      // Write to file
      await RNFS.writeFile(filePath, jsonString, 'utf8');

      // Get file stats
      const stats = await RNFS.stat(filePath);

      // Count transactions
      const transactionCount = this.countTransactions(data);

      console.log('✅ [BankingDataFileService] Saved banking data:', {
        id,
        fileName,
        size: stats.size,
        transactionCount,
      });

      return {
        id,
        fileName,
        filePath,
        timestamp,
        transactionCount,
        size: stats.size,
      };
    } catch (error) {
      console.error('❌ [BankingDataFileService] Failed to save banking data:', error);
      throw error;
    }
  }

  /**
   * Read banking data from a file
   */
  async readBankingData(filePath: string): Promise<any> {
    try {
      const exists = await RNFS.exists(filePath);
      if (!exists) {
        throw new Error('File not found');
      }

      const content = await RNFS.readFile(filePath, 'utf8');
      const parsed = JSON.parse(content);

      return parsed.data;
    } catch (error) {
      console.error('❌ [BankingDataFileService] Failed to read banking data:', error);
      throw error;
    }
  }

  /**
   * List all banking data files
   */
  async listBankingDataFiles(): Promise<BankingDataFile[]> {
    try {
      await this.initialize();

      const files = await RNFS.readDir(this.bankingDataDirectory);
      const bankingDataFiles: BankingDataFile[] = [];

      for (const file of files) {
        if (file.name.endsWith('.json')) {
          try {
            const content = await RNFS.readFile(file.path, 'utf8');
            const parsed = JSON.parse(content);
            const transactionCount = this.countTransactions(parsed.data);

            bankingDataFiles.push({
              id: parsed.metadata.id,
              fileName: file.name,
              filePath: file.path,
              timestamp: parsed.metadata.timestamp,
              transactionCount,
              size: file.size,
            });
          } catch (error) {
            console.error('Failed to parse file:', file.name, error);
          }
        }
      }

      return bankingDataFiles.sort((a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    } catch (error) {
      console.error('❌ [BankingDataFileService] Failed to list files:', error);
      return [];
    }
  }

  /**
   * Count total number of transactions in the banking data
   */
  private countTransactions(data: any): number {
    if (!data || !Array.isArray(data.transactions)) {
      return 0;
    }
    return data.transactions.length;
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

  /**
   * Delete all banking data files (used on logout)
   */
  async deleteAllBankingData(): Promise<void> {
    try {
      console.log('🗑️ [BankingDataFileService] Deleting all banking data...');

      const exists = await RNFS.exists(this.bankingDataDirectory);
      if (exists) {
        // Get all files in the directory
        const files = await RNFS.readDir(this.bankingDataDirectory);
        console.log('📊 [BankingDataFileService] Found', files.length, 'files to delete');

        // Delete each file
        for (const file of files) {
          try {
            await RNFS.unlink(file.path);
            console.log('✅ [BankingDataFileService] Deleted:', file.name);
          } catch (error) {
            console.error('❌ [BankingDataFileService] Failed to delete:', file.name, error);
          }
        }

        // Verify all files are deleted
        const remainingFiles = await RNFS.readDir(this.bankingDataDirectory);
        if (remainingFiles.length > 0) {
          console.warn('⚠️ [BankingDataFileService] Some files remain:', remainingFiles.length);
        } else {
          console.log('✅ [BankingDataFileService] All banking data files deleted');
        }
      } else {
        console.log('⚠️ [BankingDataFileService] Banking data directory does not exist');
      }
    } catch (error) {
      console.error('❌ [BankingDataFileService] Failed to delete all banking data:', error);
      throw error;
    }
  }

  /**
   * Delete a specific banking data file
   */
  async deleteBankingDataFile(filePath: string): Promise<void> {
    try {
      const exists = await RNFS.exists(filePath);

      if (exists) {
        await RNFS.unlink(filePath);

        // Verify deletion
        const stillExists = await RNFS.exists(filePath);
        if (stillExists) {
          console.error('❌ [BankingDataFileService] File still exists after deletion!');
          throw new Error('File deletion verification failed');
        } else {
          console.log('✅ [BankingDataFileService] Verified file no longer exists');
        }
      } else {
        console.warn('⚠️ [BankingDataFileService] File does not exist:', filePath);
      }
    } catch (error) {
      console.error('❌ [BankingDataFileService] Failed to delete banking data file:', error);
      throw error;
    }
  }

  /**
   * Get the total number of banking data files
   */
  async getBankingDataFileCount(): Promise<number> {
    try {
      const exists = await RNFS.exists(this.bankingDataDirectory);
      if (!exists) {
        return 0;
      }

      const files = await RNFS.readDir(this.bankingDataDirectory);
      return files.filter(file => file.name.endsWith('.json')).length;
    } catch (error) {
      console.error('❌ [BankingDataFileService] Failed to count files:', error);
      return 0;
    }
  }

  /**
   * Get the total size of all banking data files
   */
  async getTotalStorageUsed(): Promise<number> {
    try {
      const exists = await RNFS.exists(this.bankingDataDirectory);
      if (!exists) {
        return 0;
      }

      const files = await RNFS.readDir(this.bankingDataDirectory);
      return files.reduce((total, file) => total + file.size, 0);
    } catch (error) {
      console.error('❌ [BankingDataFileService] Failed to get total storage:', error);
      return 0;
    }
  }
}

export default new BankingDataFileService();
