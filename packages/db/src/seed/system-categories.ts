// packages/db/src/seed/system-categories.ts
// System default categories that are COPIED to new users on signup.
// Categories are defined here as data objects; the seed script inserts them.

export type CategorySeed = {
  name: string;
  kind: "income" | "expense";
  iconKey: string;
  colour: string;
  sortOrder: number;
  children?: Array<Omit<CategorySeed, "children">>;
};

export const SYSTEM_CATEGORIES: CategorySeed[] = [
  // ─── Income ────────────────────────────────────────────────────────────────
  {
    name: "Income",
    kind: "income",
    iconKey: "IconCash",
    colour: "#2F7D5E",
    sortOrder: 0,
    children: [
      { name: "Salary", kind: "income", iconKey: "IconBriefcase", colour: "#2F7D5E", sortOrder: 0 },
      { name: "Freelance", kind: "income", iconKey: "IconCode", colour: "#2F7D5E", sortOrder: 1 },
      { name: "Investment", kind: "income", iconKey: "IconTrendingUp", colour: "#2F7D5E", sortOrder: 2 },
      { name: "Gift", kind: "income", iconKey: "IconGift", colour: "#2F7D5E", sortOrder: 3 },
      { name: "Other Income", kind: "income", iconKey: "IconPlus", colour: "#2F7D5E", sortOrder: 4 },
    ],
  },

  // ─── Expenses ─────────────────────────────────────────────────────────────
  {
    name: "Housing",
    kind: "expense",
    iconKey: "IconHome",
    colour: "#4A6FA5",
    sortOrder: 0,
    children: [
      { name: "Rent / Mortgage", kind: "expense", iconKey: "IconKey", colour: "#4A6FA5", sortOrder: 0 },
      { name: "Council Tax", kind: "expense", iconKey: "IconReceipt", colour: "#4A6FA5", sortOrder: 1 },
      { name: "Utilities", kind: "expense", iconKey: "IconBolt", colour: "#4A6FA5", sortOrder: 2 },
      { name: "Broadband", kind: "expense", iconKey: "IconWifi", colour: "#4A6FA5", sortOrder: 3 },
      { name: "Home Insurance", kind: "expense", iconKey: "IconShield", colour: "#4A6FA5", sortOrder: 4 },
    ],
  },
  {
    name: "Food & Drink",
    kind: "expense",
    iconKey: "IconShoppingCart",
    colour: "#B4472C",
    sortOrder: 1,
    children: [
      { name: "Groceries", kind: "expense", iconKey: "IconApple", colour: "#B4472C", sortOrder: 0 },
      { name: "Eating Out", kind: "expense", iconKey: "IconToolsKitchen2", colour: "#B4472C", sortOrder: 1 },
      { name: "Coffee", kind: "expense", iconKey: "IconCoffee", colour: "#B4472C", sortOrder: 2 },
      { name: "Takeaway", kind: "expense", iconKey: "IconMotorbike", colour: "#B4472C", sortOrder: 3 },
    ],
  },
  {
    name: "Transport",
    kind: "expense",
    iconKey: "IconCar",
    colour: "#7B5EA7",
    sortOrder: 2,
    children: [
      { name: "Fuel", kind: "expense", iconKey: "IconGasStation", colour: "#7B5EA7", sortOrder: 0 },
      { name: "Public Transport", kind: "expense", iconKey: "IconBus", colour: "#7B5EA7", sortOrder: 1 },
      { name: "Car Insurance", kind: "expense", iconKey: "IconShield", colour: "#7B5EA7", sortOrder: 2 },
      { name: "Parking", kind: "expense", iconKey: "IconParking", colour: "#7B5EA7", sortOrder: 3 },
      { name: "Taxi / Uber", kind: "expense", iconKey: "IconCar", colour: "#7B5EA7", sortOrder: 4 },
    ],
  },
  {
    name: "Health",
    kind: "expense",
    iconKey: "IconHeart",
    colour: "#C25B96",
    sortOrder: 3,
    children: [
      { name: "Gym", kind: "expense", iconKey: "IconBarbell", colour: "#C25B96", sortOrder: 0 },
      { name: "Prescriptions", kind: "expense", iconKey: "IconPill", colour: "#C25B96", sortOrder: 1 },
      { name: "Dentist", kind: "expense", iconKey: "IconToothbrush", colour: "#C25B96", sortOrder: 2 },
      { name: "Optician", kind: "expense", iconKey: "IconEye", colour: "#C25B96", sortOrder: 3 },
    ],
  },
  {
    name: "Entertainment",
    kind: "expense",
    iconKey: "IconDeviceGamepad2",
    colour: "#D4820A",
    sortOrder: 4,
    children: [
      { name: "Streaming", kind: "expense", iconKey: "IconDeviceTv", colour: "#D4820A", sortOrder: 0 },
      { name: "Cinema", kind: "expense", iconKey: "IconMovie", colour: "#D4820A", sortOrder: 1 },
      { name: "Games", kind: "expense", iconKey: "IconGamepad", colour: "#D4820A", sortOrder: 2 },
      { name: "Books", kind: "expense", iconKey: "IconBook", colour: "#D4820A", sortOrder: 3 },
      { name: "Hobbies", kind: "expense", iconKey: "IconPalette", colour: "#D4820A", sortOrder: 4 },
    ],
  },
  {
    name: "Shopping",
    kind: "expense",
    iconKey: "IconShoppingBag",
    colour: "#5B8C5A",
    sortOrder: 5,
    children: [
      { name: "Clothing", kind: "expense", iconKey: "IconHanger", colour: "#5B8C5A", sortOrder: 0 },
      { name: "Electronics", kind: "expense", iconKey: "IconDeviceDesktop", colour: "#5B8C5A", sortOrder: 1 },
      { name: "Home & Garden", kind: "expense", iconKey: "IconFlower", colour: "#5B8C5A", sortOrder: 2 },
    ],
  },
  {
    name: "Personal",
    kind: "expense",
    iconKey: "IconUser",
    colour: "#6B7280",
    sortOrder: 6,
    children: [
      { name: "Hair & Beauty", kind: "expense", iconKey: "IconScissors", colour: "#6B7280", sortOrder: 0 },
      { name: "Subscriptions", kind: "expense", iconKey: "IconRefresh", colour: "#6B7280", sortOrder: 1 },
      { name: "Charity", kind: "expense", iconKey: "IconHeartHandshake", colour: "#6B7280", sortOrder: 2 },
    ],
  },
  {
    name: "Education",
    kind: "expense",
    iconKey: "IconSchool",
    colour: "#2563EB",
    sortOrder: 7,
    children: [
      { name: "Tuition", kind: "expense", iconKey: "IconCertificate", colour: "#2563EB", sortOrder: 0 },
      { name: "Books & Supplies", kind: "expense", iconKey: "IconBook2", colour: "#2563EB", sortOrder: 1 },
      { name: "Courses", kind: "expense", iconKey: "IconChalkboard", colour: "#2563EB", sortOrder: 2 },
    ],
  },
  {
    name: "Savings & Investments",
    kind: "expense",
    iconKey: "IconPigMoney",
    colour: "#1D5E4A",
    sortOrder: 8,
    children: [
      { name: "Emergency Fund", kind: "expense", iconKey: "IconLifebuoy", colour: "#1D5E4A", sortOrder: 0 },
      { name: "Pension", kind: "expense", iconKey: "IconBuildingBank", colour: "#1D5E4A", sortOrder: 1 },
      { name: "ISA", kind: "expense", iconKey: "IconTrendingUp", colour: "#1D5E4A", sortOrder: 2 },
    ],
  },
  {
    name: "Other",
    kind: "expense",
    iconKey: "IconTag",
    colour: "#9CA3AF",
    sortOrder: 9,
    children: [],
  },
];
