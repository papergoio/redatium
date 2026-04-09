/**
 * Data Wallet Mapper
 * Converts DTOs to domain entities
 */

import { DatasetDto } from '../dto/DatasetBrowseDto';
import { DatasetTypeDto } from '../dto/DatasetTypeDto';
import {
  DataWalletItem,
  DataWalletType,
  getWalletTypeFromApiType,
} from '../entities/DataWalletItem';

/**
 * Map datasets DTOs to data wallet items grouped by type
 */
export class DataWalletMapper {
  /**
   * Convert array of dataset DTOs to array of data wallet items
   * Groups datasets by type and counts requests
   * @param datasets - Array of dataset DTOs
   * @param datasetTypes - Array of available dataset types from API
   */
  static toDataWalletItems(
    datasets: DatasetDto[],
    datasetTypes: DatasetTypeDto[]
  ): DataWalletItem[] {
    // Group datasets by type
    const grouped = this.groupDatasetsByType(datasets);

    // Convert to data wallet items based on available types
    const walletItems: DataWalletItem[] = [];

    // Iterate over all dataset types from API
    datasetTypes.forEach((datasetType) => {
      const walletType = getWalletTypeFromApiType(datasetType.machineName);

      // Skip if we don't have a UI representation for this type
      if (!walletType) {
        console.warn(
          `[DataWalletMapper] No wallet type mapping for: ${datasetType.machineName}`
        );
        return;
      }

      const datasetsForType = grouped[walletType] || [];

      // Only banking and health are active, rest are coming soon
      const comingSoon = walletType !== 'banking' && walletType !== 'health';

      walletItems.push({
        type: walletType,
        typeId: datasetType.id,
        machineName: datasetType.machineName,
        displayName: datasetType.name,
        description: datasetType.description,
        requestCount: this.calculateRequestCount(datasetsForType),
        sharingCount: this.calculateSharingCount(datasetsForType),
        isEmpty: datasetsForType.length === 0,
        comingSoon,
        datasets: datasetsForType.map((dataset) => ({
          id: dataset.id,
          name: dataset.name,
          price: dataset.price,
          sales: dataset.totalSales,
        })),
      });
    });

    return walletItems;
  }

  /**
   * Group datasets by wallet type
   */
  private static groupDatasetsByType(
    datasets: DatasetDto[]
  ): Partial<Record<DataWalletType, DatasetDto[]>> {
    const grouped: Partial<Record<DataWalletType, DatasetDto[]>> = {};

    datasets.forEach((dataset) => {
      const walletType = getWalletTypeFromApiType(dataset.typeMachineName);
      if (walletType) {
        if (!grouped[walletType]) {
          grouped[walletType] = [];
        }
        grouped[walletType].push(dataset);
      }
    });

    return grouped;
  }

  /**
   * Calculate request count for datasets
   * For now, using totalSales as a proxy for requests
   */
  private static calculateRequestCount(datasets: DatasetDto[]): number {
    // Sum of total sales across all datasets of this type
    return datasets.reduce((sum, dataset) => sum + dataset.totalSales, 0);
  }

  /**
   * Calculate sharing count
   * Number of unique datasets being shared
   */
  private static calculateSharingCount(datasets: DatasetDto[]): number {
    // Number of datasets that have sales
    return datasets.filter((dataset) => dataset.totalSales > 0).length;
  }
}
