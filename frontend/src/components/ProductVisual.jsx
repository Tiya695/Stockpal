import {
  Droplets,
  Flame,
  Leaf,
  Milk,
  Package,
  ShoppingBag,
  Sprout,
  Wheat,
} from "lucide-react";

const CATEGORY_THEMES = {
  grain: {
    bg: "bg-[#FEF6E7]",
    tile: "from-[#FFF8EA] to-[#FCEFD2]",
    ring: "ring-[#F7E0AC]",
    color: "text-[#B57614]",
    Icon: Wheat,
  },
  pulse: {
    bg: "bg-[#FDF0EC]",
    tile: "from-[#FFF3EE] to-[#FADFD5]",
    ring: "ring-[#F5CAB9]",
    color: "text-[#B84C27]",
    Icon: Sprout,
  },
  green: {
    bg: "bg-[#EAF8EE]",
    tile: "from-[#F0FBF3] to-[#D7F3DF]",
    ring: "ring-[#BCE8C8]",
    color: "text-[#16794B]",
    Icon: Leaf,
  },
  staple: {
    bg: "bg-[#EFF5FF]",
    tile: "from-[#F4F8FF] to-[#DFEBFF]",
    ring: "ring-[#C7DAFD]",
    color: "text-[#255EB8]",
    Icon: ShoppingBag,
  },
  dairy: {
    bg: "bg-[#EDF8FD]",
    tile: "from-[#F2FAFE] to-[#D8F0FA]",
    ring: "ring-[#BDE2F5]",
    color: "text-[#16729B]",
    Icon: Milk,
  },
  spice: {
    bg: "bg-[#FEF0F3]",
    tile: "from-[#FFF4F6] to-[#FADCE3]",
    ring: "ring-[#F5C0CD]",
    color: "text-[#BA3153]",
    Icon: Flame,
  },
  oil: {
    bg: "bg-[#FEF9E6]",
    tile: "from-[#FFFBEB] to-[#FBF0C4]",
    ring: "ring-[#F5DF90]",
    color: "text-[#A37B0B]",
    Icon: Droplets,
  },
  regional_produce: {
    bg: "bg-[#F3F0FF]",
    tile: "from-[#F7F5FF] to-[#E6E0FC]",
    ring: "ring-[#D2C7FA]",
    color: "text-[#5E3AB8]",
    Icon: Sprout,
  },
  other: {
    bg: "bg-[#F5F6F5]",
    tile: "from-[#F8F9F8] to-[#ECEEEC]",
    ring: "ring-[#DFE2DF]",
    color: "text-[#47544B]",
    Icon: Package,
  },
};

export function inferProductCategory(name = "", category = "") {
  if (category && CATEGORY_THEMES[category]) return category;
  const n = name.toLowerCase();
  if (/(rice|wheat|flour|atta|maida|suji|poha|dalia|bajra|jowar|ragi|oats|makhana|quinoa)/.test(n)) {
    return "grain";
  }
  if (/(dal|rajma|chana|moong|masoor|toor|urad|besan|soya)/.test(n)) {
    return "pulse";
  }
  if (/(spinach|palak|coriander|methi|mint|pudina|cabbage|gobhi|okra|bhindi|peas|matar|potato|aloo|onion|pyaz|tomato|chilli|mirch|greens|saag|leaf|leaves)/.test(n)) {
    return "green";
  }
  if (/(milk|doodh|ghee|paneer|curd|butter)/.test(n)) {
    return "dairy";
  }
  if (/(oil|tel)/.test(n)) {
    return "oil";
  }
  if (/(turmeric|haldi|cumin|jeera|spice|masala)/.test(n)) {
    return "spice";
  }
  if (/(sugar|jaggery|salt|tea|biscuit|soap)/.test(n)) {
    return "staple";
  }
  return "other";
}

export function getCategoryTheme(category = "other") {
  return CATEGORY_THEMES[category] || CATEGORY_THEMES.other;
}

export default function ProductVisual({ name = "", category = "", size = "md" }) {
  const key = inferProductCategory(name, category);
  const theme = CATEGORY_THEMES[key] || CATEGORY_THEMES.other;
  const Icon = theme.Icon;

  const sizeCls =
    size === "sm"
      ? "h-11 w-11 rounded-xl"
      : size === "lg"
      ? "h-20 w-20 rounded-2xl"
      : "h-16 w-16 rounded-2xl";
  const iconCls = size === "sm" ? "h-5 w-5" : size === "lg" ? "h-9 w-9" : "h-7 w-7";

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center ring-1 ${theme.bg} ${theme.ring} ${theme.color} ${sizeCls}`}
      aria-hidden="true"
    >
      <Icon className={iconCls} strokeWidth={1.85} />
    </div>
  );
}
