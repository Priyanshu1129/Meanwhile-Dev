import * as fs from 'fs';
import * as path from 'path';

const ROTATE_AT_BYTES = 256 * 1024;
const KEEP_BYTES = 32 * 1024;

/**
 * Follows an append-only JSON-lines file and hands complete new lines to `onLines`.
 * Uses stat polling, which behaves the same on Windows, macOS and Linux.
 */
export class EventLog {
  private offset = 0;
  private partial: Buffer = Buffer.alloc(0);
  private started = false;

  constructor(
    private readonly file: string,
    private readonly onLines: (lines: string[]) => void,
    private readonly pollMs = 400,
  ) {}

  /** @param replay also deliver lines already in the file (to recover state after a reload). */
  start(replay: boolean): void {
    if (this.started) return;
    this.started = true;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    if (!fs.existsSync(this.file)) fs.writeFileSync(this.file, '');
    this.rotateIfLarge();
    if (!replay) this.offset = fs.statSync(this.file).size;
    this.read();
    fs.watchFile(this.file, { interval: this.pollMs, persistent: false }, () => this.read());
  }

  stop(): void {
    if (!this.started) return;
    this.started = false;
    fs.unwatchFile(this.file);
  }

  /** Reads anything appended since the last read. Safe to call at any time. */
  read(): void {
    let fd: number | undefined;
    try {
      const size = fs.statSync(this.file).size;
      if (size < this.offset) {
        // File was rotated or truncated by another window.
        this.offset = 0;
        this.partial = Buffer.alloc(0);
      }
      if (size === this.offset) return;
      const len = size - this.offset;
      const buf = Buffer.alloc(len);
      fd = fs.openSync(this.file, 'r');
      const n = fs.readSync(fd, buf, 0, len, this.offset);
      this.offset += n;
      const data = Buffer.concat([this.partial, buf.subarray(0, n)]);
      const lastNl = data.lastIndexOf(0x0a);
      if (lastNl < 0) {
        this.partial = data;
        return;
      }
      this.partial = data.subarray(lastNl + 1);
      const lines = data.subarray(0, lastNl).toString('utf8').split('\n');
      if (lines.length) this.onLines(lines);
    } catch {
      // The file may be briefly missing or locked; the next poll will retry.
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }
  }

  /** Keeps the log small by keeping only its most recent lines. */
  private rotateIfLarge(): void {
    try {
      const size = fs.statSync(this.file).size;
      if (size <= ROTATE_AT_BYTES) return;
      const buf = Buffer.alloc(KEEP_BYTES);
      const fd = fs.openSync(this.file, 'r');
      try {
        fs.readSync(fd, buf, 0, KEEP_BYTES, size - KEEP_BYTES);
      } finally {
        fs.closeSync(fd);
      }
      const firstNl = buf.indexOf(0x0a);
      fs.writeFileSync(this.file, firstNl >= 0 ? buf.subarray(firstNl + 1) : Buffer.alloc(0));
    } catch {
      // Rotation is best effort.
    }
  }
}
