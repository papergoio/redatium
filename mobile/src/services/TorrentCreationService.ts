import bencode from 'bencode';
import crypto from 'crypto-browserify';

export interface TorrentCreationParams {
  buffer: Buffer;
  fileName: string;
  secret?: Buffer; // Optional 32-byte secret to embed in pieces
}

export interface TorrentCreationResult {
  magnetUri: string;
  infoHash: string;
  piecesBuffer: Buffer;
  pieceLength: number;
  shardSize: number;    // 32 if secret embedded, 0 otherwise
  augmentedBuffer: Buffer; // Buffer with shards appended to each piece (for seeding)
}

/**
 * TorrentCreationService
 *
 * Extracts torrent creation logic from TorrentScreen for reuse across the app.
 * Creates magnet URIs and piece hashes for P2P file sharing.
 */
class TorrentCreationService {
  private readonly PIECE_LENGTH = 16384; // 16 KB
  private readonly TRACKER_URLS = [
    'wss://tracker.openwebtorrent.com',
  ];

  /**
   * Creates a torrent from a file buffer
   *
   * @param params - Buffer, file name, and optional secret
   * @returns Magnet URI, info hash, augmented buffer, and pieces for seeding
   */
  async createTorrent(params: TorrentCreationParams): Promise<TorrentCreationResult> {
    const { buffer, fileName, secret } = params;

    console.log('🚀 TorrentCreationService: Starting torrent creation');
    console.log('📄 File:', fileName, 'Size:', buffer.length);

    // Step 1: Split file into raw pieces
    console.log('📊 Splitting file into pieces...');
    const rawPieces: Buffer[] = [];

    for (let i = 0; i < buffer.length; i += this.PIECE_LENGTH) {
      rawPieces.push(buffer.slice(i, Math.min(i + this.PIECE_LENGTH, buffer.length)));
    }
    console.log(`✅ Created ${rawPieces.length} raw pieces`);

    // Step 2: Optionally embed secret shards into pieces
    let augmentedBuffer: Buffer;
    let shardSize = 0;

    if (secret) {
      // Split secret into N shards (one per piece)
      const { escrowService } = require('./EscrowService');
      const shards = escrowService.splitSecret(secret, rawPieces.length);
      shardSize = 32;

      // Build augmented buffer: each piece has its shard appended
      const augmentedPieces: Buffer[] = [];
      for (let i = 0; i < rawPieces.length; i++) {
        augmentedPieces.push(Buffer.concat([rawPieces[i], shards[i]]));
      }
      augmentedBuffer = Buffer.concat(augmentedPieces);
      console.log(`🔐 Secret embedded: ${shards.length} shards across ${rawPieces.length} pieces`);
    } else {
      augmentedBuffer = buffer;
    }

    // Step 3: Hash the augmented pieces (data + shard per piece)
    const augmentedPieceLength = shardSize > 0
      ? this.PIECE_LENGTH + shardSize  // 16KB + 32 bytes per piece
      : this.PIECE_LENGTH;

    console.log('🔐 Hashing augmented pieces...');
    const pieceHashes: Buffer[] = [];
    for (let i = 0; i < augmentedBuffer.length; i += augmentedPieceLength) {
      const piece = augmentedBuffer.slice(i, Math.min(i + augmentedPieceLength, augmentedBuffer.length));
      const hash = crypto.createHash('sha1');
      hash.update(piece);
      pieceHashes.push(hash.digest());

      const progress = Math.round((i / augmentedBuffer.length) * 100);
      if (progress % 20 === 0) {
        console.log(`📊 Hashing progress: ${progress}%`);
      }
    }

    // Step 4: Concatenate all piece hashes
    const piecesBuffer = Buffer.concat(pieceHashes);

    // Step 5: Build the info dictionary with augmented piece length
    console.log('🔍 Building torrent info dictionary...');
    const info = {
      name: fileName,
      'piece length': augmentedPieceLength,
      pieces: piecesBuffer,
      length: augmentedBuffer.length,
    };

    // Step 6: Calculate info hash
    console.log('🔐 Calculating info hash...');
    const encodedInfo = bencode.encode(info);
    const infoHashBuffer = crypto.createHash('sha1').update(encodedInfo).digest();
    const infoHash = infoHashBuffer.toString('hex');
    console.log('✅ Info hash:', infoHash);

    // Step 7: Generate magnet URI
    console.log('🧲 Generating magnet URI...');
    const magnetUri = this.generateMagnetUri(infoHash, fileName);
    console.log('✅ Magnet URI generated');

    return {
      magnetUri,
      infoHash,
      piecesBuffer,
      pieceLength: augmentedPieceLength,
      shardSize,
      augmentedBuffer,
    };
  }

  /**
   * Generates a magnet URI from info hash and file name
   */
  private generateMagnetUri(infoHash: string, fileName: string): string {
    const encodedName = encodeURIComponent(fileName);
    const trackerParams = this.TRACKER_URLS.map(url => `&tr=${encodeURIComponent(url)}`).join('');
    return `magnet:?xt=urn:btih:${infoHash}&dn=${encodedName}${trackerParams}`;
  }
}

// Export singleton instance
export const torrentCreationService = new TorrentCreationService();
