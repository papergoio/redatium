// Try to import NetInfo, but handle if it's not installed yet
let NetInfo: any = null;
try {
    NetInfo = require('@react-native-community/netinfo').default;
} catch (error) {
    console.warn('NetInfo not available - install @react-native-community/netinfo');
}

/**
 * Network Utilities for device IP address retrieval
 * Required for PSD2 PSU-IP-Address header
 */

// Cache for IP address with timestamp
let cachedIP: string | null = null;
let cacheTimestamp: number = 0;
const CACHE_DURATION = 60000; // 60 seconds

/**
 * Get the device's IP address
 * Returns the local IP address of the device (WiFi or cellular)
 *
 * @returns Promise<string | null> The IP address or null if unavailable
 */
export const getDeviceIPAddress = async (): Promise<string | null> => {
    try {
        // Check if NetInfo is available
        if (!NetInfo) {
            console.warn('NetInfo not available - returning null for IP address');
            return null;
        }

        // Check cache first
        const now = Date.now();
        if (cachedIP && (now - cacheTimestamp) < CACHE_DURATION) {
            console.log('Using cached IP address:', cachedIP);
            return cachedIP;
        }

        // Fetch network state
        const state = await NetInfo.fetch();

        // Check if connected and details are available
        if (state.isConnected && state.details) {
            const details = state.details as any;

            // Try to get IP address from details
            const ipAddress = details.ipAddress || details.ipv4Address || details.ipv6Address;

            if (ipAddress) {
                console.log('Device IP address retrieved:', ipAddress);

                // Update cache
                cachedIP = ipAddress;
                cacheTimestamp = now;

                return ipAddress;
            }
        }

        console.warn('Device IP address not available - network not connected or details unavailable');
        return null;
    } catch (error) {
        console.error('Error getting device IP address:', error);
        return null;
    }
};

/**
 * Clear the IP address cache
 * Useful for testing or when network changes
 */
export const clearIPCache = (): void => {
    cachedIP = null;
    cacheTimestamp = 0;
    console.log('IP address cache cleared');
};

/**
 * Get cached IP address without fetching
 * Returns null if cache is expired or empty
 */
export const getCachedIPAddress = (): string | null => {
    const now = Date.now();
    if (cachedIP && (now - cacheTimestamp) < CACHE_DURATION) {
        return cachedIP;
    }
    return null;
};
