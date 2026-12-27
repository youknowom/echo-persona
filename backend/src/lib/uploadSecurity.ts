import { ValidationError } from "./errors.js";

export const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const ALLOWED_AUDIO_MIMES = new Set([
  "audio/wav",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
]);

export const ALLOWED_DOCUMENT_MIMES = new Set([
  "text/plain",
  "text/markdown",
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
]);

export const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB images / audio
export const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB exports / PDFs

export interface VirusScanner {
  scan(buffer: Buffer, filename: string): Promise<{ clean: boolean; threat?: string }>;
}

export class DefaultVirusScanner implements VirusScanner {
  async scan(buffer: Buffer, _filename: string): Promise<{ clean: boolean; threat?: string }> {
    // Recognizes standard EICAR test string so virus rejection can be tested deterministically
    const eicarSignature = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";
    if (buffer.includes(eicarSignature)) {
      return { clean: false, threat: "EICAR-Test-File" };
    }
    return { clean: true };
  }
}

export function validateUploadMetadata(params: {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  category: "image" | "audio" | "document";
}): void {
  const cleanName = params.filename.trim();
  if (!cleanName || cleanName.length > 200) {
    throw new ValidationError("Invalid filename");
  }
  const maxAllowed = params.category === "document" ? MAX_FILE_BYTES : MAX_MEDIA_BYTES;
  if (params.sizeBytes <= 0 || params.sizeBytes > maxAllowed) {
    throw new ValidationError(
      `File size exceeds limit (${Math.round(maxAllowed / (1024 * 1024))} MB max)`
    );
  }

  const allowedSet =
    params.category === "image"
      ? ALLOWED_IMAGE_MIMES
      : params.category === "audio"
      ? ALLOWED_AUDIO_MIMES
      : new Set([...ALLOWED_DOCUMENT_MIMES, ...ALLOWED_AUDIO_MIMES, ...ALLOWED_IMAGE_MIMES]);

  if (!allowedSet.has(params.mimeType)) {
    throw new ValidationError(`Unsupported file type: ${params.mimeType}`);
  }
}

/**
 * Strips EXIF/XMP/IPTC metadata segments from JPEG & PNG buffers without external native deps.
 */
export function stripImageMetadata(buffer: Buffer, mimeType: string): Buffer {
  if (mimeType === "image/jpeg") {
    return stripJpegExif(buffer);
  }
  if (mimeType === "image/png") {
    return stripPngMetadataChunks(buffer);
  }
  return buffer;
}

function stripJpegExif(buf: Buffer): Buffer {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    return buf;
  }
  const chunks: Buffer[] = [buf.subarray(0, 2)]; // SOI
  let offset = 2;

  while (offset + 1 < buf.length) {
    if (buf[offset] !== 0xff) {
      chunks.push(buf.subarray(offset));
      break;
    }
    const marker = buf[offset + 1];
    // Start of Scan (0xDA) or EOI (0xD9): keep remainder verbatim
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(buf.subarray(offset));
      break;
    }
    if (offset + 3 >= buf.length) {
      chunks.push(buf.subarray(offset));
      break;
    }
    const segmentLength = buf.readUInt16BE(offset + 2);
    const nextOffset = offset + 2 + segmentLength;
    if (nextOffset > buf.length || segmentLength < 2) {
      chunks.push(buf.subarray(offset));
      break;
    }
    // Drop APP1..APP15 (0xE1..0xEF except APP0/JFIF 0xE0) and COM (0xFE)
    const isSensitiveMeta = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isSensitiveMeta) {
      chunks.push(buf.subarray(offset, nextOffset));
    }
    offset = nextOffset;
  }

  return Buffer.concat(chunks);
}

function stripPngMetadataChunks(buf: Buffer): Buffer {
  const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(pngSig)) {
    return buf;
  }
  const out: Buffer[] = [pngSig];
  let offset = 8;
  const blockedChunks = new Set(["eXIf", "tEXt", "iTXt", "zTXt"]);

  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    const totalLen = 12 + length;
    if (offset + totalLen > buf.length) {
      out.push(buf.subarray(offset));
      break;
    }
    if (!blockedChunks.has(type)) {
      out.push(buf.subarray(offset, offset + totalLen));
    }
    offset += totalLen;
    if (type === "IEND") break;
  }

  return Buffer.concat(out);
}
