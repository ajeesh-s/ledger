"use client";

import React from "react";
import {
  Tag,
  ShoppingCart,
  Home,
  Car,
  Heart,
  Apple,
  Key,
  Fuel,
  Tv,
  GraduationCap,
  Utensils,
  Briefcase,
  Gift,
  Plane,
  Sparkles,
  Building2,
  CreditCard,
  Shield,
  Receipt,
  Coffee,
  Flame,
  Shirt,
  Scissors,
  LifeBuoy,
  Film,
  Wifi,
  Bus,
  PiggyBank,
  Package,
  Phone,
  Dog,
  Stethoscope,
  Wrench,
} from "lucide-react";

export const CATEGORY_ICON_LIBRARY = [
  { key: "IconTag", label: "Tag / General", icon: Tag },
  { key: "IconShoppingCart", label: "Shopping / Groceries", icon: ShoppingCart },
  { key: "IconHome", label: "Housing / Rent", icon: Home },
  { key: "IconBurger", label: "Dining & Food", icon: Utensils },
  { key: "IconCoffee", label: "Coffee & Drinks", icon: Coffee },
  { key: "IconCar", label: "Automobile & Gas", icon: Car },
  { key: "IconGasStation", label: "Fuel & Station", icon: Fuel },
  { key: "IconBus", label: "Public Transport", icon: Bus },
  { key: "IconPlane", label: "Travel & Flights", icon: Plane },
  { key: "IconHeart", label: "Health & Fitness", icon: Heart },
  { key: "IconStethoscope", label: "Medical & Health", icon: Stethoscope },
  { key: "IconDeviceTv", label: "TV & Streaming", icon: Tv },
  { key: "IconMovie", label: "Movies & Cinema", icon: Film },
  { key: "IconWifi", label: "Internet & Utility", icon: Wifi },
  { key: "IconPhone", label: "Phone & Mobile", icon: Phone },
  { key: "IconSchool", label: "Education & Tuition", icon: GraduationCap },
  { key: "IconBriefcase", label: "Work & Salary", icon: Briefcase },
  { key: "IconBuildingBank", label: "Bank & Savings", icon: Building2 },
  { key: "IconCreditCard", label: "Cards & Debt", icon: CreditCard },
  { key: "IconPigMoney", label: "Investments", icon: PiggyBank },
  { key: "IconGift", label: "Gifts & Donations", icon: Gift },
  { key: "IconSparkles", label: "Personal Care", icon: Sparkles },
  { key: "IconScissors", label: "Salons & Barber", icon: Scissors },
  { key: "IconHanger", label: "Clothing & Fashion", icon: Shirt },
  { key: "IconApple", label: "Groceries / Fresh", icon: Apple },
  { key: "IconDog", label: "Pets & Care", icon: Dog },
  { key: "IconKey", label: "Rent & Mortgage", icon: Key },
  { key: "IconShield", label: "Insurance", icon: Shield },
  { key: "IconReceipt", label: "Bills & Taxes", icon: Receipt },
  { key: "IconFlame", label: "Heating & Gas", icon: Flame },
  { key: "IconTools", label: "Repairs & Maintenance", icon: Wrench },
  { key: "IconPackage", label: "Orders & Shipping", icon: Package },
];

const ICON_MAP = new Map(CATEGORY_ICON_LIBRARY.map((item) => [item.key, item.icon]));

interface CategoryAvatarProps {
  iconKey?: string | null | undefined;
  colour?: string | null | undefined;
  size?: number | string;
  radius?: number | string;
}

export function CategoryAvatar({
  iconKey = "IconTag",
  colour,
  size = 32,
  radius = "md",
}: CategoryAvatarProps) {
  const IconComponent = ICON_MAP.get(iconKey || "IconTag") || Tag;
  const numSize = typeof size === "number" ? size : 32;
  const iconSize = Math.max(14, Math.round(numSize * 0.5));
  // Category colour is user data; fall back to a neutral token when missing.
  const tint = colour || "var(--fg-3)";

  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center"
      style={{
        width: numSize,
        height: numSize,
        borderRadius: radius === "xl" ? "50%" : radius === "xs" ? 6 : Math.round(numSize * 0.3),
        backgroundColor: `color-mix(in srgb, ${tint} 14%, transparent)`,
        color: tint,
      }}
    >
      <IconComponent size={iconSize} strokeWidth={2} />
    </span>
  );
}
