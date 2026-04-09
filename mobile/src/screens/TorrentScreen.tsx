import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Clipboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { pick } from '@react-native-documents/picker';
import RNFS from 'react-native-fs';
import bencode from 'bencode';
import { useTheme } from '../theme/useTheme';
import { getWebTorrentSeeder } from '../services/WebTorrentSeeder';

interface FileInfo {
  uri: string;
  name: string;
  size: number;
  type: string;
}

interface TorrentInfo {
  magnetURI: string;
  infoHash: string;
  name: string;
  size: number;
}

const TorrentScreen: React.FC = () => {
  const { theme } = useTheme();
  const [selectedFile, setSelectedFile] = useState<FileInfo | null>(null);
  const [isCreatingTorrent, setIsCreatingTorrent] = useState(false);
  const [torrentInfo, setTorrentInfo] = useState<TorrentInfo | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [peerCount, setPeerCount] = useState(0);
  const [trackerCount, setTrackerCount] = useState(0);
  const [connectedTrackers, setConnectedTrackers] = useState<string[]>([]);
  const [peerId, setPeerId] = useState<string>('');
  const seederRef = useRef(getWebTorrentSeeder());
  const statusIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Poll seeding status
  useEffect(() => {
    if (isSeeding) {
      statusIntervalRef.current = setInterval(() => {
        const status = seederRef.current.getStatus();
        setPeerCount(status.numPeers);
        setTrackerCount(status.numTrackers);
        setConnectedTrackers(status.connectedTrackers);
        setPeerId(status.peerId);
      }, 1000);
    } else {
      if (statusIntervalRef.current) {
        clearInterval(statusIntervalRef.current);
        statusIntervalRef.current = null;
      }
      setPeerCount(0);
      setTrackerCount(0);
      setConnectedTrackers([]);
      setPeerId('');
    }

    return () => {
      if (statusIntervalRef.current) {
        clearInterval(statusIntervalRef.current);
      }
    };
  }, [isSeeding]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (isSeeding) {
        seederRef.current.stopSeeding();
      }
    };
  }, []);

  const pickFile = async () => {
    try {
      const result = await pick({
        mode: 'import',
        allowMultiSelection: false,
      });

      // Get the first file from result
      const file = result[0];

      // Check file size (max 10MB)
      if (file.size && file.size > 10 * 1024 * 1024) {
        Alert.alert('File Too Large', 'Please select a file smaller than 10MB');
        return;
      }

      setSelectedFile({
        uri: file.uri,
        name: file.name || 'Unknown',
        size: file.size || 0,
        type: file.type || 'application/octet-stream',
      });

      // Reset torrent info when new file is selected
      setTorrentInfo(null);
      setIsSeeding(false);
    } catch (err: any) {
      if (err?.message !== 'User canceled document picker') {
        console.error('Error picking file:', err);
        Alert.alert('Error', 'Failed to pick file');
      }
    }
  };

  const createTorrentFromFile = async () => {
    if (!selectedFile) return;

    console.log('🚀 Starting torrent creation...');
    console.log('📄 File:', selectedFile.name, 'Size:', selectedFile.size);
    setIsCreatingTorrent(true);

    try {
      console.log('📖 Step 1: Reading file from:', selectedFile.uri);
      const fileContent = await RNFS.readFile(selectedFile.uri, 'base64');
      console.log('✅ File read successfully, length:', fileContent.length);

      console.log('🔄 Step 2: Converting to Buffer...');
      const buffer = Buffer.from(fileContent, 'base64');
      console.log('✅ Buffer created, size:', buffer.length);

      // Test crypto functionality
      console.log('🔐 Testing crypto...');
      try {
        const crypto = require('crypto-browserify');
        const hash = crypto.createHash('sha1');
        hash.update('test');
        const testHash = hash.digest('hex');
        console.log('✅ Crypto test successful, hash:', testHash);
      } catch (cryptoErr) {
        console.error('❌ Crypto test failed:', cryptoErr);
        throw new Error('Crypto functions not working: ' + cryptoErr.message);
      }

      console.log('⚙️ Step 3: Creating torrent manually (React Native compatible)...');

      // Manual torrent creation for React Native
      try {
        const crypto = require('crypto-browserify');
        const pieceLength = 16384; // 16 KB
        const pieces: Buffer[] = [];

        console.log('📊 Step 3a: Splitting file into pieces...');
        // Split buffer into pieces and hash each piece
        for (let i = 0; i < buffer.length; i += pieceLength) {
          const piece = buffer.slice(i, Math.min(i + pieceLength, buffer.length));
          const hash = crypto.createHash('sha1');
          hash.update(piece);
          pieces.push(hash.digest());

          const progress = Math.round((i / buffer.length) * 100);
          if (progress % 20 === 0) {
            console.log(`📊 Hashing progress: ${progress}%`);
          }
        }
        console.log(`✅ Created ${pieces.length} pieces`);

        console.log('🔍 Step 3b: Building torrent info dictionary...');
        // Concatenate all piece hashes
        const piecesBuffer = Buffer.concat(pieces);

        // Build the info dictionary
        const info = {
          name: selectedFile.name,
          'piece length': pieceLength,
          pieces: piecesBuffer,
          length: buffer.length,
        };

        console.log('🔐 Step 3c: Calculating info hash...');
        // Encode the info dict and hash it to get info hash
        const encodedInfo = bencode.encode(info);
        const infoHashBuffer = crypto.createHash('sha1').update(encodedInfo).digest();
        const infoHash = infoHashBuffer.toString('hex');
        console.log('✅ Info hash:', infoHash);

        console.log('🧲 Step 4: Generating magnet URI...');
        // Generate magnet link manually (magnet-uri package doesn't work well in RN)
        const trackers = [
          'wss://tracker.openwebtorrent.com'
        ];

        // Build magnet URI manually
        const encodedName = encodeURIComponent(selectedFile.name);
        const trackerParams = trackers.map(tr => `&tr=${encodeURIComponent(tr)}`).join('');
        const magnet = `magnet:?xt=urn:btih:${infoHash}&dn=${encodedName}${trackerParams}`;

        console.log('✅ Magnet URI generated (preview):', magnet.substring(0, 100) + '...');
        console.log('🧲 FULL MAGNET URI:');
        console.log(magnet);

        setTorrentInfo({
          magnetURI: magnet,
          infoHash: infoHash,
          name: selectedFile.name,
          size: selectedFile.size,
        });

        // Start actual seeding
        console.log('🌱 Starting WebTorrent seeding...');
        try {
          await seederRef.current.startSeeding({
            buffer: buffer,
            name: selectedFile.name,
            size: buffer.length,
            pieceLength: pieceLength,
            pieces: piecesBuffer,
            infoHash: infoHash,
          });
          console.log('✅ Seeding started successfully!');
        } catch (seedError) {
          console.error('❌ Failed to start seeding:', seedError);
        }

        setIsSeeding(true);
        setIsCreatingTorrent(false);
        console.log('🎉 Torrent creation complete!');

        Alert.alert('Success', 'Torrent created and seeding! Share the magnet link.');
      } catch (manualTorrentError) {
        console.error('❌ Error in manual torrent creation:', manualTorrentError);
        Alert.alert('Error', 'Failed to create torrent: ' + manualTorrentError.message);
        setIsCreatingTorrent(false);
      }
    } catch (error) {
      console.error('❌ Error reading file:', error);
      Alert.alert('Error', 'Failed to read file: ' + error.message);
      setIsCreatingTorrent(false);
    }
  };

  const copyMagnetLink = () => {
    if (torrentInfo) {
      Clipboard.setString(torrentInfo.magnetURI);
      Alert.alert('Copied', 'Magnet link copied to clipboard!');
    }
  };

  const stopSeeding = () => {
    seederRef.current.stopSeeding();
    setIsSeeding(false);
    setTorrentInfo(null);
    Alert.alert('Stopped', 'Seeding stopped');
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            WebTorrent Playground
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Test WebTorrent seeding functionality
          </Text>
        </View>

        {/* File Selection */}
        <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            1. Select File
          </Text>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: theme.colors.primary }]}
            onPress={pickFile}
            disabled={isCreatingTorrent || isSeeding}
          >
            <Text style={styles.buttonText}>
              {selectedFile ? 'Change File' : 'Pick File (Max 10MB)'}
            </Text>
          </TouchableOpacity>

          {selectedFile && (
            <View style={styles.fileInfo}>
              <Text style={[styles.fileInfoText, { color: theme.colors.text }]}>
                Name: {selectedFile.name}
              </Text>
              <Text style={[styles.fileInfoText, { color: theme.colors.textSecondary }]}>
                Size: {formatBytes(selectedFile.size)}
              </Text>
            </View>
          )}
        </View>

        {/* Create Torrent */}
        {selectedFile && !torrentInfo && (
          <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              2. Create Torrent
            </Text>
            <TouchableOpacity
              style={[
                styles.button,
                { backgroundColor: theme.colors.primary },
                isCreatingTorrent && styles.buttonDisabled,
              ]}
              onPress={createTorrentFromFile}
              disabled={isCreatingTorrent}
            >
              {isCreatingTorrent ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Create Torrent & Start Seeding</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Torrent Info & Magnet Link */}
        {torrentInfo && (
          <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              3. Torrent Info
            </Text>

            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>
                Status:
              </Text>
              <View style={[styles.statusBadge, { backgroundColor: isSeeding ? '#4CAF50' : '#F44336' }]}>
                <Text style={styles.statusText}>
                  {isSeeding ? 'Seeding' : 'Stopped'}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>
                Trackers:
              </Text>
              <Text style={[styles.infoValue, { color: theme.colors.text }]}>
                {trackerCount} connected
              </Text>
            </View>

            {connectedTrackers.length > 0 && (
              <View style={styles.trackerList}>
                {connectedTrackers.map((tracker, index) => (
                  <View key={tracker} style={[styles.trackerItem, { backgroundColor: theme.colors.background }]}>
                    <View style={styles.trackerDot} />
                    <Text style={[styles.trackerText, { color: theme.colors.text }]}>
                      {tracker.replace('wss://', '')}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>
                Peers:
              </Text>
              <Text style={[styles.infoValue, { color: theme.colors.text }]}>
                {peerCount} downloading
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>
                Name:
              </Text>
              <Text style={[styles.infoValue, { color: theme.colors.text }]}>
                {torrentInfo.name}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>
                Info Hash:
              </Text>
              <Text style={[styles.infoValue, styles.monospace, { color: theme.colors.text }]}>
                {torrentInfo.infoHash}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>
                Peer ID:
              </Text>
              <Text style={[styles.infoValue, styles.monospace, { color: theme.colors.text }]}>
                {peerId || 'Initializing...'}
              </Text>
            </View>

            <View style={styles.magnetSection}>
              <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>
                Magnet Link:
              </Text>
              <ScrollView
                horizontal
                style={[styles.magnetContainer, { backgroundColor: theme.colors.background }]}
              >
                <Text style={[styles.magnetText, { color: theme.colors.text }]}>
                  {torrentInfo.magnetURI}
                </Text>
              </ScrollView>

              <TouchableOpacity
                style={[styles.button, { backgroundColor: theme.colors.primary, marginTop: 12 }]}
                onPress={copyMagnetLink}
              >
                <Text style={styles.buttonText}>Copy Magnet Link</Text>
              </TouchableOpacity>
            </View>

            {isSeeding && (
              <TouchableOpacity
                style={[styles.button, styles.stopButton, { backgroundColor: '#F44336' }]}
                onPress={stopSeeding}
              >
                <Text style={styles.buttonText}>Stop Seeding</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Info Section */}
        <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            How It Works
          </Text>
          <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
            1. Select a file from your device (max 10MB)
          </Text>
          <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
            2. Create a torrent and start seeding
          </Text>
          <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
            3. Share the magnet link with others
          </Text>
          <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
            4. Other WebTorrent clients can download your file
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
    fontFamily: 'Inter-Bold',
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
  },
  section: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
    fontFamily: 'Inter-SemiBold',
  },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  fileInfo: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(91, 63, 228, 0.1)',
  },
  fileInfoText: {
    fontSize: 14,
    marginBottom: 4,
    fontFamily: 'Inter-Regular',
  },
  infoRow: {
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
    fontFamily: 'Inter-Medium',
  },
  infoValue: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  monospace: {
    fontFamily: 'Courier',
    fontSize: 12,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  magnetSection: {
    marginTop: 8,
  },
  magnetContainer: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    maxHeight: 120,
  },
  magnetText: {
    fontSize: 12,
    fontFamily: 'Courier',
  },
  stopButton: {
    marginTop: 16,
  },
  infoText: {
    fontSize: 14,
    marginBottom: 8,
    fontFamily: 'Inter-Regular',
  },
  trackerList: {
    marginTop: 8,
    marginBottom: 12,
    paddingLeft: 8,
  },
  trackerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 6,
  },
  trackerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
    marginRight: 10,
  },
  trackerText: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    flex: 1,
  },
});

export default TorrentScreen;
