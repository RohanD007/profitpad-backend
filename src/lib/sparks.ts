// Ported from GenerateView.swift's offline fallback spark banks (fbAudiences /
// fbNeeds / proceduralSparks / sparkAccents) — same audience+need combinations,
// same "Help {phrase} {need}." sentence pattern, same accent gradient pool.
// iOS also has an AI-generated spark path (AIService.generateSparkPrompts);
// this web port uses the procedural bank only, which is the same fallback the
// app itself uses when offline.

export interface Spark {
  tagLabel: string;
  text: string;
  icon: string; // lucide icon key, see ICON_MAP in Generate.tsx
  a: string;
  b: string;
}

const AUDIENCES: { tag: string; phrase: string; icon: string }[] = [
  { tag: "Bakery", phrase: "indie bakeries", icon: "utensils" },
  { tag: "Salon", phrase: "neighborhood salons", icon: "scissors" },
  { tag: "Studio", phrase: "yoga studios", icon: "sparkles" },
  { tag: "Trades", phrase: "local plumbers", icon: "wrench" },
  { tag: "Café", phrase: "coffee shops", icon: "coffee" },
  { tag: "Tutor", phrase: "private tutors", icon: "graduation-cap" },
  { tag: "Clinic", phrase: "physio clinics", icon: "cross" },
  { tag: "Truck", phrase: "food trucks", icon: "shopping-cart" },
  { tag: "Photo", phrase: "wedding photographers", icon: "camera" },
  { tag: "Gym", phrase: "boutique gyms", icon: "dumbbell" },
  { tag: "Pets", phrase: "dog groomers", icon: "paw-print" },
  { tag: "Florist", phrase: "local florists", icon: "leaf" },
  { tag: "DJ", phrase: "event DJs", icon: "music" },
  { tag: "Detail", phrase: "car detailers", icon: "sparkles" },
  { tag: "Realtor", phrase: "real-estate agents", icon: "home" },
  { tag: "Shop", phrase: "Etsy sellers", icon: "shopping-bag" },
  { tag: "Coach", phrase: "life coaches", icon: "footprints" },
  { tag: "Cleaner", phrase: "house cleaners", icon: "sparkles" },
  { tag: "Barber", phrase: "barbershops", icon: "scissors" },
  { tag: "Movers", phrase: "small moving crews", icon: "package" },
];

const NEEDS: { tag: string; phrase: string }[] = [
  { tag: "booking", phrase: "book clients without endless phone tag" },
  { tag: "payments", phrase: "get paid on time without chasing invoices" },
  { tag: "no-shows", phrase: "cut no-shows with smart reminders" },
  { tag: "reviews", phrase: "collect reviews automatically after each job" },
  { tag: "waitlist", phrase: "run a waitlist that fills cancellations" },
  { tag: "inventory", phrase: "track inventory without spreadsheets" },
  { tag: "onboarding", phrase: "onboard new customers in minutes" },
  { tag: "deposits", phrase: "handle deposits and cancellations cleanly" },
  { tag: "scheduling", phrase: "schedule recurring visits in seconds" },
  { tag: "leads", phrase: "follow up with leads before they go cold" },
  { tag: "loyalty", phrase: "reward regulars without expensive hardware" },
  { tag: "routes", phrase: "plan daily routes that save hours" },
];

const ACCENTS: [string, string][] = [
  ["#A79BD0", "#A585A0"], ["#FFB000", "#A585A0"], ["#00D1FF", "#7E70B4"], ["#00FFB3", "#00B3FF"],
  ["#A44CFF", "#A585A0"], ["#A79BD0", "#A79BD0"], ["#7E70B4", "#00D1FF"], ["#00B3FF", "#00FFB3"],
  ["#A585A0", "#FFB000"], ["#A585A0", "#7E70B4"],
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Random, non-repeating combinations — same spirit as proceduralSparks(_:avoid:). */
export function proceduralSparks(n: number, avoid: Set<string> = new Set()): Spark[] {
  const out: Spark[] = [];
  const used = new Set(avoid);
  let tries = 0;
  while (out.length < n && tries < 600) {
    tries++;
    const a = pick(AUDIENCES);
    const nd = pick(NEEDS);
    const text = `Help ${a.phrase} ${nd.phrase}.`;
    const key = text.toLowerCase();
    if (used.has(key)) continue;
    used.add(key);
    const [ac, bc] = pick(ACCENTS);
    out.push({ tagLabel: `${a.tag} ${nd.tag}`, text, icon: a.icon, a: ac, b: bc });
  }
  return out;
}
