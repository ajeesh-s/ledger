// packages/core/src/shared/categories.ts
// The default category taxonomy (v2). Source of truth for:
//   - seeding the system default categories (packages/db/src/seed.ts)
//   - the per-user copies every new account gets (apps/api/src/auth.ts)
//   - the static fallback in GET /v1/categories
//   - the "2026-10-category-taxonomy-v2" startup migration that upgrades existing databases
//
// Ids are stable ("cat_exp_*" / "cat_inc_*"). Never reuse or rename an id: the migration matches the
// old (v1) defaults to the new ones by id. Names must be unique per kind (the API hides a system default
// when the user owns a category with the same kind + name).
//
// iconKey contract: "Icon<LucideName>" where <LucideName> is a lucide-react export (or "emoji:<emoji>"
// for user-picked emoji; defaults always use icons).

export interface StaticCategory {
  id: string;
  name: string;
  kind: "expense" | "income";
  parentId: string | null;
  iconKey: string;
  colour: string;
  isSystemDefault: true;
  isImmutable: true;
  description: string;
  /** Global display order: essentials first, Miscellaneous last; income after expenses. */
  sortOrder: number;
}

type Kind = StaticCategory["kind"];
/** [id suffix, name, lucide icon name, description] */
type SubDef = [string, string, string, string];
interface GroupDef {
  id: string;
  name: string;
  icon: string;
  colour: string;
  description: string;
  subs: SubDef[];
}

