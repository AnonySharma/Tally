import React, { createContext, useContext } from 'react';
import type { Txn } from '../modules/tally-capture/src';
import {
  Armchair, ArrowLeftRight, Banknote, BedDouble, Beer, Bike, Briefcase, Building2, Car, CarTaxiFront, ChefHat, Cigarette, Coffee, Cookie,
  CreditCard, Droplets, Dumbbell, Ellipsis, FileText, Film, Flame, Fuel, Gamepad2, Gift, Glasses, GraduationCap, Globe, HeartHandshake,
  HeartPulse, House, Landmark, Laptop, Lock, Luggage, Music, Package, ParkingSquare, PartyPopper, PawPrint, Percent, PiggyBank, Pill,
  Plane, Receipt, Shirt, ShoppingBag, ShoppingBasket, ShoppingCart, Smartphone, Sofa, SprayCan, Trophy, TrainFront, TrendingUp, Users,
  Utensils, WashingMachine, Wifi, Wine, Wrench, Zap, type LucideIcon,
} from 'lucide-react-native';

export type Cat = { id: string; label: string; icon: string; color: string };
export type Hint = { contains: string; tag: string };
/** `other` is the id of this section's catch-all category ("Other"). `null` means the user removed it; `undefined` means not migrated yet. */
export type Section = { id: string; name: string; tags: string[]; other?: string | null; /** Not spending: transfers, EMI, card bills. Left out of totals unless asked for. */ moves?: boolean };
export type Review = { on: boolean; hour: number; minute: number; takeover: boolean; doneDay: string };
export type Config = { tags: Cat[]; sections: Section[]; groups: string[]; hints: Hint[]; review: Review; theme: 'dark' | 'light' | 'auto'; introSeen: boolean; /** Monthly limit per category id, in rupees. */ budgets: Record<string, number>; /** Ask for fingerprint / PIN when opening the app. */ lock: boolean; /** Fixed monthly payments (rent, EMI) added automatically. */ recurring: Recurring[]; /** Monthly limit per section id, in rupees: all its categories together. */ sectionBudgets: Record<string, number>; /** How many people a group bill is usually split between: by split-group name, and '' for the last one used. */ groupPeople: Record<string, number>; /** Account balances are hidden behind an eye icon each time the app opens (on unless switched off). */ hideBalances: boolean; /** Places (see `placeKey`) where no category is suggested: the tag queue always asks fresh. */ askEvery: string[]; /** Day of the month the salary arrives (1-31), 0 when not set: the home screen's safe-per-day counts down to it. */ payday: number; /** Ask GitHub for a newer release when the app opens. Off until the user turns it on: it is the app's only network use. */ updateCheck: boolean; /** The release version the user chose to skip, so it is not offered again. */ updateSkip: string };
export type Recurring = { id: string; name: string; amount: number; tag: string; account: string | null; /** Day of month, 1-28. */ day: number; /** 'YYYY-MM' it last posted. */ last: string };

/** Icon keys are what the NotebookLM prompt is allowed to return. */
export const ICONS: Record<string, LucideIcon> = {
  basket: ShoppingBasket, coffee: Coffee, car: Car, flame: Flame, home: House, users: Users, heart: HeartPulse, dots: Ellipsis,
  utensils: Utensils, fuel: Fuel, plane: Plane, film: Film, bag: ShoppingBag, gift: Gift, school: GraduationCap, phone: Smartphone,
  zap: Zap, pill: Pill, dumbbell: Dumbbell, paw: PawPrint, wifi: Wifi, briefcase: Briefcase, shirt: Shirt, music: Music,
  cookie: Cookie, cart: ShoppingCart, bike: Bike, package: Package, wine: Wine, beer: Beer, cigarette: Cigarette, droplets: Droplets,
  building: Building2, chef: ChefHat, laundry: WashingMachine, spray: SprayCan, wrench: Wrench, sofa: Sofa, train: TrainFront,
  bed: BedDouble, taxi: CarTaxiFront, parking: ParkingSquare, armchair: Armchair, laptop: Laptop, glasses: Glasses, trophy: Trophy,
  gamepad: Gamepad2, globe: Globe, handshake: HeartHandshake, swap: ArrowLeftRight, card: CreditCard, landmark: Landmark,
  receipt: Receipt, percent: Percent, trend: TrendingUp, vault: Lock, piggy: PiggyBank, file: FileText, cash: Banknote,
  luggage: Luggage, party: PartyPopper,
};
export const COLORS = ['#fbbf24', '#f59e0b', '#fb923c', '#f87171', '#fb7185', '#f472b6', '#e879f9', '#c084fc', '#a78bfa', '#818cf8', '#60a5fa', '#38bdf8', '#22d3ee', '#2dd4bf', '#34d399', '#a3e635', '#94a3b8', '#9ca3af'];

