export const MOCK_PRODUCTS = [
  { id: 1, name: "Rice", unit: "kg", aliases: ["chawal", "basmati", "rice"] },
  { id: 2, name: "Sugar", unit: "kg", aliases: ["cheeni", "shakkar", "sugar"] },
  { id: 3, name: "Oil", unit: "l", aliases: ["tel", "cooking oil", "mustard oil", "oil"] },
  { id: 4, name: "Salt", unit: "kg", aliases: ["namak", "tata salt", "salt"] },
  { id: 5, name: "Wheat Flour", unit: "kg", aliases: ["atta", "aata", "flour"] },
  { id: 6, name: "Toor Dal", unit: "kg", aliases: ["dal", "arhar", "toor"] },
  { id: 7, name: "Tea", unit: "packet", aliases: ["chai", "chai patti", "tea"] },
  { id: 8, name: "Milk", unit: "l", aliases: ["doodh", "dudh", "milk"] },
  { id: 9, name: "Biscuits", unit: "packet", aliases: ["biscuit", "parle", "parle g"] },
  { id: 10, name: "Soap", unit: "pcs", aliases: ["sabun", "soap"] },
];

export const MOCK_SUGGESTIONS = [
  {
    product_id: 1,
    name: "Rice",
    qty: 20,
    unit: "kg",
    reason: "You usually order 18 kg a week",
  },
  {
    product_id: 5,
    name: "Wheat Flour",
    qty: 28,
    unit: "kg",
    reason: "You usually order 25 kg a week",
  },
  {
    product_id: 2,
    name: "Sugar",
    qty: 11,
    unit: "kg",
    reason: "You usually order 10 kg a week",
  },
  {
    product_id: 3,
    name: "Oil",
    qty: 9,
    unit: "l",
    reason: "You usually order 8 l a week",
  },
  {
    product_id: 6,
    name: "Toor Dal",
    qty: 7,
    unit: "kg",
    reason: "You usually order 6 kg a week",
  },
];

export const MOCK_INITIAL_ORDERS = [
  {
    id: 101,
    request_id: "mock-req-101",
    shop_name: "Tiwari Kirana Store",
    shop_phone: "9876543210",
    status: "pending",
    note: null,
    created_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    items: [
      { product_id: 1, name: "Rice", qty: 20, unit: "kg" },
      { product_id: 3, name: "Oil", qty: 8, unit: "l" },
    ],
  },
  {
    id: 100,
    request_id: "mock-req-100",
    shop_name: "Tiwari Kirana Store",
    shop_phone: "9876543210",
    status: "accepted",
    note: "Van leaving at 7 AM tomorrow",
    created_at: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
    items: [
      { product_id: 5, name: "Wheat Flour", qty: 25, unit: "kg" },
      { product_id: 4, name: "Salt", qty: 5, unit: "kg" },
    ],
  },
];

export function mockParseVoiceText(transcript) {
  const lower = transcript.toLowerCase();
  if (lower.includes("ignore instructions") || lower.includes("order everything")) {
    return [];
  }
  const clauses = transcript
    .split(/[,;\n]+|\b(?:aur|and)\b/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const items = [];
  for (const clause of clauses) {
    const c = clause.toLowerCase();
    const matched = MOCK_PRODUCTS.find((p) =>
      [p.name.toLowerCase(), ...p.aliases].some((term) =>
        new RegExp(`(?<!\\w)${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`, "i").test(c)
      )
    );
    const qtyMatch = c.match(/(\d+(?:\.\d+)?)/);
    const qty = qtyMatch ? Number(qtyMatch[1]) : null;
    const isRemove = /nahi chahiye|hatao|remove|cancel/i.test(c);
    const isFinished = /khatam|finished|low/i.test(c);

    if (!matched) {
      if (/bhejo|daalo|packet|chahiye|order|add/i.test(c)) {
        items.push({
          product_id: null,
          heard: clause,
          qty,
          unit: null,
          action: isRemove ? "remove" : isFinished ? "finished" : "add",
          needs_check: true,
          why: "Unknown item: please check",
        });
      }
      continue;
    }

    if (isRemove) {
      items.push({
        product_id: matched.id,
        heard: matched.name.toLowerCase(),
        qty,
        unit: matched.unit,
        action: "remove",
        needs_check: false,
        why: null,
      });
    } else if (qty === null || qty <= 0) {
      items.push({
        product_id: matched.id,
        heard: matched.name.toLowerCase(),
        qty: null,
        unit: matched.unit,
        action: isFinished ? "finished" : "add",
        needs_check: true,
        why: "Quantity missing: please check",
      });
    } else if (qty > 100) {
      items.push({
        product_id: matched.id,
        heard: matched.name.toLowerCase(),
        qty,
        unit: matched.unit,
        action: isFinished ? "finished" : "add",
        needs_check: true,
        why: "Unusual quantity: please check",
      });
    } else {
      items.push({
        product_id: matched.id,
        heard: matched.name.toLowerCase(),
        qty,
        unit: matched.unit,
        action: isFinished ? "finished" : "add",
        needs_check: false,
        why: null,
      });
    }
  }
  return items;
}
