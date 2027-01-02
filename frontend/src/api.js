const RAW_BASE_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").trim();
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

const TOKEN_KEY = "stockpal_token";
const ROLE_KEY = "stockpal_role";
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

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const token = getStoredToken();

  const headers = { ...(options.headers || {}) };
  const activeLang = localStorage.getItem("stockpal_lang") === "hi" ? "hi" : "en";
  headers["Accept-Language"] = activeLang;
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
      if (res.status === 401 && !options.skipAuth) {
        clearAuthSession();
        window.dispatchEvent(new CustomEvent("stockpal:unauthorized"));
      }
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
  return request("/health", { skipAuth: true });
}

export async function signup({ name, shop_name, phone, password }) {
  const res = await request("/auth/signup", {
    method: "POST",
    skipAuth: true,
    json: { name, shop_name, phone, password },
  });
  setAuthSession(res.token, res.role);
  return res;
}

export async function login({ phone, password }) {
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
    if (getStoredToken()) {
      await request("/auth/logout", { method: "POST" });
    }
  } finally {
    clearAuthSession();
  }
  return { ok: true };
}

export async function forgotPassword({ phone }) {
  return request("/auth/forgot", {
    method: "POST",
    skipAuth: true,
    json: { phone },
  });
}

export async function resetPassword({ phone, code, new_password }) {
  return request("/auth/reset", {
    method: "POST",
    skipAuth: true,
    json: { phone, code, new_password },
  });
}

export async function getMe() {
  return request("/me");
}

export async function getProducts() {
  return request("/products");
}

export async function discoverProduct(query) {
  return request("/products/discover", {
    method: "POST",
    json: { query },
  });
}

export async function createProduct(payload) {
  return request("/products", {
    method: "POST",
    json: payload,
  });
}

export async function addProductAlias(productId, alias) {
  return request(`/products/${productId}/aliases`, {
    method: "POST",
    json: { alias },
  });
}

export async function getInventory() {
  return request("/inventory");
}

export async function upsertInventoryItem(productId, payload) {
  return request(`/inventory/${productId}`, {
    method: "PUT",
    json: { product_id: productId, ...payload },
  });
}

export async function recordInventoryTransaction(payload) {
  return request("/inventory/transactions", {
    method: "POST",
    json: payload,
  });
}

export async function getSuggestions() {
  return request("/suggestions");
}

export async function sendVoice({ file, text }) {
  if (file) {
    const form = new FormData();
    form.append("file", file);
    return request("/voice", { method: "POST", body: form });
  }
  return request("/voice", { method: "POST", json: { text } });
}

export async function getVoiceStatus() {
  return request("/voice/status");
}

export async function createOrder({ request_id, items }) {
  return request("/orders", {
    method: "POST",
    json: { request_id, items },
  });
}

export async function getOrders() {
  return request("/orders");
}

export async function patchOrder(orderId, { status, note }) {
  return request(`/orders/${orderId}`, {
    method: "PATCH",
    json: { status, note },
  });
}

export async function uploadInvoicesCsv(file) {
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
