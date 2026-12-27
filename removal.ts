import type { SupabaseClient } from "@supabase/supabase-js";

const login = "Saia e entre novamente com sua senha para excluir a conta.";
const failed =
  "Não foi possível confirmar a exclusão. Confira a conta antes de tentar novamente.";

export async function removeAccount(
  db: SupabaseClient,
  uid: string,
  token: string,
) {
  try {
    const { data } = await db.auth.getClaims(token);
    const now = Date.now() / 1000;
    if (
      data?.claims.sub !== uid ||
      !data.claims.amr?.some(
        (m) =>
          typeof m === "object" &&
          m?.method === "password" &&
          m.timestamp >= now - 270 &&
          m.timestamp <= now + 30,
      )
    )
      return login;

    const check = await db.rpc("check_vestly_removal");
    // A base anterior à migração 01200 ainda não expõe a pré-verificação.
    if (
      check.error?.code !== "PGRST202" &&
      (check.error || check.data !== uid)
    ) {
      return check.error?.message === "Pedido vinculado"
        ? "Há um pedido vinculado à conta. Solicite a exclusão pelo atendimento."
        : check.error?.message === "Entre novamente"
          ? login
          : failed;
    }

    const storage = db.storage.from("vestly-backups");
    const path = uid + "/copia.json";
    const files = await storage.list(uid, { search: "copia.json" });
    if (files.error || !files.data) return failed;
    let backup: Blob | null = null;
    if (files.data.some((file) => file.name === "copia.json")) {
      backup = (await storage.download(path)).data;
      if (!backup)
        return "Não foi possível ler a cópia privada. Exclusão cancelada.";
    }
    try {
      if (backup && (await storage.remove([path])).error) throw Error();
      if (!(await db.rpc("remove_vestly_account")).error) return null;
    } catch {
      // A resposta pode ter se perdido após a remoção no Storage.
    }
    if (backup) {
      const warn = failed + " A cópia privada pode ter sido removida.";
      try {
        const restored = await storage.upload(path, backup, {
          contentType: "application/json",
          upsert: false,
        });
        return restored.error
          ? warn
          : failed + " A cópia privada foi restaurada.";
      } catch {
        return warn;
      }
    }
    return failed;
  } catch {
    return failed;
  }
}
