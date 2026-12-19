import type { ParsedCsvTable } from './csvImport';
import {
  countHeaderMatches,
  mergeTwoRowHeadersIfNeeded,
  normalizeCsvDate,
  parseCsvAmount,
} from './csvImport';

export interface PdfTextToken {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface VisualLine {
  y: number;
  tokens: PdfTextToken[];
}

const PAGE_FOOTER_RE =
  /^(page\s+\d+(\s*(of|\/)\s*\d+)?|хуудас\s*\d+(\s*\/\s*\d+)?|\d+\s*\/\s*\d+)$/i;

function groupPageTokensIntoLines(tokens: PdfTextToken[]): VisualLine[] {
  const nonEmpty = tokens
    .filter((t) => t.str.trim().length > 0)
    .sort((a, b) => {
      // PDF y-axis increases upward, so higher y is higher on the page
      if (Math.abs(b.y - a.y) > 2.5) return b.y - a.y;
      return a.x - b.x;
    });

  const lines: VisualLine[] = [];
  for (const token of nonEmpty) {
    const tolerance = Math.max(3, Math.min(7, (token.height || 10) * 0.45));
    let targetLine: VisualLine | undefined;
    for (let i = lines.length - 1; i >= Math.max(0, lines.length - 4); i--) {
      if (Math.abs(lines[i].y - token.y) <= tolerance) {
        targetLine = lines[i];
        break;
      }
    }
    if (targetLine) {
      targetLine.tokens.push(token);
      targetLine.y =
        (targetLine.y * (targetLine.tokens.length - 1) + token.y) / targetLine.tokens.length;
    } else {
      lines.push({ y: token.y, tokens: [token] });
    }
  }

  // Sort tokens left-to-right within each visual line
  for (const line of lines) {
    line.tokens.sort((a, b) => a.x - b.x);
  }
  return lines;
}

/**
 * Splits a visual line into logical cell segments based on horizontal gaps between tokens.
 */
function segmentLineIntoCells(tokens: PdfTextToken[]): Array<{ text: string; xStart: number; xEnd: number }> {
  if (tokens.length === 0) return [];
  const cells: Array<{ text: string; xStart: number; xEnd: number }> = [];

  let curText = tokens[0].str.trim();
  let curStart = tokens[0].x;
  let curEnd = tokens[0].x + Math.max(tokens[0].width, tokens[0].str.length * 4);

  for (let i = 1; i < tokens.length; i++) {
    const tok = tokens[i];
    const tokText = tok.str.trim();
    if (!tokText) continue;
    const tokWidth = Math.max(tok.width, tokText.length * 4);
    const gap = tok.x - curEnd;
    const fontHint = Math.max(6, tok.height || 10);
    // Horizontal gap larger than ~1.1x font size usually separates PDF table columns
    if (gap > fontHint * 1.1) {
      cells.push({ text: curText.trim(), xStart: curStart, xEnd: curEnd });
      curText = tokText;
      curStart = tok.x;
      curEnd = tok.x + tokWidth;
    } else {
      const needsSpace = gap > fontHint * 0.18 && !curText.endsWith(' ');
      curText += (needsSpace ? ' ' : '') + tokText;
      curEnd = Math.max(curEnd, tok.x + tokWidth);
    }
  }

  if (curText.trim()) {
    cells.push({ text: curText.trim(), xStart: curStart, xEnd: curEnd });
  }
  return cells;
}

interface ColumnSlot {
  header: string;
  xCenter: number;
  xMin: number;
  xMax: number;
}

function assignLineToColumnSlots(
  line: VisualLine,
  slots: ColumnSlot[]
): string[] {
  const cells = segmentLineIntoCells(line.tokens);
  const row = Array.from({ length: slots.length }, () => '');

  for (const cell of cells) {
    const cellCenter = (cell.xStart + cell.xEnd) / 2;
    let bestIdx = 0;
    let bestDist = Infinity;

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      // Prefer direct horizontal overlap first
      const overlap = Math.min(cell.xEnd, slot.xMax) - Math.max(cell.xStart, slot.xMin);
      const dist =
        overlap > 0 ? -overlap : Math.abs(cellCenter - slot.xCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    row[bestIdx] = row[bestIdx] ? `${row[bestIdx]} ${cell.text}` : cell.text;
  }

  return row.map((c) => c.trim());
}

/**
 * Fallback parser for bank PDFs where column headers aren't clearly aligned:
 * detects lines starting with a date and extracts trailing amounts + middle description.
 */
function fallbackExtractTransactionsFromLines(allLines: VisualLine[]): ParsedCsvTable {
  const rows: string[][] = [];

  for (const line of allLines) {
    const cells = segmentLineIntoCells(line.tokens);
    if (cells.length < 2) continue;
    const fullText = cells.map((c) => c.text).join(' ').trim();
    if (!fullText || PAGE_FOOTER_RE.test(fullText)) continue;

    // Look for a date in the first 2 cells
    let dateCellIdx = -1;
    let dateStr = '';
    for (let i = 0; i < Math.min(2, cells.length); i++) {
      const candidate = cells[i].text;
      if (normalizeCsvDate(candidate)) {
        dateCellIdx = i;
        dateStr = candidate;
        break;
      }
      // Sometimes date + description are joined in one cell (e.g., "2026.11.14 POS NOMIN")
      const leadingDate = candidate.match(
        /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})\s+(.+)$/
      );
      if (leadingDate && normalizeCsvDate(leadingDate[1])) {
        dateCellIdx = i;
        dateStr = leadingDate[1];
        cells[i] = { ...cells[i], text: leadingDate[2] };
        break;
      }
    }

    if (dateCellIdx >= 0) {
      const rest = cells.slice(dateCellIdx === 0 && cells[0].text === dateStr ? 1 : dateCellIdx);
      const numericCells: string[] = [];
      const textCells: string[] = [];

      for (const c of rest) {
        const parsedAmt = parseCsvAmount(c.text);
        if (parsedAmt !== null && /[0-9]/.test(c.text) && !/[a-zA-Zа-яА-ЯөүӨҮ]{4,}/.test(c.text)) {
          numericCells.push(c.text);
        } else {
          textCells.push(c.text);
        }
      }

      if (numericCells.length > 0) {
        const merchant = textCells.join(' ').trim() || 'Bank Transaction';
        // Common PDF bank layouts have [Amount, Balance] or [Debit, Credit, Balance] or [Amount]
        const amount = numericCells[0] ?? '';
        const balance = numericCells.length >= 2 ? numericCells[numericCells.length - 1] : '';
        rows.push([dateStr, merchant, amount, balance]);
      }
    } else if (rows.length > 0) {
      // Append wrapped description lines onto the previous row if they contain no numbers
      const hasAmount = cells.some(
        (c) => parseCsvAmount(c.text) !== null && /[.,]\d{2}\b/.test(c.text)
      );
      if (!hasAmount && countHeaderMatches(cells.map((c) => c.text)) < 2) {
        const extra = cells.map((c) => c.text).join(' ').trim();
        if (extra && extra.length <= 140) {
          rows[rows.length - 1][1] = `${rows[rows.length - 1][1]} ${extra}`.trim();
        }
      }
    }
  }

