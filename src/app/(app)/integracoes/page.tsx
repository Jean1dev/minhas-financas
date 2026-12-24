import type { Metadata } from "next";
import { TokenManager } from "@/components/token-manager";
import { listApiTokens } from "@/server/api-tokens";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Integrações" };

export default async function IntegrationsPage() {
  const user = await requireUser();
  return <TokenManager tokens={await listApiTokens(user.id)} />;
}