export const DEFAULT_TAGS: Cat[] = [
 {
  id: "Chai & Coffee",
  label: "Chai & Coffee",
  icon: "coffee",
  color: "#fbbf24"
 },
 {
  id: "Snacks & Bakery",
  label: "Snacks & Bakery",
  icon: "cookie",
  color: "#f59e0b"
 },
 {
  id: "Quick-Commerce Groceries",
  label: "Quick-Commerce Groceries",
  icon: "bike",
  color: "#a3e635"
 },
 {
  id: "Supermarket Groceries",
  label: "Supermarket Groceries",
  icon: "cart",
  color: "#34d399"
 },
 {
  id: "Food Delivery",
  label: "Food Delivery",
  icon: "package",
  color: "#fb923c"
 },
 {
  id: "Dining Out & Cafes",
  label: "Dining Out & Cafes",
  icon: "utensils",
  color: "#f97316"
 },
 {
  id: "Alcohol & Wine",
  label: "Alcohol & Wine",
  icon: "wine",
  color: "#c084fc"
 },
 {
  id: "Pubs & Nightlife",
  label: "Pubs & Nightlife",
  icon: "beer",
  color: "#a78bfa"
 },
 {
  id: "Cigarettes",
  label: "Cigarettes",
  icon: "cigarette",
  color: "#f87171"
 },
 {
  id: "Rent",
  label: "Rent",
  icon: "home",
  color: "#818cf8"
 },
 {
  id: "Electricity",
  label: "Electricity",
  icon: "zap",
  color: "#facc15"
 },
 {
  id: "Water & Gas",
  label: "Water & Gas",
  icon: "droplets",
  color: "#38bdf8"
 },
 {
  id: "Wi-Fi & Broadband",
  label: "Wi-Fi & Broadband",
  icon: "wifi",
  color: "#60a5fa"
 },
 {
  id: "Maintenance & Society",
  label: "Maintenance & Society",
  icon: "building",
  color: "#94a3b8"
 },
 {
  id: "Maid & Cook",
  label: "Maid & Cook",
  icon: "chef",
  color: "#f472b6"
 },
 {
  id: "Cleaning & Laundry",
  label: "Cleaning & Laundry",
  icon: "laundry",
  color: "#2dd4bf"
 },
 {
  id: "Household Supplies",
  label: "Household Supplies",
  icon: "spray",
  color: "#5eead4"
 },
 {
  id: "Home Services & Repairs",
  label: "Home Services & Repairs",
  icon: "wrench",
  color: "#fb923c"
 },
 {
  id: "Furniture & Home Decor",
  label: "Furniture & Home Decor",
  icon: "sofa",
  color: "#c08457"
 },
 {
  id: "Flights",
  label: "Flights",
  icon: "plane",
  color: "#38bdf8"
 },
 {
  id: "Trains",
  label: "Trains",
  icon: "train",
  color: "#22d3ee"
 },
 {
  id: "Hotels & Stays",
  label: "Hotels & Stays",
  icon: "bed",
  color: "#818cf8"
 },
 {
  id: "Cabs & Auto",
  label: "Cabs & Auto",
  icon: "taxi",
  color: "#fbbf24"
 },
 {
  id: "Fuel",
  label: "Fuel",
  icon: "fuel",
  color: "#f87171"
 },
 {
  id: "Vehicle & Car Service",
  label: "Vehicle & Car Service",
  icon: "car",
  color: "#94a3b8"
 },
 {
  id: "Parking & Tolls",
  label: "Parking & Tolls",
  icon: "parking",
  color: "#8b9bb4"
 },
 {
  id: "Airport Lounge",
  label: "Airport Lounge",
  icon: "armchair",
  color: "#c084fc"
 },
 {
  id: "Online Shopping",
  label: "Online Shopping",
  icon: "bag",
  color: "#f472b6"
 },
 {
  id: "Clothing & Apparel",
  label: "Clothing & Apparel",
  icon: "shirt",
  color: "#e879f9"
 },
 {
  id: "Electronics & Gadgets",
  label: "Electronics & Gadgets",
  icon: "laptop",
  color: "#60a5fa"
 },
 {
  id: "Pharmacy & Medical",
  label: "Pharmacy & Medical",
  icon: "pill",
  color: "#34d399"
 },
 {
  id: "Eyewear & Optical",
  label: "Eyewear & Optical",
  icon: "glasses",
  color: "#2dd4bf"
 },
 {
  id: "Sports & Badminton",
  label: "Sports & Badminton",
  icon: "trophy",
  color: "#a3e635"
 },
 {
  id: "Gym & Fitness",
  label: "Gym & Fitness",
  icon: "dumbbell",
  color: "#fb7185"
 },
 {
  id: "Movies & Theatre",
  label: "Movies & Theatre",
  icon: "film",
  color: "#f87171"
 },
 {
  id: "Games & Hobbies",
  label: "Games & Hobbies",
  icon: "gamepad",
  color: "#a78bfa"
 },
 {
  id: "Mobile Recharge",
  label: "Mobile Recharge",
  icon: "phone",
  color: "#38bdf8"
 },
 {
  id: "Apps & Domains",
  label: "Apps & Domains",
  icon: "globe",
  color: "#60a5fa"
 },
 {
  id: "Family Support",
  label: "Family Support",
  icon: "handshake",
  color: "#f472b6"
 },
 {
  id: "Gifts & Weddings",
  label: "Gifts & Weddings",
  icon: "gift",
  color: "#fb7185"
 },
 {
  id: "Pets",
  label: "Pets",
  icon: "paw",
  color: "#fbbf24"
 },
 {
  id: "Other",
  label: "Other",
  icon: "dots",
  color: "#9ca3af"
 },
 {
  id: "Self Account Transfers",
  label: "Self Account Transfers",
  icon: "swap",
  color: "#9ca3af"
 },
 {
  id: "Credit Card Bill Payment",
  label: "Credit Card Bill Payment",
  icon: "card",
  color: "#60a5fa"
 },
 {
  id: "Loan EMI",
  label: "Loan EMI",
  icon: "landmark",
  color: "#f87171"
 },
 {
  id: "Bank & Bounce Fees",
  label: "Bank & Bounce Fees",
  icon: "receipt",
  color: "#fb923c"
 },
 {
  id: "Card Interest & GST",
  label: "Card Interest & GST",
  icon: "percent",
  color: "#f87171"
 },
 {
  id: "Mutual Fund SIP",
  label: "Mutual Fund SIP",
  icon: "trend",
  color: "#34d399"
 },
 {
  id: "Fixed Deposit",
  label: "Fixed Deposit",
  icon: "vault",
  color: "#2dd4bf"
 },
 {
  id: "Savings Vault",
  label: "Savings Vault",
  icon: "piggy",
  color: "#a3e635"
 },
 {
  id: "Tax & Govt Fees",
  label: "Tax & Govt Fees",
  icon: "file",
  color: "#94a3b8"
 },
 {
  id: "ATM & Cash Withdrawal",
  label: "ATM & Cash Withdrawal",
  icon: "cash",
  color: "#34d399"
 },
 {
  id: "Company Wellbeing Claim",
  label: "Company Wellbeing Claim",
  icon: "heart",
  color: "#2dd4bf"
 },
 {
  id: "Work Travel & Expenses",
  label: "Work Travel & Expenses",
  icon: "briefcase",
  color: "#60a5fa"
 },
 {
  id: "Group Trips",
  label: "Group Trips",
  icon: "luggage",
  color: "#fbbf24"
 },
 {
  id: "House Parties & Events",
  label: "House Parties & Events",
  icon: "party",
  color: "#f472b6"
 },
 {
  id: "Paid for Friends",
  label: "Paid for Friends",
  icon: "users",
  color: "#a78bfa"
 }
];
export const DEFAULT_SECTIONS: Section[] = [
 {
  id: "s_food_drink",
  name: "Food & Drink",
  tags: [
   "Chai & Coffee",
   "Snacks & Bakery",
   "Quick-Commerce Groceries",
   "Supermarket Groceries",
   "Food Delivery",
   "Dining Out & Cafes",
   "Alcohol & Wine",
   "Pubs & Nightlife",
   "Cigarettes"
  ]
 },
 {
  id: "s_home_bills",
  name: "Home & Bills",
  tags: [
   "Rent",
   "Electricity",
   "Water & Gas",
   "Wi-Fi & Broadband",
   "Maintenance & Society",
   "Maid & Cook",
   "Cleaning & Laundry",
   "Household Supplies",
   "Home Services & Repairs",
   "Furniture & Home Decor"
  ]
 },
 {
  id: "s_travel",
  name: "Travel",
  tags: [
   "Flights",
   "Trains",
   "Hotels & Stays",
   "Cabs & Auto",
   "Fuel",
   "Vehicle & Car Service",
   "Parking & Tolls",
   "Airport Lounge"
  ]
 },
 {
  id: "s_shop_health",
  name: "Shop & Health",
  tags: [
   "Online Shopping",
   "Clothing & Apparel",
   "Electronics & Gadgets",
   "Pharmacy & Medical",
   "Eyewear & Optical",
   "Sports & Badminton",
   "Gym & Fitness"
  ]
 },
 {
  id: "s_life_fun",
  name: "Life & Fun",
  tags: [
   "Movies & Theatre",
   "Games & Hobbies",
   "Mobile Recharge",
   "Apps & Domains",
   "Family Support",
   "Gifts & Weddings",
   "Pets",
   "Other"
  ]
 },
 {
  id: "s_money_moves",
  name: "Money Moves",
  moves: true,
  tags: [
   "Self Account Transfers",
   "Credit Card Bill Payment",
   "Loan EMI",
   "Bank & Bounce Fees",
   "Card Interest & GST",
   "Mutual Fund SIP",
   "Fixed Deposit",
   "Savings Vault",
   "Tax & Govt Fees",
   "ATM & Cash Withdrawal"
  ]
 },
 {
  id: "s_shared_claims",
  name: "Shared & Claims",
  tags: [
   "Company Wellbeing Claim",
   "Work Travel & Expenses",
   "Group Trips",
   "House Parties & Events",
   "Paid for Friends"
  ]
 }
];

