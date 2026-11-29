import * as XLSX from 'xlsx';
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
}

export interface ParsedCsvImportRow {
  rowIndex: number;
  rawDate: string;
  date: string;
  type: TransactionType;
  amount: number;
  merchant: string;
  notes: string;
  categoryId: string;
  toAccountId?: string;
  matchedRecurringId?: string;
  matchedLoanId?: string;
  matchReason?: 'recurring' | 'loan' | 'transfer';
  isDuplicate: boolean;
  valid: boolean;
  error?: string;
}

const HEADER_DETECT_RE =
  /(date|огноо|amount|дүн|merchant|description|утга|тайлбар|debit|credit|зарлага|орлого|notes|category|ангилал|type|төрөл|reference|payee)/i;

function detectDelimiter(sampleLines: string[]): ',' | ';' | '\t' {
  const candidates: Array<',' | ';' | '\t'> = [',', ';', '\t'];
  let best: ',' | ';' | '\t' = ',';
  let bestScore = -1;
  for (const delim of candidates) {
    let score = 0;
    for (const line of sampleLines.slice(0, 5)) {
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') inQuotes = !inQuotes;
        else if (!inQuotes && ch === delim) score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = delim;
    }
  }
  return best;
}

export function parseCSVText(rawText: string): ParsedCsvTable {
  const cleanText = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleanText) {
    return { delimiter: ',', headers: [], rows: [] };
  }

  const rawLines = cleanText.split(/\r\n|\n|\r/).filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) {
    return { delimiter: ',', headers: [], rows: [] };
  }

  const delimiter = detectDelimiter(rawLines);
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

    if (ch === '"') {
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

  // Scan the first 12 non-empty rows for a recognizable header row (skips bank metadata banners)
  const headerIdx = parsedRows
    .slice(0, 12)
    .findIndex((row) => row.some((cell) => HEADER_DETECT_RE.test(cell)));

  if (headerIdx >= 0) {
    const headerRow = parsedRows[headerIdx];
    return {
      delimiter,
      headers: headerRow.map((h, idx) => h || `Column ${idx + 1}`),
      rows: parsedRows.slice(headerIdx + 1),
    };
  }

  const maxCols = parsedRows.reduce((max, r) => Math.max(max, r.length), 0);
  return {
    delimiter,
    headers: Array.from({ length: maxCols }, (_, idx) => `Column ${idx + 1}`),
    rows: parsedRows,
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

export function parseSpreadsheetBufferToTable(buffer: ArrayBuffer): ParsedCsvTable {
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

  const headerIdx = cleanedRows
    .slice(0, 12)
    .findIndex((row) => row.some((cell) => HEADER_DETECT_RE.test(cell)));

  if (headerIdx >= 0) {
    const headerRow = cleanedRows[headerIdx];
    const width = headerRow.length;
    const dataRows = cleanedRows
      .slice(headerIdx + 1)
      .map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''));
    return {
      delimiter: ',',
      headers: headerRow.map((h, idx) => h || `Column ${idx + 1}`),
      rows: dataRows,
    };
  }

  const maxCols = cleanedRows.reduce((max, r) => Math.max(max, r.length), 0);
  return {
    delimiter: ',',
    headers: Array.from({ length: maxCols }, (_, idx) => `Column ${idx + 1}`),
    rows: cleanedRows.map((r) => Array.from({ length: maxCols }, (_, i) => r[i] ?? '')),
  };
}

