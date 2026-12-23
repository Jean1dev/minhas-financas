import type { EntryType } from "@/db/schema";
import type { IconName } from "./icon-names";

type DefaultCategory = { name: string; icon: IconName; color: string };

export const DEFAULT_CATEGORIES: Record<EntryType, DefaultCategory[]> = {
  expense: [
    { name: "Bares e restaurantes", icon: "beer", color: "#626491" },
    { name: "Roupas", icon: "shirt", color: "#ff8258" },
    { name: "Dívidas e empréstimos", icon: "hand-coins", color: "#ff6c6c" },
    { name: "Educação", icon: "graduation-cap", color: "#6470ba" },
    { name: "Lazer e hobbies", icon: "gamepad", color: "#b8e64c" },
    { name: "Família e filhos", icon: "baby", color: "#a6e88b" },
    { name: "Alimentação", icon: "utensils", color: "#e274a8" },
    { name: "Presentes e doações", icon: "gift", color: "#6b6fff" },
    { name: "Mercado", icon: "shopping-cart", color: "#ff8a72" },
    { name: "Saúde", icon: "heart-pulse", color: "#72b4ff" },
    { name: "Casa", icon: "house", color: "#8193ff" },
    { name: "Investimentos", icon: "trending-up", color: "#ff70a1" },
    { name: "Outros", icon: "ellipsis", color: "#b3b3b3" },
    { name: "Cuidados pessoais", icon: "sparkles", color: "#ff676d" },
    { name: "Pets", icon: "paw", color: "#ffbe57" },
    { name: "Compras", icon: "shopping-bag", color: "#f67cff" },
    { name: "Assinaturas e serviços", icon: "tv", color: "#c671e4" },
    { name: "Impostos e Taxas", icon: "landmark", color: "#ff977c" },
    { name: "Transporte", icon: "car", color: "#51bcff" },
    { name: "Viagem", icon: "plane", color: "#ff6b6b" },
    { name: "Trabalho", icon: "briefcase", color: "#446ff5" },
  ],
  income: [
    { name: "Investimentos", icon: "trending-up", color: "#24b38a" },
    { name: "Empréstimos", icon: "hand-coins", color: "#27c498" },
    { name: "Outras receitas", icon: "piggy-bank", color: "#2bdca9" },
    { name: "Salário", icon: "wallet", color: "#2ee8b3" },
  ],
};
