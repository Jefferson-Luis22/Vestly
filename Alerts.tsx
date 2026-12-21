import React from "react";
export async function disconnect(db: any) {
  if (!db || !("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager?.getSubscription();
  if (sub) {
    await sub.unsubscribe();
    await db.rpc("device", { subscription_data: sub.toJSON(), enabled: false });
  }
}
export function Alerts({ data, save, db }: any) {
  const key = import.meta.env.VITE_VAPID_PUBLIC;
  async function enable() {
    try {
      if (
        !key ||
        !db ||
        !("PushManager" in window) ||
        (await Notification.requestPermission()) !== "granted"
      )
        throw Error();
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) throw Error();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      const { error } = await db.rpc("device", {
        subscription_data: sub.toJSON(),
        enabled: true,
      });
      if (error) throw error;
      alert(
        "Inscrição registrada. Envios disponíveis apenas para teste autorizado.",
      );
    } catch {
      alert("Avisos indisponíveis. Consulte o cronograma dentro do Vestly.");
    }
  }
  return (
    <details>
      <summary>Lembretes do dia</summary>
      <p>
        No iPhone, instale na Tela de Início. A entrega depende do aparelho e da
        conexão. Você pode consultar o cronograma aqui a qualquer momento.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const text = String(
            new FormData(e.currentTarget).get("times"),
          ).trim();
          const summaries = text ? text.split(/[, ]+/) : [];
          if (summaries.some((x) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(x)))
            return alert("Use HH:mm");
          save({
            ...data,
            summaries: [...new Set(summaries)],
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          });
        }}
      >
        <label>
          Resumos diários · separe por vírgula ou apague para desligar
          <input
            name="times"
            defaultValue={data.summaries?.join(", ")}
            placeholder="07:00, 19:00"
          />
        </label>
        <button>Salvar horários e fuso</button>
      </form>
      <button onClick={enable}>Permitir neste dispositivo</button>
      <button onClick={() => disconnect(db)}>
        Desativar neste dispositivo
      </button>
    </details>
  );
}
