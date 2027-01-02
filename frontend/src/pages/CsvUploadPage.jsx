import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Upload } from "lucide-react";
import { uploadInvoicesCsv } from "../api";
import ErrorBanner from "../components/ErrorBanner";
import { FadeUp, ScrollItem } from "../components/MotionPrimitives";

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
    <div className="space-y-6">
      <div className="border-b border-[#E2E8F0] pb-5 text-center">
        <span className="inline-block rounded-full bg-[#FEE2E2] px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-[#B91C1C]">
          Distributor Portal
        </span>
        <h1 className="mt-1.5 text-2xl font-bold text-[#0F172A] sm:text-3xl">Upload Invoice CSV</h1>
        <p className="mt-1.5 text-base text-[#475569]">
          Required columns: <code className="font-mono text-sm font-bold text-[#B91C1C]">shop_phone,date,product,qty,unit</code>
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <ScrollItem>
        <form onSubmit={handleUpload} className="stockpal-surface space-y-4 rounded-3xl p-6">
        <div className="rounded-2xl border-2 border-dashed border-[#FECACA] bg-[#F8FAFC] p-6 text-center">
          <Upload className="mx-auto h-9 w-9 text-[#DC2626]" />
          <label
            htmlFor="invoice-csv-input"
            className="mt-3 block cursor-pointer text-base font-bold text-[#B91C1C]"
          >
            {file ? `Selected: ${file.name}` : "Choose a .csv invoice file"}
          </label>
          <input
            id="invoice-csv-input"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="mt-3 block w-full text-sm text-[#475569] file:mr-3 file:min-h-[44px] file:rounded-full file:border-0 file:bg-[#B91C1C] file:px-4 file:text-sm file:font-bold file:text-white"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={!file || uploading}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[#B91C1C] px-6 text-base font-semibold text-white shadow-sm hover:bg-[#881313] disabled:opacity-50"
          >
            <Upload className="h-5 w-5" />
            <span>{uploading ? "Uploading..." : "Upload CSV"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-5 text-base font-bold text-[#0F172A] hover:bg-[#E2E8F0]"
          >
            <Download className="h-5 w-5" />
            <span>Sample CSV</span>
          </button>
        </div>
        </form>
      </ScrollItem>

      {result && (
        <FadeUp>
          <div className="stockpal-surface space-y-3 rounded-3xl p-5">
          <div className="flex items-center gap-2 text-lg font-extrabold text-[#B91C1C]">
            <CheckCircle2 className="h-6 w-6 text-[#DC2626]" />
            <span>Added {result.added} invoice line(s)</span>
          </div>

          {result.errors && result.errors.length > 0 && (
            <div className="rounded-2xl border border-[#F5DF9D] bg-[#FEF8E6] p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#946305]">
                <AlertTriangle className="h-4 w-4 text-[#F4B83A]" />
                <span>Skipped {result.errors.length} row(s):</span>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#946305]">
                {result.errors.map((errMsg, idx) => (
                  <li key={idx}>{errMsg}</li>
                ))}
              </ul>
            </div>
          )}
          </div>
        </FadeUp>
      )}
    </div>
  );
}
