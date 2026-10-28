import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Check,
  Info
} from 'lucide-react';
import { bulkImportProductsApi } from '../services/api';
import { BulkImportSummary } from '../types';

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  existingSkus?: string[];
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  existingSkus = [],
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<Array<Record<string, string>>>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [validationErrors, setValidationErrors] = useState<Array<{ row: number; sku: string; error: string }>>([]);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importSummary, setImportSummary] = useState<BulkImportSummary | null>(null);
  const [step, setStep] = useState<'upload' | 'preview' | 'result'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    window.location.href = '/api/products/template-csv';
  };

  const parseCsvText = (text: string) => {
    const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (lines.length < 2) {
      throw new Error('CSV file must contain a header row and at least one data row.');
    }

    // Split CSV line respecting quotes
    const splitCsvLine = (line: string): string[] => {
      const result: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' && (i === 0 || line[i - 1] !== '\\')) {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(cur.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
          cur = '';
        } else {
          cur += char;
        }
      }
      result.push(cur.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
      return result;
    };

    const headerCols = splitCsvLine(lines[0]);
    const rows: Array<Record<string, string>> = [];
    const errors: Array<{ row: number; sku: string; error: string }> = [];
    const seenBatchSkus = new Set<string>();
    const existingSkuSet = new Set(existingSkus.map((s) => s.toLowerCase().trim()));

    for (let i = 1; i < lines.length; i++) {
      const rowNum = i;
      const values = splitCsvLine(lines[i]);
      const rowObj: Record<string, string> = {};

      headerCols.forEach((col, idx) => {
        rowObj[col] = values[idx] || '';
      });

      const name = (rowObj['Product Name'] || rowObj['name'] || '').trim();
      const sku = (rowObj['SKU'] || rowObj['sku'] || '').trim();
      const price = (rowObj['Price'] || rowObj['price'] || '').trim();

      if (!name) {
        errors.push({ row: rowNum, sku: sku || 'N/A', error: 'Product Name is missing.' });
      }
      if (!sku) {
        errors.push({ row: rowNum, sku: 'N/A', error: 'SKU is missing.' });
      } else {
        const norm = sku.toLowerCase();
        if (seenBatchSkus.has(norm)) {
          errors.push({ row: rowNum, sku, error: `Duplicate SKU in CSV: "${sku}"` });
        } else {
          seenBatchSkus.add(norm);
        }
        if (existingSkuSet.has(norm)) {
          errors.push({ row: rowNum, sku, error: `SKU "${sku}" already exists in store catalog.` });
        }
      }

      const numPrice = parseFloat(price.replace(/[^0-9.]/g, ''));
      if (isNaN(numPrice) || numPrice <= 0) {
        errors.push({ row: rowNum, sku: sku || 'N/A', error: `Invalid price "${price}". Must be > 0.` });
      }

      rows.push(rowObj);
    }

    setHeaders(headerCols);
    setParsedRows(rows);
    setValidationErrors(errors);
    setStep('preview');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (!selected.name.endsWith('.csv') && selected.type !== 'text/csv') {
      alert('Please upload a valid CSV (.csv) file.');
      return;
    }

    setFile(selected);
    setIsParsing(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        parseCsvText(content);
      } catch (err: any) {
        alert(err.message || 'Failed to parse CSV file.');
      } finally {
        setIsParsing(false);
      }
    };
    reader.readAsText(selected);
  };

  const handleExecuteImport = async () => {
    if (parsedRows.length === 0) return;
    setIsImporting(true);

    try {
      const response = await bulkImportProductsApi(parsedRows);
      if (response && response.summary) {
        setImportSummary(response.summary);
      } else {
        setImportSummary({
          totalRows: parsedRows.length,
          validRows: parsedRows.length - validationErrors.length,
          invalidRows: validationErrors.length,
          importedCount: parsedRows.length - validationErrors.length,
          skippedCount: 0,
          errorReport: validationErrors,
        });
      }
      setStep('result');
      onSuccess();
    } catch (err: any) {
      alert(err.message || 'Import failed to complete.');
    } finally {
      setIsImporting(false);
    }
  };

  const resetState = () => {
    setFile(null);
    setParsedRows([]);
    setHeaders([]);
    setValidationErrors([]);
    setImportSummary(null);
    setStep('upload');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div
        className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs transition-opacity"
        onClick={() => {
          resetState();
          onClose();
        }}
      />

      <div className="min-h-full flex items-center justify-center p-4">
        <div className="relative bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150 space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Bulk Product CSV Import</h3>
                <p className="text-xs text-gray-500">Upload multiple products and auto-prepare marketplace listings</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                resetState();
                onClose();
              }}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Step 1: Upload */}
          {step === 'upload' && (
            <div className="space-y-4">
              {/* Template Download Card */}
              <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-semibold text-indigo-900 block mb-0.5">Need the sample CSV format?</span>
                  <p className="text-indigo-700">Download the official Utraj Seller Desk template with pre-mapped columns and sample product rows.</p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="px-3 py-2 bg-white text-indigo-700 font-semibold rounded-lg border border-indigo-300 hover:bg-indigo-100 flex items-center gap-1.5 shrink-0 shadow-xs cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Template</span>
                </button>
              </div>

              {/* Drag & Drop Zone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 hover:border-indigo-500 rounded-2xl p-8 text-center cursor-pointer transition-colors bg-gray-50/50 hover:bg-indigo-50/20 group"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-xl bg-white border border-gray-200 text-gray-400 group-hover:text-indigo-600 group-hover:border-indigo-200 flex items-center justify-center mx-auto shadow-xs transition-colors">
                  {isParsing ? <Loader2 className="w-6 h-6 animate-spin text-indigo-600" /> : <Upload className="w-6 h-6" />}
                </div>
                <div className="mt-3">
                  <span className="text-sm font-semibold text-gray-900 block">
                    {isParsing ? 'Parsing CSV structure...' : 'Click or drag your .csv file here'}
                  </span>
                  <span className="text-xs text-gray-500 mt-1 block">
                    Supported encoding: UTF-8. Maximum file size: 10MB.
                  </span>
                </div>
              </div>

              {/* Instructions */}
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-600 space-y-1">
                <div className="font-semibold text-gray-800 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Validation Rules:</span>
                </div>
                <ul className="list-disc list-inside text-gray-500 space-y-0.5 pl-1">
                  <li><strong>Product Name</strong>, <strong>SKU</strong>, and <strong>Price</strong> are mandatory.</li>
                  <li>Duplicate SKUs will be rejected to protect inventory integrity.</li>
                  <li>Draft Amazon and Flipkart listings are automatically generated for each valid record.</li>
                </ul>
              </div>
            </div>
          )}

          {/* Step 2: Preview & Validation */}
          {step === 'preview' && (
            <div className="space-y-4">
              {/* Validation Summary Bar */}
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl">
                  <span className="text-gray-500 block">Total Rows Detected</span>
                  <span className="text-lg font-bold text-gray-900">{parsedRows.length}</span>
                </div>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <span className="text-emerald-700 block">Ready to Import</span>
                  <span className="text-lg font-bold text-emerald-800">
                    {parsedRows.length - validationErrors.length}
                  </span>
                </div>
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl">
                  <span className="text-rose-700 block">Errors / Duplicates</span>
                  <span className="text-lg font-bold text-rose-800">{validationErrors.length}</span>
                </div>
              </div>

              {/* Error Alert Box if any */}
              {validationErrors.length > 0 && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs space-y-1 max-h-36 overflow-y-auto">
                  <div className="font-semibold text-rose-900 flex items-center gap-1 mb-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>{validationErrors.length} row validation issue(s) detected:</span>
                  </div>
                  {validationErrors.map((err, idx) => (
                    <div key={idx} className="text-rose-700 font-mono text-[11px]">
                      Row #{err.row} [SKU: {err.sku}]: {err.error}
                    </div>
                  ))}
                </div>
              )}

              {/* Preview Table */}
              <div className="border border-gray-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold sticky top-0">
                    <tr>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">Product Name</th>
                      <th className="py-2 px-3">SKU</th>
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3 text-right">Price</th>
                      <th className="py-2 px-3 text-right">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-gray-800">
                    {parsedRows.slice(0, 10).map((row, idx) => {
                      const hasError = validationErrors.some((e) => e.row === idx + 1);
                      return (
                        <tr key={idx} className={hasError ? 'bg-rose-50/50' : 'hover:bg-gray-50'}>
                          <td className="py-2 px-3 font-mono text-gray-400">{idx + 1}</td>
                          <td className="py-2 px-3 font-semibold text-gray-900 truncate max-w-xs">
                            {row['Product Name'] || row['name'] || '—'}
                          </td>
                          <td className="py-2 px-3 font-mono">{row['SKU'] || row['sku'] || '—'}</td>
                          <td className="py-2 px-3 text-gray-600">{row['Category'] || row['category'] || 'General'}</td>
                          <td className="py-2 px-3 text-right font-medium">₹{row['Price'] || row['price'] || '0'}</td>
                          <td className="py-2 px-3 text-right">{row['Stock'] || row['stock'] || '0'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {parsedRows.length > 10 && (
                <p className="text-[11px] text-gray-400 text-center">
                  Showing first 10 rows of {parsedRows.length} total rows.
                </p>
              )}

              {/* Actions */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={resetState}
                  className="px-3 py-1.5 text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg cursor-pointer"
                >
                  Choose Different File
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      resetState();
                      onClose();
                    }}
                    className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isImporting || parsedRows.length === 0}
                    onClick={handleExecuteImport}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    {isImporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>Confirm & Import Products</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Result Summary */}
          {step === 'result' && (
            <div className="space-y-4 text-center py-4">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base font-bold text-gray-900">Bulk Import Successful!</h4>
                <p className="text-xs text-gray-500 mt-1">
                  Your products have been inserted into Cloud SQL PostgreSQL and draft marketplace listings were created.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 p-4 bg-gray-50 border border-gray-200 rounded-xl text-xs max-w-md mx-auto">
                <div>
                  <span className="text-gray-500 block">Imported</span>
                  <span className="text-base font-bold text-emerald-600">{importSummary?.importedCount || 0}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Skipped</span>
                  <span className="text-base font-bold text-amber-600">{importSummary?.skippedCount || 0}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Invalid Rows</span>
                  <span className="text-base font-bold text-rose-600">{importSummary?.invalidRows || 0}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  resetState();
                  onClose();
                }}
                className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer shadow-xs"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
