import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { uploadInvoicesCsv } from "../api";
import ErrorBanner from "../components/ErrorBanner";

const SAMPLE_CSV = `shop_phone,date,product,qty,unit
9876543210,2026-12-28,Rice,18,kg
9876543210,2026-12-28,Sugar,10,kg
9876543212,2026-12-28,Oil,6,l
`;

export default function CsvUploadPage() {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  function handleDownloadSample() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stockpal-sample-invoices.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!file) {
      setError("Please select a CSV file first.");
      return;
    }
    setUploading(true);
    setError("");
    setResult(null);
    try {
      const res = await uploadInvoicesCsv(file);
      setResult(res);
    } catch (err) {
      setError(err?.message || "CSV upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4C1526]/10 px-3 py-0.5 text-xs font-bold text-[#4C1526]">
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Synthetic Invoice Import
        </span>
        <h1 className="mt-1 text-2xl font-extrabold text-[#4C1526]">Upload Invoice CSV</h1>
        <p className="text-base text-[#6B4A54]">
          Required columns: <code className="font-mono text-sm font-bold">shop_phone,date,product,qty,unit</code>
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <form
        onSubmit={handleUpload}
        className="stockpal-shadow space-y-4 rounded-[22px] border border-[#4C1526]/12 bg-white p-6"
      >
        <div className="rounded-2xl border-2 border-dashed border-[#4C1526]/25 bg-[#FBF7EF]/70 p-6 text-center">
          <Upload className="mx-auto h-9 w-9 text-[#4C1526]" />
          <label
            htmlFor="invoice-csv-input"
            className="mt-3 block cursor-pointer text-base font-bold text-[#4C1526]"
          >
            {file ? `Selected: ${file.name}` : "Choose a .csv invoice file"}
          </label>
          <input
            id="invoice-csv-input"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="mt-3 block w-full text-sm text-[#6B4A54] file:mr-3 file:min-h-[48px] file:rounded-xl file:border-0 file:bg-[#4C1526] file:px-4 file:text-sm file:font-bold file:text-[#FBF7EF]"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={!file || uploading}
            className="stockpal-liquid-btn flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-full px-6 text-base font-bold disabled:opacity-50"
          >
            <span className="button-fill" aria-hidden="true" />
            <Upload className="h-5 w-5" />
            <span>{uploading ? "Uploading..." : "Upload CSV"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border-2 border-[#4C1526]/20 bg-[#FBF7EF] px-5 text-base font-bold text-[#4C1526] hover:border-[#4C1526]"
          >
            <Download className="h-5 w-5" />
            <span>Sample CSV</span>
          </button>
        </div>
      </form>

      {result && (
        <div className="stockpal-shadow animate-fade-slide-up space-y-3 rounded-[22px] border border-[#4C1526]/12 bg-white p-6">
          <div className="flex items-center gap-2.5 text-lg font-extrabold text-emerald-800">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <span>Added {result.added} invoice line{result.added === 1 ? "" : "s"}</span>
          </div>

          {result.errors && result.errors.length > 0 && (
            <div className="rounded-2xl border border-[#E8B25A] bg-amber-50 p-4">
              <div className="flex items-center gap-2 text-base font-bold text-amber-950">
                <AlertTriangle className="h-5 w-5 text-amber-700" />
                <span>Rejected rows ({result.errors.length})</span>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm font-medium text-amber-950">
                {result.errors.map((errMsg, idx) => (
                  <li key={idx}>{errMsg}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
