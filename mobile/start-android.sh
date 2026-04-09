#!/usr/bin/env bash

# Script to run the app on a physical Android device
# Handles automatic connection via ADB over WiFi

set -e  # Exit on error

# Use latest ADB if available
if [ -f "/tmp/platform-tools/adb" ]; then
    export PATH="/tmp/platform-tools:$PATH"
    echo "Using latest ADB from /tmp/platform-tools"
fi

echo "=========================================="
echo "  Redatium Android Device Setup & Run"
echo "=========================================="

echo ""

# Check if running on WSL
IS_WSL=false
if grep -qEi "(Microsoft|WSL)" /proc/version &> /dev/null; then
    IS_WSL=true
    echo "🔧 Detected WSL environment"
fi

# Function to check if native Linux ADB is available
has_native_linux_adb() {
    # Check if adb is a native Linux binary (not Windows .exe)
    local adb_path=$(which adb 2>/dev/null)
    if [ -z "$adb_path" ]; then
        return 1
    fi

    # Check if it's a Windows executable
    if [[ "$adb_path" == *.exe ]] || [[ "$adb_path" == /mnt/* ]]; then
        return 1
    fi

    # Follow symlinks to get the actual binary
    local real_path=$(readlink -f "$adb_path" 2>/dev/null)
    if [ -z "$real_path" ]; then
        real_path="$adb_path"
    fi

    # Verify it's an ELF binary (Linux native)
    if file "$real_path" 2>/dev/null | grep -q "ELF"; then
        return 0
    fi

    return 1
}

# Function to setup local ADB server in WSL
setup_wsl_local_adb() {
    echo ""
    echo "Setting up local ADB server in WSL..."

    # Kill any existing ADB server
    echo "Killing existing ADB server..."
    adb kill-server 2>/dev/null || true

    # Make sure we're not connecting to Windows ADB server
    unset ADB_SERVER_SOCKET

    # Start ADB server locally in WSL
    echo "Starting ADB server in WSL..."
    adb start-server

    # Test that it's working
    if ! adb devices &>/dev/null; then
        echo "❌ Failed to start ADB server in WSL"
        exit 1
    fi

    echo "✓ ADB server running locally in WSL"
}

# Function to setup ADB bridge to Windows
setup_wsl_adb_bridge() {
    echo ""
    echo "Setting up ADB bridge between WSL2 and Windows..."

    # Get Windows host IP
    WINDOWS_HOST=$(cat /etc/resolv.conf | grep nameserver | awk '{print $2}')
    echo "Windows host IP: $WINDOWS_HOST"

    # Kill any existing ADB server in WSL2
    echo "Killing existing ADB server in WSL2..."
    adb kill-server 2>/dev/null || true

    # Set environment variable to connect to Windows ADB server
    export ADB_SERVER_SOCKET=tcp:${WINDOWS_HOST}:5037

    echo "Connecting to Windows ADB server..."

    # Test connection
    if ! adb devices &>/dev/null; then
        echo ""
        echo "⚠️  Cannot connect to Windows ADB server."
        echo ""
        echo "Please open PowerShell as Administrator on Windows and run:"
        echo "  cd C:\\Users\\panagiotis\\AppData\\Local\\Android\\Sdk\\platform-tools"
        echo "  .\\adb.exe kill-server"
        echo "  .\\adb.exe -a -P 5037 nodaemon server"
        echo ""
        read -p "Press Enter once you've started the ADB server on Windows..."

        # Try again
        if ! adb devices &>/dev/null; then
            echo "❌ Still cannot connect. Please check Windows ADB server."
            exit 1
        fi
    fi

    echo "✓ Connected to Windows ADB server"
}

# Setup ADB if on WSL
if [ "$IS_WSL" = true ]; then
    if has_native_linux_adb; then
        echo "✓ Native Linux ADB detected"
        setup_wsl_local_adb
    else
        echo "⚠️  No native Linux ADB found (using Windows ADB)"
        echo "   To use WSL ADB server, install with: sudo apt-get install adb"
        setup_wsl_adb_bridge
    fi
fi

# Fixed phone IP address
PHONE_IP="192.168.1.6"

echo ""
echo "Checking for connected devices..."
DEVICES=$(adb devices | grep -w "device" | wc -l)

while [ "$DEVICES" -eq 0 ]; do
    echo "📱 No Android device detected yet."
    echo ""
    echo "Let's connect to your phone via ADB (WiFi or USB)."
    echo ""
    echo "Prerequisites on your phone:"
    echo "  1. Enable Developer Options"
    echo "  2. Enable USB Debugging"
    echo "  For WiFi connection:"
    echo "    3. Enable Wireless Debugging (Android 11+)"
    echo "    4. Connect phone to the same network as your computer"
    echo "  For USB connection:"
    echo "    3. Connect phone via USB cable"
    echo ""

    # Ask for connection method
    echo "Choose connection method:"
    echo "  1) Connect by IP (device already paired)"
    echo "  2) Pair device with pairing code"
    echo "  3) Connect via USB"
    echo "  4) Full reset (disconnect all + restart ADB)"
    echo "  5) Show connected devices"
    read -p "Enter choice [1-5]: " CONNECTION_METHOD

    case $CONNECTION_METHOD in
        1)
            # Direct WiFi connection (already paired)
            echo ""
            echo "📱 Connect by IP"
            echo ""
            echo "Using fixed IP: $PHONE_IP"
            echo ""
            echo "On your phone:"
            echo "  Go to Settings → Developer Options → Wireless Debugging"
            echo "  Check the port number shown (e.g., 192.168.90.63:37709)"
            echo ""
            read -p "Enter ADB port: " PHONE_PORT

            echo ""
            echo "Connecting to $PHONE_IP:$PHONE_PORT..."

            # Disconnect all devices and restart ADB for clean slate
            echo "Preparing clean connection..."

            # Use the exact working sequence - run directly
            adb disconnect
            adb kill-server
            sleep 2
            adb start-server
            sleep 1
            adb connect $PHONE_IP:$PHONE_PORT

            echo ""
            echo "Waiting for device to be ready..."

            # Poll for device to be ready (max 10 seconds)
            i=0
            DEVICE_READY=0
            while [ $i -lt 10 ]; do
                sleep 1
                if adb devices | grep -qw "device"; then
                    echo "✓ Device is ready!"
                    DEVICE_READY=1
                    break
                fi
                i=$((i + 1))
            done

            if [ $DEVICE_READY -eq 0 ]; then
                echo "⚠️  Device not ready yet. Check your phone for authorization or try option 3 to reset."
                read -p "Press Enter to try again..."
                continue
            fi
            ;;

        2)
            # Pair device with pairing code
            echo ""
            echo "📱 Pair Device"
            echo ""
            echo "Using fixed IP: $PHONE_IP"
            echo ""
            echo "On your phone:"
            echo "  1. Go to Settings → Developer Options → Wireless Debugging"
            echo "  2. Tap 'Pair device with pairing code'"
            echo "  3. Note the pairing port and 6-digit code"
            echo ""
            PAIR_IP="$PHONE_IP"
            read -p "Enter pairing port (e.g., 44355): " PAIR_PORT
            read -p "Enter the 6-digit pairing code: " PAIR_CODE

            echo ""
            echo "Pairing with $PAIR_IP:$PAIR_PORT..."

            # Pair the device
            if echo "$PAIR_CODE" | adb pair $PAIR_IP:$PAIR_PORT 2>&1 | grep -q "Successfully"; then
                echo "✓ Successfully paired!"
                sleep 2

                # Now connect
                echo ""
                echo "Now connecting to device..."
                echo "Check the main Wireless Debugging screen for the connection port"
                read -p "Enter connection port (e.g., 37709): " PHONE_PORT

                # Disconnect all devices and restart ADB for clean slate
                echo "Preparing clean connection..."

                # Use the exact working sequence - run directly
                adb disconnect
                adb kill-server
                sleep 2
                adb start-server
                sleep 1
                adb connect $PHONE_IP:$PHONE_PORT

                echo ""
                echo "Waiting for device to be ready..."

                # Poll for device to be ready (max 10 seconds)
                i=0
                DEVICE_READY=0
                while [ $i -lt 10 ]; do
                    sleep 1
                    if adb devices | grep -qw "device"; then
                        echo "✓ Device is ready!"
                        DEVICE_READY=1
                        break
                    fi
                    i=$((i + 1))
                done

                if [ $DEVICE_READY -eq 0 ]; then
                    echo "⚠️  Device not ready yet. Check your phone for authorization or try option 3 to reset."
                    read -p "Press Enter to try again..."
                    continue
                fi
            else
                echo "❌ Failed to pair. Please check:"
                echo "  - Phone and computer are on the same network"
                echo "  - Pairing code is correct and not expired"
                echo "  - IP and port are correct"
                echo ""
                read -p "Press Enter to try again..."
                continue
            fi
            ;;

        3)
            # USB connection
            echo ""
            echo "📱 Connect via USB"
            echo ""
            echo "Prerequisites:"
            echo "  1. Enable Developer Options on your phone"
            echo "  2. Enable USB Debugging"
            echo "  3. Connect phone via USB cable"
            echo ""
            read -p "Press Enter once your phone is connected via USB..."

            echo ""
            echo "Checking for USB-connected devices..."

            # Reset ADB to ensure clean USB connection
            adb kill-server 2>/dev/null || true
            sleep 1
            adb start-server
            sleep 2

            # Wait for device authorization
            echo ""
            echo "If this is the first time connecting:"
            echo "  - Check your phone for a 'USB Debugging authorization' popup"
            echo "  - Tap 'Allow' (optionally check 'Always allow from this computer')"
            echo ""

            # Poll for USB device (max 30 seconds)
            i=0
            DEVICE_FOUND=0
            while [ $i -lt 30 ]; do
                USB_DEVICES=$(adb devices | grep -v "List of devices" | grep -E "^\w+\s+device$" | wc -l)
                if [ "$USB_DEVICES" -gt 0 ]; then
                    echo "✓ USB device detected!"
                    DEVICE_FOUND=1
                    break
                fi
                sleep 1
                i=$((i + 1))
                if [ $((i % 5)) -eq 0 ]; then
                    echo "Still waiting for device... ($i/30 seconds)"
                fi
            done

            if [ $DEVICE_FOUND -eq 0 ]; then
                echo "❌ No USB device detected. Please check:"
                echo "  - USB cable is properly connected"
                echo "  - USB Debugging is enabled"
                echo "  - Authorization popup was accepted"
                echo "  - Try a different USB cable or port"
                echo ""
                read -p "Press Enter to try again..."
                continue
            fi
            ;;

        4)
            # Full reset - disconnect all and restart ADB
            echo ""
            echo "🔄 Full reset: disconnecting all devices and restarting ADB..."
            adb disconnect 2>/dev/null || true
            adb kill-server 2>/dev/null || true
            sleep 2
            adb start-server
            sleep 2
            echo "✓ Full reset complete"
            echo ""
            continue
            ;;

        5)
            # Show connected devices
            echo ""
            echo "📱 Connected devices:"
            adb devices -l
            echo ""
            read -p "Press Enter to continue..."
            continue
            ;;

        *)
            echo "Invalid choice. Please try again."
            continue
            ;;
    esac

    # Verify device is connected (check again after the sleep in connection logic)
    DEVICES=$(adb devices | grep -w "device" | wc -l)

    if [ "$DEVICES" -eq 0 ]; then
        echo ""
        echo "⚠️  Device not showing as connected yet."
        echo "This may mean you need to authorize the connection on your phone."
        echo "Check your phone for an authorization popup."
        echo ""
        read -p "Press Enter to continue..."
    fi
done

echo ""
echo "✓ Found $DEVICES device(s) connected"
echo ""
echo "Connected devices:"
adb devices -l
echo ""

# Check if Metro is running
METRO_RUNNING=$(lsof -ti:8081 2>/dev/null)
if [ -z "$METRO_RUNNING" ]; then
    echo "Metro bundler not running. Starting Metro in background..."
    npm start &
    echo "Waiting for Metro to be ready..."
    sleep 5
else
    echo "Metro bundler already running on port 8081"
fi

# Set up ADB reverse proxy
echo "Setting up ADB reverse proxy..."
adb reverse tcp:8081 tcp:8081

echo "Running npm run android..."
npm run android
