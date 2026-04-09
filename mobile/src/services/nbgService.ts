import axios, { AxiosInstance } from 'axios';
import { NBG_PSD2_CLIENT_ID, NBG_PSD2_SANDBOX_ID } from '@env';
import { getDeviceIPAddress } from '../utils/networkUtils';

/**
 * NBG Account Response Types (Berlin Group PSD2 Standard)
 */

export interface NBGAccount {
  resourceId: string;
  iban?: string;
  currency: string;
  name?: string;
  displayName?: string;
  ownerName?: string;
  product?: string;
  cashAccountType?: string;
  status?: string;
  bban?: string;
  linkedAccounts?: string;
  usage?: string;
  details?: string;
  balances?: NBGBalance[];
  _links?: Record<string, { href: string }>;
}

export interface NBGCardAccount {
  resourceId: string;
  maskedPan?: string;
  currency: string;
  name?: string;
  ownerName?: string;
  displayName?: string;
  product?: string;
  status?: string;
  creditLimit?: {
    currency: string;
    amount: string;
  };
  balances?: NBGBalance[];
  _links?: Record<string, { href: string }>;
}

export interface NBGBalance {
  balanceType: string;
  balanceAmount: {
    currency: string;
    amount: string;
  };
  lastChangeDateTime?: string;
  referenceDate?: string;
}

export interface NBGTransaction {
  transactionId?: string;
  entryReference?: string;
  bookingDate?: string;
  valueDate?: string;
  transactionAmount: {
    currency: string;
    amount: string;
  };
  creditorName?: string;
  creditorAccount?: {
    iban?: string;
  };
  debtorName?: string;
  debtorAccount?: {
    iban?: string;
  };
  remittanceInformationUnstructured?: string;
  remittanceInformationStructured?: string;
  additionalInformation?: string;
  purposeCode?: string;
  bankTransactionCode?: string;
}

export interface NBGAccountsResponse {
  accounts: NBGAccount[];
}

export interface NBGCardAccountsResponse {
  cardAccounts: NBGCardAccount[];
}

export interface NBGTransactionsResponse {
  transactions: {
    booked?: NBGTransaction[];
    pending?: NBGTransaction[];
  };
  account?: {
    iban?: string;
  };
  balances?: NBGBalance[];
  _links?: Record<string, { href: string }>;
}

export interface NBGCardTransactionsResponse {
  cardTransactions: {
    booked?: NBGTransaction[];
    pending?: NBGTransaction[];
  };
  cardAccount?: {
    maskedPan?: string;
  };
  balances?: NBGBalance[];
  _links?: Record<string, { href: string }>;
}

export interface TransactionParams {
  dateFrom?: string; // ISO date format YYYY-MM-DD
  dateTo?: string; // ISO date format YYYY-MM-DD
  bookingStatus?: 'booked' | 'pending' | 'both';
}

/**
 * NBG Service for Account Information API (Berlin Group PSD2)
 * Handles account lists, card accounts, and transaction retrieval
 */
class NBGService {
  private baseURL: string;
  private client: AxiosInstance;

  constructor() {
    this.baseURL = 'https://apis.nbg.gr/sandbox/bg.openbanking.accounts/oauth2/v1';
    this.client = axios.create({
      baseURL: this.baseURL,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Configure request headers with access token and sandbox ID
   * Includes PSU-IP-Address as required by Berlin Group PSD2 specification
   */
  private getHeaders(accessToken: string, psuIpAddress?: string | null): Record<string, string> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
      'Client-Id': NBG_PSD2_CLIENT_ID,
      'Sandbox-Id': NBG_PSD2_SANDBOX_ID,
      'X-Request-ID': this.generateRequestId(),
    };

    // Add PSU-IP-Address if available (conditionally mandatory for Berlin Group PSD2)
    if (psuIpAddress) {
      headers['PSU-IP-Address'] = psuIpAddress;
    }

    return headers;
  }

  /**
   * Generate unique request ID for tracking
   */
  private generateRequestId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }

  /**
   * Read account list
   * GET /accounts
   * Retrieves all accounts the user has consented to share
   */
  async getAccounts(accessToken: string): Promise<NBGAccountsResponse> {
    try {
      // Get device IP address for PSU-IP-Address header
      const psuIpAddress = await getDeviceIPAddress();

      const response = await this.client.get<NBGAccountsResponse>('/accounts', {
        headers: this.getHeaders(accessToken, psuIpAddress),
      });

      return response.data;
    } catch (error: any) {
      console.error('Error fetching accounts:', error.response?.data || error.message);
      throw new Error(
        error.response?.data?.tppMessages?.[0]?.text ||
          'Failed to fetch accounts from NBG',
      );
    }
  }