export const OTHER_COLOR = '#9ca3af';
export const otherLabel = (sectionName: string) => `Other · ${sectionName}`;
/** Is `tagId` the catch-all of `sec`? */
export const isOther = (sec: Section | undefined, tagId: string) => !!sec && sec.other === tagId;

/** Gives every section its own catch-all category. The Other that already sits in a section is kept; the rest are created. */
export function withOthers(tags: Cat[], sections: Section[]): { tags: Cat[]; sections: Section[] } {
  const out = [...tags];
  const next = sections.map((sec) => {
    if (sec.other !== undefined) return sec;
    if (sec.tags.includes('Other') && out.some((t) => t.id === 'Other')) return { ...sec, other: 'Other' };
    const label = otherLabel(sec.name);
    let id = label, n = 2;
    while (out.some((t) => t.id === id)) id = `${label} ${n++}`;
    out.push({ id, label: id, icon: 'dots', color: OTHER_COLOR });
    return { ...sec, tags: [...sec.tags, id], other: id };
  });
  return { tags: out, sections: next };
}
/** `base` if no one has it yet, else base 2, base 3, ... : ids must never collide, or edits and deletes hit two categories. */
export function uniqueId(base: string, taken: Iterable<string>): string {
  const set = new Set(taken);
  let id = base, n = 2;
  while (set.has(id)) id = `${base} ${n++}`;
  return id;
}

