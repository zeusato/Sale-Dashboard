
import * as XLSX from 'xlsx';

export type SalesRecord = {
    date: string; // ISO Date string YYYY-MM-DD
    broker_id: string; // New field
    broker_name: string;
    team_code: string;
    // New Aggregated Fields
    nav: number;
    debt: number;
    total_assets: number;
    trading_value: number;
    transaction_fee: number;
    margin_fee: number;
};

export type KpiRecord = {
    broker_id: string; // broker_id or team_code
    year: number;
    month: number;
    target_value: number;
    broker_name?: string; // Optional for preview
    team_code?: string;   // Optional for preview
};

export type ParseResult = {
    success: boolean;
    data?: SalesRecord[];
    meta?: {
        date: string;
        recordCount: number;
        totalTradingValue: number;
        totalFee: number;
    };
    error?: string;
};

export type KpiParseResult = {
    success: boolean;
    data?: KpiRecord[];
    meta?: {
        recordCount: number;
        totalKpi: number;
        year?: number;
    };
    error?: string;
};

export async function parseSalesExcel(fileBuffer: ArrayBuffer): Promise<ParseResult> {
    try {
        const workbook = XLSX.read(fileBuffer, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];

        // 1. Validate Date Range
        // Expected format: "Kỳ báo cáo từ 09/02/2026 đến 09/02/2026"
        // Search in first few rows/cols (A1:E5)
        let dateText = '';
        let foundDate = false;

        const dateRegex = /từ\s+(\d{1,2}\/\d{1,2}\/\d{4})\s+đến\s+(\d{1,2}\/\d{1,2}\/\d{4})/i;

        // Search loop - check both cell.v (raw value) and cell.w (formatted/display text)
        for (let r = 0; r < 5; r++) { // Rows 1-5
            for (let c = 0; c < 10; c++) { // Cols A-J (wider range for merged cells)
                const cellAddress = XLSX.utils.encode_cell({ r, c });
                const cell = sheet[cellAddress];
                if (!cell) continue;

                // Check both the raw value and the formatted display text
                const candidates = [
                    typeof cell.v === 'string' ? cell.v : '',
                    typeof cell.w === 'string' ? cell.w : '',
                    String(cell.v || ''),
                ];

                for (const text of candidates) {
                    if (text && text.match(dateRegex)) {
                        dateText = text;
                        foundDate = true;
                        break;
                    }
                }
                if (foundDate) break;
            }
            if (foundDate) break;
        }

        // Debug: log what we found in first few cells
        console.log('[Excel Parser] Date search result:', foundDate ? dateText : 'NOT FOUND');
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                const addr = XLSX.utils.encode_cell({ r, c });
                const cell = sheet[addr];
                if (cell) console.log(`[Excel Parser] Cell ${addr}: v=${JSON.stringify(cell.v)}, w=${JSON.stringify(cell.w)}, t=${cell.t}`);
            }
        }

        if (!foundDate) {
            return { success: false, error: 'Không tìm thấy thông tin kỳ báo cáo (VD: "từ dd/mm/yyyy đến dd/mm/yyyy") trong 5 dòng đầu.' };
        }

        const match = dateText.match(dateRegex);

        if (!match) {
            // Should be covered by foundDate check but for type safety
            return { success: false, error: 'Định dạng kỳ báo cáo không hợp lệ.' };
        }

        const fromDateStr = match[1];
        const toDateStr = match[2];

        if (fromDateStr !== toDateStr) {
            return { success: false, error: `Kỳ báo cáo phải là 1 ngày duy nhất. (Tìm thấy: ${fromDateStr} - ${toDateStr})` };
        }

        // Convert dd/MM/yyyy to YYYY-MM-DD
        const [day, month, year] = fromDateStr.split('/');
        const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;

        // 2. Parse Data starting from Row 5 (Header) -> Data starts Row 6
        // We use sheet_to_json with range option
        const jsonData: any[] = XLSX.utils.sheet_to_json(sheet, { range: 4 }); // 0-indexed, Row 5 is index 4

        // Helper: find a value from a row by checking if any key CONTAINS one of the search terms
        const findVal = (row: any, searchTerms: string[]): any => {
            const keys = Object.keys(row);
            for (const term of searchTerms) {
                const found = keys.find(k => k.toLowerCase().includes(term.toLowerCase()));
                if (found && row[found] !== undefined) return row[found];
            }
            return undefined;
        };

        // Debug: Log the header keys from the first data row
        if (jsonData.length > 0) {
            console.log('[Excel Parser] Header keys found:', Object.keys(jsonData[0]));
        }

        const brokerMap = new Map<string, SalesRecord>();
        let totalTradingValue = 0;
        let totalFee = 0;

        for (const row of jsonData) {
            // Extract values using flexible/partial key matching
            const tradingValue = Number(findVal(row, ['Giá trị giao dịch', 'Gia tri giao dich']) || 0);
            const tFee = Number(findVal(row, ['Phi giao dịch', 'Phí giao dịch', 'Phi giao dich']) || 0);
            const mFee = Number(findVal(row, ['Phi margin', 'Phí margin']) || 0);
            const nav = Number(findVal(row, ['NAV']) || 0);
            const debt = Number(findVal(row, ['Dư nợ', 'Du no']) || 0);
            const assets = Number(findVal(row, ['Tổng TS', 'Tong TS']) || 0);

            // Step 1: Filter - skip rows where BOTH trading value AND transaction fee = 0
            if (tradingValue === 0 && tFee === 0) {
                continue;
            }

            // Step 2: Get Broker ID - this is the aggregation key
            const brokerId = String(findVal(row, ['Mã MG', 'Ma MG']) || '');
            if (!brokerId) continue;

            const brokerName = String(findVal(row, ['Nhân viên môi giới', 'Nhan vien moi gioi']) || '');
            const team = String(findVal(row, ['Mã team', 'Ma team']) || '');

            // Step 3: Aggregate by broker ID
            if (brokerMap.has(brokerId)) {
                const existing = brokerMap.get(brokerId)!;
                existing.trading_value += tradingValue;
                existing.transaction_fee += tFee;
                existing.margin_fee += mFee;
                existing.nav += nav;
                existing.debt += debt;
                existing.total_assets += assets;
            } else {
                brokerMap.set(brokerId, {
                    date: isoDate,
                    broker_id: brokerId,
                    broker_name: brokerName,
                    team_code: team,
                    trading_value: tradingValue,
                    transaction_fee: tFee,
                    margin_fee: mFee,
                    nav: nav,
                    debt: debt,
                    total_assets: assets,
                });
            }

            totalTradingValue += tradingValue;
            totalFee += (tFee + mFee);
        }

        console.log(`[Excel Parser] Found ${brokerMap.size} unique broker(s) from ${jsonData.length} rows`);

        const records = Array.from(brokerMap.values());

        return {
            success: true,
            data: records,
            meta: {
                date: fromDateStr,
                recordCount: records.length,
                totalTradingValue,
                totalFee
            }
        };

    } catch (error: any) {
        console.error('Excel parse error:', error);
        return { success: false, error: error.message || 'Lỗi khi đọc file Excel' };
    }
}