  /**
   * Read card accounts list
   * GET /card-accounts
   * Retrieves all card accounts the user has consented to share
   */
  async getCardAccounts(accessToken: string): Promise<NBGCardAccountsResponse> {
    try {
      // Get device IP address for PSU-IP-Address header
      const psuIpAddress = await getDeviceIPAddress();

      const response = await this.client.get<NBGCardAccountsResponse>(
        '/card-accounts',
        {
          headers: this.getHeaders(accessToken, psuIpAddress),
        },
      );

      return response.data;
    } catch (error: any) {
      console.error('Error fetching card accounts:', error.response?.data || error.message);
      throw new Error(
        error.response?.data?.tppMessages?.[0]?.text ||
          'Failed to fetch card accounts from NBG',
      );
    }
  }

  /**
   * Read transaction list of an account
   * GET /accounts/{account-id}/transactions
   * Retrieves transactions for a specific account with optional filters
   */
  async getAccountTransactions(
    accessToken: string,
    accountId: string,
    params?: TransactionParams,
  ): Promise<NBGTransactionsResponse> {
    try {
      // Get device IP address for PSU-IP-Address header
      const psuIpAddress = await getDeviceIPAddress();

      const queryParams: Record<string, string> = {};

      if (params?.dateFrom) {
        queryParams.dateFrom = params.dateFrom;
      }
      if (params?.dateTo) {
        queryParams.dateTo = params.dateTo;
      }
      if (params?.bookingStatus) {
        queryParams.bookingStatus = params.bookingStatus;
      }

      const response = await this.client.get<NBGTransactionsResponse>(
        `/accounts/${accountId}/transactions`,
        {
          headers: this.getHeaders(accessToken, psuIpAddress),
          params: queryParams,
        },
      );

      return response.data;
    } catch (error: any) {
      console.error('Error fetching account transactions:', error.response?.data || error.message);
      throw new Error(
        error.response?.data?.tppMessages?.[0]?.text ||
          'Failed to fetch account transactions from NBG',
      );
    }
  }

  /**
   * Read transaction list of a card account
   * GET /card-accounts/{account-id}/transactions
   * Retrieves transactions for a specific card account with optional filters
   */
  async getCardAccountTransactions(
    accessToken: string,
    accountId: string,
    params?: TransactionParams,
  ): Promise<NBGCardTransactionsResponse> {
    try {
      // Get device IP address for PSU-IP-Address header
      const psuIpAddress = await getDeviceIPAddress();

      const queryParams: Record<string, string> = {};

      if (params?.dateFrom) {
        queryParams.dateFrom = params.dateFrom;
      }
      if (params?.dateTo) {
        queryParams.dateTo = params.dateTo;
      }
      if (params?.bookingStatus) {
        queryParams.bookingStatus = params.bookingStatus;
      }

      const response = await this.client.get<NBGCardTransactionsResponse>(
        `/card-accounts/${accountId}/transactions`,
        {
          headers: this.getHeaders(accessToken, psuIpAddress),
          params: queryParams,
        },
      );

      return response.data;
    } catch (error: any) {
      console.error('Error fetching card account transactions:', error.response?.data || error.message);
      throw new Error(
        error.response?.data?.tppMessages?.[0]?.text ||
          'Failed to fetch card account transactions from NBG',
      );
    }
  }

  /**
   * Helper: Calculate date range for common time periods
   */
  static getDateRange(period: 'last30days' | 'last3months' | 'last6months' | 'last12months'): {
    dateFrom: string;
    dateTo: string;
  } {
    const today = new Date();
    const dateTo = today.toISOString().split('T')[0]; // YYYY-MM-DD

    let dateFrom: Date;
    switch (period) {
      case 'last30days':
        dateFrom = new Date(today);
        dateFrom.setDate(today.getDate() - 30);
        break;
      case 'last3months':
        dateFrom = new Date(today);
        dateFrom.setMonth(today.getMonth() - 3);
        break;
      case 'last6months':
        dateFrom = new Date(today);
        dateFrom.setMonth(today.getMonth() - 6);
        break;
      case 'last12months':
        dateFrom = new Date(today);
        dateFrom.setMonth(today.getMonth() - 12);
        break;
      default:
        dateFrom = new Date(today);
        dateFrom.setMonth(today.getMonth() - 1);
    }

    return {
      dateFrom: dateFrom.toISOString().split('T')[0],
      dateTo,
    };
  }
}

// Export class and singleton instance
export { NBGService };
export const nbgService = new NBGService();
export default nbgService;