/** Removes categories everywhere they are referenced: sections, budgets and recurring payments. Past payments keep their tag. */
export function withoutCats(c: Config, ids: string[]): Config {
  const gone = new Set(ids);
  return {
    ...c,
    tags: c.tags.filter((x) => !gone.has(x.id)),
    sections: c.sections.map((x) => ({ ...x, tags: x.tags.filter((i) => !gone.has(i)), other: x.other && gone.has(x.other) ? null : x.other })),
    budgets: Object.fromEntries(Object.entries(c.budgets).filter(([k]) => !gone.has(k))),
    recurring: c.recurring.filter((r) => !gone.has(r.tag)),
  };
}

/** Category ids that are money moving around rather than spending (Section.moves). */
export const moveTags = (c: { sections: Section[] }): Set<string> => new Set(c.sections.filter((s) => s.moves).flatMap((s) => s.tags));

export const DEFAULT_REVIEW: Review = { on: false, hour: 22, minute: 30, takeover: true, doneDay: '' };
export const DEFAULT_CONFIG: Config = { tags: DEFAULT_TAGS, sections: DEFAULT_SECTIONS, groups: [], hints: [], review: DEFAULT_REVIEW, theme: 'dark', introSeen: false, budgets: {}, lock: false, recurring: [], sectionBudgets: {}, groupPeople: {}, hideBalances: true, askEvery: [], payday: 0, updateCheck: false, updateSkip: '' };

