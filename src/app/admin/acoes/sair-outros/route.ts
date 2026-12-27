import { sameOrigin } from "@/admin/auth";
import { endOtherSessions } from "@/admin/end-others";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** "Sair dos outros aparelhos" in /admin/acesso: every other session ends; this device stays in. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  return endOtherSessions(request, adminEnv(), "/admin/acesso?saiu=1");
}
