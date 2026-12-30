import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Upload } from "lucide-react";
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
        <h1 className="text-2xl font-extrabold text-[#1F2922] sm:text-3xl">Upload Invoice CSV</h1>
        <p className="mt-0.5 text-base text-[#5A685D]">
          Required columns: <code className="font-mono text-sm font-bold">shop_phone,date,product,qty,unit</code>
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <form onSubmit={handleUpload} className="stockpal-surface space-y-4 rounded-2xl p-6">
        <div className="rounded-2xl border-2 border-dashed border-[#DCE3D5] bg-[#FBF7EC]/70 p-6 text-center">
          <Upload className="mx-auto h-9 w-9 text-[#1E4D2B]" />
          <label
            htmlFor="invoice-csv-input"
            className="mt-3 block cursor-pointer text-base font-bold text-[#1E4D2B]"
          >
            {file ? `Selected: ${file.name}` : "Choose a .csv invoice file"}
          </label>
          <input
            id="invoice-csv-input"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="mt-3 block w-full text-sm text-[#5A685D] file:mr-3 file:min-h-[44px] file:rounded-xl file:border-0 file:bg-[#1E4D2B] file:px-4 file:text-sm file:font-bold file:text-white"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={!file || uploading}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[#1E4D2B] px-6 text-base font-bold text-white hover:bg-[#163B20] disabled:opacity-50"
          >
            <Upload className="h-5 w-5" />
            <span>{uploading ? "Uploading..." : "Upload CSV"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[#DCE3D5] bg-[#F5EFE0] px-5 text-base font-bold text-[#1F2922]"
          >
            <Download className="h-5 w-5" />
            <span>Sample CSV</span>
          </button>
        </div>
      </form>

      {result && (
        <div className="stockpal-surface space-y-3 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-lg font-extrabold text-[#1E4D2B]">
            <CheckCircle2 className="h-6 w-6" />
            <span>Added {result.added} invoice line(s)</span>
          </div>

          {result.errors && result.errors.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Skipped {result.errors.length} row(s):</span>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-900">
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
