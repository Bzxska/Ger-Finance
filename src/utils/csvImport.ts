import {
  Account,
  Category,
  CurrencyCode,
  Loan,
  Subscription,
  Transaction,
  TransactionInput,
  TransactionType,
} from '../types/finance';

export interface ParsedCsvTable {
  delimiter: ',' | ';' | '\t';
  headers: string[];
  rows: string[][];
}

export interface CsvColumnMapping {
  dateCol: number;
  merchantCol: number;
  amountCol: number;
  debitCol: number;
  creditCol: number;
  typeCol: number;
  notesCol: number;
  categoryCol: number;
  beginningBalanceCol?: number;
  endingBalanceCol?: number;
}

export type CategoryMatchSource = 'csv' | 'recurring' | 'history' | 'keyword' | 'fallback';

export interface ParsedCsvImportRow {
  rowIndex: number;
  rawDate: string;
  date: string;
  type: TransactionType;
  amount: number;
  merchant: string;
  notes: string;
  categoryId: string;
  categorySource?: CategoryMatchSource;
  toAccountId?: string;
  matchedRecurringId?: string;
  matchedLoanId?: string;
  matchReason?: 'recurring' | 'loan' | 'transfer';
  isDuplicate: boolean;
  valid: boolean;
  error?: string;
}

/**
 * Normalizes mixed Latin/Cyrillic lookalike letters inside Cyrillic words
 * (common in Mongolian bank PDFs & Google Sheets exports, e.g., "Дeбит" -> "дебит").
 */
function normalizeHeaderText(raw: string): string {
  const lower = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (/[а-яёөү]/.test(lower)) {
    return lower
      .replace(/a/g, 'а')
      .replace(/e/g, 'е')
      .replace(/o/g, 'о')
      .replace(/p/g, 'р')
      .replace(/c/g, 'с')
      .replace(/x/g, 'х')
      .replace(/k/g, 'к')
      .replace(/m/g, 'м')
      .replace(/t/g, 'т')
      .replace(/y/g, 'у');
  }
  return lower;
}

const HEADER_CELL_RE =
  /(date|огноо|цаг|өдөр|amount|дүн|merchant|description|утга|тайлбар|агуулга|debit|credit|дебит|кредит|зарлага|орлого|дт|кт|notes|memo|category|ангилал|type|төрөл|reference|payee|counterparty|харилцагч|хүлээн авагч|харьцсан|салбар|branch|balance|үлдэгдэл|withdrawal|deposit|inflow|outflow)/i;

const SUBHEADER_CELL_RE =
  /(debit|credit|дебит|кредит|зарлага|орлого|(^|[\s/(-])(дт|кт|dr|cr|in|out)($|[\s/)-])|эхний|эцсийн|гүйлгээ|amount|дүн)/i;

const SUMMARY_ROW_RE =
  /^(нийт дүн|нийт орлого|нийт зарлага|нийт|эхний үлдэгдэл|эцсийн үлдэгдэл|үлдэгдэл|дүн|total|totals|subtotal|opening balance|closing balance|ending balance|beginning balance|summary|grand total)(?=$|[\s:.,\-])/i;

export function countHeaderMatches(row: string[]): number {
  let hits = 0;
  for (const cell of row) {
    const trimmed = cell.trim();
    if (!trimmed || trimmed.length > 64) continue;
    // Skip cells that look like key: value metadata (e.g. "Огноо: 2026-11-01 - 2026-11-30")
    if (trimmed.includes(':') && /\d{2,}/.test(trimmed)) continue;
    if (HEADER_CELL_RE.test(normalizeHeaderText(trimmed))) {
      hits += 1;
    }
  }
  return hits;
}

/**
 * Merges 2-row bank table headers (common in Khan Bank / Golomt Excel & Google Sheets exports,
 * where Row 1 has "Гүйлгээний дүн" over 2 merged columns and Row 2 has "Дебит" | "Кредит").
 */
export function mergeTwoRowHeadersIfNeeded(
  headerRow: string[],
  dataRows: string[][]
): { headers: string[]; rows: string[][] } {
  if (dataRows.length === 0) {
    return { headers: headerRow, rows: dataRows };
  }

  const firstData = dataRows[0];
  const hasAnyDate = firstData.some((cell) => normalizeCsvDate(cell) !== null);
  const hasAnyAmount = firstData.some((cell) => {
    const amt = parseCsvAmount(cell);
    return amt !== null && Math.abs(amt) > 0;
  });

  if (hasAnyDate || hasAnyAmount) {
    return { headers: headerRow, rows: dataRows };
  }

  const subMatches = firstData.filter((cell) => {
    const norm = normalizeHeaderText(cell);
    return norm.length > 0 && norm.length <= 40 && SUBHEADER_CELL_RE.test(norm);
  }).length;

  if (subMatches === 0) {
    return { headers: headerRow, rows: dataRows };
  }

  const width = Math.max(headerRow.length, firstData.length);
  const mergedHeaders = Array.from({ length: width }, (_, idx) => {
    const top = (headerRow[idx] ?? '').trim();
    const sub = (firstData[idx] ?? '').trim();
    const isGenericTop = !top || /^Column \d+$/i.test(top);
    if (sub && isGenericTop) return sub;
    if (sub && top && !top.toLowerCase().includes(sub.toLowerCase())) {
      return `${top} ${sub}`.trim();
    }
    return top || sub || `Column ${idx + 1}`;
  });

  return {
    headers: mergedHeaders,
    rows: dataRows.slice(1),
  };
}

function findBestHeaderRowIndex(rows: string[][]): number {
  const scanLimit = Math.min(rows.length, 35);
  let bestIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < scanLimit; i++) {
    const row = rows[i];
    const nonEmptyCount = row.filter((c) => c.trim().length > 0).length;
    if (nonEmptyCount < 2) continue;
    const hits = countHeaderMatches(row);
    if (hits >= 2 && hits > bestScore) {
      bestScore = hits;
      bestIdx = i;
    }
  }

  if (bestIdx >= 0) return bestIdx;

  // Fallback: single-keyword match on a multi-column row (excluding date-range metadata lines)
  for (let i = 0; i < scanLimit; i++) {
    const row = rows[i];
    const nonEmptyCount = row.filter((c) => c.trim().length > 0).length;
    if (nonEmptyCount >= 2 && countHeaderMatches(row) >= 1) {
      return i;
    }
  }

  return -1;
}

function detectDelimiter(sampleLines: string[]): ',' | ';' | '\t' {
  const candidates: Array<',' | ';' | '\t'> = [',', ';', '\t'];
  const linesToInspect = sampleLines.slice(0, 40);

  let best: ',' | ';' | '\t' = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const counts: number[] = [];
    for (const line of linesToInspect) {
      let inQuotes = false;
      let lineCount = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') inQuotes = !inQuotes;
        else if (!inQuotes && ch === delim) lineCount += 1;
      }
      if (lineCount > 0) counts.push(lineCount);
    }

    if (counts.length === 0) continue;

    // Prefer delimiter that consistently splits many rows into >= 2 columns
    const freqMap = new Map<number, number>();
    for (const c of counts) {
      freqMap.set(c, (freqMap.get(c) ?? 0) + 1);
    }
    let modalFreq = 0;
    let modalCols = 0;
    for (const [cols, freq] of freqMap.entries()) {
      if (freq > modalFreq || (freq === modalFreq && cols > modalCols)) {
        modalFreq = freq;
        modalCols = cols;
      }
    }
    const totalCount = counts.reduce((s, c) => s + c, 0);
    const score = modalFreq * (modalCols + 1) * 10 + totalCount;

    if (score > bestScore) {
      bestScore = score;
      best = delim;
    }
  }
  return best;
}