/** Sections as saved, or (config from before sections existed) the default layout, with any category it doesn't place put in "More". */
function sectionsFor(tags: Cat[], saved: Section[] | undefined): Section[] {
  if (Array.isArray(saved) && saved.length) return saved;
  const ids = new Set(tags.map((t) => t.id));
  const placed = new Set<string>();
  const out = DEFAULT_SECTIONS.map((s) => ({ ...s, tags: s.tags.filter((t) => ids.has(t)) })).filter((s) => s.tags.length);
  out.forEach((s) => s.tags.forEach((t) => placed.add(t)));
  const rest = tags.map((t) => t.id).filter((t) => !placed.has(t));
  if (rest.length) out.push({ id: 'more', name: 'More', tags: rest });
  return out;
}

export function parseConfig(json: string): Config {
  let c: Partial<Config> = {};
  try { c = JSON.parse(json); } catch {}
  const fresh = !c.tags?.length;
  const { tags, sections } = withOthers(fresh ? DEFAULT_TAGS : c.tags!, fresh ? DEFAULT_SECTIONS : sectionsFor(c.tags!, c.sections));
  // Older saves found transfers by the section's name; keep that working once, then the flag is what counts.
  if (!sections.some((s) => s.moves !== undefined)) sections.forEach((s) => { if (/^money moves$/i.test(s.name.trim())) s.moves = true; });
  const money = (m: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (m && typeof m === 'object') for (const [k, v] of Object.entries(m)) if (typeof v === 'number' && v > 0) out[k] = v;
    return out;
  };
  return {
    tags, sections,
    groups: c.groups ?? [], hints: c.hints ?? [],
    review: { ...DEFAULT_REVIEW, ...(c.review ?? {}) },
    theme: c.theme === 'light' || c.theme === 'auto' ? c.theme : 'dark',
    // Anyone with saved data from before the intro existed has already learned the app.
    introSeen: c.introSeen ?? !fresh,
    budgets: money(c.budgets), sectionBudgets: money(c.sectionBudgets),
    lock: c.lock === true, hideBalances: c.hideBalances !== false, recurring: Array.isArray(c.recurring) ? c.recurring : [],
    groupPeople: money(c.groupPeople),
    updateCheck: c.updateCheck === true, updateSkip: typeof c.updateSkip === 'string' ? c.updateSkip.slice(0, 20) : '',
    payday: Number.isInteger(c.payday) && (c.payday ?? 0) >= 1 && (c.payday ?? 0) <= 31 ? c.payday! : 0,
    askEvery: Array.isArray(c.askEvery) ? c.askEvery.filter((k: unknown): k is string => typeof k === 'string' && k.length > 0 && k.length < 80).slice(0, 500) : [],
  };
}

