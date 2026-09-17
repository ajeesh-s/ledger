// packages/core/src/shared/categories.ts
// Static Table of Immutable Default Categories & Subcategories for Expenses & Income

export interface StaticCategory {
  id: string;
  name: string;
  kind: "expense" | "income";
  parentId: string | null;
  iconKey: string;
  colour: string;
  isSystemDefault: true;
  isImmutable: true;
  description?: string;
}

export const STATIC_DEFAULT_CATEGORIES: StaticCategory[] = [
  // ─── EXPENSE CATEGORIES & SUBCATEGORIES ─────────────────────────────────
  // Housing & Shelter
  { id: "cat_exp_housing", name: "Housing & Shelter", kind: "expense", parentId: null, iconKey: "IconHome", colour: "#EF4444", isSystemDefault: true, isImmutable: true, description: "Rent, Mortgage & Property Maintenance" },
  { id: "cat_exp_rent_mortgage", name: "Rent & Mortgage", kind: "expense", parentId: "cat_exp_housing", iconKey: "IconHomeCheck", colour: "#F87171", isSystemDefault: true, isImmutable: true, description: "Monthly lease or mortgage payments" },
  { id: "cat_exp_home_maint", name: "Home Maintenance & Repairs", kind: "expense", parentId: "cat_exp_housing", iconKey: "IconWrench", colour: "#F87171", isSystemDefault: true, isImmutable: true, description: "Repairs, paint, hardware & upkeep" },

  // Utilities & Services
  { id: "cat_exp_utilities", name: "Utilities & Essential Services", kind: "expense", parentId: null, iconKey: "IconBolt", colour: "#8B5CF6", isSystemDefault: true, isImmutable: true, description: "Electricity, Gas, Water & Internet" },
  { id: "cat_exp_electricity", name: "Electricity & Heating", kind: "expense", parentId: "cat_exp_utilities", iconKey: "IconFlame", colour: "#A78BFA", isSystemDefault: true, isImmutable: true, description: "Power, electricity and gas supply bills" },
  { id: "cat_exp_water_waste", name: "Water & Waste Management", kind: "expense", parentId: "cat_exp_utilities", iconKey: "IconDroplet", colour: "#A78BFA", isSystemDefault: true, isImmutable: true, description: "Water utility and council trash services" },
  { id: "cat_exp_internet", name: "Internet & Broadband", kind: "expense", parentId: "cat_exp_utilities", iconKey: "IconWifi", colour: "#A78BFA", isSystemDefault: true, isImmutable: true, description: "High-speed broadband and fiber connection" },

  // Groceries & Food
  { id: "cat_exp_groceries", name: "Groceries & Supermarket", kind: "expense", parentId: null, iconKey: "IconShoppingCart", colour: "#F59E0B", isSystemDefault: true, isImmutable: true, description: "Weekly food shop & household consumables" },
  { id: "cat_exp_fresh_produce", name: "Fresh Markets & Organic", kind: "expense", parentId: "cat_exp_groceries", iconKey: "IconBasket", colour: "#FBBF24", isSystemDefault: true, isImmutable: true, description: "Farmers market, fruit & vegetables" },

  // Transportation
  { id: "cat_exp_transportation", name: "Transportation & Vehicle", kind: "expense", parentId: null, iconKey: "IconCar", colour: "#3B82F6", isSystemDefault: true, isImmutable: true, description: "Fuel, Transit, Maintenance & Insurance" },
  { id: "cat_exp_fuel", name: "Fuel & EV Charging", kind: "expense", parentId: "cat_exp_transportation", iconKey: "IconGasStation", colour: "#60A5FA", isSystemDefault: true, isImmutable: true, description: "Petrol, Diesel & Electric Vehicle charging" },
  { id: "cat_exp_transit", name: "Public Transit & Commute", kind: "expense", parentId: "cat_exp_transportation", iconKey: "IconTrain", colour: "#60A5FA", isSystemDefault: true, isImmutable: true, description: "Bus, Metro, Train tickets & Passes" },

  // Entertainment & Leisure
  { id: "cat_exp_entertainment", name: "Entertainment & Dining", kind: "expense", parentId: null, iconKey: "IconDeviceTv", colour: "#EC4899", isSystemDefault: true, isImmutable: true, description: "Dining Out, Streaming & Events" },
  { id: "cat_exp_dining_out", name: "Restaurants & Takeaways", kind: "expense", parentId: "cat_exp_entertainment", iconKey: "IconCoffee", colour: "#F472B6", isSystemDefault: true, isImmutable: true, description: "Cafes, Restaurants and Food delivery" },
  { id: "cat_exp_streaming", name: "Streaming & Digital Media", kind: "expense", parentId: "cat_exp_entertainment", iconKey: "IconDeviceTv", colour: "#F472B6", isSystemDefault: true, isImmutable: true, description: "Netflix, Spotify, Cloud & Media subs" },

  // Healthcare & Wellness
  { id: "cat_exp_healthcare", name: "Healthcare & Medical", kind: "expense", parentId: null, iconKey: "IconHeart", colour: "#10B981", isSystemDefault: true, isImmutable: true, description: "Pharmacy, Insurance & Fitness" },
  { id: "cat_exp_pharmacy", name: "Pharmacy & Prescriptions", kind: "expense", parentId: "cat_exp_healthcare", iconKey: "IconPill", colour: "#34D399", isSystemDefault: true, isImmutable: true, description: "Medicines and health supplements" },
  { id: "cat_exp_fitness", name: "Gym & Fitness Memberships", kind: "expense", parentId: "cat_exp_healthcare", iconKey: "IconActivity", colour: "#34D399", isSystemDefault: true, isImmutable: true, description: "Sports clubs, Gyms & Personal trainers" },

  // Debt Servicing
  { id: "cat_exp_debt_payments", name: "Debt & Credit Servicing", kind: "expense", parentId: null, iconKey: "IconCreditCard", colour: "#DC2626", isSystemDefault: true, isImmutable: true, description: "Credit cards, Mortgages & Student loans" },

  // ─── INCOME CATEGORIES & SUBCATEGORIES ──────────────────────────────────
  // Salary & Wages
  { id: "cat_inc_salary", name: "Salary & Employment Wages", kind: "income", parentId: null, iconKey: "IconBriefcase", colour: "#10B981", isSystemDefault: true, isImmutable: true, description: "Base pay, Monthly salary deposits & Paychecks" },
  { id: "cat_inc_bonus", name: "Bonuses & Commissions", kind: "income", parentId: "cat_inc_salary", iconKey: "IconAward", colour: "#34D399", isSystemDefault: true, isImmutable: true, description: "Annual bonus, Sales incentives & Performance pay" },

  // Freelance & Business
  { id: "cat_inc_freelance", name: "Freelance & Business", kind: "income", parentId: null, iconKey: "IconLaptop", colour: "#06B6D4", isSystemDefault: true, isImmutable: true, description: "Client project fees, Consulting & Side hustles" },

  // Investments & Dividends
  { id: "cat_inc_investments", name: "Investments & Dividends", kind: "income", parentId: null, iconKey: "IconTrendingUp", colour: "#6366F1", isSystemDefault: true, isImmutable: true, description: "Dividends, Savings interest & Capital gains" },

  // Gifts & Refunds
  { id: "cat_inc_gifts_refunds", name: "Gifts, Tax & Reimbursements", kind: "income", parentId: null, iconKey: "IconGift", colour: "#8B5CF6", isSystemDefault: true, isImmutable: true, description: "Tax refunds, Expense payouts & Cash gifts" },
];
