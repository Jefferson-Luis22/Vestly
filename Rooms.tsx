import React, { useState, useEffect } from "react";
export function Rooms({ db }: any) {
  const [rooms, R] = useState<any[]>([]),
    [room, S] = useState(""),
    [people, P] = useState<any[]>([]),
    [period, T] = useState("day"),
    [error, E] = useState("");
  async function rpc(op: string, args: any = {}) {
    const { data, error } = await db.rpc("rooms", { op, args });
    if (error || data == null) throw Error();
    return data;
  }
  const current = rooms.find((x) => x.room === room);
  useEffect(() => {
    if (!db) return;
    let live = true;
    async function load() {
      try {
        const list = await rpc("list"),
          members =
            room && list.some((x: any) => x.room === room)
              ? await rpc("view", { room, period })
              : [];
        if (live) {
          R(list);
          P(members);
          E("");
        }
      } catch {
        if (live) {
          R([]);
          P([]);
          E("Salas indisponíveis. Confira a conexão e a configuração.");
        }
      }
    }
    load();
    const i = setInterval(load, 20000);
    return () => {
      live = false;
      clearInterval(i);
    };
  }, [room, period, db]);
  async function act(op: string, args: any = {}) {
    try {
      if (op === "create" || op === "join") {
        if (op === "join") {
          args.code = prompt("Código privado");
          if (
            !args.code ||
            !confirm(
              "Entrar em " +
                (await rpc("preview", args)) +
                "? Os membros verão seu apelido. Presença, matéria e ranking começam desligados.",
            )
          )
            return;
        } else {
          args.title = prompt("Nome da sala");
          if (!args.title) return;
        }
        args.nick = prompt("Apelido visível aos membros");
        if (!args.nick) return;
      } else if (
        ["delete", "remove", "transfer", "leave", "rotate"].includes(op) &&
        !confirm("Confirmar alteração na sala?")
      )
        return;
      const value = await rpc(op, { room, ...args });
      const list = await rpc("list");
      R(list);
      E("");
      const id = ["join", "create"].includes(op) ? value : room;
      P([]);
      if (list.some((x: any) => x.room === id)) {
        S(id);
        P(await rpc("view", { room: id, period }));
      } else S("");
    } catch {
      E("Confira o código, a conexão e suas permissões.");
    }
  }
  const rank = people
    .filter((x) => x.seconds !== null)
    .sort((x, y) => y.seconds - x.seconds);
  return (
    <section>
      <h3>Minhas salas</h3>
      {!db ? (
        <p>Entre em uma conta online para estudar em grupo.</p>
      ) : (
        <>
          <p role="status">{error}</p>
          <button onClick={() => act("create")}>Criar sala</button>
          <button onClick={() => act("join")}>Entrar numa sala</button>
          {rooms.map((x) => (
            <button
              key={x.room}
              className={room === x.room ? "primary" : ""}
              onClick={() => {
                P([]);
                S(x.room);
              }}
            >
              {x.title}
            </button>
          ))}
          {current && (
            <>
              <h3>{current.title}</h3>
              {current.code ? (
                <>
                  <p>Código privado · {current.code}</p>
                  <button onClick={() => act("rotate")}>Revogar código</button>
                  <button
                    onClick={() => {
                      const title = prompt("Novo nome");
                      if (title) act("rename", { title });
                    }}
                  >
                    Renomear
                  </button>
                  <button onClick={() => act("delete")}>Excluir sala</button>
                </>
              ) : (
                <button onClick={() => act("leave")}>Sair da sala</button>
              )}
              {["visible", "subject", "ranking"].map((k, i) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={!!current[k]}
                    onChange={(e) =>
                      act("privacy", {
                        visible: current.visible,
                        subject: current.subject,
                        ranking: current.ranking,
                        [k]: e.target.checked,
                      })
                    }
                  />
                  {
                    [
                      "Mostrar presença",
                      "Mostrar matéria quando visível",
                      "Participar do ranking a partir de agora",
                    ][i]
                  }
                </label>
              ))}
              {people.map((x) => (
                <p key={x.alias}>
                  {x.name.slice(0, 1).toUpperCase()} · {x.name} {x.status}{" "}
                  {x.sub}
                  {x.provisional != null && (
                    <small>
                      {" "}
                      · {Math.floor(x.provisional / 60)} min provisórios
                    </small>
                  )}
                  {current.code && !x.me && (
                    <>
                      <button onClick={() => act("remove", { alias: x.alias })}>
                        Remover
                      </button>
                      <button
                        onClick={() => act("transfer", { alias: x.alias })}
                      >
                        Transferir administração
                      </button>
                    </>
                  )}
                </p>
              ))}
              <h3>Ranking da sala</h3>
              <label>
                Horário de São Paulo · sessões concluídas
                <select
                  value={period}
                  onChange={(e) => {
                    P([]);
                    T(e.target.value);
                  }}
                >
                  <option value="day">Hoje</option>
                  <option value="week">Semana</option>
                  <option value="month">Mês</option>
                </select>
              </label>
              {rank.map((x) => (
                <p className={x.me ? "active" : ""} key={x.alias}>
                  {rank.findIndex((y) => y.seconds === x.seconds) + 1}º ·{" "}
                  {x.name} · {Math.floor(x.seconds / 60)} min
                </p>
              ))}
            </>
          )}
        </>
      )}
    </section>
  );
}
