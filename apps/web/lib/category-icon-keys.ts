/**
 * Category avatar keys — pure parsing, no React and no icon imports, so it is safe to use anywhere.
 *
 * Stored `iconKey` formats (shared contract with the API and the default categories):
 *   - Icon avatar:  "Icon<LucideName>"  e.g. "IconShoppingCart" → lucide `ShoppingCart`
 *   - Emoji avatar: "emoji:<emoji>"     e.g. "emoji:🍕"
 *   - Legacy Tabler-style keys that were stored before lucide ("IconBurger", "IconPigMoney", …)
 *     keep rendering through LEGACY_ICON_ALIASES.
 * Anything unknown falls back to the Tag icon.
 */

export const FALLBACK_ICON = "Tag";
export const DEFAULT_ICON_KEY = "IconTag";
export const EMOJI_PREFIX = "emoji:";

/**
 * Legacy (Tabler-style) key → lucide export name. Only names that differ from lucide need an entry:
 * "IconWallet" already resolves to lucide `Wallet` without one.
 */
export const LEGACY_ICON_ALIASES: Readonly<Record<string, string>> = {
  // Keys stored by earlier versions of the default categories and the old 32-icon picker.
  IconHome: "House",
  IconHomeCheck: "KeyRound",
  IconBurger: "Utensils",
  IconGasStation: "Fuel",
  IconDeviceTv: "Tv",
  IconMovie: "Film",
  // Note: "IconSchool" is NOT aliased (the old picker drew a graduation cap): lucide `School` exists and
  // the contract says a real lucide name always wins. Same for Flower, Building, Brush, Diamond.
  IconBuildingBank: "Landmark",
  IconPigMoney: "PiggyBank",
  IconHanger: "Shirt",
  IconTools: "Wrench",
  IconBasket: "ShoppingBasket",
  // These two deliberately shadow lucide names (lucide `Train` is a tram, `Bolt` a nut): old data meant these.
  IconTrain: "TrainFront",
  IconBolt: "Zap",
  IconBarbell: "Dumbbell",
  IconBook2: "BookOpen",
  IconCash: "Banknote",
  IconCertificate: "ScrollText",
  IconChalkboard: "Presentation",
  IconDeviceDesktop: "Monitor",
  IconDeviceGamepad2: "Gamepad2",
  IconDeviceGamepad: "Gamepad",
  IconLifebuoy: "LifeBuoy",
  IconParking: "SquareParking",
  IconRefresh: "RefreshCw",
  IconToolsKitchen2: "UtensilsCrossed",
  IconToolsKitchen: "UtensilsCrossed",
  // lucide-react aliases of icons that were renamed in lucide 1.x (both names are exports).
  IconSmile: "FaceSlightlySmiling",
  IconBuilding2: "BuildingComplex",
  IconTrash2: "Trash",
  IconPalmtree: "TreePalm",
  IconStars: "Sparkles",
  IconCircleHelp: "CircleQuestionMark",
  IconWaves: "WavesHorizontal",
  IconBookMarked: "BookBookmark",
  IconPodcast: "MicSignal",
  IconForkKnife: "Utensils",
  // Other common Tabler names, in case they were typed into the API directly.
  IconDeviceMobile: "Smartphone",
  IconDeviceLaptop: "Laptop",
  IconBabyCarriage: "Baby",
  IconPaw: "PawPrint",
  IconBuildingStore: "Store",
  IconCoin: "Coins",
  IconCurrencyDollar: "DollarSign",
  IconCurrencyEuro: "Euro",
  IconCurrencyPound: "PoundSterling",
  IconReceipt2: "ReceiptText",
  IconPlant: "Sprout",
  IconPlant2: "Sprout",
  IconBeach: "TreePalm",
  IconWorld: "Globe",
  IconMedicalCross: "Cross",
  IconFirstAidKit: "BriefcaseMedical",
  IconBallFootball: "Volleyball",
  IconSwimming: "WavesLadder",
  IconRun: "Footprints",
  IconYoga: "PersonStanding",
  IconMoodKid: "Baby",
  IconMoodSmile: "FaceSlightlySmiling",
  IconBottle: "Milk",
  IconGlass: "GlassWater",
  IconGlassFull: "Wine",
  IconCup: "CupSoda",
  IconMeat: "Beef",
  IconIceCream: "IceCreamCone",
  IconToolsKitchen3: "UtensilsCrossed",
  IconSteeringWheel: "CarFront",
  IconTaxi: "CarTaxiFront",
  IconSubway: "TrainFront",
  IconBulb: "Lightbulb",
  IconTemperature: "Thermometer",
  IconBallpen: "PenLine",
  IconConfetti: "PartyPopper",
  IconBuildingChurch: "Church",
  IconBuildingMosque: "Mosque",
  IconUsersGroup: "Users",
  IconFriends: "Users",
  IconHeartbeat: "HeartPulse",
  IconDental: "FaceSlightlySmiling",
  IconVaccine: "Syringe",
  IconPills: "Pill",
  IconEyeglass: "Glasses",
  IconEyeglass2: "Glasses",
  IconShoe: "Footprints",
  IconJewelry: "Gem",
  IconWashMachine: "WashingMachine",
  IconCut: "Scissors",
  IconCreditCardPay: "CreditCard",
  IconPercentage: "Percent",
  IconFileInvoice: "FileText",
  IconReportMoney: "ReceiptText",
  IconZzz: "Moon",
};

