import {
  MOCK_INITIAL_ORDERS,
  MOCK_PRODUCTS,
  MOCK_SUGGESTIONS,
  mockParseVoiceText,
} from "./mock/mockData";

const RAW_BASE_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").trim();
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");
export const USE_MOCK = String(import.meta.env.VITE_USE_MOCK || "false").toLowerCase() === "true";

const TOKEN_KEY = "stockpal_token";
const ROLE_KEY = "stockpal_role";
const MOCK_ORDERS_KEY = "stockpal_mock_orders";
const MOCK_USER_KEY = "stockpal_mock_user";
const TIMEOUT_MS = 25000;

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function getStoredRole() {
  return localStorage.getItem(ROLE_KEY) || "";
}

export function setAuthSession(token, role) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);

  if (role) localStorage.setItem(ROLE_KEY, role);
  else localStorage.removeItem(ROLE_KEY);
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
}

function getMockOrders() {
  try {
    const raw = localStorage.getItem(MOCK_ORDERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [...MOCK_INITIAL_ORDERS];
}

function saveMockOrders(orders) {
  localStorage.setItem(MOCK_ORDERS_KEY, JSON.stringify(orders));
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const token = getStoredToken();

  const headers = { ...(options.headers || {}) };
  if (token && !options.skipAuth) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || "GET",
      headers,
      body: options.json !== undefined ? JSON.stringify(options.json) : options.body,
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error || data?.detail || `Request failed (${res.status})`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Server took too long to respond (25 s timeout). Please try again.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function healthCheck() {
  if (USE_MOCK) return { status: "ok" };
  return request("/health", { skipAuth: true });
}

export async function signup({ name, shop_name, phone, password }) {
  if (USE_MOCK) {
    const user = { name, shop_name, phone, role: "shop" };
    localStorage.setItem(MOCK_USER_KEY, JSON.stringify(user));
    const token = "mock-token-shop-new";
    setAuthSession(token, "shop");
    return { token, role: "shop" };
  }
  const res = await request("/auth/signup", {
    method: "POST",
    skipAuth: true,
    json: { name, shop_name, phone, password },
  });
  setAuthSession(res.token, res.role);
  return res;
}

export async function login({ phone, password }) {
  if (USE_MOCK) {
    const clean = phone.replace(/\D/g, "").slice(-10);
    if (clean === "9876543211") {
      const user = { name: "Sharma Wholesale", shop_name: "Sharma Wholesale", role: "distributor" };
      localStorage.setItem(MOCK_USER_KEY, JSON.stringify(user));
      setAuthSession("mock-token-dist", "distributor");
      return { token: "mock-token-dist", role: "distributor" };
    }
    if (clean === "9876543212") {
      const user = { name: "Suresh Gupta", shop_name: "Naya Kirana Corner", role: "shop", isNew: true };
      localStorage.setItem(MOCK_USER_KEY, JSON.stringify(user));
      setAuthSession("mock-token-newshop", "shop");
      return { token: "mock-token-newshop", role: "shop" };
    }
    if (clean === "9876543210" || password.length >= 8) {
      const user = { name: "Ramesh Tiwari", shop_name: "Tiwari Kirana Store", role: "shop" };
      localStorage.setItem(MOCK_USER_KEY, JSON.stringify(user));
      setAuthSession("mock-token-shop", "shop");
      return { token: "mock-token-shop", role: "shop" };
    }
    throw new Error("Invalid phone or password");
  }
  const res = await request("/auth/login", {
    method: "POST",
    skipAuth: true,
    json: { phone, password },
  });
  setAuthSession(res.token, res.role);
  return res;
}

export async function logout() {
  try {
    if (!USE_MOCK && getStoredToken()) {
      await request("/auth/logout", { method: "POST" });
    }
  } finally {
    clearAuthSession();
  }
  return { ok: true };
}

export async function forgotPassword({ phone }) {
  if (USE_MOCK) {
    const clean = phone.replace(/\D/g, "").slice(-10);
    if (clean === "9876543210" || clean === "9876543211" || clean === "9876543212") {
      throw new Error("Password reset is disabled for demo accounts");
    }
    return { ok: true, demo_code: "482910" };
  }
  return request("/auth/forgot", {
    method: "POST",
    skipAuth: true,
    json: { phone },
  });
}

export async function resetPassword({ phone, code, new_password }) {
  if (USE_MOCK) {
    if (code !== "482910") throw new Error("Invalid or expired reset code");
    return { ok: true };
  }
  return request("/auth/reset", {
    method: "POST",
    skipAuth: true,
    json: { phone, code, new_password },
  });
}

export async function getMe() {
  if (USE_MOCK) {
    try {
      const saved = JSON.parse(localStorage.getItem(MOCK_USER_KEY) || "null");
      if (saved) return saved;
    } catch {
      // ignore
    }
    return { name: "Ramesh Tiwari", role: getStoredRole() || "shop", shop_name: "Tiwari Kirana Store" };
  }
  return request("/me");
}

export async function getProducts() {
  if (USE_MOCK) return MOCK_PRODUCTS;
  return request("/products");
}

export async function getSuggestions() {
  if (USE_MOCK) {
    const token = getStoredToken();
    if (token === "mock-token-newshop" || token === "mock-token-shop-new") return [];
    return MOCK_SUGGESTIONS;
  }
  return request("/suggestions");
}

export async function sendVoice({ file, text }) {
  if (USE_MOCK) {
    const transcript = text || "10 kilo rice bhejo";
    return {
      transcript,
      mode: "basic",
      items: mockParseVoiceText(transcript),
    };
  }
  if (file) {
    const form = new FormData();
    form.append("file", file);
    return request("/voice", { method: "POST", body: form });
  }
  return request("/voice", { method: "POST", json: { text } });
}

export async function createOrder({ request_id, items }) {
  if (USE_MOCK) {
    const orders = getMockOrders();
    const existing = orders.find((o) => o.request_id === request_id);
    if (existing) return { order_id: existing.id };
    const nextId = (orders[0]?.id || 100) + 1;
    const user = await getMe();
    const enriched = items.map((i) => {
      const p = MOCK_PRODUCTS.find((x) => x.id === i.product_id) || { name: `Item #${i.product_id}`, unit: "unit" };
      return { product_id: i.product_id, name: p.name, qty: i.qty, unit: p.unit };
    });
    orders.unshift({
      id: nextId,
      request_id,
      shop_name: user.shop_name || "Tiwari Kirana Store",
      shop_phone: "9876543210",
      status: "pending",
      note: null,
      created_at: new Date().toISOString(),
      items: enriched,
    });
    saveMockOrders(orders);
    return { order_id: nextId };
  }
  return request("/orders", {
    method: "POST",
    json: { request_id, items },
  });
}

export async function getOrders() {
  if (USE_MOCK) return getMockOrders();
  return request("/orders");
}

export async function patchOrder(orderId, { status, note }) {
  if (USE_MOCK) {
    const orders = getMockOrders();
    const updated = orders.map((o) =>
      o.id === orderId ? { ...o, status, note: note ?? o.note } : o
    );
    saveMockOrders(updated);
    return { id: orderId, status, note: note ?? null };
  }
  return request(`/orders/${orderId}`, {
    method: "PATCH",
    json: { status, note },
  });
}

export async function uploadInvoicesCsv(file) {
  if (USE_MOCK) {
    const text = await file.text();
    const lines = text.trim().split(/\r?\n/).slice(1).filter(Boolean);
    return { added: lines.length, errors: [] };
  }
  const form = new FormData();
  form.append("file", file);
  return request("/invoices", { method: "POST", body: form });
}

export async function getStockHealth() {
  return request("/analytics/stock-health");
}

export async function getProductForecast(productId) {
  return request(`/forecast/${productId}`);
}

export async function optimiseSmartCash({
  budget,
  scenario = "balanced",
  include_all_scenarios = true,
}) {
  return request("/smartcash/optimise", {
    method: "POST",
    json: { budget, scenario, include_all_scenarios },
  });
}

export async function getAnomalies() {
  return request("/analytics/anomalies");
}

export async function getCollectiveDemand() {
  return request("/distributor/collective-demand");
}

export async function explainInsights({ product_id = null, language = "en" } = {}) {
  return request("/insights/explain", {
    method: "POST",
    json: { product_id, language },
  });
}

export async function runWhatIfSimulation(payload) {
  return request("/simulation/what-if", {
    method: "POST",
    json: payload,
  });
}
