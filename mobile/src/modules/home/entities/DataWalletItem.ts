/**
 * Data Wallet Item Entity
 * Domain model for data wallet display
 */

export type DataWalletType = 'banking' | 'location' | 'browsing' | 'health' | 'social';

/**
 * Data wallet item entity
 */
export interface DataWalletItem {
  type: DataWalletType;
  typeId: string;
  machineName: string;
  displayName: string;
  description: string;
  requestCount: number;
  sharingCount: number;
  isEmpty: boolean;
  comingSoon: boolean;
  datasets: {
    id: string;
    name: string;
    price: number;
    sales: number;
  }[];
}

/**
 * Mapping from API machine name to display type
 */
export const API_TYPE_TO_WALLET_TYPE: Record<string, DataWalletType> = {
  'financial_data': 'banking',
  'behavioral_data': 'browsing',
  'location_data': 'location',
  'health_data': 'health',
  'social_data': 'social',
};

/**
 * Get wallet type from API machine name
 */
export function getWalletTypeFromApiType(apiType: string): DataWalletType | null {
  return API_TYPE_TO_WALLET_TYPE[apiType] || null;
}
