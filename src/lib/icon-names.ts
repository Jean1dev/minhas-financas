export const ICON_NAMES = [
  "utensils", "beer", "coffee", "pizza", "shopping-cart", "shopping-bag", "shirt", "gift",
  "house", "lightbulb", "droplet", "wifi", "phone", "tv", "music", "gamepad",
  "car", "fuel", "bus", "bike", "plane", "wrench", "hammer", "briefcase",
  "heart-pulse", "pill", "dumbbell", "sparkles", "scissors", "baby", "users", "heart",
  "paw", "book", "graduation-cap", "laptop", "landmark", "receipt", "credit-card", "hand-coins",
  "wallet", "banknote", "piggy-bank", "trending-up", "shield", "star", "tag", "ellipsis",
] as const;

export type IconName = (typeof ICON_NAMES)[number];