export async function parseKpiExcel(fileBuffer: ArrayBuffer): Promise<KpiParseResult> {
    try {
        const workbook = XLSX.read(fileBuffer, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];

        // Start from row 1 (index 0) or look for header
        const jsonData: any[] = XLSX.utils.sheet_to_json(sheet);

        const findVal = (row: any, searchTerms: string[]): any => {
            const keys = Object.keys(row);
            for (const term of searchTerms) {
                const found = keys.find(k => k.toLowerCase().includes(term.toLowerCase()));
                if (found && row[found] !== undefined) return row[found];
            }
            return undefined;
        };

        const records: KpiRecord[] = [];
        let totalKpi = 0;

        for (const row of jsonData) {
            const brokerId = String(findVal(row, ['Mã MG', 'Ma MG', 'Team', 'Đối tượng', 'ID']) || '');
            if (!brokerId) continue;

            const year = Number(findVal(row, ['Năm', 'Nam']) || new Date().getFullYear());
            const month = Number(findVal(row, ['Tháng', 'Thang']) || 0); // Default to year if missing
            const targetValue = Number(findVal(row, ['KPI', 'Chỉ tiêu', 'Target']) || 0);
            const brokerName = String(findVal(row, ['Họ tên', 'Tên', 'Name', 'Môi giới']) || '');
            const teamCode = String(findVal(row, ['Mã team', 'Team']) || '');

            if (targetValue === 0) continue;

            records.push({
                broker_id: brokerId,
                year,
                month,
                target_value: targetValue,
                broker_name: brokerName,
                team_code: teamCode
            });

            totalKpi += targetValue;
        }

        return {
            success: true,
            data: records,
            meta: {
                recordCount: records.length,
                totalKpi,
                year: records.length > 0 ? records[0].year : undefined
            }
        };

    } catch (error: any) {
        console.error('KPI Excel parse error:', error);
        return { success: false, error: error.message || 'Lỗi khi đọc file Excel KPI' };
    }
}