// ─── Expense taxonomy ─────────────────────────────────────────────────────────
// Each top-level group has its own hue (Tailwind 400–600 tones read well on a 14% tint in both themes).
// Subcategories share their parent's colour.
const EXPENSE_GROUPS: GroupDef[] = [
  {
    id: "housing", name: "Housing", icon: "House", colour: "#EF4444",
    description: "Rent or mortgage, property taxes and upkeep",
    subs: [
      ["rent_mortgage", "Rent & Mortgage", "KeyRound", "Monthly rent, lease or mortgage payments"],
      ["property_tax", "Council & Property Tax", "Landmark", "Council tax, property tax and local fees"],
      ["hoa", "Service Charge & HOA", "Building", "Building fees, ground rent and association dues"],
      ["home_maint", "Repairs & Maintenance", "Wrench", "Repairs, tradespeople, paint and upkeep"],
      ["household_help", "Cleaning & Household Help", "SprayCan", "Cleaners, domestic help and home services"],
      ["moving", "Moving & Storage", "Truck", "Removals, deposits and storage units"],
    ],
  },
  {
    id: "utilities", name: "Utilities & Bills", icon: "Zap", colour: "#8B5CF6",
    description: "Energy, water, internet and phone bills",
    subs: [
      ["electricity", "Electricity & Heating", "PlugZap", "Electricity, district heating and heating oil"],
      ["gas", "Gas & LPG", "Flame", "Mains gas and cooking gas cylinders"],
      ["water_waste", "Water & Waste", "Droplet", "Water, sewerage and rubbish collection"],
      ["internet", "Internet & Broadband", "Wifi", "Home broadband and fibre"],
      ["mobile", "Mobile & Phone", "Smartphone", "Mobile plans, top-ups and landline"],
      ["tv_licence", "TV & Licence Fee", "Tv", "TV licence, cable and satellite TV"],
    ],
  },
  {
    id: "groceries", name: "Groceries", icon: "ShoppingCart", colour: "#F59E0B",
    description: "Food shopping and household basics",
    subs: [
      ["supermarket", "Supermarket", "Store", "The weekly shop"],
      ["fresh_produce", "Fresh Produce & Markets", "Apple", "Fruit, veg and farmers' markets"],
      ["bakery", "Bakery & Deli", "Croissant", "Bakers, butchers, fishmongers and delis"],
      ["household_supplies", "Household Supplies", "Package", "Cleaning products, paper and other basics"],
      ["alcohol", "Alcohol & Tobacco", "Wine", "Wine, beer, spirits and tobacco"],
      ["grocery_delivery", "Grocery Delivery", "ShoppingBasket", "Online grocery orders and quick-commerce"],
    ],
  },
  {
    id: "food", name: "Food & Drinks Out", icon: "UtensilsCrossed", colour: "#F97316",
    description: "Eating and drinking out",
    subs: [
      ["dining_out", "Restaurants & Takeaway", "Utensils", "Sit-down meals and takeaway"],
      ["fast_food", "Fast Food", "Pizza", "Burgers, pizza and quick bites"],
      ["coffee", "Coffee & Snacks", "Coffee", "Cafés, coffee, tea and snacks"],
      ["bars", "Bars & Nightlife", "Beer", "Pubs, bars and clubs"],
      ["work_lunch", "Work Lunches", "Sandwich", "Lunch on work or school days"],
      ["food_delivery", "Food Delivery", "Motorbike", "Meals ordered through delivery apps"],
    ],
  },
  {
    id: "transportation", name: "Transport", icon: "Bus", colour: "#3B82F6",
    description: "Getting around without your own car",
    subs: [
      ["transit", "Public Transport", "TramFront", "Bus, metro, tram and travel passes"],
      ["train_coach", "Train & Coach", "TrainFront", "Longer train and coach journeys"],
      ["taxi", "Taxi & Rideshare", "CarTaxiFront", "Taxis, ride-hailing and auto-rickshaws"],
      ["bike_scooter", "Bike & E-Scooter", "Bike", "Bike hire, e-scooters and bike upkeep"],
    ],
  },
  {
    id: "car", name: "Car & Vehicle", icon: "Car", colour: "#0EA5E9",
    description: "Running your own car or motorbike",
    subs: [
      ["fuel", "Fuel & EV Charging", "Fuel", "Petrol, diesel and electric charging"],
      ["parking", "Parking & Tolls", "SquareParking", "Parking, tolls and congestion charges"],
      ["car_service", "Car Service & Repairs", "CarFront", "Servicing, tyres and repairs"],
      ["vehicle_tax", "Vehicle Tax & Inspection", "ClipboardCheck", "Road tax, MOT and roadworthiness checks"],
      ["car_finance", "Car Loan & Lease", "BadgePercent", "Car finance, leasing and car subscriptions"],
      ["car_wash", "Car Wash & Accessories", "Droplets", "Washing, valeting and accessories"],
      ["fines", "Fines & Tickets", "OctagonAlert", "Parking and traffic fines"],
    ],
  },
  {
    id: "shopping", name: "Shopping", icon: "ShoppingBag", colour: "#D946EF",
    description: "Clothes, accessories and everyday purchases",
    subs: [
      ["clothing", "Clothing & Shoes", "Shirt", "Clothes, shoes and outerwear"],
      ["accessories", "Accessories & Jewellery", "Gem", "Bags, watches and jewellery"],
      ["online_shopping", "Online Shopping", "Globe", "Online marketplace orders"],
      ["books", "Books & Stationery", "BookOpen", "Books, e-books and stationery"],
      ["sports_gear", "Sports & Outdoor Gear", "Tent", "Sportswear, equipment and camping gear"],
      ["department_store", "Department & Variety Stores", "Tags", "General stores and bargain shops"],
    ],
  },
  {
    id: "healthcare", name: "Health & Fitness", icon: "HeartPulse", colour: "#10B981",
    description: "Medical care, medicine and staying active",
    subs: [
      ["doctor", "Doctor & Specialist", "Stethoscope", "GP, specialist and clinic fees"],
      ["dentist", "Dentist", "Toothbrush", "Dental check-ups and treatment"],
      ["pharmacy", "Pharmacy & Prescriptions", "Pill", "Medicines, prescriptions and supplements"],
      ["optician", "Optician & Eyewear", "Glasses", "Eye tests, glasses and contact lenses"],
      ["hospital", "Hospital & Tests", "Hospital", "Hospital bills, scans and lab tests"],
      ["mental_health", "Therapy & Mental Health", "Brain", "Counselling, therapy and wellbeing"],
      ["fitness", "Gym & Fitness", "Dumbbell", "Gym, classes and personal training"],
      ["sports", "Sports & Activities", "Trophy", "Clubs, courts, swimming and races"],
    ],
  },
  {
    id: "personal_care", name: "Personal Care", icon: "Sparkles", colour: "#EC4899",
    description: "Looking after yourself",
    subs: [
      ["hair", "Hair & Barber", "Scissors", "Haircuts, colouring and barbers"],
      ["beauty", "Beauty & Cosmetics", "Brush", "Make-up, skincare and nails"],
      ["toiletries", "Toiletries", "Bath", "Shampoo, soap and personal hygiene"],
      ["spa", "Spa & Massage", "Flower2", "Spa days, massage and treatments"],
      ["laundry", "Laundry & Dry Cleaning", "WashingMachine", "Launderette, dry cleaning and ironing"],
    ],
  },
  {
    id: "kids", name: "Kids & Family", icon: "Baby", colour: "#FB7185",
    description: "Children, dependants and family care",
    subs: [
      ["childcare", "Childcare & Nursery", "Blocks", "Nursery, preschool, nannies and babysitters"],
      ["baby_supplies", "Baby Supplies", "Milk", "Nappies, formula and baby gear"],
      ["kids_clothing", "Kids' Clothing", "Shirt", "Clothes and shoes for children"],
      ["toys", "Toys & Games", "ToyBrick", "Toys, games and kids' books"],
      ["kids_activities", "Kids' Activities", "Puzzle", "Clubs, lessons, camps and outings"],
      ["pocket_money", "Pocket Money", "PiggyBank", "Allowance for the kids"],
      ["child_support", "Child Support", "HandHeart", "Maintenance payments"],
      ["elder_care", "Elder Care", "HeartHandshake", "Care and support for parents or relatives"],
    ],
  },
  {
    id: "education", name: "Education", icon: "GraduationCap", colour: "#6366F1",
    description: "School, university and learning",
    subs: [
      ["tuition", "Tuition & School Fees", "School", "School, college and university fees"],
      ["study_materials", "Study Materials", "NotebookPen", "Textbooks, uniforms and school supplies"],
      ["courses", "Courses & Training", "Presentation", "Evening classes, workshops and training"],
      ["exams", "Exams & Certifications", "Award", "Exam, admission and certification fees"],
      ["tutoring", "Tutoring & Coaching", "Users", "Private tutors and coaching classes"],
      ["online_learning", "Online Learning", "MonitorPlay", "Online courses and learning apps"],
    ],
  },
  {
    id: "pets", name: "Pets", icon: "PawPrint", colour: "#B7791F",
    description: "Everything for your pets",
    subs: [
      ["pet_food", "Pet Food", "Bone", "Food and treats"],
      ["vet", "Vet", "Syringe", "Vet visits, vaccinations and medicine"],
      ["pet_grooming", "Grooming & Boarding", "Dog", "Grooming, kennels, sitters and walkers"],
      ["pet_supplies", "Pet Supplies", "Cat", "Toys, beds, litter and accessories"],
    ],
  },
  {
    id: "entertainment", name: "Entertainment & Leisure", icon: "Popcorn", colour: "#A855F7",
    description: "Going out, hobbies and fun",
    subs: [
      ["cinema", "Cinema & Theatre", "Clapperboard", "Films, theatre and shows"],
      ["events", "Concerts & Events", "Music", "Concerts, festivals and sports matches"],
      ["hobbies", "Hobbies & Crafts", "Palette", "Craft supplies, instruments and hobbies"],
      ["video_games", "Video Games", "Gamepad2", "Games and in-game purchases"],
      ["days_out", "Days Out & Attractions", "FerrisWheel", "Museums, parks and attractions"],
      ["parties", "Parties & Celebrations", "PartyPopper", "Hosting parties and celebrations"],
    ],
  },
  {
    id: "travel", name: "Travel & Holidays", icon: "Plane", colour: "#06B6D4",
    description: "Trips, holidays and getting there",
    subs: [
      ["flights", "Flights", "PlaneTakeoff", "Plane tickets and baggage fees"],
      ["accommodation", "Accommodation", "Hotel", "Hotels, rentals and hostels"],
      ["car_hire", "Car Hire & Transfers", "CarFront", "Rental cars, airport transfers and parking"],
      ["tours", "Tours & Activities", "Map", "Excursions, tours and tickets abroad"],
      ["visas", "Visas & Travel Docs", "IdCard", "Visas, passports and travel permits"],
      ["holiday_spending", "Holiday Spending", "Luggage", "Spending money while away"],
    ],
  },
  {
    id: "subscriptions", name: "Subscriptions & Digital", icon: "RefreshCw", colour: "#14B8A6",
    description: "Recurring digital services and memberships",
    subs: [
      ["streaming", "TV & Video Streaming", "Film", "Video streaming services"],
      ["music", "Music & Audio", "Headphones", "Music, podcasts and audiobooks"],
      ["cloud", "Cloud Storage", "Cloud", "Online storage and backup"],
      ["software", "Software & Apps", "AppWindow", "App subscriptions and software licences"],
      ["news", "News & Magazines", "Newspaper", "Newspapers, magazines and newsletters"],
      ["gaming_subs", "Gaming Subscriptions", "Gamepad", "Console and game subscriptions"],
      ["memberships", "Memberships & Clubs", "BadgeCheck", "Clubs, associations and loyalty memberships"],
    ],
  },
  {
    id: "gifts", name: "Gifts & Donations", icon: "Gift", colour: "#E11D48",
    description: "Presents, charity and giving",
    subs: [
      ["gifts_given", "Gifts", "Gift", "Birthday, wedding and holiday presents"],
      ["charity", "Charity & Donations", "HandHeart", "Charities and fundraisers"],
      ["religious", "Religious Giving", "HandCoins", "Offerings, zakat, tithes and temple donations"],
      ["festivals", "Festivals & Holidays", "CalendarHeart", "Christmas, Diwali, Eid and other festivals"],
      ["family_support", "Money to Family", "Send", "Support and remittances to family"],
    ],
  },
  {
    id: "insurance", name: "Insurance", icon: "Shield", colour: "#64748B",
    description: "Insurance premiums",
    subs: [
      ["home_insurance", "Home & Contents Insurance", "ShieldCheck", "Buildings and contents cover"],
      ["vehicle_insurance", "Vehicle Insurance", "Car", "Car and motorbike insurance"],
      ["health_insurance", "Health Insurance", "ShieldPlus", "Private medical and dental cover"],
      ["life_insurance", "Life Insurance", "HeartHandshake", "Life and critical illness cover"],
      ["travel_insurance", "Travel Insurance", "Plane", "Single-trip and annual travel cover"],
      ["pet_insurance", "Pet Insurance", "PawPrint", "Cover for vet bills"],
      ["income_protection", "Income Protection", "Umbrella", "Income and unemployment insurance"],
    ],
  },
  {
    id: "financial", name: "Financial & Fees", icon: "Wallet", colour: "#78716C",
    description: "Bank charges, interest and taxes",
    subs: [
      ["bank_fees", "Bank Fees", "Landmark", "Account and card fees"],
      ["cash_atm", "Cash & ATM", "Banknote", "Cash withdrawals and ATM fees"],
      ["interest_charges", "Interest Charges", "Percent", "Overdraft and card interest"],
      ["late_fees", "Late Fees & Penalties", "AlarmClock", "Late payment and penalty charges"],
      ["taxes", "Taxes", "Receipt", "Income tax, self-assessment and back taxes"],
      ["fx_fees", "FX & Transfer Fees", "ArrowLeftRight", "Currency exchange and money transfer fees"],
      ["financial_advice", "Accounting & Advice", "Calculator", "Accountants, tax filing and advisers"],
    ],
  },
  {
    id: "debt_payments", name: "Debt Payments", icon: "CreditCard", colour: "#DC2626",
    description: "Paying off cards and loans",
    subs: [
      ["credit_card_payment", "Credit Card Payment", "CreditCard", "Paying off credit cards"],
      ["personal_loan", "Personal Loan", "HandCoins", "Personal and bank loan repayments"],
      ["student_loan", "Student Loan", "GraduationCap", "Student loan repayments"],
      ["bnpl", "EMI & Buy Now Pay Later", "CalendarClock", "Instalment plans and pay-later purchases"],
      ["informal_loans", "Loans from Friends & Family", "Handshake", "Paying back friends or relatives"],
    ],
  },
  {
    id: "savings", name: "Savings & Investments", icon: "PiggyBank", colour: "#22C55E",
    description: "Money set aside for later",
    subs: [
      ["emergency_fund", "Emergency Fund", "LifeBuoy", "Your rainy-day buffer"],
      ["savings_transfer", "Savings Transfer", "Vault", "Transfers to savings accounts and goals"],
      ["investments", "Investments", "TrendingUp", "Shares, funds and ISAs"],
      ["pension_contrib", "Pension Contributions", "Hourglass", "Private and voluntary pension payments"],
      ["gold", "Gold & Precious Metals", "Coins", "Gold, silver and jewellery as savings"],
      ["crypto", "Crypto", "Hexagon", "Cryptocurrency purchases"],
    ],
  },
  {
    id: "work", name: "Work & Business", icon: "Briefcase", colour: "#0F766E",
    description: "Costs of your job or business",
    subs: [
      ["office_supplies", "Office Supplies", "Paperclip", "Stationery and office consumables"],
      ["business_travel", "Business Travel", "BriefcaseBusiness", "Work trips and client visits"],
      ["union_fees", "Union & Professional Fees", "IdCard", "Union dues, licences and professional bodies"],
      ["work_tools", "Tools & Equipment", "Hammer", "Tools, uniforms and work gear"],
      ["business_software", "Business Software", "Code", "Software and services for work"],
      ["business_meals", "Business Meals", "Utensils", "Client and team meals"],
      ["coworking", "Workspace & Coworking", "Armchair", "Desks, offices and coworking"],
    ],
  },
  {
    id: "home_garden", name: "Home & Garden", icon: "Sofa", colour: "#84CC16",
    description: "Furnishing and improving your home",
    subs: [
      ["furniture", "Furniture & Decor", "Lamp", "Furniture, lighting and decorations"],
      ["appliances", "Appliances", "Refrigerator", "White goods and kitchen appliances"],
      ["garden", "Garden & Plants", "Sprout", "Plants, seeds and garden tools"],
      ["diy", "DIY & Hardware", "Hammer", "DIY projects, tools and materials"],
      ["kitchenware", "Kitchen & Homeware", "CookingPot", "Cookware, bedding and towels"],
    ],
  },
  {
    id: "tech", name: "Tech & Electronics", icon: "Laptop", colour: "#818CF8",
    description: "Devices, gadgets and repairs",
    subs: [
      ["phones", "Phones & Tablets", "TabletSmartphone", "Handsets and tablets"],
      ["computers", "Computers & Accessories", "Monitor", "Laptops, desktops and peripherals"],
      ["gadgets", "Audio & Gadgets", "Speaker", "Headphones, speakers and wearables"],
      ["tech_repairs", "Tech Repairs", "Wrench", "Screen fixes and device repairs"],
      ["smart_home", "Smart Home", "HouseWifi", "Smart speakers, cameras and gadgets"],
    ],
  },
  {
    id: "misc", name: "Miscellaneous", icon: "Shapes", colour: "#9CA3AF",
    description: "Anything that doesn't fit elsewhere",
    subs: [
      ["uncategorised", "Uncategorised", "Tag", "Not sorted yet"],
      ["cash_spending", "Cash Spending", "Banknote", "Cash spent on this and that"],
      ["one_off", "One-off Purchases", "Receipt", "Unusual or one-time costs"],
    ],
  },
];

