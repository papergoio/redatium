/**
 * Dataset Browse DTOs
 * Data Transfer Objects for /dataset/browse API response
 */

/**
 * Dataset DTO from API response
 */
export interface DatasetDto {
  id: string;
  ownerId: string;
  ownerUsername: string;
  name: string;
  description: string;
  type: string;
  typeMachineName: string;
  created: string;
  qualityScore: number;
  averageRating: number;
  price: number;
  totalSales: number;
}

/**
 * Browse response DTO
 */
export interface DatasetBrowseResponseDto {
  records: DatasetDto[];
  totalRecords: number;
}
