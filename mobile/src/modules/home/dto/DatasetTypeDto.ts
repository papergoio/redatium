/**
 * Dataset Type DTOs
 * Data Transfer Objects for /dataset/types API response
 */

/**
 * Dataset type DTO from API response
 */
export interface DatasetTypeDto {
  id: string;
  name: string;
  machineName: string;
  description: string;
}

/**
 * Dataset types response DTO
 */
export type DatasetTypesResponseDto = DatasetTypeDto[];