export function detectColumnMapping(headers: string[]): CsvColumnMapping {
  const lower = headers.map((h) => h.trim().toLowerCase());
  const findCol = (patterns: RegExp[]): number =>
    lower.findIndex((h) => patterns.some((re) => re.test(h)));

  const dateCol = findCol([/^(tx\s*)?date$/, /огноо/, /transaction\s*date/, /value\s*date/]);
  const merchantCol = findCol([
    /merchant/,
    /payee/,
    /description/,
    /details?/,
    /narration/,
    /утга/,
    /харилцагч/,
    /гүйлгээний утга/,
    /title/,
  ]);
  const debitCol = findCol([/debit/, /withdrawal/, /outflow/, /зарлага/, /expense/]);
  const creditCol = findCol([/credit/, /deposit/, /inflow/, /орлого/, /income/]);
  const amountCol = findCol([/^amount$/, /нийт дүн/, /^дүн$/, /sum/, /value/, /total/]);
  const typeCol = findCol([/^type$/, /төрөл/, /cr\/dr/, /direction/]);
  const notesCol = findCol([/notes?/, /memo/, /comment/, /тайлбар/, /reference/]);
  const categoryCol = findCol([/categor/, /ангилал/]);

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

export function normalizeCsvDate(raw: string): string | null {
  const cleaned = raw.trim().replace(/[T\s].*$/, '');
  if (!cleaned) return null;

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

  let isNegative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    isNegative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[₮$€¥£,\s\u00A0]/g, '');
  if (!s) return null;
  if (s.startsWith('-')) {
    isNegative = true;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }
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
    keywords: /(salary|payroll|цалин|урамшуулал|bonus|wage|paycheck)/i,
  },
  {
    type: 'income',
    preferredIds: ['cat_freelance'],
    keywords: /(freelance|consulting|invoice|retainer|гэрээ|чөлөөт|upwork|fiverr)/i,
  },
  {
    type: 'income',
    preferredIds: ['cat_investments'],
    keywords: /(dividend|interest|stock|crypto|хүү|ногдол ашиг|хөрөнгө)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_food'],
    keywords:
      /(nomin|номин|emart|имарт|e-mart|carrefour|orgil|оргил|sansar|сансар|cu\b|gs25|circle|supermarket|grocery|coffee|cafe|кафе|кофе|bakery|restaurant|ресторан|food|хоол|хүнс|kfc|burger|pizza|starbucks|tous|tom n toms)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_transport'],
    keywords:
      /(ubcab|taxi|такси|petrovis|петровис|shunkhlai|шунхлай|mt oil|сод монгол|fuel|шатахуун|бензин|uber|lyft|airline|flight|агаарын|автобус|bus|parking|зогсоол)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_utilities'],
    keywords:
      /(unitel|юнител|mobicom|мобиком|skytel|скайтел|gmobile|univision|юнивишн|toki|тог|цахилгаан|ус суваг|дулаан|сөх|internet|интернэт|electric|water|utility|ахуйн)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_housing'],
    keywords: /(rent|түрээс|орон сууц|байр|mortgage|ипотек|орон|hoa)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_healthcare'],
    keywords:
      /(pharmacy|эмийн сан|эм|monos|монос|ази фарм|hospital|эмнэлэг|clinic|dental|шүд|intermed|интермед|health|эрүүл мэнд)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_entertainment'],
    keywords:
      /(netflix|spotify|apple|youtube|steam|playstation|cinema|кино|urgoo|өрнө|iMAX|concert|entertainment|тоглоом)/i,
  },
  {
    type: 'expense',
    preferredIds: ['cat_shopping'],
    keywords:
      /(shoppy|amazon|ebay|zara|nike|adidas|store|дэлгүүр|худалдаа|mall|shangri|state department|их дэлгүүр|clothes|хувцас)/i,
  },
];

