import httpClient from './BaseService';

type ApiResponse<T> = {
  payload: T;
  exception: {
    description: string;
  } | null;
};

// Backend DTO structure
type NotificationDto = {
  id: string;
  userId: string;
  type: string;
  message: string;
  status: string;
  created: string;
  changed: string | null;
};

type NotificationListResponse = {
  data: NotificationDto[];
  metadata: {
    pageLimit: number;
    pageOffset: number;
    total: number;
  };
};

// Frontend Notification type
export type Notification = {
  id: string;
  userId: string;
  requestType: string;
  timestamp: string;
  read?: boolean;
  requestId?: string;
};

/**
 * Notification Service
 * Functional API service for notification operations
 */

const createNotificationService = () => {
  let notificationsCache: Notification[] | null = null;

  const handleResponse = <T>(response: ApiResponse<T>, errorMsg: string): T => {
    if (response.exception) {
      throw new Error(response.exception.description || errorMsg);
    }
    return response.payload;
  };

  // Map backend DTO to frontend Notification type
  const mapNotificationDto = (dto: NotificationDto): Notification => ({
    id: dto.id,
    userId: dto.userId,
    requestType: dto.type,
    timestamp: dto.created,
    read: dto.status === 'read',
    requestId: undefined, // Backend doesn't provide this field
  });

  const getNotifications = async (): Promise<Notification[]> => {
    const response = await httpClient.post<ApiResponse<NotificationListResponse>>(
      '/notification/list',
      {
        payload: {
          pageLimit: 100,
          pageOffset: 0
        }
      }
    );

    const listResponse = handleResponse(response, 'Failed to fetch notifications');
    notificationsCache = listResponse.data.map(mapNotificationDto);
    return notificationsCache;
  };

  const clearCache = () => {
    notificationsCache = null;
  };

  return {
    getNotifications,
    clearCache,
  };
};

export default createNotificationService();
