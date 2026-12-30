import { useEffect, useState } from "react";
import { AlertTriangle, Play, RotateCcw, Sliders } from "lucide-react";
import { getStockHealth, runWhatIfSimulation } from "../api";
import ErrorBanner from "../components/ErrorBanner";
import StatusBadge from "../components/StatusBadge";

export default function SimulationPage() {
  const [trackedProducts, setTrackedProducts] = useState([]);
  const [demandPct, setDemandPct] = useState(20);
  const [delayDays, setDelayDays] = useState(3);
  const [budget, setBudget] = useState(4000);
  const [spikeProductId, setSpikeProductId] = useState("");
  const [spikePct, setSpikePct] = useState(50);
  const [unavailableId, setUnavailableId] = useState("");

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function executeSimulation(overrides = null) {
    setLoading(true);
    setError("");
    try {
      const pOverrides = {};
      const activeSpikeId = overrides ? overrides.spikeProductId : spikeProductId;
      const activeSpikePct = overrides ? overrides.spikePct : spikePct;
      const activeUnavail = overrides ? overrides.unavailableId : unavailableId;

      if (activeSpikeId) {
        pOverrides[Number(activeSpikeId)] = Number(activeSpikePct);
      }

      const payload = {
        demand_change_pct: Number(overrides ? overrides.demandPct : demandPct),
        delivery_delay_days: Number(overrides ? overrides.delayDays : delayDays),
        budget: Math.max(100, Number(overrides ? overrides.budget : budget) || 4000),
        product_demand_overrides: pOverrides,
        unavailable_product_ids: activeUnavail ? [Number(activeUnavail)] : [],
      };
      const res = await runWhatIfSimulation(payload);
      setResult(res);
    } catch (err) {
      setError(err?.message || "Simulation failed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    getStockHealth()
      .then((h) => setTrackedProducts(h?.items || []))
      .catch(() => {});
    executeSimulation();
  }, []);

  function handleReset() {
    setDemandPct(0);
    setDelayDays(0);
    setBudget(5000);
    setSpikeProductId("");
    setSpikePct(50);
    setUnavailableId("");
    executeSimulation({
      demandPct: 0,
      delayDays: 0,
      budget: 5000,
      spikeProductId: "",
      spikePct: 50,
      unavailableId: "",
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4C1526]/10 px-3 py-0.5 text-xs font-bold text-[#4C1526]">
            <Sliders className="h-3.5 w-3.5" />
            Non-Mutating What-If Sandbox
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#4C1526]">What-If Simulation</h1>
          <p className="text-sm text-[#6B4A54]">
            Test demand shocks, supplier delays, budget cuts, or product shortages side by side
            without changing real data.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#4C1526]/20 bg-white px-4 text-sm font-bold text-[#4C1526]"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reset Baseline</span>
        </button>
      </div>

      {/* Controls */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          executeSimulation();
        }}
        className="stockpal-shadow grid gap-4 rounded-[22px] border border-[#4C1526]/12 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        <div>
          <label htmlFor="sim-demand" className="block text-sm font-extrabold text-[#4C1526]">
            Overall Demand Change ({demandPct > 0 ? `+${demandPct}%` : `${demandPct}%`})
          </label>
          <input
            id="sim-demand"
            type="range"
            min="-50"
            max="100"
            step="5"
            value={demandPct}
            onChange={(e) => setDemandPct(Number(e.target.value))}
            className="mt-2 w-full accent-[#4C1526]"
          />
          <div className="mt-1 flex justify-between text-xs text-[#6B4A54]">
            <span>-50%</span>
            <span>0%</span>
            <span>+20%</span>
            <span>+100%</span>
          </div>
        </div>

        <div>
          <label htmlFor="sim-delay" className="block text-sm font-extrabold text-[#4C1526]">
            Distributor Delivery Delay ({delayDays} days)
          </label>
          <input
            id="sim-delay"
            type="range"
            min="0"
            max="10"
            step="1"
            value={delayDays}
            onChange={(e) => setDelayDays(Number(e.target.value))}
            className="mt-2 w-full accent-[#4C1526]"
          />
          <div className="mt-1 flex justify-between text-xs text-[#6B4A54]">
            <span>0d (On time)</span>
            <span>3d delay</span>
            <span>10d</span>
          </div>
        </div>

        <div>
          <label htmlFor="sim-budget" className="block text-sm font-extrabold text-[#4C1526]">
            Simulated Purchasing Budget (₹)
          </label>
          <input
            id="sim-budget"
            type="number"
            min="100"
            step="100"
            value={budget}
            onChange={(e) => setBudget(Number(e.target.value))}
            className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-base font-extrabold"
          />
        </div>

        <div>
          <label htmlFor="sim-spike-prod" className="block text-sm font-extrabold text-[#4C1526]">
            Product Sudden Demand Spike
          </label>
          <div className="mt-1.5 flex gap-2">
            <select
              id="sim-spike-prod"
              value={spikeProductId}
              onChange={(e) => setSpikeProductId(e.target.value)}
              className="min-h-[46px] flex-1 rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm font-bold"
            >
              <option value="">None</option>
              {trackedProducts.map((p) => (
                <option key={p.product_id} value={p.product_id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              aria-label="Product spike percent"
              value={spikePct}
              onChange={(e) => setSpikePct(Number(e.target.value))}
              className="min-h-[46px] w-20 rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-2 text-center text-sm font-bold"
            />
          </div>
        </div>

        <div>
          <label htmlFor="sim-unavail" className="block text-sm font-extrabold text-[#4C1526]">
            Unavailable Product
          </label>
          <select
            id="sim-unavail"
            value={unavailableId}
            onChange={(e) => setUnavailableId(e.target.value)}
            className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm font-bold"
          >
            <option value="">All products available</option>
            {trackedProducts.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                {p.name} unavailable
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="stockpal-liquid-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 text-base font-extrabold"
          >
            <span className="button-fill" aria-hidden="true" />
            <Play className="h-4 w-4" />
            <span>{loading ? "Simulating..." : "Run Simulation"}</span>
          </button>
        </div>
      </form>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {result && (
        <>
          <div className="flex items-center gap-2 rounded-2xl border border-[#E8B25A] bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700" />
            <span>{result.disclaimer}</span>
          </div>

          {/* Side-by-side Scenario Comparison */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-5">
              <span className="rounded-full bg-[#FBF7EF] px-3 py-0.5 text-xs font-extrabold uppercase text-[#6B4A54]">
                Original Scenario (Real Baseline)
              </span>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-[#FBF7EF] p-3">
                  <span className="text-xs font-bold text-[#6B4A54]">Critical / Low</span>
                  <p className="text-lg font-extrabold text-[#4C1526]">
                    {result.baseline.critical_count} critical • {result.baseline.low_stock_count} low
                  </p>
                </div>
                <div className="rounded-xl bg-[#FBF7EF] p-3">
                  <span className="text-xs font-bold text-[#6B4A54]">Budget Required</span>
                  <p className="text-lg font-extrabold text-[#4C1526]">
                    ₹{result.baseline.total_recommended_cost.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FBF7EF] p-3">
                  <span className="text-xs font-bold text-[#6B4A54]">Affordable Plan Cost</span>
                  <p className="text-lg font-extrabold text-emerald-800">
                    ₹{result.baseline.affordable_cost.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FBF7EF] p-3">
                  <span className="text-xs font-bold text-[#6B4A54]">Selected / Excluded</span>
                  <p className="text-lg font-extrabold text-[#1C0D12]">
                    {result.baseline.selected_count} / {result.baseline.excluded_count}
                  </p>
                </div>
              </div>
            </div>

            <div className="stockpal-shadow rounded-[22px] border-2 border-[#E8B25A] bg-white p-5">
              <span className="rounded-full bg-[#4C1526] px-3 py-0.5 text-xs font-extrabold uppercase text-[#E8B25A]">
                Simulated Scenario
              </span>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-amber-50 p-3">
                  <span className="text-xs font-bold text-amber-900">Critical / Low</span>
                  <p className="text-lg font-extrabold text-rose-800">
                    {result.simulated.critical_count} critical • {result.simulated.low_stock_count} low
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <span className="text-xs font-bold text-amber-900">Budget Required</span>
                  <p className="text-lg font-extrabold text-[#4C1526]">
                    ₹{result.simulated.total_recommended_cost.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <span className="text-xs font-bold text-amber-900">Affordable Plan Cost</span>
                  <p className="text-lg font-extrabold text-emerald-800">
                    ₹{result.simulated.affordable_cost.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <span className="text-xs font-bold text-amber-900">Selected / Excluded</span>
                  <p className="text-lg font-extrabold text-[#1C0D12]">
                    {result.simulated.selected_count} / {result.simulated.excluded_count}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Product Comparison Table */}
          <div className="stockpal-shadow overflow-x-auto rounded-[22px] border border-[#4C1526]/12 bg-white p-5">
            <h2 className="text-lg font-extrabold text-[#4C1526]">
              Product-Level Impact Comparison
            </h2>
            <table className="mt-3 w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#4C1526]/12 text-xs uppercase text-[#6B4A54]">
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">Stock (Orig &rarr; Sim)</th>
                  <th className="py-2 pr-3">Days Left (Orig &rarr; Sim)</th>
                  <th className="py-2 pr-3">Risk Change</th>
                  <th className="py-2 pr-3">Reorder Qty (Orig &rarr; Sim)</th>
                  <th className="py-2">Availability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4C1526]/8">
                {result.items.map((row) => (
                  <tr key={row.product_id}>
                    <td className="py-2.5 pr-3 font-extrabold text-[#1C0D12]">{row.name}</td>
                    <td className="py-2.5 pr-3">
                      {row.baseline_stock} &rarr; <strong>{row.simulated_stock}</strong> {row.unit}
                    </td>
                    <td className="py-2.5 pr-3">
                      {row.baseline_days_left ?? "—"}d &rarr;{" "}
                      <strong>{row.simulated_days_left ?? "—"}d</strong>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={row.baseline_risk} />
                        <span>&rarr;</span>
                        <StatusBadge status={row.simulated_risk} />
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-[#4C1526]">
                      {row.baseline_recommended_qty} &rarr; {row.simulated_recommended_qty} {row.unit}
                    </td>
                    <td className="py-2.5">
                      {row.available_from_distributor ? (
                        <span className="text-xs font-bold text-emerald-700">Available</span>
                      ) : (
                        <span className="text-xs font-extrabold text-rose-700">Unavailable</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
