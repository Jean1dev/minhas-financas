import { AppShell } from "@/components/app-shell";
import { listCategories } from "@/server/categories";
import { requireUser } from "@/server/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <AppShell userName={user.name} categories={await listCategories(user.id)}>
      {children}
    </AppShell>
  );
}
