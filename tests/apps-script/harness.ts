// Loads apps-script/*.js into a vm context with in-memory fakes of the Apps Script services.
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const DIR = join(__dirname, '../../apps-script');

const signed = (b: number) => (b > 127 ? b - 256 : b);
const unsigned = (b: number) => (b < 0 ? b + 256 : b);

export class FakeRange {
  constructor(private sheet: FakeSheet, private row: number, private col: number, private nr: number, private nc: number) {}
  getValues(): any[][] {
    const out: any[][] = [];
    for (let r = 0; r < this.nr; r++) {
      const src = this.sheet.data[this.row - 1 + r] ?? [];
      const line: any[] = [];
      for (let c = 0; c < this.nc; c++) line.push(src[this.col - 1 + c] ?? '');
      out.push(line);
    }
    return out;
  }
  getValue() { return this.getValues()[0][0]; }
  setValues(values: any[][]) {
    if (values.length !== this.nr || values.some((l) => l.length !== this.nc)) throw new Error('setValues: size mismatch');
    values.forEach((line, r) => line.forEach((v, c) => this.sheet.put(this.row + r, this.col + c, v)));
    return this;
  }
  setValue(v: any) { this.sheet.put(this.row, this.col, v); return this; }
  setFormula(f: string) {
    this.sheet.checkWrite();
    this.sheet.formulas.set(`${this.row},${this.col}`, f);
    return this;
  }
  setFontWeight() { return this; }
  setNumberFormat(f: string) { this.sheet.formats.set(this.col, f); return this; }
}

export class FakeSheet {
  data: any[][] = [];
  /** How many times the whole sheet was read. */
  reads = 0;
  formulaWrites: string[] = [];
  formulas = new Map<string, string>();
  /** Number format by column. */
  formats = new Map<number, string>();
  frozenRows = 0;
  failOnWrite = false;
  constructor(public name: string) {}
  checkWrite() { if (this.failOnWrite) throw new Error('write failed'); }
  put(row: number, col: number, v: any) {
    this.checkWrite();
    if (typeof v === 'string' && v.startsWith("'")) v = v.slice(1);
    else if (typeof v === 'string' && v.startsWith('=')) this.formulaWrites.push(v);
    while (this.data.length < row) this.data.push([]);
    const line = this.data[row - 1];
    while (line.length < col) line.push('');
    line[col - 1] = v;
  }
  getName() { return this.name; }
  getLastRow() {
    let n = this.data.length;
    while (n > 0 && this.data[n - 1].every((v) => v === '' || v == null)) n--;
    return n;
  }
  getLastColumn() { return Math.max(0, ...this.data.map((l) => l.length)); }
  getMaxRows() { return 1000; }
  getMaxColumns() { return Math.max(26, this.getLastColumn()); }
  getRange(row: number, col: number, nr = 1, nc = 1) { return new FakeRange(this, row, col, nr, nc); }
  getDataRange() {
    this.reads++;
    return new FakeRange(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn()));
  }
  appendRow(values: any[]) { const r = this.getLastRow() + 1; values.forEach((v, i) => this.put(r, i + 1, v)); return this; }
  deleteColumn(col: number) { this.data.forEach((l) => l.splice(col - 1, 1)); }
  deleteRow(row: number) { this.data.splice(row - 1, 1); }
  setFrozenRows(n: number) { this.frozenRows = n; }
}

export class FakeSpreadsheet {
  sheets = new Map<string, FakeSheet>();
  getSheetByName(name: string) { return this.sheets.get(name) ?? null; }
  insertSheet(name: string) {
    if (this.sheets.has(name)) throw new Error(`sheet exists: ${name}`);
    const s = new FakeSheet(name);
    this.sheets.set(name, s);
    return s;
  }
  getSheets() { return [...this.sheets.values()]; }
  seed(name: string, rows: any[][]) {
    const s = this.sheets.get(name) ?? this.insertSheet(name);
    s.data = rows.map((r) => [...r]);
    return s;
  }
  sheet(name: string) {
    const s = this.sheets.get(name);
    if (!s) throw new Error(`no sheet ${name}`);
    return s;
  }
}

export class FakeFile {
  trashed = false;
  sharing: [string, string] | null = null;
  constructor(public id: string, public name: string, public bytes: number[], public contentType: string) {}
  getId() { return this.id; }
  getName() { return this.name; }
  setName(n: string) { this.name = n; return this; }
  isTrashed() { return this.trashed; }
  setTrashed(t: boolean) { this.trashed = t; return this; }
  setSharing(access: string, permission: string) { this.sharing = [access, permission]; return this; }
}

export class FakeFolder {
  files: FakeFile[] = [];
  trashed = false;
  constructor(public id: string, public name: string, private drive: FakeDrive) {}
  getId() { return this.id; }
  getName() { return this.name; }
  isTrashed() { return this.trashed; }
  setTrashed(t: boolean) { this.trashed = t; return this; }
  createFile(blob: { getBytes(): number[]; getName(): string; getContentType(): string }) {
    const f = new FakeFile(`file${++this.drive.seq}`, blob.getName(), blob.getBytes(), blob.getContentType());
    this.files.push(f);
    this.drive.files.set(f.id, f);
    return f;
  }
  /** Like Drive, trashed children are still listed; callers check isTrashed(). */
  getFiles() {
    const list = [...this.files];
    let i = 0;
    return { hasNext: () => i < list.length, next: () => list[i++] };
  }
  /** Test helper: the file is moved out of the folder (still exists in Drive). */
  remove(id: string) { this.files = this.files.filter((f) => f.id !== id); }
}