export function decodeBankTextBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.length === 0) return '';

  // UTF-16LE BOM
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }
  // UTF-16BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  }
  // UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }

  // Heuristic for BOM-less UTF-16LE (many null bytes in odd positions)
  const sampleLen = Math.min(bytes.length, 200);
  let nullOdd = 0;
  let nullEven = 0;
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] === 0) {
      if (i % 2 === 1) nullOdd += 1;
      else nullEven += 1;
    }
  }
  if (nullOdd > sampleLen / 6 && nullEven < sampleLen / 12) {
    return new TextDecoder('utf-16le').decode(bytes);
  }
  if (nullEven > sampleLen / 6 && nullOdd < sampleLen / 12) {
    return new TextDecoder('utf-16be').decode(bytes);
  }

  // Try strict UTF-8 first
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Fallback for Mongolian / Cyrillic Excel & bank CSVs exported in Windows-1251
    try {
      return new TextDecoder('windows-1251').decode(bytes);
    } catch {
      return new TextDecoder('iso-8859-1').decode(bytes);
    }
  }
}

function isPdfBuffer(buffer: ArrayBuffer, fileName: string): boolean {
  if (fileName.toLowerCase().endsWith('.pdf')) return true;
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 4) {
    // %PDF magic header
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  }
  return false;
}

function isBinaryOrMarkupSpreadsheet(buffer: ArrayBuffer, fileName: string): boolean {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.ods')) {
    return true;
  }
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 4) {
    // ZIP header (XLSX / ODS)
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      return true;
    }
    // OLE2 Compound Document (legacy XLS)
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
      return true;
    }
  }
  // Check for HTML or SpreadsheetML XML disguised as .csv/.xls
  const head = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 512)))
    .trim()
    .toLowerCase();
  if (
    head.startsWith('<!doctype html') ||
    head.startsWith('<html') ||
    head.startsWith('<table') ||
    head.startsWith('<?xml')
  ) {
    return true;
  }
  return false;
}

export function parseCSVText(rawText: string): ParsedCsvTable {
  let cleanText = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleanText) {
    return { delimiter: ',', headers: [], rows: [] };
  }

  // Respect Excel's explicit separator directive line (e.g. `sep=;` or `sep=,`)
  let explicitDelimiter: ',' | ';' | '\t' | null = null;
  const sepMatch = cleanText.match(/^sep=(,|;|\t)\r?\n/i);
  if (sepMatch) {
    explicitDelimiter = sepMatch[1] as ',' | ';' | '\t';
    cleanText = cleanText.slice(sepMatch[0].length).trim();
  }

  const rawLines = cleanText.split(/\r\n|\n|\r/).filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) {
    return { delimiter: ',', headers: [], rows: [] };
  }

  const delimiter = explicitDelimiter ?? detectDelimiter(rawLines);
  const parsedRows: string[][] = [];

  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"' && currentCell.length === 0) {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') {
        i += 1;
      }
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        parsedRows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    parsedRows.push(currentRow);
  }

  if (parsedRows.length === 0) {
    return { delimiter, headers: [], rows: [] };
  }

  const headerIdx = findBestHeaderRowIndex(parsedRows);

  if (headerIdx >= 0) {
    const headerRow = parsedRows[headerIdx];
    const rawDataRows = parsedRows.slice(headerIdx + 1);
    const width = Math.max(
      headerRow.length,
      rawDataRows.reduce((max, r) => Math.max(max, r.length), 0)
    );
    const paddedHeader = Array.from(
      { length: width },
      (_, idx) => headerRow[idx]?.trim() || `Column ${idx + 1}`
    );
    const paddedData = rawDataRows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''));
    const merged = mergeTwoRowHeadersIfNeeded(paddedHeader, paddedData);
    return {
      delimiter,
      headers: merged.headers,
      rows: merged.rows,
    };
  }

  const maxCols = parsedRows.reduce((max, r) => Math.max(max, r.length), 0);
  return {
    delimiter,
    headers: Array.from({ length: maxCols }, (_, idx) => `Column ${idx + 1}`),
    rows: parsedRows.map((r) => Array.from({ length: maxCols }, (_, i) => r[i] ?? '')),
  };
}

function normalizeSpreadsheetCell(cell: unknown): string {
  if (cell === null || cell === undefined) return '';
  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    const y = cell.getUTCFullYear();
    const m = String(cell.getUTCMonth() + 1).padStart(2, '0');
    const d = String(cell.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(cell).trim();
}

export async function parseSpreadsheetBufferToTable(buffer: ArrayBuffer): Promise<ParsedCsvTable> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    return { delimiter: ',', headers: [], rows: [] };
  }
  const ws = wb.Sheets[firstSheetName];
  if (!ws) {
    return { delimiter: ',', headers: [], rows: [] };
  }
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    raw: true,
    defval: '',
  });
  const cleanedRows = rawMatrix
    .map((row) => (Array.isArray(row) ? row.map(normalizeSpreadsheetCell) : []))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (cleanedRows.length === 0) {
    return { delimiter: ',', headers: [], rows: [] };
  }

  const headerIdx = findBestHeaderRowIndex(cleanedRows);

  if (headerIdx >= 0) {
    const headerRow = cleanedRows[headerIdx];
    const rawDataRows = cleanedRows.slice(headerIdx + 1);
    const width = Math.max(
      headerRow.length,
      rawDataRows.reduce((max, r) => Math.max(max, r.length), 0)
    );
    const paddedHeader = Array.from(
      { length: width },
      (_, idx) => headerRow[idx]?.trim() || `Column ${idx + 1}`
    );
    const paddedData = rawDataRows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''));
    const merged = mergeTwoRowHeadersIfNeeded(paddedHeader, paddedData);
    return {
      delimiter: ',',
      headers: merged.headers,
      rows: merged.rows,
    };
  }

  const maxCols = cleanedRows.reduce((max, r) => Math.max(max, r.length), 0);
  return {
    delimiter: ',',
    headers: Array.from({ length: maxCols }, (_, idx) => `Column ${idx + 1}`),
    rows: cleanedRows.map((r) => Array.from({ length: maxCols }, (_, i) => r[i] ?? '')),
  };
}

export async function parseBankStatementFile(file: File): Promise<{
  table: ParsedCsvTable;
  rawTextPreview: string;
}> {
  const buffer = await file.arrayBuffer();

  // 1) PDF Bank Statements (Khan Bank, TDB, Golomt, XacBank, international banks)
  if (isPdfBuffer(buffer, file.name)) {
    const { parsePdfBankStatementBuffer } = await import('./pdfImport');
    const table = await parsePdfBankStatementBuffer(buffer);
    return { table, rawTextPreview: '' };
  }

  // 2) Excel (.xlsx / .xls / .ods) or HTML/XML table exported as .xls/.csv
  if (isBinaryOrMarkupSpreadsheet(buffer, file.name)) {
    try {
      const table = await parseSpreadsheetBufferToTable(buffer);
      if (table.rows.length > 0 || table.headers.length > 0) {
        return { table, rawTextPreview: '' };
      }
    } catch {
      // Fall through to text decoding if SheetJS failed on a plain text file
    }
  }

  // 3) CSV / TSV / TXT with smart UTF-8 / UTF-16 / Windows-1251 decoding
  const decodedText = decodeBankTextBuffer(buffer);
  const table = parseCSVText(decodedText);
  return {
    table,
    rawTextPreview: decodedText.length <= 200_000 ? decodedText : decodedText.slice(0, 200_000),
  };
}

