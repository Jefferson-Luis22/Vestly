import { createClient } from "npm:@supabase/supabase-js@2.120.1";
export function secret(k: string) {
  const v = Deno.env.get(k);
  if (!v) throw Error(k);
  return v;
}
export function admin() {
  return createClient(
    secret("SUPABASE_URL"),
    secret("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false } },
  );
}
export function endpoint(fn: (r: Request, id: string) => Promise<unknown>) {
  Deno.serve(async (req) => {
    const origin = Deno.env.get("APP_ORIGIN");
    if (!origin || req.headers.get("origin") !== origin)
      return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers":
        "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Cache-Control": "no-store",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers });
    try {
      if (req.method !== "POST" || !req.headers.get("authorization"))
        throw Error();
      const {
        data: { user },
      } = await admin().auth.getUser(
        req.headers.get("authorization")!.replace(/^Bearer /, ""),
      );
      if (!user) return new Response(null, { status: 401, headers });
      return Response.json(await fn(req, user.id), { headers });
    } catch {
      return Response.json(
        { error: "Serviço indisponível ou entrada inválida." },
        { status: 400, headers },
      );
    }
  });
}
export async function bounded(req: Request, max: number) {
  const reader = req.body!.getReader(),
    buf = new Uint8Array(max);
  let n = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (n + value.length > max) {
      await reader.cancel();
      throw Error();
    }
    buf.set(value, n);
    n += value.length;
  }
  return buf.slice(0, n);
}