// ─── Income taxonomy ──────────────────────────────────────────────────────────
const INCOME_GROUPS: GroupDef[] = [
  {
    id: "salary", name: "Salary & Wages", icon: "Briefcase", colour: "#10B981",
    description: "Your regular pay from work",
    subs: [
      ["bonus", "Bonus & Commission", "Award", "Bonuses, commission and incentives"],
      ["overtime", "Overtime", "Clock", "Overtime and extra shifts"],
      ["tips", "Tips", "HandCoins", "Tips and service charge"],
      ["holiday_sick_pay", "Holiday & Sick Pay", "TreePalm", "Holiday pay and sick pay from your employer"],
      ["work_allowances", "Work Allowances", "Receipt", "Travel, meal and other allowances"],
    ],
  },
  {
    id: "freelance", name: "Freelance & Business", icon: "Laptop", colour: "#06B6D4",
    description: "Self-employed, freelance and side income",
    subs: [
      ["freelance_projects", "Freelance Projects", "PenTool", "Client work and contracts"],
      ["sales_revenue", "Sales Revenue", "Store", "Sales from your business or shop"],
      ["consulting", "Consulting Fees", "Presentation", "Consulting and advisory work"],
      ["side_hustle", "Side Hustle", "Rocket", "Gig work and side projects"],
      ["royalties", "Royalties & Licensing", "BookOpen", "Royalties, licences and creator payouts"],
    ],
  },
  {
    id: "investments", name: "Investment Income", icon: "TrendingUp", colour: "#6366F1",
    description: "Interest, dividends, gains and rent",
    subs: [
      ["interest", "Interest", "Percent", "Savings and deposit interest"],
      ["dividends", "Dividends", "ChartPie", "Dividends from shares and funds"],
      ["capital_gains", "Capital Gains", "ChartLine", "Profit from selling investments"],
      ["rental_income", "Rental Income", "KeyRound", "Rent from tenants or lodgers"],
    ],
  },
  {
    id: "pension", name: "Pension & Retirement", icon: "Armchair", colour: "#F59E0B",
    description: "Pension and retirement income",
    subs: [
      ["state_pension", "State Pension", "Landmark", "Government pension"],
      ["workplace_pension", "Workplace Pension", "Building", "Occupational pension payments"],
      ["private_pension", "Private Pension", "PiggyBank", "Personal pensions and annuities"],
    ],
  },
  {
    id: "benefits", name: "Benefits & Allowances", icon: "HandHelping", colour: "#3B82F6",
    description: "Government support and allowances",
    subs: [
      ["child_benefit", "Child Benefit", "Baby", "Child benefit and family allowances"],
      ["parental_pay", "Parental Leave Pay", "Blocks", "Maternity, paternity and parental pay"],
      ["unemployment", "Unemployment Benefit", "Umbrella", "Jobseeker's and unemployment payments"],
      ["sickness_benefit", "Sickness Benefit", "Thermometer", "Sickness and disability support"],
      ["housing_benefit", "Housing Benefit", "House", "Housing and rent support"],
      ["grants", "Grants & Scholarships", "GraduationCap", "Student grants, bursaries and scholarships"],
    ],
  },
  {
    id: "gifts_refunds", name: "Refunds & Reimbursements", icon: "Undo2", colour: "#8B5CF6",
    description: "Money coming back to you",
    subs: [
      ["tax_refund", "Tax Refund", "ReceiptText", "Tax rebates and refunds"],
      ["purchase_refunds", "Purchase Refunds", "Undo2", "Returns and refunded purchases"],
      ["reimbursements", "Expense Reimbursements", "Receipt", "Work expenses paid back to you"],
      ["cashback", "Cashback & Rewards", "BadgePercent", "Cashback, points and rewards"],
      ["insurance_payout", "Insurance Payouts", "ShieldCheck", "Insurance claims paid out"],
    ],
  },
  {
    id: "gifts_received", name: "Gifts Received", icon: "Gift", colour: "#EC4899",
    description: "Money given to you",
    subs: [
      ["cash_gifts", "Cash Gifts", "Banknote", "Birthday, wedding and festival gifts"],
      ["family_support_in", "Family Support", "HeartHandshake", "Help from family"],
      ["inheritance", "Inheritance", "ScrollText", "Inheritance and bequests"],
    ],
  },
  {
    id: "other_income", name: "Other Income", icon: "CirclePlus", colour: "#9CA3AF",
    description: "Anything else coming in",
    subs: [
      ["sold_items", "Sold Items", "Tag", "Selling things second-hand"],
      ["repayments", "Repayments from Friends", "Handshake", "Money friends pay you back"],
      ["prizes", "Prizes & Competitions", "Trophy", "Prizes, competitions and winnings"],
      ["misc_income", "Miscellaneous Income", "Coins", "Income that doesn't fit elsewhere"],
    ],
  },
];

