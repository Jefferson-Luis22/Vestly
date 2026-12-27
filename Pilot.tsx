import React, { useEffect, useState } from "react";
import { shift } from "./logic";

type Visit = {
  day: string;
  started?: number;
  review?: boolean;
  mission?: boolean;
  complete?: boolean;
};
function read(key: string): Visit[] | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(saved) ? saved : null;
  } catch {
    return null;
  }
}
export function Pilot({ uid, today, total, complete, review, started }: any) {
  const key = "vestly:pilot:" + uid;
  const [visits, set] = useState(() => read(key));
  const [error, warn] = useState(false);
  function write(next: Visit[] | null) {
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
      set(next);
      warn(false);
    } catch {
      warn(true);
    }
  }
  const enabled = !!visits;
  useEffect(() => {
    if (!enabled) return;
    const current = read(key);
    if (!current) return;
    const visit: Visit = current.find((x) => x.day === today) || { day: today };
    if (review) visit.review = true;
    if (started != null) visit.started ??= started;
    if (total > 0) visit.mission = true;
    visit.complete = total > 0 && total === complete;
    write([...current.filter((x) => x.day !== today), visit].slice(-30));
  }, [today, enabled, review, started, total, complete]);
  const cohort = visits?.[0]?.day;
  function returned(n: number) {
    const target = shift(cohort!, n);
    return visits?.some((x) => x.day === target)
      ? "sim"
      : today <= target
        ? "em observação"
        : "não";
  }
  return (
    <details>
      <summary>Piloto de sete dias · opcional</summary>
      <p>
        Guarde neste navegador até 30 dias de indicadores desta conta. Sem envio
        externo ou conteúdo de estudo. Desativar apaga os indicadores.
      </p>
      <label>
        <input
          type="checkbox"
          checked={enabled}
          onChange={() => write(enabled ? null : [])}
        />{" "}
        Acompanhar meu uso neste aparelho
      </label>
      {error && (
        <p role="alert">
          Não foi possível alterar o armazenamento neste aparelho.
        </p>
      )}
      {cohort && visits && (
        <p>
          Retorno em 1 dia · {returned(1)}. Em 7 dias · {returned(7)}. Revisão
          iniciada em {visits.filter((x) => x.review).length} de {visits.length}{" "}
          dias de uso. Missões completas ·{" "}
          {visits.filter((x) => x.complete).length} de{" "}
          {visits.filter((x) => x.mission).length}.
          {visits.map((x) =>
            x.day === today && x.started != null
              ? " Início da revisão hoje em " + x.started + " s."
              : "",
          )}
        </p>
      )}
    </details>
  );
}