function isBalanceHeader(h: string): boolean {
  return /(balance|үлдэгдэл|running|closing|opening|эхний|эцсийн)/i.test(h);
}

function isBranchOrAccountHeader(h: string): boolean {
  return /(салбар|branch|харьцсан\s*данс|counter\s*account|related\s*account|account\s*no|дансны\s*дугаар)/i.test(
    h
  );
}

export function detectColumnMapping(
  headers: string[],
  sampleRows: string[][] = []
): CsvColumnMapping {
  const normHeaders = headers.map((h) => normalizeHeaderText(h));
  const findCol = (patterns: RegExp[], exclude?: (h: string, idx: number) => boolean): number =>
    normHeaders.findIndex(
      (h, idx) => (!exclude || !exclude(h, idx)) && patterns.some((re) => re.test(h))
    );

  let dateCol = findCol([
    /^(tx\s*)?date$/,
    /гүйлгээний\s*огноо/,
    /огноо/,
    /transaction\s*date/,
    /posting\s*date/,
    /post\s*date/,
    /booking\s*date/,
    /value\s*date/,
    /completed\s*date/,
    /started\s*date/,
    /date\s*[&/]\s*time/,
    /\bdate\b/,
  ]);

  let merchantCol = findCol(
    [
      /гүйлгээний\s*утга/,
      /гүйлгээний\s*агуулга/,
      /merchant/,
      /payee/,
      /description/,
      /details?/,
      /narration/,
      /narrative/,
      /particulars/,
      /утга/,
      /агуулга/,
      /харилцагч/,
      /хүлээн\s*авагч/,
      /шилжүүлэгч/,
      /counterparty/,
      /beneficiary/,
      /title/,
      /^name$/,
    ],
    (h) => isBalanceHeader(h)
  );

  const beginningBalanceCol = findCol([
    /эхний\s*үлдэгдэл/,
    /beginning\s*bal/,
    /opening\s*bal/,
    /start(ing)?\s*bal/,
    /prev(ious)?\s*bal/,
  ]);

  const endingBalanceCol = findCol(
    [
      /эцсийн\s*үлдэгдэл/,
      /ending\s*bal/,
      /closing\s*bal/,
      /running\s*bal/,
      /^үлдэгдэл$/,
      /^balance$/,
      /remaining\s*bal/,
      /үлдэгдэл/,
      /balance/,
    ],
    (_, idx) => idx === beginningBalanceCol
  );

  let debitCol = findCol(
    [
      /дебит\s*гүйлгээ/,
      /дебит/,
      /зарлагын\s*дүн/,
      /зарлага/,
      /(^|[\s/(-])дт($|[\s/)-])/,
      /debit/,
      /withdrawal/,
      /outflow/,
      /expense/,
      /paid\s*out/,
      /money\s*out/,
      /\bdr\b/,
    ],
    (h) => isBalanceHeader(h)
  );

  let creditCol = findCol(
    [
      /кредит\s*гүйлгээ/,
      /кредит/,
      /орлогын\s*дүн/,
      /орлого/,
      /(^|[\s/(-])кт($|[\s/)-])/,
      /credit/,
      /deposit/,
      /inflow/,
      /income/,
      /paid\s*in/,
      /money\s*in/,
      /\bcr\b/,
    ],
    (h, idx) => isBalanceHeader(h) || idx === debitCol
  );

  let amountCol = findCol(
    [
      /^amount$/,
      /transaction\s*amount/,
      /amount\s*\(/,
      /\bamount\b/,
      /гүйлгээний\s*дүн/,
      /мөнгөн\s*дүн/,
      /нийт\s*дүн/,
      /^дүн$/,
      /\bsum\b/,
      /\bvalue\b/,
      /\btotal\b/,
    ],
    (h, idx) => isBalanceHeader(h) || idx === debitCol || idx === creditCol
  );

  const typeCol = findCol(
    [
      /^type$/,
      /гүйлгээний\s*төрөл/,
      /төрөл/,
      /cr\/dr/,
      /dr\/cr/,
      /direction/,
      /in\/out/,
      /дт\/кт/,
      /кт\/дт/,
    ],
    (_, idx) => idx === debitCol || idx === creditCol
  );

  const notesCol = findCol(
    [/notes?/, /memo/, /comment/, /тайлбар/, /reference/, /\bref\b/, /харьцсан\s*данс/],
    (_, idx) => idx === merchantCol
  );
  const categoryCol = findCol([/categor/, /ангилал/]);

  // Content-based inference for Google Sheets / merged-cell exports / unlabeled headers
  if (sampleRows.length > 0 && headers.length > 0) {
    const sample = sampleRows.slice(0, 30);

    if (dateCol < 0) {
      let bestDateCol = -1;
      let bestDateHits = 0;
      for (let col = 0; col < headers.length; col++) {
        let hits = 0;
        for (const r of sample) {
          if (normalizeCsvDate(r[col] ?? '')) hits += 1;
        }
        if (hits > bestDateHits && hits >= Math.max(1, Math.floor(sample.length * 0.25))) {
          bestDateHits = hits;
          bestDateCol = col;
        }
      }
      if (bestDateCol >= 0) dateCol = bestDateCol;
    }

    // Detect mutually-exclusive adjacent Debit/Credit column pairs
    // (Very common when Khan Bank Excel is opened in Google Sheets and merged header "Гүйлгээний дүн" leaves Column N+1 unnamed!)
    const detectMutuallyExclusivePair = (colA: number, colB: number): boolean => {
      if (colA < 0 || colB < 0 || colA >= headers.length || colB >= headers.length) return false;
      if (
        colA === dateCol ||
        colB === dateCol ||
        colA === beginningBalanceCol ||
        colB === beginningBalanceCol ||
        colA === endingBalanceCol ||
        colB === endingBalanceCol ||
        isBalanceHeader(normHeaders[colA] ?? '') ||
        isBalanceHeader(normHeaders[colB] ?? '') ||
        isBranchOrAccountHeader(normHeaders[colA] ?? '') ||
        isBranchOrAccountHeader(normHeaders[colB] ?? '')
      ) {
        return false;
      }

      let validDateRows = 0;
      let onlyA = 0;
      let onlyB = 0;
      let bothNonZero = 0;
      for (const r of sample) {
        if (dateCol >= 0 && !normalizeCsvDate(r[dateCol] ?? '')) continue;
        validDateRows += 1;
        const valA = parseCsvAmount(r[colA] ?? '');
        const valB = parseCsvAmount(r[colB] ?? '');
        const aNonZero = valA !== null && Math.abs(valA) > 0;
        const bNonZero = valB !== null && Math.abs(valB) > 0;
        if (aNonZero && bNonZero) bothNonZero += 1;
        else if (aNonZero) onlyA += 1;
        else if (bNonZero) onlyB += 1;
      }

      const exclusive = onlyA + onlyB;
      return (
        validDateRows >= 2 &&
        exclusive >= Math.max(2, Math.floor(validDateRows * 0.6)) &&
        bothNonZero <= Math.floor(validDateRows * 0.1) &&
        (onlyA > 0 || onlyB > 0) &&
        // Make sure the second column isn't completely empty across all rows unless only 1 type exists AND header is generic
        (onlyB > 0 || /^column \d+$/i.test(normHeaders[colB] ?? ''))
      );
    };

    const assignDebitCreditPair = (colA: number, colB: number) => {
      // Determine which column decreases balance (Debit) vs increases balance (Credit)
      let aIsDebitVotes = 0;
      let bIsDebitVotes = 0;

      for (const r of sample) {
        const valA = parseCsvAmount(r[colA] ?? '');
        const valB = parseCsvAmount(r[colB] ?? '');
        const aNonZero = valA !== null && Math.abs(valA) > 0;
        const bNonZero = valB !== null && Math.abs(valB) > 0;
        if (aNonZero && !bNonZero) {
          if (valA! < 0) aIsDebitVotes += 2;
          if (beginningBalanceCol >= 0 && endingBalanceCol >= 0) {
            const beg = parseCsvAmount(r[beginningBalanceCol] ?? '');
            const end = parseCsvAmount(r[endingBalanceCol] ?? '');
            if (beg !== null && end !== null) {
              if (end < beg) aIsDebitVotes += 3;
              else if (end > beg) bIsDebitVotes += 3;
            }
          }
        } else if (bNonZero && !aNonZero) {
          if (valB! < 0) bIsDebitVotes += 2;
          if (beginningBalanceCol >= 0 && endingBalanceCol >= 0) {
            const beg = parseCsvAmount(r[beginningBalanceCol] ?? '');
            const end = parseCsvAmount(r[endingBalanceCol] ?? '');
            if (beg !== null && end !== null) {
              if (end < beg) bIsDebitVotes += 3;
              else if (end > beg) aIsDebitVotes += 3;
            }
          }
        }
      }

      if (bIsDebitVotes > aIsDebitVotes) {
        debitCol = colB;
        creditCol = colA;
      } else {
        // Default bank order: left = Debit, right = Credit
        debitCol = colA;
        creditCol = colB;
      }
      amountCol = -1;
    };

    // Case 1: Only amountCol was found (e.g. merged "Гүйлгээний дүн"), check if amountCol + 1 is its Credit twin!
    if (debitCol < 0 && creditCol < 0 && amountCol >= 0 && amountCol + 1 < headers.length) {
      if (detectMutuallyExclusivePair(amountCol, amountCol + 1)) {
        assignDebitCreditPair(amountCol, amountCol + 1);
      }
    }

    // Case 2: Only debitCol was found (missing creditCol), check adjacent column
    if (debitCol >= 0 && creditCol < 0 && debitCol + 1 < headers.length) {
      if (detectMutuallyExclusivePair(debitCol, debitCol + 1)) {
        creditCol = debitCol + 1;
        amountCol = -1;
      }
    }

    // Case 3: Neither debit, credit, nor amount was matched by header name — scan for a pair first, then single amount column
    if (amountCol < 0 && debitCol < 0 && creditCol < 0) {
      for (let col = 0; col < headers.length - 1; col++) {
        if (detectMutuallyExclusivePair(col, col + 1)) {
          assignDebitCreditPair(col, col + 1);
          break;
        }
      }
    }

    if (amountCol < 0 && debitCol < 0 && creditCol < 0) {
      let bestAmtCol = -1;
      let bestAmtScore = 0;
      for (let col = 0; col < headers.length; col++) {
        if (
          col === dateCol ||
          col === beginningBalanceCol ||
          col === endingBalanceCol ||
          isBalanceHeader(normHeaders[col] ?? '') ||
          isBranchOrAccountHeader(normHeaders[col] ?? '')
        ) {
          continue;
        }
        let numericHits = 0;
        let hasSignOrDecimal = 0;
        for (const r of sample) {
          const cell = (r[col] ?? '').trim();
          if (!cell || normalizeCsvDate(cell)) continue;
          const parsed = parseCsvAmount(cell);
          if (parsed !== null) {
            numericHits += 1;
            if (parsed < 0 || /[.,]/.test(cell)) hasSignOrDecimal += 1;
          }
        }
        const score = numericHits * 2 + hasSignOrDecimal;
        if (numericHits >= Math.max(1, Math.floor(sample.length * 0.25)) && score > bestAmtScore) {
          bestAmtScore = score;
          bestAmtCol = col;
        }
      }
      if (bestAmtCol >= 0) amountCol = bestAmtCol;
    }

    if (merchantCol < 0) {
      let bestTextCol = -1;
      let bestAvgLen = 0;
      for (let col = 0; col < headers.length; col++) {
        if (
          col === dateCol ||
          col === amountCol ||
          col === debitCol ||
          col === creditCol ||
          col === typeCol ||
          col === beginningBalanceCol ||
          col === endingBalanceCol ||
          isBalanceHeader(normHeaders[col] ?? '') ||
          isBranchOrAccountHeader(normHeaders[col] ?? '')
        ) {
          continue;
        }
        let textLen = 0;
        let textCount = 0;
        for (const r of sample) {
          const cell = (r[col] ?? '').trim();
          if (!cell) continue;
          if (normalizeCsvDate(cell) || parseCsvAmount(cell) !== null) continue;
          textLen += cell.length;
          textCount += 1;
        }
        const avg = textCount > 0 ? textLen / textCount : 0;
        if (textCount > 0 && avg > bestAvgLen) {
          bestAvgLen = avg;
          bestTextCol = col;
        }
      }
      if (bestTextCol >= 0) merchantCol = bestTextCol;
    }
  }

  return {
    dateCol: dateCol >= 0 ? dateCol : 0,
    merchantCol: merchantCol >= 0 ? merchantCol : headers.length > 1 ? 1 : 0,
    amountCol:
      amountCol >= 0 ? amountCol : debitCol >= 0 || creditCol >= 0 ? -1 : headers.length > 2 ? 2 : -1,
    debitCol,
    creditCol,
    typeCol,
    notesCol,
    categoryCol,
    beginningBalanceCol,
    endingBalanceCol,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidCalendarYMD(y: number, m: number, d: number): boolean {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export function normalizeCsvDate(raw: string): string | null {
  const trimmed = raw.trim().replace(/^['"]+/, '').replace(/['"]+$/, '').trim();
  if (!trimmed) return null;

  // Mongolian text date: e.g. "2026 оны 11 сарын 14" or "2026 оны 11-р сарын 14"
  const mnDate = trimmed.match(/(\d{4})\s*оны?\s*(\d{1,2})(?:-р)?\s*сарын?\s*(\d{1,2})/i);
  if (mnDate) {
    const y = Number(mnDate[1]);
    const m = Number(mnDate[2]);
    const d = Number(mnDate[3]);
    return isValidCalendarYMD(y, m, d) ? `${y}-${pad2(m)}-${pad2(d)}` : null;
  }

  // Month-name formats: "14 Nov 2026", "14-Nov-26", "Nov 14, 2026", "November 14 2026"
  const dMonY = trimmed.match(
    /^(\d{1,2})[\s\-/.]+([a-zA-Z]{3,9})[\s\-/.,]+(\d{2}|\d{4})(?:[\sT].*)?$/
  );
  if (dMonY) {
    const d = Number(dMonY[1]);
    const m = MONTH_NAME_MAP[dMonY[2].toLowerCase()];
    const rawYear = Number(dMonY[3]);
    const y = dMonY[3].length === 2 ? 2000 + rawYear : rawYear;
    if (m && isValidCalendarYMD(y, m, d)) return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  const monDY = trimmed.match(
    /^([a-zA-Z]{3,9})[\s\-/.]+(\d{1,2}),?[\s\-/.]+(\d{2}|\d{4})(?:[\sT].*)?$/
  );
  if (monDY) {
    const m = MONTH_NAME_MAP[monDY[1].toLowerCase()];
    const d = Number(monDY[2]);
    const rawYear = Number(monDY[3]);
    const y = monDY[3].length === 2 ? 2000 + rawYear : rawYear;
    if (m && isValidCalendarYMD(y, m, d)) return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  const cleaned = trimmed.replace(/[T\s].*$/, '');
  if (!cleaned) return null;

  // Compact YYYYMMDD (8 digits)
  const compactYmd = cleaned.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactYmd) {
    const y = Number(compactYmd[1]);
    const m = Number(compactYmd[2]);
    const d = Number(compactYmd[3]);
    if (isValidCalendarYMD(y, m, d)) return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  // Excel serial date numbers (roughly 1995-01-01 to 2064-12-31 -> 34700..60266)
  if (/^\d{5}(?:\.\d+)?$/.test(cleaned)) {
    const serial = Math.floor(Number(cleaned));
    if (serial >= 25569 && serial <= 65000) {
      const utcMs = (serial - 25569) * 86400 * 1000;
      const dt = new Date(utcMs);
      const y = dt.getUTCFullYear();
      const m = dt.getUTCMonth() + 1;
      const d = dt.getUTCDate();
      if (isValidCalendarYMD(y, m, d)) return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  // YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD
  const ymd = cleaned.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (ymd) {
    const y = Number(ymd[1]);
    const m = Number(ymd[2]);
    const d = Number(ymd[3]);
    return isValidCalendarYMD(y, m, d) ? `${y}-${pad2(m)}-${pad2(d)}` : null;
  }

  // DD.MM.YYYY or DD/MM/YYYY or MM/DD/YYYY (also supports 2-digit YY -> 20YY)
  const dmy = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (dmy) {
    const a = Number(dmy[1]);
    const b = Number(dmy[2]);
    const rawYear = Number(dmy[3]);
    const y = dmy[3].length === 2 ? 2000 + rawYear : rawYear;
    // Dot-separated is almost always DD.MM.YYYY (Khan Bank / European / MN)
    if (cleaned.includes('.') || a > 12) {
      if (isValidCalendarYMD(y, b, a)) return `${y}-${pad2(b)}-${pad2(a)}`;
    }
    if (b > 12 && isValidCalendarYMD(y, a, b)) {
      return `${y}-${pad2(a)}-${pad2(b)}`;
    }
    if (isValidCalendarYMD(y, b, a)) {
      return `${y}-${pad2(b)}-${pad2(a)}`;
    }
    if (isValidCalendarYMD(y, a, b)) {
      return `${y}-${pad2(a)}-${pad2(b)}`;
    }
  }

  return null;
}

export function parseCsvAmount(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;

  // Normalize Unicode minus / dashes
  s = s.replace(/[\u2212\u2013\u2014]/g, '-');

  let isNegative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    isNegative = true;
    s = s.slice(1, -1).trim();
  }

  // Detect DR/CR prefixes or suffixes (e.g., "45,000 DR", "CR 100,000")
  if (/\bDR\b/i.test(s)) {
    isNegative = true;
    s = s.replace(/\bDR\b/gi, '').trim();
  } else if (/\bCR\b/i.test(s)) {
    s = s.replace(/\bCR\b/gi, '').trim();
  }

  // Strip currency symbols and 3-letter currency codes
  s = s.replace(/\b(MNT|USD|EUR|CNY|GBP|KRW|JPY|RUB|AUD|CAD|CHF|HKD)\b/gi, '');
  s = s.replace(/[₮$€¥£₩₽\s\u00A0\u202F']/g, '');
  if (!s) return null;

  // Handle leading or trailing signs (e.g., "-45,000" or "45,000-")
  if (s.startsWith('-')) {
    isNegative = true;
    s = s.slice(1);
  } else if (s.endsWith('-')) {
    isNegative = true;
    s = s.slice(0, -1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  } else if (s.endsWith('+')) {
    s = s.slice(0, -1);
  }

  if (!s) return null;

  // Smart decimal vs thousands separator resolution
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  if (hasComma && hasDot) {
    // Whichever appears last is the decimal separator
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    const commaParts = s.split(',');
    // Single comma followed by 1 or 2 digits (e.g. "45,50" or "1200,5") -> decimal comma
    if (commaParts.length === 2 && (commaParts[1].length === 1 || commaParts[1].length === 2)) {
      s = `${commaParts[0]}.${commaParts[1]}`;
    } else {
      s = s.replace(/,/g, '');
    }
  }

  if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
  const num = Number(s);
  if (!Number.isFinite(num)) return null;
  return isNegative ? -Math.abs(num) : num;
}

const KEYWORD_CATEGORY_RULES: Array<{
  keywords: RegExp;
  preferredIds: string[];
  type: 'income' | 'expense';
}> = [
  {
    type: 'income',
    preferredIds: ['cat_salary'],
    keywords: /(salary|payroll|цалин|урамшуулал|аванс|bonus|wage|paycheck|stipend|тэтгэлэг)/i,
  },
  {
    type: 'income',
    preferredIds: ['cat_freelance'],
    keywords:
      /(freelance|consulting|invoice|retainer|гэрээ|чөлөөт|upwork|fiverr|stripe|paypal|client|зөвлөх|ажлын хөлс)/i,
  },
  {
    type: 'income',
    preferredIds: ['cat_investments'],
    keywords:
      /(dividend|interest|stock|crypto|хүү|хадгаламжийн хүү|ногдол ашиг|хөрөнгө|cashback|буцаан олголт)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_food'],
    keywords:
      /(nomin|номин|emart|имарт|e-mart|carrefour|orgil|оргил|sansar|сансар|good price|миний дэлгүүр|cu\b|gs25|circle\s*k|supermarket|grocery|groceries|coffee|cafe|кафе|кофе|bakery|restaurant|ресторан|food|хоол|хүнс|kfc|burger|pizza|starbucks|tous|tom n toms|caffebene|rocc?a|wolt|ub\s*eats|doordash|ubereats|grubhub|walmart|costco|whole foods|trader joe|mcdonald|subway|dining|lunch|dinner|breakfast|өдрийн хоол|оройн хоол)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_transport'],
    keywords:
      /(ubcab|taxi|такси|petrovis|петровис|shunkhlai|шунхлай|mt\s*oil|magnai|магнай|сод монгол|sod mongol|fuel|gas|petrol|shell|chevron|шатахуун|бензин|uber|lyft|bolt|grab|airline|flight|miat|миат|hunnu|агаарын|автобус|bus|parking|зогсоол|car\s*wash|угаалга|авто засвар|transit|metro|train|rail|toll)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_utilities'],
    keywords:
      /(unitel|юнител|mobicom|мобиком|skytel|скайтел|gmobile|жимобайл|univision|юнивишн|mobinet|kewiko|starlink|toki|тог|цахилгаан|убцтс|ус суваг|дулаан|сөх|internet|интернэт|electric|water|utility|ахуйн|шимтгэл|bank fee|service fee|хураамж|даатгал|insurance|telecom|mobile|phone bill|утасны төлбөр)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_housing'],
    keywords:
      /(rent|түрээс|орон сууц|байр|mortgage|ипотек|hoa|property|apartment|airbnb|hotel|зочид буудал|ikea|тавилга|furniture|home depot|барилга)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_healthcare'],
    keywords:
      /(pharmacy|эмийн сан|(?:^|[\s.,\-/])эм(?=$|[\s.,\-/])|monos|монос|ази фарм|azi pharm|хүрмэн|hospital|эмнэлэг|clinic|dental|шүд|intermed|интермед|grandmed|грандмед|health|эрүүл мэнд|doctor|gym|fitness|фитнес|спорт|workout|spa)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_entertainment'],
    keywords:
      /(netflix|spotify|apple\.com|apple\s*music|icloud|youtube|disney|hbo|openai|chatgpt|claude|anthropic|cursor|adobe|google\s*one|steam|playstation|xbox|nintendo|cinema|кино|urgoo|өргөө|tengis|тэнгис|prime cineplex|imax|concert|entertainment|тоглоом|bar|pub|club|караоке|karaoke)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_shopping'],
    keywords:
      /(shoppy|шоппи|amazon|ebay|aliexpress|temu|taobao|shein|zara|h&m|uniqlo|nike|adidas|store|дэлгүүр|худалдаа|mall|shangri|шангри|state department|их дэлгүүр|clothes|хувцас|shoes|гутал|electronics|электрон|storepay|pocket|lendmn|simple|monpay|socialpay|qpay|hipay|cosmetics|гоо сайхан)/i,
  },
];

export function normalizeMerchantKey(merchant: string): string {
  return merchant
    .toLowerCase()
    .replace(/\b(pos|qpay|socialpay|monpay|atm|card|visa|mastercard|payment|purchase|төлбөр|гүйлгээ)\b/gi, ' ')
    .replace(/\d{4,}/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildMerchantHistoryMap(
  existingTransactions: Transaction[],
  categories: Category[]
): Map<string, string> {
  const validCatMap = new Map(categories.map((c) => [c.id, c.type]));
  // key: `${type}:${normalizedMerchant}` -> Map<categoryId, count>
  const counts = new Map<string, Map<string, number>>();

  for (const tx of existingTransactions) {
    if (tx.type !== 'income' && tx.type !== 'expense') continue;
    if (validCatMap.get(tx.categoryId) !== tx.type) continue;
    const norm = normalizeMerchantKey(tx.merchant);
    if (norm.length < 2) continue;
    const key = `${tx.type}:${norm}`;
    let catCounts = counts.get(key);
    if (!catCounts) {
      catCounts = new Map();
      counts.set(key, catCounts);
    }
    catCounts.set(tx.categoryId, (catCounts.get(tx.categoryId) ?? 0) + 1);
  }

  const bestMap = new Map<string, string>();
  for (const [key, catCounts] of counts.entries()) {
    let bestCat = '';
    let bestCount = 0;
    for (const [catId, count] of catCounts.entries()) {
      if (count > bestCount) {
        bestCount = count;
        bestCat = catId;
      }
    }
    if (bestCat) bestMap.set(key, bestCat);
  }
  return bestMap;
}

export function suggestCategoryWithSource(
  merchant: string,
  notes: string,
  type: 'income' | 'expense',
  categories: Category[],
  csvCategoryName?: string,
  historyMap?: Map<string, string>
): { categoryId: string; source: CategoryMatchSource } {
  const pool = categories.filter((c) => c.type === type);
  if (pool.length === 0) {
    return {
      categoryId: type === 'income' ? 'cat_salary' : 'cat_food',
      source: 'fallback',
    };
  }

  // 1) Explicit Category column in CSV
  if (csvCategoryName?.trim()) {
    const normCsv = csvCategoryName.trim().toLowerCase();
    const direct = pool.find(
      (c) =>
        c.name.trim().toLowerCase() === normCsv ||
        c.name.trim().toLowerCase().includes(normCsv) ||
        normCsv.includes(c.name.trim().toLowerCase())
    );
    if (direct) return { categoryId: direct.id, source: 'csv' };
  }

  // 2) Learned from user's own past transactions
  if (historyMap && historyMap.size > 0) {
    const normMerchant = normalizeMerchantKey(merchant);
    if (normMerchant.length >= 2) {
      const exactKey = `${type}:${normMerchant}`;
      const exactHit = historyMap.get(exactKey);
      if (exactHit && pool.some((c) => c.id === exactHit)) {
        return { categoryId: exactHit, source: 'history' };
      }
      // Substring match for longer merchant strings
      for (const [key, catId] of historyMap.entries()) {
        if (!key.startsWith(`${type}:`)) continue;
        const pastNorm = key.slice(type.length + 1);
        if (pastNorm.length >= 4 && (normMerchant.includes(pastNorm) || pastNorm.includes(normMerchant))) {
          if (pool.some((c) => c.id === catId)) {
            return { categoryId: catId, source: 'history' };
          }
        }
      }
    }
  }

  // 3) Keyword rules (Mongolian + International)
  const hay = `${merchant} ${notes}`.toLowerCase();
  for (const rule of KEYWORD_CATEGORY_RULES) {
    if (rule.type !== type) continue;
    if (rule.keywords.test(hay)) {
      const match = pool.find((c) => rule.preferredIds.includes(c.id));
      if (match) return { categoryId: match.id, source: 'keyword' };
    }
  }

  // 4) Match custom user category names directly inside merchant/notes
  const customDirect = pool.find((c) => {
    const cname = c.name.trim().toLowerCase();
    return cname.length >= 3 && hay.includes(cname);
  });
  if (customDirect) {
    return { categoryId: customDirect.id, source: 'keyword' };
  }

  // 5) Sensible fallback: prefer user's "Other" / "General" / "Misc" / "Бусад" category if present
  const otherFallback = pool.find((c) =>
    /^(other|general|misc|miscellaneous|uncategorized|бусад|ерөнхий)$/i.test(c.name.trim())
  );
  return {
    categoryId: otherFallback?.id ?? pool[0].id,
    source: 'fallback',
  };
}

export function suggestCategoryId(
  merchant: string,
  notes: string,
  type: 'income' | 'expense',
  categories: Category[],
  csvCategoryName?: string
): string {
  return suggestCategoryWithSource(merchant, notes, type, categories, csvCategoryName).categoryId;
}

function resolveTypeFromTypeCell(rawType: string): 'income' | 'expense' | null {
  const norm = normalizeHeaderText(rawType);
  if (!norm) return null;
  if (
    /^(income|credit|кредит|орлого|deposit|inflow|cr|c|к|кт|kt|in|\+)$/i.test(norm) ||
    /(income|credit|кредит|орлого|deposit|inflow|\bcr\b|кт)/i.test(norm)
  ) {
    return 'income';
  }
  if (
    /^(expense|debit|дебит|зарлага|withdrawal|outflow|dr|d|д|дт|dt|out|-)$/i.test(norm) ||
    /(expense|debit|дебит|зарлага|withdrawal|outflow|\bdr\b|дт)/i.test(norm)
  ) {
    return 'expense';
  }
  return null;
}

/**
 * Infers chronological order (ascending vs descending) for statements that only have a single running balance column.
 */
function inferChronologicalDirection(
  rows: string[][],
  dateCol: number
): 'asc' | 'desc' {
  const dates: string[] = [];
  for (const r of rows) {
    const d = normalizeCsvDate(r[dateCol] ?? '');
    if (d) dates.push(d);
    if (dates.length >= 25) break;
  }
  let ascVotes = 0;
  let descVotes = 0;
  for (let i = 1; i < dates.length; i++) {
    if (dates[i] > dates[i - 1]) ascVotes += 1;
    else if (dates[i] < dates[i - 1]) descVotes += 1;
  }
  return descVotes > ascVotes ? 'desc' : 'asc';
}

export function buildImportPreviewRows(params: {
  rows: string[][];
  mapping: CsvColumnMapping;
  accountId: string;
  accountCurrency: CurrencyCode;
  categories: Category[];
  existingTransactions: Transaction[];
  subscriptions?: Subscription[];
  loans?: Loan[];
  accounts?: Account[];
}): ParsedCsvImportRow[] {
  const {
    rows,
    mapping,
    accountId,
    categories,
    existingTransactions,
    subscriptions = [],
    loans = [],
    accounts = [],
  } = params;

  const existingSignatures = existingTransactions.map((tx) => ({
    date: tx.date,
    type: tx.type,
    amount: Math.round(tx.amount * 100),
    accountId: tx.accountId,
    merchantLower: tx.merchant.trim().toLowerCase(),
  }));

  const historyMap = buildMerchantHistoryMap(existingTransactions, categories);

  const activeExpenseSubs = subscriptions.filter(
    (s) => s.active && s.kind !== 'income' && s.group !== 'income'
  );
  const activeIncomeSubs = subscriptions.filter(
    (s) => s.active && (s.kind === 'income' || s.group === 'income')
  );
  const activeLoans = loans.filter((l) => l.remainingBalance > 0);
  const otherAccounts = accounts.filter((a) => !a.archived && a.id !== accountId);

  const begBalCol = mapping.beginningBalanceCol ?? -1;
  const endBalCol = mapping.endingBalanceCol ?? -1;

  // Pre-extract running balances per row index for mathematical direction verification
  const rowBalances: Array<number | null> =
    endBalCol >= 0 ? rows.map((r) => parseCsvAmount(r[endBalCol] ?? '')) : [];
  const chronoDir = endBalCol >= 0 ? inferChronologicalDirection(rows, mapping.dateCol) : 'asc';

  const result: ParsedCsvImportRow[] = [];

  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx];
    const rawDate = row[mapping.dateCol] ?? '';
    const date = normalizeCsvDate(rawDate);
    const rawMerchant = (row[mapping.merchantCol] ?? '').trim();
    const rawNotes = mapping.notesCol >= 0 ? (row[mapping.notesCol] ?? '').trim() : '';
    const rawCategory = mapping.categoryCol >= 0 ? (row[mapping.categoryCol] ?? '').trim() : '';
    const rawType = mapping.typeCol >= 0 ? (row[mapping.typeCol] ?? '').trim() : '';

    // Skip footer/summary rows like "Нийт дүн", "Total", "Opening Balance", "Closing Balance" when there's no valid date
    const firstNonEmpty = row.find((c) => c.trim().length > 0)?.trim() ?? '';
    if (!date && (SUMMARY_ROW_RE.test(firstNonEmpty) || SUMMARY_ROW_RE.test(rawMerchant))) {
      continue;
    }
    // Skip repeated header rows inside multi-page statements
    if (!date && countHeaderMatches(row) >= 2) {
      continue;
    }

    // Compute balance delta if available (exact mathematical ground truth for Khan Bank & Google Sheets!)
    let balanceDelta: number | null = null;
    if (begBalCol >= 0 && endBalCol >= 0) {
      const begVal = parseCsvAmount(row[begBalCol] ?? '');
      const endVal = parseCsvAmount(row[endBalCol] ?? '');
      if (begVal !== null && endVal !== null) {
        balanceDelta = Math.round((endVal - begVal) * 100) / 100;
      }
    } else if (endBalCol >= 0 && rowBalances[idx] !== null) {
      // Compare against chronologically prior row's ending balance
      const step = chronoDir === 'desc' ? 1 : -1;
      for (let prev = idx + step; prev >= 0 && prev < rows.length; prev += step) {
        if (rowBalances[prev] !== null && normalizeCsvDate(rows[prev][mapping.dateCol] ?? '')) {
          balanceDelta = Math.round((rowBalances[idx]! - rowBalances[prev]!) * 100) / 100;
          break;
        }
      }
    }

    let baseType: 'income' | 'expense' = 'expense';
    let resolvedAmount: number | null = null;

    if (mapping.debitCol >= 0 || mapping.creditCol >= 0) {
      const debitVal = mapping.debitCol >= 0 ? parseCsvAmount(row[mapping.debitCol] ?? '') : null;
      const creditVal = mapping.creditCol >= 0 ? parseCsvAmount(row[mapping.creditCol] ?? '') : null;
      const debitAbs = debitVal !== null ? Math.abs(debitVal) : 0;
      const creditAbs = creditVal !== null ? Math.abs(creditVal) : 0;

      if (creditAbs > 0 && debitAbs === 0) {
        baseType = 'income';
        resolvedAmount = creditAbs;
      } else if (debitAbs > 0 && creditAbs === 0) {
        baseType = 'expense';
        resolvedAmount = debitAbs;
      } else if (debitAbs > 0 && creditAbs > 0) {
        // Rare edge case where both columns have values — use balanceDelta if available
        if (balanceDelta !== null && Math.abs(Math.abs(balanceDelta) - creditAbs) < Math.abs(Math.abs(balanceDelta) - debitAbs)) {
          baseType = 'income';
          resolvedAmount = creditAbs;
        } else {
          baseType = 'expense';
          resolvedAmount = debitAbs;
        }
      }
    }

    if (resolvedAmount === null && mapping.amountCol >= 0) {
      const amtVal = parseCsvAmount(row[mapping.amountCol] ?? '');
      if (amtVal !== null && amtVal !== 0) {
        const absAmt = Math.abs(amtVal);
        const explicitType = resolveTypeFromTypeCell(rawType);
        const tolerance = Math.max(1, absAmt * 0.02);

        if (explicitType) {
          baseType = explicitType;
        } else if (amtVal < 0) {
          // Explicit negative sign is always an expense
          baseType = 'expense';
        } else if (
          balanceDelta !== null &&
          Math.abs(balanceDelta) > 0.0001 &&
          Math.abs(Math.abs(balanceDelta) - absAmt) <= tolerance
        ) {
          // Unsigned positive amount reconciled against Beginning/Ending balance (exact Khan Bank Google Sheets fix!)
          baseType = balanceDelta > 0 ? 'income' : 'expense';
        } else {
          baseType = amtVal > 0 ? 'income' : 'expense';
        }
        resolvedAmount = absAmt;
      }
    }

    if (!date) {
      const suggestion = suggestCategoryWithSource(
        rawMerchant,
        rawNotes,
        baseType,
        categories,
        rawCategory,
        historyMap
      );
      result.push({
        rowIndex: idx,
        rawDate,
        date: '',
        type: baseType,
        amount: resolvedAmount ?? 0,
        merchant: rawMerchant || 'Bank Entry',
        notes: rawNotes,
        categoryId: suggestion.categoryId,
        categorySource: suggestion.source,
        isDuplicate: false,
        valid: false,
        error: 'Invalid date',
      });
      continue;
    }

    if (resolvedAmount === null || resolvedAmount <= 0 || !Number.isFinite(resolvedAmount)) {
      const suggestion = suggestCategoryWithSource(
        rawMerchant,
        rawNotes,
        baseType,
        categories,
        rawCategory,
        historyMap
      );
      result.push({
        rowIndex: idx,
        rawDate,
        date,
        type: baseType,
        amount: 0,
        merchant: rawMerchant || 'Bank Entry',
        notes: rawNotes,
        categoryId: suggestion.categoryId,
        categorySource: suggestion.source,
        isDuplicate: false,
        valid: false,
        error: 'Invalid amount',
      });
      continue;
    }

    const merchant = (rawMerchant || rawNotes || 'Bank Transaction').trim().slice(0, 100) || 'Bank Transaction';
    const merchantLower = merchant.toLowerCase();
    const hay = `${merchant} ${rawNotes}`.toLowerCase();
    const hayDigits = hay.replace(/\D/g, '');
    const roundedCents = Math.round(resolvedAmount * 100);

    let finalType: TransactionType = baseType;
    const initialSuggestion = suggestCategoryWithSource(
      merchant,
      rawNotes,
      baseType,
      categories,
      rawCategory,
      historyMap
    );
    let suggestedCategoryId = initialSuggestion.categoryId;
    let categorySource: CategoryMatchSource = initialSuggestion.source;
    let toAccountId = '';
    let matchedRecurringId = '';
    let matchedLoanId = '';
    let matchReason: ParsedCsvImportRow['matchReason'] = undefined;

    if (baseType === 'expense') {
      // 1) Check internal transfer between own accounts
      const hasTransferHint = /(transfer|шилжүүл|өөрийн|internal|top.?up|deposit to|savings)/i.test(hay);
      const matchedDestAcc = otherAccounts.find((acc) => {
        const cleanDigits = (acc.accountNumber ?? '').replace(/\D/g, '');
        if (cleanDigits.length >= 4 && hayDigits.includes(cleanDigits.slice(-4))) {
          return true;
        }
        const nameNorm = acc.name.trim().toLowerCase();
        return hasTransferHint && nameNorm.length >= 3 && hay.includes(nameNorm);
      });

      if (matchedDestAcc) {
        finalType = 'transfer';
        toAccountId = matchedDestAcc.id;
        suggestedCategoryId = 'transfer';
        categorySource = 'recurring';
        matchReason = 'transfer';
      } else {
        // 2) Match active Loan
        const matchedLoan = activeLoans.find((l) => {
          const loanName = l.name.trim().toLowerCase();
          return loanName.length >= 3 && hay.includes(loanName);
        });
        if (matchedLoan) {
          matchedLoanId = matchedLoan.id;
          matchReason = 'loan';
        } else {
          // 3) Match active recurring expense
          const matchedSub = activeExpenseSubs.find((s) => {
            const subName = s.name.trim().toLowerCase();
            return subName.length >= 3 && hay.includes(subName);
          });
          if (matchedSub) {
            matchedRecurringId = matchedSub.id;
            matchReason = 'recurring';
            if (
              matchedSub.categoryId &&
              categories.some((c) => c.id === matchedSub.categoryId && c.type === 'expense')
            ) {
              suggestedCategoryId = matchedSub.categoryId;
              categorySource = 'recurring';
            }
          }
        }
      }
    } else if (baseType === 'income') {
      const matchedIncomeSub = activeIncomeSubs.find((s) => {
        const subName = s.name.trim().toLowerCase();
        return subName.length >= 3 && hay.includes(subName);
      });
      if (matchedIncomeSub) {
        matchedRecurringId = matchedIncomeSub.id;
        matchReason = 'recurring';
        if (
          matchedIncomeSub.categoryId &&
          categories.some((c) => c.id === matchedIncomeSub.categoryId && c.type === 'income')
        ) {
          suggestedCategoryId = matchedIncomeSub.categoryId;
          categorySource = 'recurring';
        }
      }
    }

    const isDuplicate = existingSignatures.some(
      (sig) =>
        sig.date === date &&
        (sig.type === finalType || sig.type === baseType) &&
        Math.abs(sig.amount - roundedCents) <= 1 &&
        (sig.accountId === accountId ||
          (sig.merchantLower.length >= 3 &&
            (sig.merchantLower.includes(merchantLower.slice(0, 8)) ||
              merchantLower.includes(sig.merchantLower.slice(0, 8)))))
    );

    result.push({
      rowIndex: idx,
      rawDate,
      date,
      type: finalType,
      amount: Math.round(resolvedAmount * 10000) / 10000,
      merchant,
      notes: rawNotes.slice(0, 500),
      categoryId: suggestedCategoryId,
      categorySource,
      toAccountId: toAccountId || undefined,
      matchedRecurringId: matchedRecurringId || undefined,
      matchedLoanId: matchedLoanId || undefined,
      matchReason,
      isDuplicate,
      valid: true,
    });
  }

  return result;
}

export function previewRowsToTransactionInputs(
  rows: ParsedCsvImportRow[],
  accountId: string,
  accountCurrency: CurrencyCode,
  fallbackExpenseCategoryId = 'cat_food',
  fallbackIncomeCategoryId = 'cat_salary'
): TransactionInput[] {
  return rows
    .filter((r) => r.valid && r.amount > 0 && r.date)
    .map((r) => {
      const isInternalTransfer = r.type === 'transfer' && Boolean(r.toAccountId) && r.toAccountId !== accountId;
      const safeNonTransferCat =
        r.categoryId && r.categoryId !== 'transfer'
          ? r.categoryId
          : r.type === 'income'
            ? fallbackIncomeCategoryId
            : fallbackExpenseCategoryId;
      const safeMerchant = r.merchant.trim().slice(0, 100) || 'Bank Transaction';

      return {
        type: r.type,
        amount: r.amount,
        currency: accountCurrency,
        categoryId: isInternalTransfer ? 'transfer' : safeNonTransferCat,
        accountId,
        toAccountId: isInternalTransfer ? (r.toAccountId ?? '') : '',
        recurringId:
          r.type === 'expense' || r.type === 'income' ? r.matchedRecurringId : undefined,
        loanId: r.type === 'expense' ? r.matchedLoanId : undefined,
        date: r.date,
        merchant: safeMerchant,
        notes: r.notes.trim().slice(0, 500),
      };
    });
}