function build(kind: Kind, groups: GroupDef[], startOrder: number): StaticCategory[] {
  const prefix = kind === "expense" ? "cat_exp_" : "cat_inc_";
  const out: StaticCategory[] = [];
  let order = startOrder;
  for (const g of groups) {
    const parentId = prefix + g.id;
    out.push({
      id: parentId, name: g.name, kind, parentId: null, iconKey: `Icon${g.icon}`, colour: g.colour,
      isSystemDefault: true, isImmutable: true, description: g.description, sortOrder: (order += 10),
    });
    for (const [id, name, icon, description] of g.subs) {
      out.push({
        id: prefix + id, name, kind, parentId, iconKey: `Icon${icon}`, colour: g.colour,
        isSystemDefault: true, isImmutable: true, description, sortOrder: (order += 10),
      });
    }
  }
  return out;
}

const EXPENSES = build("expense", EXPENSE_GROUPS, 0);
export const STATIC_DEFAULT_CATEGORIES: StaticCategory[] = [...EXPENSES, ...build("income", INCOME_GROUPS, 10_000)];

/**
 * The previous (v1) default categories, exactly as they were seeded. Used by the v2 migration to
 * recognise un-customised copies (same name / icon / colour) and to map them onto the new taxonomy by id.
 * Never edit this list.
 */
