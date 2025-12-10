import React, { useState } from "react";
import axios from "axios";

const API = "http://localhost:8000";

type UploadStats = {
  nodes: number;
  edges: number;
  alerts: number;
};

export default function Upload() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [stats, setStats] = useState<UploadStats | null>(null);
  const [message, setMessage] = useState<string>("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setStats(null);
    setMessage("");
    setStatus("idle");
  };

  const handleUpload = async () => {
    if (!file) {
      setMessage("Please choose a dataset file first.");
      setStatus("error");
      return;
    }

    setStatus("uploading");
    setMessage("");
    setStats(null);

    const form = new FormData();
    form.append("file", file);

    try {
      const res = await axios.post(`${API}/api/upload`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const data = res.data || {};
      setStats({
        nodes: data.nodes ?? 0,
        edges: data.edges ?? 0,
        alerts: data.alerts ?? 0,
      });
      setStatus("success");
    } catch (err: any) {
      console.error("Upload failed:", err);
      const detail =
        err?.response?.data?.detail ||
        "Failed to upload dataset. Please check file format (CSV / Excel) and try again.";
      setMessage(detail);
      setStatus("error");
    }
  };

  const isUploading = status === "uploading";

  const steps = [
    "Uploading file to server",
    "Parsing rows & normalizing fields",
    "Building graph & generating alerts",
  ];

  return (
    <div className="w-full h-full p-4 flex flex-col">
      <h1 className="text-2xl font-bold mb-6">Data Ingestion</h1>

      <div className="max-w-xl mx-auto w-full">
        {/* Container card */}
        <div className="bg-white rounded-xl shadow-md border border-slate-200 p-6 flex flex-col items-center">
          <h2 className="text-lg font-semibold mb-1 text-center">
            Upload Supply Chain Dataset
          </h2>
          <p className="text-xs text-slate-500 mb-4 text-center">
            Supported formats: CSV, XLS, XLSX
          </p>

          {/* File chooser inside container */}
          <label
            htmlFor="dataset-file"
            className="w-full border-2 border-dashed border-slate-300 rounded-lg p-6 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50 hover:bg-slate-100 transition"
          >
            <span className="text-sm font-medium text-slate-700 mb-2">
              Choose dataset file
            </span>
            <span className="text-xs text-slate-500 mb-3">
              Click to browse files from your computer
            </span>

            <div className="px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-600">
              {file ? file.name : "No file selected"}
            </div>

            <input
              id="dataset-file"
              type="file"
              accept=".csv,.xls,.xlsx"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>

          {/* Blue Upload button below choose file, centered */}
          <button
            onClick={handleUpload}
            disabled={isUploading}
            className="mt-5 inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-blue-600 text-white text-sm font-medium shadow-sm hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isUploading && (
              <span className="mr-2 inline-block h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
            )}
            {isUploading ? "Uploading & Processing..." : "Upload & Process"}
          </button>

          {/* Status message */}
          {message && (
            <div
              className={`mt-3 text-xs text-center ${
                status === "error" ? "text-red-500" : "text-slate-500"
              }`}
            >
              {message}
            </div>
          )}

          {/* Processing timeline */}
          {isUploading && (
            <div className="mt-6 w-full">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Processing steps
              </p>
              <div className="space-y-3">
                {steps.map((step, idx) => (
                  <div key={idx} className="flex items-center text-sm">
                    <div className="mr-3">
                      <div className="h-3 w-3 rounded-full bg-blue-500 animate-pulse" />
                    </div>
                    <span className="text-slate-700">{step}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Result summary after success */}
          {status === "success" && stats && (
            <div className="mt-6 w-full">
              <div className="flex items-center text-sm mb-3">
                <div className="h-5 w-5 rounded-full bg-emerald-100 flex items-center justify-center mr-2">
                  <span className="text-emerald-600 text-xs font-bold">✓</span>
                </div>
                <span className="text-emerald-700 font-medium">
                  Dataset processed successfully
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="bg-slate-50 rounded-md p-3">
                  <div className="text-slate-500 mb-1">Nodes</div>
                  <div className="text-base font-semibold text-slate-800">
                    {stats.nodes}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-md p-3">
                  <div className="text-slate-500 mb-1">Edges</div>
                  <div className="text-base font-semibold text-slate-800">
                    {stats.edges}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-md p-3">
                  <div className="text-slate-500 mb-1">Alerts</div>
                  <div className="text-base font-semibold text-slate-800">
                    {stats.alerts}
                  </div>
                </div>
              </div>

              <p className="mt-3 text-[11px] text-slate-500 text-center">
                You can now explore the graph and alerts using the tabs in the sidebar.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
