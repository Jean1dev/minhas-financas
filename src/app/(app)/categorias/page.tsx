import type { Metadata } from "next";
import { CategoryManager } from "@/components/category-manager";
import { listCategories } from "@/server/categories";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Categorias" };

export default async function CategoriesPage() {
  const user = await requireUser();
  return <CategoryManager categories={await listCategories(user.id)} />;
}
