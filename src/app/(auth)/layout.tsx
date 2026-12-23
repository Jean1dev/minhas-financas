import { redirect } from "next/navigation";
import { getUser } from "@/server/session";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  if (await getUser()) redirect("/");
  return children;
}