export const LEGACY_V1_DEFAULT_CATEGORIES: ReadonlyArray<
  Pick<StaticCategory, "id" | "name" | "kind" | "parentId" | "iconKey" | "colour">
> = [
  { id: "cat_exp_housing", name: "Housing & Shelter", kind: "expense", parentId: null, iconKey: "IconHome", colour: "#EF4444" },
  { id: "cat_exp_rent_mortgage", name: "Rent & Mortgage", kind: "expense", parentId: "cat_exp_housing", iconKey: "IconHomeCheck", colour: "#F87171" },
  { id: "cat_exp_home_maint", name: "Home Maintenance & Repairs", kind: "expense", parentId: "cat_exp_housing", iconKey: "IconWrench", colour: "#F87171" },
  { id: "cat_exp_utilities", name: "Utilities & Essential Services", kind: "expense", parentId: null, iconKey: "IconBolt", colour: "#8B5CF6" },
  { id: "cat_exp_electricity", name: "Electricity & Heating", kind: "expense", parentId: "cat_exp_utilities", iconKey: "IconFlame", colour: "#A78BFA" },
  { id: "cat_exp_water_waste", name: "Water & Waste Management", kind: "expense", parentId: "cat_exp_utilities", iconKey: "IconDroplet", colour: "#A78BFA" },
  { id: "cat_exp_internet", name: "Internet & Broadband", kind: "expense", parentId: "cat_exp_utilities", iconKey: "IconWifi", colour: "#A78BFA" },
  { id: "cat_exp_groceries", name: "Groceries & Supermarket", kind: "expense", parentId: null, iconKey: "IconShoppingCart", colour: "#F59E0B" },
  { id: "cat_exp_fresh_produce", name: "Fresh Markets & Organic", kind: "expense", parentId: "cat_exp_groceries", iconKey: "IconBasket", colour: "#FBBF24" },
  { id: "cat_exp_transportation", name: "Transportation & Vehicle", kind: "expense", parentId: null, iconKey: "IconCar", colour: "#3B82F6" },
  { id: "cat_exp_fuel", name: "Fuel & EV Charging", kind: "expense", parentId: "cat_exp_transportation", iconKey: "IconGasStation", colour: "#60A5FA" },
  { id: "cat_exp_transit", name: "Public Transit & Commute", kind: "expense", parentId: "cat_exp_transportation", iconKey: "IconTrain", colour: "#60A5FA" },
  { id: "cat_exp_entertainment", name: "Entertainment & Dining", kind: "expense", parentId: null, iconKey: "IconDeviceTv", colour: "#EC4899" },
  { id: "cat_exp_dining_out", name: "Restaurants & Takeaways", kind: "expense", parentId: "cat_exp_entertainment", iconKey: "IconCoffee", colour: "#F472B6" },
  { id: "cat_exp_streaming", name: "Streaming & Digital Media", kind: "expense", parentId: "cat_exp_entertainment", iconKey: "IconDeviceTv", colour: "#F472B6" },
  { id: "cat_exp_healthcare", name: "Healthcare & Medical", kind: "expense", parentId: null, iconKey: "IconHeart", colour: "#10B981" },
  { id: "cat_exp_pharmacy", name: "Pharmacy & Prescriptions", kind: "expense", parentId: "cat_exp_healthcare", iconKey: "IconPill", colour: "#34D399" },
  { id: "cat_exp_fitness", name: "Gym & Fitness Memberships", kind: "expense", parentId: "cat_exp_healthcare", iconKey: "IconActivity", colour: "#34D399" },
  { id: "cat_exp_debt_payments", name: "Debt & Credit Servicing", kind: "expense", parentId: null, iconKey: "IconCreditCard", colour: "#DC2626" },
  { id: "cat_inc_salary", name: "Salary & Employment Wages", kind: "income", parentId: null, iconKey: "IconBriefcase", colour: "#10B981" },
  { id: "cat_inc_bonus", name: "Bonuses & Commissions", kind: "income", parentId: "cat_inc_salary", iconKey: "IconAward", colour: "#34D399" },
  { id: "cat_inc_freelance", name: "Freelance & Business", kind: "income", parentId: null, iconKey: "IconLaptop", colour: "#06B6D4" },
  { id: "cat_inc_investments", name: "Investments & Dividends", kind: "income", parentId: null, iconKey: "IconTrendingUp", colour: "#6366F1" },
  { id: "cat_inc_gifts_refunds", name: "Gifts, Tax & Reimbursements", kind: "income", parentId: null, iconKey: "IconGift", colour: "#8B5CF6" },
];