export class FakeDrive {
  seq = 0;
  folders = new Map<string, FakeFolder>();
  files = new Map<string, FakeFile>();
  createFolder(name: string) {
    const f = new FakeFolder(`folder${++this.seq}`, name, this);
    this.folders.set(f.id, f);
    return f;
  }
  getFolderById(id: string) {
    const f = this.folders.get(id);
    if (!f) throw new Error(`No item with the given ID could be found: ${id}`);
    return f;
  }
}

function formatDate(date: Date, tz: string, pattern: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(date).map((p) => [p.type, p.value]),
  );
  return pattern
    .replace('yyyy', parts.year).replace('MM', parts.month).replace('dd', parts.day)
    .replace('HH', parts.hour).replace('mm', parts.minute).replace('ss', parts.second);
}

export interface Gas {
  ctx: any;
  ss: FakeSpreadsheet;
  mail: { to: string; subject: string; body: string }[];
  lock: { waits: number; releases: number };
  /** For every SpreadsheetApp.flush(): how many locks had been released by then. */
  flushes: number[];
  props: Map<string, string>;
  ui: { menus: { name: string; items: [string, string][] }[]; alerts: string[] };
  opts: { mailThrows: boolean };
  drive: FakeDrive;
  /** The script cache; tests may clear it to play an eviction. */
  cache: Map<string, string>;
}

export function loadGas(opts: { now?: Date } = {}): Gas {
  const ss = new FakeSpreadsheet();
  const gas: Gas = {
    ctx: null, ss, mail: [], lock: { waits: 0, releases: 0 }, flushes: [], props: new Map(),
    ui: { menus: [], alerts: [] }, opts: { mailThrows: false }, drive: new FakeDrive(), cache: new Map(),
  };
  const blob = (bytes: number[], contentType = '', name = '') => ({
    bytes, contentType, name,
    getBytes() { return this.bytes; },
    getName() { return this.name; },
    setName(n: string) { this.name = n; return this; },
    getContentType() { return this.contentType; },
  });
  const sandbox: any = {
    console,
    SpreadsheetApp: {
      flush() { gas.flushes.push(gas.lock.releases); },
      getActiveSpreadsheet: () => ss,
      getUi: () => ({
        createMenu(name: string) {
          const items: [string, string][] = [];
          return {
            addItem(label: string, fn: string) { items.push([label, fn]); return this; },
            addToUi() { gas.ui.menus.push({ name, items }); },
          };
        },
        alert(msg: string) { gas.ui.alerts.push(msg); },
      }),
    },
    LockService: {
      getScriptLock: () => ({
        waitLock() { gas.lock.waits++; },
        releaseLock() { gas.lock.releases++; },
      }),
    },
    MailApp: {
      sendEmail(to: any, subject?: string, body?: string) {
        if (gas.opts.mailThrows) throw new Error('mail quota');
        if (typeof to === 'object') gas.mail.push({ to: to.to, subject: to.subject, body: to.body });
        else gas.mail.push({ to, subject: subject!, body: body! });
      },
      getRemainingDailyQuota: () => 100,
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k: string) => gas.cache.get(k) ?? null,
        getAll: (keys: string[]) => Object.fromEntries(keys.filter((k) => gas.cache.has(k)).map((k) => [k, gas.cache.get(k)])),
        put(k: string, v: string) { gas.cache.set(k, String(v)); },
        putAll(values: Record<string, string>) {
          if (Object.keys(values).length > 100) throw new Error('putAll: too many entries in one call');
          for (const [k, v] of Object.entries(values)) gas.cache.set(k, String(v));
        },
        remove(k: string) { gas.cache.delete(k); },
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => gas.props.get(k) ?? null,
        setProperty(k: string, v: string) { gas.props.set(k, String(v)); return this; },
      }),
    },
    ContentService: {
      MimeType: { JSON: 'JSON' },
      createTextOutput(content: string) {
        return { content, mime: '', setMimeType(m: string) { this.mime = m; return this; }, getContent() { return this.content; } };
      },
    },
    Session: { getScriptTimeZone: () => 'Europe/Kyiv' },
    DriveApp: {
      getRootFolder: () => ({}),
      createFolder: (name: string) => gas.drive.createFolder(name),
      getFolderById: (id: string) => gas.drive.getFolderById(id),
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
      Permission: { VIEW: 'VIEW' },
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      getUuid: () => randomUUID(),
      computeDigest: (alg: string, s: string) => [...createHash(alg).update(s, 'utf8').digest()].map(signed),
      base64Decode: (s: string) => [...Buffer.from(s, 'base64')].map(signed),
      base64Encode: (bytes: number[]) => Buffer.from(bytes.map(unsigned)).toString('base64'),
      newBlob: blob,
      formatDate,
    },
  };
  const ctx = vm.createContext(sandbox);
  for (const f of readdirSync(DIR).filter((n) => n.endsWith('.js')).sort()) {
    vm.runInContext(readFileSync(join(DIR, f), 'utf8'), ctx, { filename: f });
  }
  if (opts.now) {
    const t = opts.now.getTime();
    ctx.now_ = () => new Date(t);
  }
  gas.ctx = ctx;
  return gas;
}

/** Parses a ContentService text output. */
export function out(textOutput: { content: string }) {
  return JSON.parse(textOutput.content);
}

export const isDate = (v: unknown) => Object.prototype.toString.call(v) === '[object Date]';
