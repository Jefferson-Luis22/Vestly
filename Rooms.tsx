import React, { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import "./rooms.css";

type Room = {
  room: string;
  title: string;
  host: boolean;
  code: string | null;
  expires: string | null;
  visible: boolean;
  subject: boolean;
  ranking: boolean;
};
type Member = {
  alias: string;
  name: string;
  me: boolean;
  host: boolean;
  status: string | null;
  sub: string | null;
  provisional: number | null;
  remaining: number | null;
  seconds: number | null;
};

function invitation(link: string) {
  try {
    const url = new URL(link);
    if (
      url.origin !== location.origin ||
      url.pathname !== location.pathname ||
      url.username ||
      url.password
    )
      return null;
    const code =
      new URLSearchParams(url.hash.slice(1)).get("sala") ??
      url.searchParams.get("sala");
    return code && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(code)
      ? code
      : null;
  } catch {
    return null;
  }
}

function duration(seconds: number) {
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

const confirmations: Record<string, string> = {
  remove: "Remover o participante e invalidar o convite atual?",
  transfer:
    "Transferir a sala para este participante? Você perderá a administração e o convite será substituído.",
  delete:
    "Excluir a sala para todos? Os registros individuais de estudo serão mantidos.",
  leave: "Sair da sala? Para voltar, peça um novo convite ao anfitrião.",
  rotate: "Invalidar o link atual e gerar um novo convite?",
};

export function Rooms({
  db,
  activity,
}: {
  db: SupabaseClient | null;
  activity?: number | null;
}) {
  const [rooms, setRooms] = useState<Room[]>([]),
    [room, selectRoom] = useState(""),
    [members, setMembers] = useState<Member[]>([]),
    [period, setPeriod] = useState("day"),
    [notice, setNotice] = useState(""),
    [unavailable, setUnavailable] = useState(false),
    [busy, setBusy] = useState(false),
    [form, setForm] = useState(() => (invitation(location.href) ? "join" : "")),
    [link, setLink] = useState(() =>
      invitation(location.href) ? location.href : "",
    ),
    [received, setReceived] = useState(0),
    [now, setNow] = useState(0);
  const pending = useRef(false);
  const current = rooms.find((x) => x.room === room);

  async function rpc<T>(
    op: string,
    args: Record<string, unknown> = {},
    signal?: AbortSignal,
  ): Promise<T> {
    const request = db!.rpc("rooms", { op, args });
    if (signal) request.abortSignal(signal);
    const { data, error } = await request;
    if (error || data == null) throw Error();
    return data;
  }

  useEffect(() => {
    if (invitation(location.href))
      history.replaceState(history.state, "", location.pathname);
  }, []);

  useEffect(() => {
    if (!db || busy) return;
    let live = true;
    let request: AbortController | undefined;
    async function refresh() {
      if (pending.current || request || document.hidden) return;
      request = new AbortController();
      const timeout = window.setTimeout(() => request?.abort(), 15000);
      try {
        const list = await rpc<Room[]>("list", {}, request.signal);
        const selected = list.some((x) => x.room === room);
        const people = selected
          ? await rpc<Member[]>("view", { room, period }, request.signal)
          : [];
        if (live && !pending.current) {
          // A RPC anterior só devolve o código ao anfitrião.
          setRooms(
            list.map((x) => ({ ...x, host: x.host ?? Boolean(x.code) })),
          );
          setMembers(people);
          setUnavailable(false);
          setReceived(performance.now());
          setNow(performance.now());
          if (room && !selected) {
            selectRoom("");
            setNotice("Você não participa mais desta sala.");
          }
        }
      } catch {
        if (live && !pending.current) {
          setRooms([]);
          setMembers([]);
          setUnavailable(true);
        }
      } finally {
        clearTimeout(timeout);
        request = undefined;
      }
    }
    const disconnect = () => {
      request?.abort();
      setUnavailable(true);
      setMembers([]);
      setRooms([]);
    };
    const interval = setInterval(refresh, 20000);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", disconnect);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    void refresh();
    return () => {
      live = false;
      request?.abort();
      clearInterval(interval);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", disconnect);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [db, room, period, busy, activity]);

  useEffect(() => {
    if (!members.some((x) => x.remaining)) return;
    const interval = setInterval(() => setNow(performance.now()), 1000);
    return () => clearInterval(interval);
  }, [members]);

  async function act(op: string, args: Record<string, unknown> = {}) {
    if (pending.current || (confirmations[op] && !confirm(confirmations[op])))
      return;
    pending.current = true;
    setBusy(true);
    setNotice("");
    try {
      if (op === "join") {
        const code = invitation(link);
        if (!code) {
          setNotice("Use um link de convite válido deste Vestly.");
          return;
        }
        args.code = code;
        const title = await rpc<string>("preview", { code });
        if (
          !confirm(
            "Entrar em “" +
              title +
              "”? Apenas seu apelido será exibido inicialmente.",
          )
        )
          return;
      }
      const result = await rpc<string | boolean>(op, {
        room: room || null,
        ...args,
      });
      setMembers([]);
      setRooms([]);
      if (op === "create" || op === "join") selectRoom(String(result));
      if (op === "delete" || op === "leave") selectRoom("");
      if (op === "rotate")
        setNotice(
          "Convite substituído. O link anterior não permite novas entradas.",
        );
      if (op === "join") setLink("");
      setForm("");
    } catch {
      setNotice(
        op === "join"
          ? "Não foi possível entrar. Confira sua conexão ou solicite outro convite. O link pode ter expirado ou já ter sido usado."
          : "Alteração não confirmada. Confira sua conexão e suas permissões antes de repetir.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function copyInvite(code: string) {
    const url = new URL(location.pathname, location.origin);
    url.hash = "sala=" + code;
    try {
      await navigator.clipboard.writeText(url.href);
      setNotice("Link copiado. Envie em particular para uma pessoa.");
    } catch {
      prompt("Copie seu convite privado", url.href);
    }
  }

  const elapsed = Math.max(0, Math.floor((now - received) / 1000));
  const rank = members
    .filter((x) => x.seconds !== null)
    .sort((x, y) => y.seconds! - x.seconds!);
  if (!db) return null;
  return (
    <section className="study-rooms" aria-label="Salas privadas de estudo">
      <h3>Salas privadas de estudo</h3>
      <p>
        Compartilhe uma sessão com colegas. Por padrão, os membros veem apenas
        seu apelido.
      </p>
      <div role="status">
        {unavailable && (
          <p>Salas indisponíveis. Vamos tentar reconectar automaticamente.</p>
        )}
        {notice && <p>{notice}</p>}
      </div>
      <fieldset disabled={busy} aria-busy={busy}>
        <div className="line">
          <button
            aria-expanded={form === "create"}
            onClick={() => setForm(form === "create" ? "" : "create")}
          >
            Criar sala
          </button>
          <button
            aria-expanded={form === "join"}
            onClick={() => setForm(form === "join" ? "" : "join")}
          >
            Entrar com link privado
          </button>
        </div>
        {form && (
          <form
            key={form}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void act(form, {
                nick: String(data.get("nick")).trim(),
                title: data.get("title"),
              });
            }}
          >
            {form === "create" ? (
              <label>
                Nome da sala
                <input name="title" required maxLength={80} pattern=".*\S.*" />
              </label>
            ) : (
              <label>
                Link privado
                <input
                  type="url"
                  required
                  autoComplete="off"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                />
              </label>
            )}
            <label>
              Apelido visível aos participantes
              <input name="nick" required maxLength={40} pattern=".*\S.*" />
            </label>
            <div className="line">
              <button className="primary">
                {form === "join" ? "Conferir convite" : "Confirmar criação"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setForm("");
                  setLink("");
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
        <div className="line">
          {rooms.map((x) => (
            <button
              key={x.room}
              aria-pressed={room === x.room}
              className={room === x.room ? "primary" : ""}
              onClick={() => {
                setMembers([]);
                selectRoom(room === x.room ? "" : x.room);
                setNotice("");
              }}
            >
              {x.title}
            </button>
          ))}
        </div>
        {current && (
          <>
            <h3>{current.title}</h3>
            {current.host ? (
              <>
                <p>
                  {current.expires
                    ? "Um convidado por link. O convite é trocado após cada entrada e vence em 24 horas."
                    : "Compartilhe em privado e revogue o link após a entrada."}
                </p>
                {current.expires && (
                  <small>
                    Válido até{" "}
                    {new Date(current.expires).toLocaleString("pt-BR")}
                  </small>
                )}
                <div className="line">
                  {current.code && (
                    <button onClick={() => copyInvite(current.code!)}>
                      Copiar link de convite
                    </button>
                  )}
                  <button onClick={() => act("rotate")}>
                    {current.code
                      ? "Revogar link de convite"
                      : "Gerar novo convite"}
                  </button>
                </div>
                <details>
                  <summary>Administrar sala</summary>
                  <button
                    onClick={() => {
                      const title = prompt("Novo nome", current.title)?.trim();
                      if (title && title.length <= 80)
                        void act("rename", { title });
                      else if (title) setNotice("Use até 80 caracteres.");
                    }}
                  >
                    Renomear
                  </button>
                  <button onClick={() => act("delete")}>Excluir sala</button>
                </details>
              </>
            ) : (
              <button onClick={() => act("leave")}>Sair da sala</button>
            )}
            <fieldset className="room-privacy">
              <legend>Privacidade nesta sala</legend>
              {(["visible", "subject", "ranking"] as const).map(
                (key, index) => (
                  <label key={key}>
                    <input
                      type="checkbox"
                      checked={!!current[key]}
                      disabled={key === "subject" && !current.visible}
                      onChange={(e) =>
                        act("privacy", {
                          visible: current.visible,
                          subject: current.subject,
                          ranking: current.ranking,
                          [key]: e.target.checked,
                        })
                      }
                    />
                    {
                      [
                        "Mostrar presença e cronômetro",
                        "Mostrar disciplina junto com a presença",
                        "Participar do ranking a partir de agora",
                      ][index]
                    }
                  </label>
                ),
              )}
            </fieldset>
            <h3>Participantes · {members.length}</h3>
            <p>
              Atualização a cada 20 segundos. O tempo em curso é provisório.
            </p>
            <div className="room-members">
              {members.map((x) => {
                const extra = Math.min(x.remaining ?? 0, elapsed);
                return (
                  <article key={x.alias}>
                    <span aria-hidden="true">
                      {Array.from(x.name)[0]?.toUpperCase()}
                    </span>
                    <strong>
                      {x.name}
                      {x.me && " (você)"}
                    </strong>
                    {x.host && <small>Anfitrião</small>}
                    <div>
                      {x.remaining !== null && extra === x.remaining
                        ? "Pausado"
                        : x.status || "Presença privada"}
                    </div>
                    {x.sub && <small>{x.sub}</small>}
                    {x.provisional != null && (
                      <time>{duration(x.provisional + extra)}</time>
                    )}
                    {current.host && !x.me && (
                      <>
                        <button
                          onClick={() => act("remove", { alias: x.alias })}
                        >
                          Remover
                        </button>
                        <button
                          onClick={() => act("transfer", { alias: x.alias })}
                        >
                          Transferir administração
                        </button>
                      </>
                    )}
                  </article>
                );
              })}
            </div>
            <h3>Ranking da sala</h3>
            <label>
              Horário de São Paulo · sessões concluídas
              <select
                value={period}
                onChange={(e) => {
                  setMembers([]);
                  setPeriod(e.target.value);
                }}
              >
                <option value="day">Hoje</option>
                <option value="week">Semana</option>
                <option value="month">Mês</option>
              </select>
            </label>
            {rank.length === 0 && (
              <p>Ninguém optou por participar do ranking.</p>
            )}
            {rank.map((x) => (
              <p className={x.me ? "active" : ""} key={x.alias}>
                {rank.findIndex((y) => y.seconds === x.seconds) + 1}º · {x.name}{" "}
                · {duration(x.seconds!)}
              </p>
            ))}
          </>
        )}
      </fieldset>
    </section>
  );
}