export type ParsedAvatarKey =
  | { kind: "emoji"; emoji: string }
  | { kind: "icon"; name: string };

/** First user-perceived character (grapheme), so "👨‍👩‍👧" stays whole and junk after it is dropped. */
export function firstGrapheme(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  const Seg = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (Seg) {
    for (const { segment } of new Seg(undefined, { granularity: "grapheme" }).segment(trimmed)) return segment;
  }
  return Array.from(trimmed)[0] ?? "";
}

const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/** True when the text looks like an emoji (pictograph or flag), not plain letters. */
export function isEmoji(text: string): boolean {
  return !!text && EMOJI_RE.test(text);
}

/** Lucide export name from an `Icon<Name>` key, resolving legacy aliases. Null for emoji keys. */
export function iconNameFromKey(key: string | null | undefined): string | null {
  const parsed = parseAvatarKey(key);
  return parsed.kind === "icon" ? parsed.name : null;
}

/**
 * Parse any stored iconKey. Never throws; unknown or empty keys come back as the fallback icon name
 * (whether that name is a real lucide icon is checked by the renderer, which falls back to Tag).
 */
export function parseAvatarKey(key: string | null | undefined): ParsedAvatarKey {
  const raw = (key ?? "").trim();
  if (raw.startsWith(EMOJI_PREFIX)) {
    const emoji = firstGrapheme(raw.slice(EMOJI_PREFIX.length));
    return isEmoji(emoji) ? { kind: "emoji", emoji } : { kind: "icon", name: FALLBACK_ICON };
  }
  if (!raw) return { kind: "icon", name: FALLBACK_ICON };
  const alias = LEGACY_ICON_ALIASES[raw];
  if (alias) return { kind: "icon", name: alias };
  const name = raw.startsWith("Icon") ? raw.slice(4) : raw;
  return { kind: "icon", name: /^[A-Z][A-Za-z0-9]*$/.test(name) ? name : FALLBACK_ICON };
}

export function iconKeyFor(lucideName: string): string {
  return `Icon${lucideName}`;
}

export function emojiKeyFor(emoji: string): string {
  return `${EMOJI_PREFIX}${emoji}`;
}

/** Normalises a stored key to its canonical form (legacy alias → current lucide key). */
export function canonicalAvatarKey(key: string | null | undefined): string {
  const parsed = parseAvatarKey(key);
  return parsed.kind === "emoji" ? emojiKeyFor(parsed.emoji) : iconKeyFor(parsed.name);
}

/* ── Validation (mirrors apps/api/src/routes/v1/validation.ts iconKeyField) ── */

export const ICON_KEY_RE = /^Icon[A-Za-z0-9]{1,48}$/;
export const EMOJI_KEY_RE =
  /^emoji:(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?[\u{E0020}-\u{E007F}]*(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?){0,4})$/u;
export const MAX_ICON_KEY_LENGTH = 32;

/** True when the API will accept this iconKey ("Icon<Name>" or "emoji:<one emoji>"). */
export function isValidAvatarKey(key: string): boolean {
  return ICON_KEY_RE.test(key) || (key.length <= MAX_ICON_KEY_LENGTH && EMOJI_KEY_RE.test(key));
}