/** A payment's category as text: its label, or every line's label joined for a bill split across categories. */
export const tagLabel = (cfg: Config, t: Txn): string =>
  t.parts && t.parts.length > 1 ? t.parts.map(p => tagIn(cfg, p.tag)?.label ?? p.tag).join(' + ') : tagIn(cfg, t.tag)?.label ?? t.tag ?? '';

/** A merchant name reduced to letters and digits, so "ZEPTO", "Zepto " and "zepto" are one place. */
export const placeKey = (merchant: string) => merchant.toLowerCase().replace(/[^a-z0-9]/g, '');
/** Places that mix kinds of things (quick-commerce, big marketplaces) can be set to ask every time, with nothing suggested. */
export const isAsked = (cfg: Config, merchant: string) => { const k = placeKey(merchant); return !!k && cfg.askEvery.includes(k); };
export const toggleAsked = (cfg: Config, merchant: string): Config => {
  const k = placeKey(merchant);
  if (!k) return cfg;
  return { ...cfg, askEvery: cfg.askEvery.includes(k) ? cfg.askEvery.filter(x => x !== k) : [...cfg.askEvery, k] };
};
/** What to highlight for a payee: what I chose before, else a hint, and nothing at all for a place set to ask every time. */
export const suggestion = (cfg: Config, history: Txn[], merchant: string): string | null =>
  isAsked(cfg, merchant) ? null : learnedTag(history, merchant) ?? suggestFor(cfg, merchant);

/** Remembers how I tagged this merchant before: the most frequent tag, newest wins a tie. */
export function learnedTag(history: Txn[], merchant: string): string | null {
  const key = (m: string) => m.toLowerCase().replace(/[^a-z0-9]/g, '');
  const k = key(merchant);
  if (!k || merchant === 'Cash / manual') return null;
  const n = new Map<string, { c: number; last: number }>();
  history.forEach(h => { if (h.tag && !h.parts && key(h.merchant) === k) { const e = n.get(h.tag) ?? { c: 0, last: 0 }; e.c++; e.last = Math.max(e.last, h.ts); n.set(h.tag, e); } });
  return [...n.entries()].sort((a, b) => b[1].c - a[1].c || b[1].last - a[1].last)[0]?.[0] ?? null;
}

export const suggestFor = (cfg: Config, merchant: string): string | null =>
  cfg.hints.find(h => merchant.toLowerCase().includes(h.contains))?.tag ?? null;

type Ctx = {
  config: Config; setConfig: (c: Config) => void;
  addTag: (c: Cat, sectionId?: string) => void; addGroup: (name: string) => void;
  /** tag id → number of payments, for the Frequent shortcut. */
  usage: Record<string, number>;
};
export const ConfigCtx = createContext<Ctx>({ config: DEFAULT_CONFIG, setConfig() {}, addTag() {}, addGroup() {}, usage: {} });
export const useConfig = () => useContext(ConfigCtx);
export const tagIn = (cfg: Config, id: string | null) => cfg.tags.find(t => t.id === id);
