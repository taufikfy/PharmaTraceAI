import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MAIN_STAGES, uploadDataset } from '../lib/api';
import type { UploadResult } from '../types.d';
import {
  AlertIcon,
  ArrowRightIcon,
  CloseIcon,
  FileSpreadsheetIcon,
  GraphIcon,
  ShieldCheckIcon,
  UploadIcon,
} from '../components/Icons';

const ALLOWED_EXT = ['.csv', '.xls', '.xlsx'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Upload() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [stats, setStats] = useState<UploadResult | null>(null);
  const [message, setMessage] = useState<string>('');

  const selectFile = (f: File | null) => {
    if (!f) return;
    const lower = f.name.toLowerCase();
    const valid = ALLOWED_EXT.some((ext) => lower.endsWith(ext));
    if (!valid) {
      setMessage('Unsupported format. Please select a CSV, XLS, or XLSX file.');
      setStatus('error');
      return;
    }
    setFile(f);
    setStats(null);
    setMessage('');
    setStatus('idle');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    selectFile(e.target.files?.[0] || null);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    selectFile(e.dataTransfer.files?.[0] || null);
  };

  const clearFile = () => {
    setFile(null);
    setStats(null);
    setMessage('');
    setStatus('idle');
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleUpload = async () => {
    if (!file) {
      setMessage('Please choose a dataset file first.');
      setStatus('error');
      return;
    }

    setStatus('uploading');
    setMessage('');
    setStats(null);

    try {
      const result = await uploadDataset(file);
      setStats(result);
      setStatus('success');
    } catch (err: any) {
      console.error('Upload failed:', err);
      const detail =
        err?.response?.data?.detail ||
        'Failed to upload dataset. Please check file format (CSV / Excel) and try again.';
      setMessage(detail);
      setStatus('error');
    }
  };

  const isUploading = status === 'uploading';

  const steps = [
    'Uploading dataset stream to FastAPI backend',
    'Parsing rows, currencies & normalizing stage fields',
    'Rebuilding supply chain graph & running anomaly detector',
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-fade-up">
      {/* Upload Dropzone Card */}
      <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-soft p-6 sm:p-8">
        <div className="mb-6">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200/70 text-[11px] font-semibold">
            CSV • XLS • XLSX
          </span>
          <h2 className="font-display text-xl font-bold text-slate-900 mt-3">
            Upload Supply Chain Dataset
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Drop a spreadsheet below to replace the active graph and recompute anomaly alerts automatically.
          </p>
        </div>

        {/* Interactive Drag & Drop Zone */}
        <label
          htmlFor="dataset-file"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`group relative w-full rounded-2xl border-2 border-dashed p-8 sm:p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
            isDragging
              ? 'border-teal-500 bg-teal-50/70 scale-[1.01]'
              : 'border-slate-300 bg-slate-50/70 hover:bg-slate-50 hover:border-teal-400'
          }`}
        >
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-4 transition-all ${
              isDragging
                ? 'bg-teal-600 text-white shadow-glow'
                : 'bg-white text-teal-600 border border-slate-200 shadow-sm group-hover:scale-105'
            }`}
          >
            <UploadIcon className="w-6 h-6" />
          </div>

          <span className="text-sm font-semibold text-slate-800">
            {isDragging ? 'Release to attach dataset' : 'Drag & drop your file here'}
          </span>
          <span className="text-xs text-slate-500 mt-1">
            or <span className="text-teal-600 font-semibold underline">browse from computer</span>
          </span>

          <input
            ref={inputRef}
            id="dataset-file"
            type="file"
            accept=".csv,.xls,.xlsx"
            className="hidden"
            onChange={handleFileChange}
          />
        </label>

        {/* Selected File Preview Pill */}
        {file && (
          <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                <FileSpreadsheetIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {file.name}
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  {formatBytes(file.size)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={clearFile}
              disabled={isUploading}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors disabled:opacity-40"
              aria-label="Remove selected file"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Primary Action Button */}
        <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={handleUpload}
            disabled={isUploading || !file}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 text-white text-sm font-semibold shadow-glow transition-all disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed"
          >
            {isUploading ? (
              <>
                <span className="inline-block h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                Uploading &amp; Processing...
              </>
            ) : (
              <>
                <UploadIcon className="w-4 h-4" />
                Upload &amp; Process Dataset
              </>
            )}
          </button>

          {file && !isUploading && (
            <button
              type="button"
              onClick={clearFile}
              className="px-4 py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Reset
            </button>
          )}
        </div>

        {/* Error Alert */}
        {status === 'error' && message && (
          <div className="mt-5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2.5">
            <AlertIcon className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        )}

        {/* Processing Timeline */}
        {isUploading && (
          <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
              Pipeline Execution
            </div>
            <div className="space-y-2.5">
              {steps.map((step, idx) => (
                <div key={idx} className="flex items-center gap-3 text-xs sm:text-sm">
                  <span className="h-2.5 w-2.5 rounded-full bg-teal-500 animate-pulse shrink-0" />
                  <span className="text-slate-700">{step}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Success Summary */}
        {status === 'success' && stats && (
          <div className="mt-6 p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <ShieldCheckIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-emerald-900">
                  Dataset processed successfully
                </div>
                <div className="text-xs text-emerald-700/80">
                  Graph topology and risk anomalies have been updated.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-white rounded-xl p-3 border border-emerald-200/60">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Nodes
                </div>
                <div className="font-display text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                  {stats.nodes}
                </div>
              </div>
              <div className="bg-white rounded-xl p-3 border border-emerald-200/60">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Edges
                </div>
                <div className="font-display text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                  {stats.edges}
                </div>
              </div>
              <div className="bg-white rounded-xl p-3 border border-emerald-200/60">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Alerts
                </div>
                <div className="font-display text-xl font-bold text-rose-600 tabular-nums mt-0.5">
                  {stats.alerts}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                to="/graph"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                <GraphIcon className="w-3.5 h-3.5" />
                Explore Graph
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/alerts"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-50 transition-colors"
              >
                <AlertIcon className="w-3.5 h-3.5" />
                Inspect Alerts
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Schema & Guidelines Panel */}
      <aside className="lg:col-span-5 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-6">
          <h3 className="font-display text-base font-bold text-slate-900 mb-1">
            Supported Dataset Schema
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Column names are matched case-insensitively and currency formatting (e.g. USD/GHS, commas) is parsed automatically.
          </p>

          <div className="space-y-2.5 text-xs">
            {[
              { name: 'Activity', desc: 'Process or operation name (e.g. Clinical Trials)', req: true },
              { name: 'Stage', desc: 'Supply chain lifecycle stage', req: true },
              { name: 'Cost', desc: 'Numeric cost (supports currency & separators)', req: true },
              { name: 'Revenue', desc: 'Revenue generated by the activity', req: false },
              { name: 'Time', desc: 'Duration / lead time in days', req: false },
              { name: 'Description', desc: 'Notes, supplier, delay days, or complaints', req: false },
            ].map((col) => (
              <div
                key={col.name}
                className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/60"
              >
                <div>
                  <span className="font-mono font-semibold text-slate-800">
                    {col.name}
                  </span>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {col.desc}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                    col.req
                      ? 'bg-teal-50 text-teal-700 border border-teal-200/70'
                      : 'bg-slate-200/70 text-slate-600'
                  }`}
                >
                  {col.req ? 'Core' : 'Optional'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-950 text-slate-200 rounded-2xl p-6 border border-slate-800">
          <h3 className="font-display text-sm font-bold text-white mb-2">
            5 Recognized Lifecycle Stages
          </h3>
          <p className="text-xs text-slate-400 mb-3.5 leading-relaxed">
            Rows are automatically grouped into these sequential pharmaceutical stages:
          </p>
          <ol className="space-y-2">
            {MAIN_STAGES.map((stage, i) => (
              <li
                key={stage}
                className="flex items-center gap-2.5 text-xs text-slate-200"
              >
                <span className="w-5 h-5 rounded-md bg-teal-500/20 text-teal-300 border border-teal-500/30 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span>{stage}</span>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
