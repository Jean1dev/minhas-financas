import {
  Baby, Banknote, Beer, Bike, Book, Briefcase, Bus, Car, Coffee, CreditCard, Droplet, Dumbbell, Ellipsis, Fuel,
  Gamepad2, Gift, GraduationCap, Hammer, HandCoins, Heart, HeartPulse, House, Landmark, Laptop, Lightbulb, Music,
  PawPrint, Phone, PiggyBank, Pill, Pizza, Plane, Receipt, Scissors, Shield, Shirt, ShoppingBag, ShoppingCart,
  Sparkles, Star, Tag, TrendingUp, Tv, Users, Utensils, Wallet, Wifi, Wrench, type LucideIcon,
} from "lucide-react";
import type { IconName } from "@/lib/icon-names";

export const ICONS: Record<IconName, LucideIcon> = {
  utensils: Utensils, beer: Beer, coffee: Coffee, pizza: Pizza, "shopping-cart": ShoppingCart,
  "shopping-bag": ShoppingBag, shirt: Shirt, gift: Gift, house: House, lightbulb: Lightbulb, droplet: Droplet,
  wifi: Wifi, phone: Phone, tv: Tv, music: Music, gamepad: Gamepad2, car: Car, fuel: Fuel, bus: Bus, bike: Bike,
  plane: Plane, wrench: Wrench, hammer: Hammer, briefcase: Briefcase, "heart-pulse": HeartPulse, pill: Pill,
  dumbbell: Dumbbell, sparkles: Sparkles, scissors: Scissors, baby: Baby, users: Users, heart: Heart,
  paw: PawPrint, book: Book, "graduation-cap": GraduationCap, laptop: Laptop, landmark: Landmark,
  receipt: Receipt, "credit-card": CreditCard, "hand-coins": HandCoins, wallet: Wallet, banknote: Banknote,
  "piggy-bank": PiggyBank, "trending-up": TrendingUp, shield: Shield, star: Star, tag: Tag, ellipsis: Ellipsis,
};

/** Preto ou branco, o que contrastar melhor com a cor de fundo. */
function inkFor(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? "#10201a" : "#ffffff";
}

export function CategoryIcon({ icon, color }: { icon: string | null; color: string }) {
  const Icon = ICONS[icon as IconName] ?? Ellipsis;
  return (
    <span
      aria-hidden
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl"
      style={{ background: color, color: inkFor(color) }}
    >
      <Icon size={20} />
    </span>
  );
}
