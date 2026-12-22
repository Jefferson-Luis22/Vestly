import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Play,
  Plus,
  Users,
} from "lucide-react";
import { Mountain } from "./art";
import { daily, finishTask, type Task } from "./dailyReview";
import { dateKey, gradedCard, norm, shift } from "./logic";
import { Pilot } from "./Pilot";
import "./today.css";

const label = (r: any) =>
  [r.sub, r.topic || r.title].filter(Boolean).join(" · ") || "Revisão";
const br = (x: string) => x.split("-").reverse().join("/");
const mins = (n: number) => {
  const m = Math.round(n);
  return m < 60
    ? m + " min"
    : Math.floor(m / 60) + "h" + (m % 60 ? " " + (m % 60) + " min" : "");
};

function StudyTogether({ db, go }: any) {
  const [people, set] = useState<string[] | null>();
  useEffect(() => {
    if (!db) return;
    let seq = 0;
    async function load() {
      const own = ++seq;
      set(undefined);
      if (document.hidden || !navigator.onLine) return;
      try {
        const list = await db.rpc("rooms", { op: "list", args: {} });
        if (list.error || !Array.isArray(list.data)) throw Error();
        const summaries = await Promise.all(
          list.data.slice(0, 3).map(async (room: any) => {
            const res = await db.rpc("rooms", {
              op: "view",
              args: { room: room.room, period: "day" },
            });
            if (res.error || !Array.isArray(res.data)) return [];
            return res.data
              .filter(
                (x: any) =>
                  !x.me && x.status === "Estudando agora" && x.remaining > 0,
              )
              .map(
                (x: any) =>
                  x.name + " · " + room.title + (x.sub ? " · " + x.sub : ""),
              );
          }),
        );
        if (seq === own) set(summaries.flat().slice(0, 3));
      } catch {
        if (seq === own) set(null);
      }
    }
    const timer = setInterval(load, 30000);
    void load();
    document.addEventListener("visibilitychange", load);
    window.addEventListener("offline", load);
    window.addEventListener("online", load);
    return () => {
      seq++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("offline", load);
      window.removeEventListener("online", load);
    };
  }, [db]);
  return (
    <div className="study-now">
      {people?.length ? (
        <>
          <b>Em foco agora</b>
          {people.map((x, i) => (
            <p key={i}>{x}</p>
          ))}
        </>
      ) : people === null ? (
        <p>Presença indisponível.</p>
      ) : null}
      <button onClick={() => go(12)}>
        <Users />
        {db ? "Estuda Junto" : "Iniciar foco"}
      </button>
    </div>
  );
}