export function suggestCategoryId(
  merchant: string,
  notes: string,
  type: 'income' | 'expense',
  categories: Category[],
  csvCategoryName?: string
): string {
  const pool = categories.filter((c) => c.type === type);
  if (pool.length === 0) {
    return type === 'income' ? 'cat_salary' : 'cat_food';
  }

  if (csvCategoryName?.trim()) {
    const normCsv = csvCategoryName.trim().toLowerCase();
    const direct = pool.find(
      (c) =>
        c.name.trim().toLowerCase() === normCsv ||
        c.name.trim().toLowerCase().includes(normCsv) ||
        normCsv.includes(c.name.trim().toLowerCase())
    );
    if (direct) return direct.id;
  }

  const hay = `${merchant} ${notes}`.toLowerCase();
  for (const rule of KEYWORD_CATEGORY_RULES) {
    if (rule.type !== type) continue;
    if (rule.keywords.test(hay)) {
      const match = pool.find((c) => rule.preferredIds.includes(c.id));
      if (match) return match.id;
    }
  }

  return pool[0].id;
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

  const activeExpenseSubs = subscriptions.filter(
    (s) => s.active && s.kind !== 'income' && s.group !== 'income'
  );
  const activeIncomeSubs = subscriptions.filter(
    (s) => s.active && (s.kind === 'income' || s.group === 'income')
  );
  const activeLoans = loans.filter((l) => l.remainingBalance > 0);
  const otherAccounts = accounts.filter((a) => !a.archived && a.id !== accountId);

  return rows.map((row, idx) => {
    const rawDate = row[mapping.dateCol] ?? '';
    const date = normalizeCsvDate(rawDate);
    const rawMerchant = (row[mapping.merchantCol] ?? '').trim();
    const rawNotes = mapping.notesCol >= 0 ? (row[mapping.notesCol] ?? '').trim() : '';
    const rawCategory = mapping.categoryCol >= 0 ? (row[mapping.categoryCol] ?? '').trim() : '';
    const rawType = mapping.typeCol >= 0 ? (row[mapping.typeCol] ?? '').trim().toLowerCase() : '';

    let baseType: 'income' | 'expense' = 'expense';
    let resolvedAmount: number | null = null;

    if (mapping.debitCol >= 0 || mapping.creditCol >= 0) {
      const debitVal = mapping.debitCol >= 0 ? parseCsvAmount(row[mapping.debitCol] ?? '') : null;
      const creditVal = mapping.creditCol >= 0 ? parseCsvAmount(row[mapping.creditCol] ?? '') : null;
      if (creditVal !== null && Math.abs(creditVal) > 0 && (!debitVal || Math.abs(debitVal) === 0)) {
        baseType = 'income';
        resolvedAmount = Math.abs(creditVal);
      } else if (debitVal !== null && Math.abs(debitVal) > 0) {
        baseType = 'expense';
        resolvedAmount = Math.abs(debitVal);
      }
    }

    if (resolvedAmount === null && mapping.amountCol >= 0) {
      const amtVal = parseCsvAmount(row[mapping.amountCol] ?? '');
      if (amtVal !== null && amtVal !== 0) {
        if (/(income|credit|cr|deposit|орлого|\+)/i.test(rawType)) {
          baseType = 'income';
        } else if (/(expense|debit|dr|withdrawal|зарлага|-)/i.test(rawType)) {
          baseType = 'expense';
        } else {
          baseType = amtVal > 0 ? 'income' : 'expense';
        }
        resolvedAmount = Math.abs(amtVal);
      }
    }

    if (!date) {
      return {
        rowIndex: idx,
        rawDate,
        date: '',
        type: baseType,
        amount: resolvedAmount ?? 0,
        merchant: rawMerchant || 'Bank Entry',
        notes: rawNotes,
        categoryId: suggestCategoryId(rawMerchant, rawNotes, baseType, categories, rawCategory),
        isDuplicate: false,
        valid: false,
        error: 'Invalid date',
      };
    }

    if (resolvedAmount === null || resolvedAmount <= 0 || !Number.isFinite(resolvedAmount)) {
      return {
        rowIndex: idx,
        rawDate,
        date,
        type: baseType,
        amount: 0,
        merchant: rawMerchant || 'Bank Entry',
        notes: rawNotes,
        categoryId: suggestCategoryId(rawMerchant, rawNotes, baseType, categories, rawCategory),
        isDuplicate: false,
        valid: false,
        error: 'Invalid amount',
      };
    }

    const merchant = (rawMerchant || rawNotes || 'Bank Transaction').slice(0, 100);
    const merchantLower = merchant.toLowerCase();
    const hay = `${merchant} ${rawNotes}`.toLowerCase();
    const hayDigits = hay.replace(/\D/g, '');
    const roundedCents = Math.round(resolvedAmount * 100);

    let finalType: TransactionType = baseType;
    let suggestedCategoryId = suggestCategoryId(merchant, rawNotes, baseType, categories, rawCategory);
    let toAccountId = '';
    let matchedRecurringId = '';
    let matchedLoanId = '';
    let matchReason: ParsedCsvImportRow['matchReason'] = undefined;

    if (baseType === 'expense') {
      // 1) Check internal transfer between own accounts (e.g., own account number suffix or explicit transfer to own account name)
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

    return {
      rowIndex: idx,
      rawDate,
      date,
      type: finalType,
      amount: Math.round(resolvedAmount * 10000) / 10000,
      merchant,
      notes: rawNotes.slice(0, 500),
      categoryId: suggestedCategoryId,
      toAccountId: toAccountId || undefined,
      matchedRecurringId: matchedRecurringId || undefined,
      matchedLoanId: matchedLoanId || undefined,
      matchReason,
      isDuplicate,
      valid: true,
    };
  });
}

export function previewRowsToTransactionInputs(
  rows: ParsedCsvImportRow[],
  accountId: string,
  accountCurrency: CurrencyCode
): TransactionInput[] {
  return rows
    .filter((r) => r.valid && r.amount > 0 && r.date)
    .map((r) => ({
      type: r.type,
      amount: r.amount,
      currency: accountCurrency,
      categoryId: r.type === 'transfer' && r.toAccountId ? 'transfer' : r.categoryId,
      accountId,
      toAccountId: r.type === 'transfer' ? (r.toAccountId ?? '') : '',
      recurringId:
        r.type === 'expense' || r.type === 'income' ? r.matchedRecurringId : undefined,
      loanId: r.type === 'expense' ? r.matchedLoanId : undefined,
      date: r.date,
      merchant: r.merchant,
      notes: r.notes,
    }));
}