  if (rows.length === 0) {
    return { delimiter: ',', headers: [], rows: [] };
  }

  return {
    delimiter: ',',
    headers: ['Date', 'Description', 'Amount', 'Balance'],
    rows,
  };
}

/**
 * Pure, testable table reconstruction from PDF positioned text tokens across all pages.
 */
export function reconstructPdfTableFromPositionedTokens(
  pages: PdfTextToken[][]
): ParsedCsvTable {
  const allLines: VisualLine[] = [];
  for (const pageTokens of pages) {
    allLines.push(...groupPageTokensIntoLines(pageTokens));
  }

  if (allLines.length === 0) {
    return { delimiter: ',', headers: [], rows: [] };
  }

  // Locate the best table header line in the first 45 lines
  const scanLimit = Math.min(allLines.length, 45);
  let headerLineIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < scanLimit; i++) {
    const cells = segmentLineIntoCells(allLines[i].tokens).map((c) => c.text);
    if (cells.length < 3) continue;
    const hits = countHeaderMatches(cells);
    if (hits >= 2 && hits > bestScore) {
      bestScore = hits;
      headerLineIdx = i;
    }
  }

  if (headerLineIdx < 0) {
    return fallbackExtractTransactionsFromLines(allLines);
  }

  // Build column slots from header line (and optional sub-header line directly underneath)
  const headerCells = segmentLineIntoCells(allLines[headerLineIdx].tokens);
  let dataStartIdx = headerLineIdx + 1;

  // Check if next line is a sub-header (e.g., "Дебит" | "Кредит" under "Гүйлгээний дүн")
  let mergedHeaderCells = [...headerCells];
  if (dataStartIdx < allLines.length) {
    const nextCells = segmentLineIntoCells(allLines[dataStartIdx].tokens);
    const nextTexts = nextCells.map((c) => c.text);
    const hasDateInNext = nextTexts.some((t) => normalizeCsvDate(t) !== null);
    const nextIsSubHeader =
      !hasDateInNext &&
      nextTexts.some((t) =>
        /(debit|credit|дебит|кредит|зарлага|орлого|дт|кт|dr|cr|эхний|эцсийн|утга|огноо|үлдэгдэл)/i.test(
          t
        )
      );

    if (nextIsSubHeader) {
      // Combine overlapping header + sub-header cells; add non-overlapping sub-header cells as distinct columns
      const combined = [...headerCells];
      for (const sub of nextCells) {
        const subCenter = (sub.xStart + sub.xEnd) / 2;
        const matchIdx = combined.findIndex(
          (hc) => subCenter >= hc.xStart - 12 && subCenter <= hc.xEnd + 12
        );
        if (matchIdx >= 0) {
          combined[matchIdx] = {
            ...combined[matchIdx],
            text: `${combined[matchIdx].text} ${sub.text}`.trim(),
            xStart: Math.min(combined[matchIdx].xStart, sub.xStart),
            xEnd: Math.max(combined[matchIdx].xEnd, sub.xEnd),
          };
        } else {
          combined.push(sub);
        }
      }
      combined.sort((a, b) => a.xStart - b.xStart);
      mergedHeaderCells = combined;
      dataStartIdx += 1;
    }
  }

  // Convert header cells into contiguous horizontal column intervals
  const slots: ColumnSlot[] = mergedHeaderCells.map((hc, idx) => {
    const prevEnd = idx > 0 ? mergedHeaderCells[idx - 1].xEnd : 0;
    const nextStart =
      idx < mergedHeaderCells.length - 1 ? mergedHeaderCells[idx + 1].xStart : hc.xEnd + 200;
    const xMin = idx === 0 ? 0 : (prevEnd + hc.xStart) / 2;
    const xMax = idx === mergedHeaderCells.length - 1 ? hc.xEnd + 300 : (hc.xEnd + nextStart) / 2;
    return {
      header: hc.text || `Column ${idx + 1}`,
      xCenter: (hc.xStart + hc.xEnd) / 2,
      xMin,
      xMax,
    };
  });

  // Identify likely Date and Description columns for multi-line row merging
  const dateSlotIdx = slots.findIndex((s) => /(date|огноо|цаг|өдөр)/i.test(s.header));
  const descSlotIdx = slots.findIndex((s) =>
    /(утга|description|merchant|details|payee|тайлбар|агуулга|харилцагч)/i.test(s.header)
  );

  const rawRows: string[][] = [];
  for (let i = dataStartIdx; i < allLines.length; i++) {
    const line = allLines[i];
    const joinedLine = line.tokens.map((t) => t.str.trim()).join(' ').trim();
    if (!joinedLine || PAGE_FOOTER_RE.test(joinedLine)) continue;

    const assigned = assignLineToColumnSlots(line, slots);
    if (!assigned.some((c) => c.length > 0)) continue;

    // Skip repeated header rows on subsequent PDF pages
    const hasDate =
      dateSlotIdx >= 0
        ? normalizeCsvDate(assigned[dateSlotIdx]) !== null
        : assigned.some((c) => normalizeCsvDate(c) !== null);

    if (!hasDate && countHeaderMatches(assigned) >= 2) {
      continue;
    }

    // Merge wrapped continuation lines (no date, no numeric amounts, only text) into the previous transaction
    const hasNumericCell = assigned.some((c, colIdx) => {
      if (colIdx === dateSlotIdx || colIdx === descSlotIdx) return false;
      const amt = parseCsvAmount(c);
      return amt !== null && Math.abs(amt) > 0;
    });

    if (!hasDate && !hasNumericCell && rawRows.length > 0) {
      const prevRow = rawRows[rawRows.length - 1];
      let mergedAny = false;
      for (let colIdx = 0; colIdx < assigned.length; colIdx++) {
        if (!assigned[colIdx]) continue;
        // Don't append bank page banners like "Khan Bank Statement" into rows
        if (/(хуудас|page\s+\d+|printed|хэвлэсэн огноо)/i.test(assigned[colIdx])) continue;
        prevRow[colIdx] = prevRow[colIdx]
          ? `${prevRow[colIdx]} ${assigned[colIdx]}`.trim()
          : assigned[colIdx];
        mergedAny = true;
      }
      if (mergedAny) continue;
    }

    rawRows.push(assigned);
  }

  const finalTable = mergeTwoRowHeadersIfNeeded(
    slots.map((s) => s.header),
    rawRows
  );

  // If header-slot alignment yielded zero valid dates, try the line-based fallback
  const validDateRows = finalTable.rows.filter((r) =>
    r.some((c) => normalizeCsvDate(c) !== null)
  ).length;
  if (validDateRows === 0) {
    const fallback = fallbackExtractTransactionsFromLines(allLines);
    if (fallback.rows.length > 0) {
      return fallback;
    }
  }

  return {
    delimiter: ',',
    headers: finalTable.headers,
    rows: finalTable.rows,
  };
}

let workerInitialized = false;

export async function parsePdfBankStatementBuffer(buffer: ArrayBuffer): Promise<ParsedCsvTable> {
  const [pdfjsLib, workerModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);

  if (!workerInitialized) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;
    workerInitialized = true;
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  });
  const pdf = await loadingTask.promise;

  const pages: PdfTextToken[][] = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const tokens: PdfTextToken[] = [];
    for (const item of textContent.items) {
      if ('str' in item && typeof item.str === 'string' && item.str.trim().length > 0) {
        const tx = item.transform;
        tokens.push({
          str: item.str,
          x: typeof tx?.[4] === 'number' ? tx[4] : 0,
          y: typeof tx?.[5] === 'number' ? tx[5] : 0,
          width: typeof item.width === 'number' ? item.width : 0,
          height: typeof item.height === 'number' ? item.height : Math.abs(tx?.[0] ?? 10),
        });
      }
    }
    pages.push(tokens);
  }

  return reconstructPdfTableFromPositionedTokens(pages);
}