function Exercise({
  task,
  busy,
  finish,
  skip,
  close,
}: {
  task: Task;
  busy: boolean;
  finish: (grade: number, answer: string) => void;
  skip: () => void;
  close: () => void;
}) {
  const [revealed, show] = useState(false),
    [answer, set] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  const card = task.linked.find((x) => x.front && x.back);
  const q = task.question;
  const wrong = q && norm(answer) !== norm(q.back);
  return (
    <section className="daily-exercise">
      <small>
        {q ? "REFAZER QUESTÃO" : card ? "FLASHCARD" : "REVISÃO DE CONTEÚDO"}
      </small>
      <h2 ref={title} tabIndex={-1}>
        {label(task.row)}
      </h2>
      <p>{task.reason}</p>
      <h3>
        {q?.front ||
          card?.front ||
          "Retome este conteúdo no seu material e explique o que lembra."}
      </h3>
      {!q && !card && task.difficulty?.note && <p>{task.difficulty.note}</p>}
      {card?.image && <img src={card.image} alt="Imagem do cartão" />}
      {q && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (norm(answer)) show(true);
          }}
        >
          <label>
            Sua resposta
            <input
              required
              disabled={revealed}
              value={answer}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          {!revealed && (
            <button disabled={!norm(answer)} className="primary">
              Conferir resposta
            </button>
          )}
        </form>
      )}
      {!q && !revealed && (
        <button className="primary" onClick={() => show(true)}>
          {card ? "Ver resposta" : "Avaliar revisão"}
        </button>
      )}
      {revealed && (
        <>
          <p role="status">
            {q
              ? wrong
                ? "Confira o gabarito · " + q.back
                : "Resposta correta!"
              : card?.back}
          </p>
          <p>
            {wrong ? "Vamos retomar esta questão amanhã." : "Como foi lembrar?"}
          </p>
          <div className="line">
            {(wrong
              ? ["Registrar e continuar"]
              : ["Esqueci", "Parcial", "Com esforço", "Dominei"]
            ).map((x, i) => (
              <button
                className="primary"
                disabled={busy}
                key={x}
                onClick={() => finish(i, answer)}
              >
                {x}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="line">
        <button disabled={busy} onClick={skip}>
          Deixar para amanhã
        </button>
        <button disabled={busy} onClick={close}>
          Pausar revisão
        </button>
      </div>
    </section>
  );
}

export function Today({
  data,
  now,
  save,
  busy,
  go,
  open,
  db,
  agenda,
  activities,
  timer,
  map,
  uid,
}: any) {
  const minute = Math.floor(now / 60000);
  const day = dateKey(new Date(now));
  const result = useMemo(() => daily(data, new Date(now)), [data, minute, day]);
  const {
    queue,
    stats,
    logs,
    complete,
    total,
    preferences,
    rest,
    pending,
    preview,
    exams,
  } = result;
  const [active, start] = useState(false),
    [message, tell] = useState("");
  const top = queue[0];
  useEffect(() => {
    if (!top) start(false);
  }, [top]);
  const opened = useRef(performance.now());
  const [started, record] = useState<number>();
  const first =
    activities.find((x: any) => !x.done && x.priority === "Alta") ||
    activities.find((x: any) => !x.done);
  const finished = result.finished;
  const limit = preferences.limit;
  const percent = total ? Math.round((complete / total) * 100) : 0;
  const store = (next: any) =>
    save({ ...data, daily: { ...preferences, ...next } });
  const blocked = useRef(false);
  const section = useRef<HTMLDivElement>(null);
  const returnHome = () => {
    start(false);
    section.current?.scrollIntoView({ block: "start" });
  };
  async function finish(grade: number, answer: string) {
    if (blocked.current || busy || dateKey() !== day) return;
    blocked.current = true;
    try {
      const updated = finishTask(data, top, grade, day, answer);
      if (updated && (await save(updated))) {
        if (!daily(updated, new Date()).queue.length) {
          tell("Revisão concluída. Seus registros estão atualizados.");
          returnHome();
        }
      }
    } finally {
      blocked.current = false;
    }
  }
  const newcomer = !data.rows.length;
  const reason =
    top?.reason ||
    (rest
      ? "Hoje é um dia de descanso. Seus registros estão guardados."
      : first
        ? "Sua próxima atividade está no cronograma das " + first.start + "."
        : result.waiting
          ? "Há revisões na fila. Ajuste a missão se tiver tempo disponível."
          : newcomer
            ? "Comece com uma atividade. Seus acertos e dificuldades vão orientar as próximas revisões."
            : "Você está em dia com as revisões disponíveis.");
  const agendaToday = () => agenda(day);
  return (
    <div className="vestly-today" ref={section}>
      {active && top ? (
        <Exercise
          key={day + top.key}
          task={top}
          busy={busy}
          finish={finish}
          close={returnHome}
          skip={async () => {
            if (
              await store({
                skipped: [...(preferences.skipped || []), top.key],
              })
            ) {
              tell(
                "Sugestão adiada. Os intervalos originais foram preservados.",
              );
              if (queue.length === 1) returnHome();
            }
          }}
        />
      ) : (
        <div className="hero">
          <Mountain />
          <div>
            <small>VESTLY HOJE · {br(day)}</small>
            <h2>
              {top
                ? label(top.row)
                : rest
                  ? "Tempo para descansar"
                  : first
                    ? label(first)
                    : data.p.weak || data.p.goal || "Seu ritmo até a aprovação"}
            </h2>
            <p>{reason}</p>
            <button
              onClick={() => {
                tell("");
                if (top) {
                  record(
                    Math.round((performance.now() - opened.current) / 1000),
                  );
                  start(true);
                } else if (first) agendaToday();
                else open(2, { topic: "" });
              }}
            >
              {top
                ? "Começar minha revisão"
                : first
                  ? "Ver planejamento"
                  : "Registrar estudo"}{" "}
              <ArrowRight />
            </button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      <section className="daily-progress">
        <header>
          <h3>Missão de hoje</h3>
          {total > 0 && (
            <b>
              {complete} de {total} · {percent}%
            </b>
          )}
        </header>
        {total > 0 && (
          <progress
            aria-label="Progresso da missão"
            value={complete}
            max={total}
          />
        )}
        <p>
          {queue.length
            ? queue.length +
              " para revisar · cerca de " +
              mins(queue.reduce((n, x) => n + x.minutes, 0))
            : "Sem revisões na missão"}{" "}
          · {activities.length - finished} no cronograma por concluir
        </p>
        <div className="line">
          {(top || first || active) && (
            <button onClick={() => open(2)}>
              <Plus /> Registrar estudo
            </button>
          )}
          <button onClick={agendaToday}>
            <CalendarDays /> Planejar dia
          </button>
          <button onClick={() => go(12)}>
            <Play /> {timer ? "Voltar ao foco" : "Começar foco"}
          </button>
        </div>
        <details>
          <summary>Ajustar missão e ver prioridades</summary>
          <p>
            Limite estimado para revisão. Seus horários, tarefas e datas de
            revisão são preservados.
          </p>
          <div className="line">
            {[0, 5, 10, 15, 20].map((n) => (
              <button
                key={n}
                disabled={busy}
                aria-pressed={limit === n}
                onClick={() => store({ limit: n })}
              >
                {n ? n + " min" : "Descansar hoje"}
              </button>
            ))}
          </div>
          {queue.map((x) => (
            <p key={x.key}>
              <b>{label(x.row)}</b> · {x.reason}
            </p>
          ))}
          {preferences.skipped?.length > 0 && (
            <button disabled={busy} onClick={() => store({ skipped: [] })}>
              Retomar sugestões adiadas
            </button>
          )}
          {result.waiting > 0 && (
            <p>
              {result.waiting} fora desta missão. As revisões continuam
              disponíveis na fila.
            </p>
          )}
        </details>
      </section>
      <div className="two">
        <section>
          <header>
            <h3>Agenda de hoje</h3>
            <button aria-label="Criar atividade" onClick={() => open(1)}>
              <Plus />
            </button>
          </header>
          {activities.length ? (
            agenda(null)
          ) : (
            <p>
              Sem horários marcados. Você pode reservar um bloco quando quiser.
            </p>
          )}
          {pending.some((x) => x.date < day) && (
            <p>
              Há atividades anteriores que você pode encaixar em outro horário.
            </p>
          )}
          {pending.length > 0 && (
            <button onClick={agendaToday}>Replanejar atividades</button>
          )}
        </section>
        <section>
          <h3>Resumo do dia</h3>
          <p>
            {mins(stats.min)} de estudo · {stats.total}{" "}
            {stats.total === 1 ? "questão" : "questões"}
          </p>
          <p>
            Revisões · {logs.filter((x) => x.kind === 6).length} · Cartões ·{" "}
            {logs.filter(gradedCard).length}
          </p>
          <p>
            Cronograma · {finished} de {activities.length}
          </p>
          {preferences.skipped?.length > 0 && (
            <p>{preferences.skipped.length} para retomar amanhã</p>
          )}
          <details>
            <summary>Encerrar o dia e ver amanhã</summary>
            {queue.length > 0 && (
              <p>
                Revisões para retomar ·{" "}
                {queue
                  .slice(0, 3)
                  .map((x) => label(x.row))
                  .join(", ")}
              </p>
            )}
            <p>
              {pending.length
                ? "Para retomar · " + pending.slice(0, 4).map(label).join(", ")
                : "Nenhum bloco pendente."}
            </p>
            <p>
              {preview.length
                ? "Amanhã · " + preview.map(label).join(", ")
                : "Sem prioridades marcadas para amanhã."}
            </p>
            <button onClick={() => agenda(shift(day, 1))}>Ver amanhã</button>
          </details>
          {exams.slice(0, 2).map((x, i) => (
            <p key={i}>
              {x.title} · {br(x.date)}
            </p>
          ))}
          <StudyTogether db={db} go={go} />
        </section>
      </div>
      {map}
      <Pilot
        {...{
          uid,
          today: day,
          total,
          complete,
          review: active && !!top,
          started,
        }}
      />
    </div>
  );
}
