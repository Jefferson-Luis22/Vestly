/// <reference types="vite/client" />
import { authMessage } from "./authMessages";
import { Retrospectiva } from "./Retrospectiva";
import { removeAccount } from "./removal.ts";
import { Today } from "./Today";
import { Shop } from "./Shop";
import { Alerts, disconnect } from "./Alerts";
import { Rooms } from "./Rooms";
import React, { useState as state, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  House,
  CalendarDays,
  Plus,
  ChartNoAxesCombined,
  UserRound,
  Layers,
  Clock3,
  Target,
  NotebookPen,
  Timer,
  ArrowRight,
  BookOpen,
  RefreshCw,
  TriangleAlert,
  ClipboardList,
  Sun,
  Moon,
  Trash2,
  Pencil,
  Check,
  X,
  Send,
  ChevronLeft,
  ChevronRight,
  Menu,
  Download,
  Flag,
  Play,
  Pause,
  GraduationCap,
  Share2,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import QRCode from "qrcode";
import katex from "katex";
import "katex/dist/katex.min.css";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { logo, Mountain } from "./art";
import { AnkiTransfer } from "./AnkiTransfer";
import { Planner } from "./Planner";
import { fits } from "./logic";
import { Practice } from "./Practice";
import { reconcile } from "./logic";
import { Dominio } from "./Dominio";
import {
  fitReviews,
  hm,
  minute,
  byDay,
  splitTime,
  norm,
  percent,
  collision,
  dateKey,
  shift,
  score,
  gradedCard, nextReview, removeRecord, topicsFor,
} from "./logic";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
// Supabase consumes the hash before React necessarily subscribes to recovery.
// Retain the kind of redirect, never a copy of its credentials.
const authRedirect = ((hash: URLSearchParams) =>
  hash.has("error") || hash.has("error_code") ? "error" :
  hash.has("access_token") || hash.get("type") === "recovery"
    ? hash.get("type") || "login" : ""
)(new URLSearchParams(location.hash.slice(1)));
const db = url && key ? createClient(url, key) : null,
  base = location.href.split(/[?#]/)[0];
const offer =
  "Acesso vitalício pessoal por R$ 159,90 em pagamento único, sem mensalidade. Versão em testes, vendas ainda indisponíveis.";
const invitation = `Vamos estudar juntos? Conheça o Vestly! ${offer} ${base}`;
const subjects: any = {
  Matemática:
    "Função quadrática,Geometria plana,Trigonometria,Probabilidade,Estatística,Combinatória,Equações e sistemas,Geometria analítica",
  Física:
    "Dinâmica,Termodinâmica,Calorimetria,Óptica,Eletricidade,Trabalho e energia",
  Química: "Estequiometria,Soluções,Química orgânica",
  Biologia: "Genética,Ecologia,Citologia",
  Gramática: "Sintaxe,Concordância,Crase",
  Literatura: "Modernismo,Romantismo",
  "História Geral": "Antiguidade,Idade Média,Revolução Industrial",
  "História do Brasil": "Colônia,Império,República",
  Geografia: "Cartografia,Clima,Geopolítica",
  Inglês: "Vocabulário,Verbos",
  Espanhol: "Vocabulário,Verbos",
  Redação: "Argumentação,Coesão,Repertórios",
};
const pages = [
  "Início",
  "Cronograma",
  "Registrar",
  "Evolução",
  "Perfil",
  "Flashcards",
  "Revisões",
  "Mapa de estudos",
  "Dificuldades",
  "Simulados",
  "Redações",
  "Metas",
  "Concentração",
  "Convidar amigos",
  "Provas",
  "Histórico",
];
const icons = [
  House,
  CalendarDays,
  Plus,
  ChartNoAxesCombined,
  UserRound,
  Layers,
  RefreshCw,
  BookOpen,
  TriangleAlert,
  ClipboardList,
  NotebookPen,
  Target,
  Timer,
  Send,
  Flag,
  Clock3,
];
const names: any = {
  2: "estudo",
  1: "atividade",
  5: "flashcard",
  6: "revisão",
  7: "conteúdo",
  8: "dificuldade",
  9: "simulado",
  10: "redação",
  11: "meta",
  14: "prova",
};
const blank = { p: {}, rows: [], extra: [] };
function workspace(raw: any) {
  if (!raw?.p || !Array.isArray(raw.rows) || !Array.isArray(raw.extra ?? []))
    throw Error("Dados de estudo incompatíveis.");
  return { ...raw, extra: raw.extra ?? [] };
}
const get = (k: string) => {
    try {
      return JSON.parse(localStorage.getItem("vestly:" + k) || "null");
    } catch {
      return null;
    }
  },
  put = (k: string, v: any) =>
    localStorage.setItem("vestly:" + k, JSON.stringify(v));
function file(data: any, name = "vestly.json") {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const time = (m: number) =>
    !Number.isFinite(m)
      ? "—"
      : !Number.isInteger(m)
        ? time(Math.round(m))
        : m >= 60
          ? Math.floor(m / 60) + "h " + (m % 60 ? (m % 60) + "min" : "")
          : m + "min",
  pct = (v: any) => percent(v),
  br = (s: string) => s?.split("-").reverse().join("/"),
  uniq = (a: any[]) => Array.from(new Set(a.filter(Boolean)));
const fields: any = {
  name: "Nome",
  goal: "Curso ou objetivo",
  exam: "Vestibular",
  day: "Data da prova",
  weekly: "Meta semanal em horas",
  available: "Horas livres por dia",
  weak: "Maior dificuldade",
  sub: "Disciplina",
  topic: "Conteúdo",
  date: "Data",
  min: "Minutos",
  total: "Número de questões",
  hit: "Acertos",
  note: "Observações",
  level: "Dificuldade",
  title: "Título",
  front: "Frente",
  back: "Verso",
  deck: "Baralho",
  start: "Horário",
  repeat: "Semanas, incluindo esta",
  priority: "Prioridade",
  status: "Situação",
  grade: "Nota",
  school: "Instituição",
  criteria: "Critérios, notas e pesos",
  kind: "Indicador",
  amount: "Meta",
  until: "Até",
  spacing: "Intervalos das revisões (dias)",
  remind: "Aviso diário no app aberto",
  theme: "Tema",
  text: "Detalhes",
  next: "Revisar em",
};
function F({ id, v, type = "text", opts, required = false, ...props }: any) {
  const attr = { name: id, ...(props.value === undefined ? { defaultValue: v ?? "" } : {}), required, ...props };
  return (
    <label>
      {fields[id] || id}
      {opts ? (
        <select {...attr}>
          {opts.map((o: string) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : type === "area" ? (
        <textarea {...attr} />
      ) : (
        <input type={type} {...attr} />
      )}
    </label>
  );
}
function Root() {
  const [uid, U] = state(db ? "wait" : ""),
    [mode, M] = state("Entrar"),
    [msg, S] = state(""),
    [info, I] = state(false),
    [busyAuth, Busy] = state(false),
    [emailInput, setEmailInput] = state(""),
    [showResend, setShowResend] = state(false);
  const pending = React.useRef(false), exiting = React.useRef(false);
  effect(() => {
    if (!db) return;
    let sub = db.auth.onAuthStateChange((event, s) => {
      if (event === "INITIAL_SESSION" && authRedirect) {
        // Supabase can leave an empty fragment after consuming a valid link.
        const invalid = !s || !!location.hash || authRedirect === "error";
        history.replaceState(history.state, "", location.pathname + location.search);
        if (invalid) {
          S("O link expirou ou é inválido. Solicite outro ou entre com sua senha.");
        } else if (authRedirect === "recovery") M("Nova senha");
      }
      if (event === "PASSWORD_RECOVERY" && s) M("Nova senha");
      if (s?.user || event === "SIGNED_OUT") {
        setEmailInput("");
        setShowResend(false);
      }
      if (event === "SIGNED_OUT") {
        M("Entrar");
        I(false);
        S("");
      }
      U(s?.user.id || "");
    });
    return () => sub.data.subscription.unsubscribe();
  }, []);
  async function exit() {
    if (!db) {
      U("");
      I(false);
      return;
    }
    if (exiting.current) return;
    exiting.current = true;
    try {
      // A slow push service must not indefinitely prevent local sign-out.
      await Promise.race([
        disconnect(db).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
      const current = (await db.auth.getSession()).data.session;
      if (current && current.user.id !== uid) return;
      const { error } = await db.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      alert("Não foi possível confirmar a saída com o servidor. Confira a conexão e a sessão neste aparelho.");
    } finally {
      exiting.current = false;
    }
  }
  if (uid === "wait") return <center>Conectando…</center>;
  if (uid && mode !== "Nova senha")
    return <App key={uid} uid={uid} exit={exit} />;
  async function auth(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db || pending.current) return;
    pending.current = true;
    Busy(true);
    const action = mode;
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") || "").trim();
    setEmailInput(email);
    const password = String(data.get("password") || "");
    S("Aguarde…");
    try {
      const r = action === "Cadastrar"
        ? await db.auth.signUp({ email, password, options: { emailRedirectTo: base } })
        : action === "Reenviar confirmação"
          ? await db.auth.resend({ type: "signup", email, options: { emailRedirectTo: base } })
        : action === "Recuperar senha"
          ? await db.auth.resetPasswordForEmail(email, { redirectTo: base })
          : action === "Nova senha"
            ? await db.auth.updateUser({ password })
            : await db.auth.signInWithPassword({ email, password });
      if (r.error) throw r.error;
      setShowResend(action === "Cadastrar" && !(r.data && "session" in r.data && r.data.session));
      S(action === "Reenviar confirmação" ? "Se o cadastro estiver pendente, confira a caixa de entrada e o spam."
        : action === "Cadastrar" ? "Confira seu e-mail para confirmar o cadastro."
        : action === "Recuperar senha" ? "Se a conta existir, confira seu e-mail para recuperar a senha."
        : action === "Nova senha" ? "Senha atualizada." : "");
      M("Entrar");
    } catch (error: any) {
      setShowResend(error?.code === "email_not_confirmed");
      S(authMessage(error));
    } finally {
      pending.current = false;
      Busy(false);
    }
  }
  return (
    <div className="welcome">
      <section>
        <div className="cover">
          <Mountain />
          <div>
            {logo}
            <h1>
              Seu ritmo até
              <br />a aprovação.
            </h1>
            <p>
              Planeje a semana, revise com flashcards e veja o quanto já
              avançou.
            </p>
          </div>
        </div>
        <div className="entry">
          {info ? (
            <>
              <h2>Uso e privacidade</h2>
              <p>
                Use para estudo pessoal. Registre só dados seus, sem informações
                sensíveis.{" "}
                {db
                  ? "Seu e-mail e seus registros ficam no Supabase do responsável por esta versão."
                  : "Os registros ficam neste navegador e podem ser vistos por quem usa este perfil."}{" "}
                Exporte ou apague seus dados em Perfil. Compartilhar relatórios
                é opcional. Se menor de idade, use com orientação de um
                responsável.
              </p>
              <button onClick={() => I(false)}>Voltar</button>
            </>
          ) : (
            <>
              {import.meta.env.VESTLY_PREVIEW ? (
                <small>VESTLY HOJE · PRÉVIA LOCAL</small>
              ) : !db && <small>MODO LOCAL</small>}
              {(!import.meta.env.VESTLY_PREVIEW && (!db || mode === "Entrar" || mode === "Cadastrar")) && (
                <p>
                  <strong>{offer}</strong>
                </p>
              )}
              <h2>
                {!db
                  ? import.meta.env.VESTLY_PREVIEW
                    ? "O que estudar hoje?"
                    : "Vamos começar?"
                  : mode === "Entrar"
                    ? "Boas-vindas"
                    : mode}
              </h2>
              {db ? (
                <>
                <form key={mode} onSubmit={auth}>
                  {mode !== "Nova senha" && (
                    <F id="email" type="email" value={emailInput}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmailInput(e.target.value)}
                      autoCapitalize="none" spellCheck={false} autoComplete="username" required />
                  )}
                  {mode !== "Recuperar senha" && mode !== "Reenviar confirmação" && (
                    <F id="password" type="password" autoComplete={mode === "Entrar" ? "current-password" : "new-password"} minLength={8} required />
                  )}
                  {(mode === "Cadastrar" || mode === "Nova senha") && (
                    <small>Use pelo menos 8 caracteres na senha.</small>
                  )}
                  <button type="submit" disabled={busyAuth} className="primary">
                    {mode}
                    <ArrowRight />
                  </button>
                </form>
                  <p role="status" aria-live="polite">{msg}</p>
                  {showResend && mode === "Entrar" && (
                    <button type="button" disabled={busyAuth} onClick={() => {
                      M("Reenviar confirmação");
                      S("Confira o endereço e a pasta de spam antes de pedir outro link.");
                    }}>Reenviar confirmação</button>
                  )}
                  {mode === "Nova senha" ? (
                    <button type="button" disabled={busyAuth} onClick={exit}>Cancelar e sair</button>
                  ) : ["Entrar", "Cadastrar", "Recuperar senha"]
                    .filter((x) => x !== mode)
                    .map((x) => (
                      <button
                        type="button"
                        disabled={busyAuth}
                        key={x}
                        onClick={() => {
                          M(x);
                          setShowResend(false);
                          S("");
                        }}
                      >
                        {x}
                      </button>
                    ))}
                </>
              ) : (
                <>
                  <p>
                    {import.meta.env.VESTLY_PREVIEW
                      ? "Use um apelido e dados fictícios. Volte sempre pelo mesmo link e navegador. Seus estudos ficam neste aparelho, sem cadastro ou sincronização."
                      : "Modo de teste: não há conta online nem sincronização entre dispositivos. Seus estudos ficam neste navegador. Gerencie sua conta no Perfil antes de trocar de dispositivo ou limpar os dados."}
                  </p>
                  <button className="primary" onClick={() => U("local")}>
                    Abrir Vestly <ArrowRight />
                  </button>
                </>
              )}
              <button className="link" onClick={() => I(true)}>
                Uso e privacidade
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
fields.weights = "Média automática opcional · nota/peso; nota/peso";
fields.email = "E-mail";
fields.password = "Senha";
const indicators = [
  "Horas",
  "Número de questões",
  "Aproveitamento (%)",
  "Revisões",
  "Flashcards",
  "Redações",
  "Simulados",
  "Conteúdos",
];
function App({ uid, exit }: any) {
  const [block, Block] = state<any>(null),
    [sync, Sync] = state(""),
    [map, MapView] = state<any>(null),
    [data, D] = state<any>(null),
    [page, P] = state(
      location.hash.startsWith("#sala=") || new URLSearchParams(location.search).has("sala")
        ? 12 : new URLSearchParams(location.search).has("day") ? 1 : 0,
    ),
    [edit, E] = state<any>(null),
    [busy, B] = state(false),
    [error, Err] = state(""),
    [version, V] = state(0),
    [syncFailed, SyncFailed] = state(false),
    [menu, MenuOpen] = state(false),
    [now, N] = state(Date.now()),
    [timer, T] = state<any>(() => get(uid + "timer")),
    [day, Y] = state(dateKey()),
    [view, W] = state(
      new URLSearchParams(location.search).has("day") ? "Dia" : "Semana",
    ),
    [search, Q] = state(""),
    [deck, K] = state("Todos"),
    [face, H] = state(false),
    [card, C] = state(""),
    [range, R] = state(7),
    [begin, A] = state(shift(dateKey(), -6)),
    [end, Z] = state(dateKey()),
    [filter, L] = state("Todas"),
    [metric, G] = state(0),
    [qr, QR] = state(""),
    [dark, Dark] = state(!!get("dark")),
    [sub, Sub] = state("Matemática"),
    [notice, Note] = state(""),
    [selected, Select] = state([0, 2, 4]),
    [refreshRequested, requestRefresh] = state(false);
  const saving = React.useRef(false);
  const clockRequest = React.useRef(0);
  const clockWriting = React.useRef(false);
  const today = dateKey(new Date(now)),
    open = (t: number, r: any = {}) => {
      Sub(r.sub || "Matemática");
      E({ t, date: today, ...r });
      MenuOpen(false);
    };
  effect(() => {
    if (!edit) return;
    const origin = document.activeElement as HTMLElement;
    const panel = document.querySelector<HTMLElement>(".popup");
    const trap = (e: KeyboardEvent) => {
      const controls = Array.from(
        panel?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input:not(:disabled),select,textarea",
        ) || [],
      ).filter((x) => x.offsetWidth);
      if (e.key === "Escape") controls[0]?.click();
      if (
        e.key === "Tab" &&
        document.activeElement ===
          controls[e.shiftKey ? 0 : controls.length - 1]
      ) {
        e.preventDefault();
        controls[e.shiftKey ? controls.length - 1 : 0]?.focus();
      }
    };
    panel?.querySelector("button")?.focus();
    window.addEventListener("keydown", trap);
    return () => {
      window.removeEventListener("keydown", trap);
      origin?.focus();
    };
  }, [edit]);
  effect(() => {
    if (!db) return;
    const recover = () => {
      const pending = get(uid + "pending");
      void clock(pending?.action || "get", pending?.args || {});
    };
    recover();
    window.addEventListener("online", recover);
    window.addEventListener("focus", recover);
    return () => {
      clockRequest.current++;
      window.removeEventListener("online", recover);
      window.removeEventListener("focus", recover);
    };
  }, []);
  effect(() => {
    let live = true;
    async function load() {
      try {
        let r = db
          ? await db.from("vestly").select("*").eq("owner", uid).maybeSingle()
          : null;
        if (r?.error) throw r.error;
        if (!live) return;
        // A damaged local document must not be mistaken for an empty account.
        const d = workspace(db
          ? (r.data ? r.data.payload : blank)
          : JSON.parse(localStorage.getItem("vestly:" + uid) ?? "null") ?? blank);
        if (new URLSearchParams(location.search).get("day") === "later")
          Note("Use Me lembra em 30 minutos para confirmar.");
        if (new URLSearchParams(location.search).has("day"))
          history.replaceState(null, "", location.pathname);
        D(d);
        V(r?.data?.version || 0);
        if (!d.p.ready) {
          const access = db ? await db.rpc("can_use_study_tools") : null;
          if (!live) return;
          if (access?.data === false) {
            P(4);
            Note("Consulte seu pedido antes de configurar os estudos.");
          } else open(4);
        }
      } catch {
        Err(
          "Não foi possível carregar os dados. Verifique a conexão e a configuração do banco.",
        );
      }
    }
    load();
    const refreshDate = () => N(Date.now());
    window.addEventListener("focus",refreshDate);
    let i = setInterval(() => { const stamp = Date.now(); N(old => Math.floor(old / 60000) === Math.floor(stamp / 60000) ? old : stamp); }, 1000);
    return () => {
      live = false;
      clearInterval(i);
      window.removeEventListener("focus",refreshDate);
    };
  }, []);
  effect(() => {
    if (!timer?.from) return;
    N(Date.now());
    const timerTick = setInterval(() => N(Date.now()), 1000);
    return () => clearInterval(timerTick);
  }, [timer?.from]);
  effect(() => {
    const client = db;
    if (!client || !data || busy || edit) return;
    let live = true,
      checking = false;
    async function check() {
      if (checking || document.hidden || !live) return;
      checking = true;
      try {
        const r = await client!
          .from("vestly")
          .select("version")
          .eq("owner", uid)
          .maybeSingle();
        if (!live) return;
        if (r.error || (!r.data && version)) throw Error();
        if (r.data?.version > version) {
          const result = await client!
            .from("vestly")
            .select("*")
            .eq("owner", uid)
            .single();
          if (!live) return;
          if (result.error || !result.data) throw Error();
          if (result.data.version > version) {
            D(workspace(result.data.payload));
            V(result.data.version);
            if (refreshRequested) Err("");
            Note("Estudos atualizados de outro aparelho.");
          }
        }
        SyncFailed(false);
        requestRefresh(false);
      } catch {
        if (live) SyncFailed(true);
      } finally {
        checking = false;
      }
    }
    if (refreshRequested) void check();
    const interval = setInterval(check, 30000);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      live = false;
      clearInterval(interval);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [version, edit, busy, data, refreshRequested]);
  async function save(d: any) {
    if (busy || saving.current) return false;
    if (
      data?.undo &&
      d.undo === data.undo &&
      data.rows.some(
        (r: any) =>
          r.t === 1 &&
          r.planVersion === data.planVersion &&
          !d.rows.includes(r),
      )
    )
      d = { ...d, undo: null };
    if (d.routine?.auto && data.routine === d.routine && data.rows !== d.rows)
      d = { ...d, rows: fitReviews(data.rows, d.rows, d.routine, new Date()) };
    if (d.rows !== data?.rows && d.routine && !d.zone)
      d = { ...d, zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    if (d.rows?.some((r: any) => r.t === 1 && r.lead) && !d.zone)
      d = { ...d, zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    saving.current = true;
    B(true);
    Err("");
    try {
      if (db) {
        if ((await db.auth.getSession()).data.session?.user.id !== uid)
          throw Error();
        let table = db.from("vestly"),
          r = await (
            version
              ? table
                  .update({ payload: d, version: version + 1 })
                  .eq("owner", uid)
                  .eq("version", version)
              : table.insert({ owner: uid, payload: d })
          )
            .select("version")
            .single();
        if (r.error?.code === "PT403") {
          Err("Acesso vitalício necessário para salvar. Copie suas alterações e consulte o pedido em Perfil.");
          return false;
        }
        if (r.error?.code === "PGRST116" || r.error?.code === "23505") {
          requestRefresh(true);
          Err(edit
            ? "Outro aparelho salvou antes. Copie suas alterações e feche o formulário para atualizar."
            : "Outro aparelho salvou antes. Confira os registros atualizados e tente novamente.");
          return false;
        }
        if (r.error) throw r.error;
        V(r.data.version);
      } else put(uid, d);
      D(d);
      E(null);
      return true;
    } catch {
      Err(
        "Não foi possível salvar. Confira a conexão, o espaço ou alterações em outro dispositivo. Copie suas alterações antes de recarregar.",
      );
      return false;
    } finally {
      saving.current = false;
      B(false);
    }
  }
  effect(() => {
    if (!notice) return;
    let i = setTimeout(() => Note(""), 3200);
    return () => clearTimeout(i);
  }, [notice]);
  effect(() => {
    if (
      !data?.p.remind ||
      new Date(now).toTimeString().slice(0, 5) !== data.p.remind ||
      get(uid + "warn") === today
    )
      return;
    put(uid + "warn", today);
    let a = data.rows.filter((x: any) => x.date <= today);
    let text = [
      data.p.agenda &&
        a.filter((x: any) => x.t === 1 && !x.done).length + " atividades",
      data.p.revs && a.filter((x: any) => x.t === 6).length + " revisões",
      data.p.cards && a.filter((x: any) => x.t === 5).length + " cartões",
      data.p.report && "Confira seu progresso em Evolução",
      data.p.exams && "Confira suas próximas provas",
    ]
      .filter(Boolean)
      .join(" · ");
    if (text) {
      Note(text);
    }
  }, [now, data]);
  if (!data)
    return (
      <center>
        {error || "Abrindo…"}
        <button onClick={exit}>Sair</button>
      </center>
    );
  let { p, rows, extra } = data,
    subs = uniq([...Object.keys(subjects), ...extra]),
    all = (t: number) => rows.filter((r: any) => r.t === t),
    plan = all(1).filter((x: any) => !x.archived),
    sessions = byDay(all(2)),
    cards = all(5).filter((x: any) => x.back),
    reviews = all(6),
    hist = all(16),
    tests = all(9),
    essays = all(10),
    due = cards.filter((r: any) => r.date <= today),
    pending = reviews.filter((r: any) => r.date <= today),
    week = shift(today, -((new Date(now).getDay() + 6) % 7)),
    activities = plan
      .filter((r: any) => r.date === today)
      .sort((a: any, b: any) => a.start.localeCompare(b.start));
  let segment = timer?.from ? Math.max(0, now - timer.from) : 0,
    capped = segment >= 7200000,
    elapsed = timer
      ? Math.min(
          (+timer.limit || Infinity) * 60000,
          timer.ms + Math.min(segment, 7200000),
        )
      : 0,
    sec = Math.max(
      0,
      Math.floor(
        (+timer?.limit ? timer.limit * 60000 - elapsed : elapsed) / 1000,
      ),
    ),
    done = timer?.limit > 0 && !sec;
  async function clock(action: string, args: any = timer) {
    if (db && !args?.legacy) {
      if (clockWriting.current) {
        if (action !== "get") Note("Aguarde a sincronização da sessão.");
        return;
      }
      const writing = action !== "get";
      const sequence = ++clockRequest.current;
      const pendingKey = uid + "pending";
      clockWriting.current = writing;
      Sync("Sincronizando…");
      try {
        // A delayed read must not clear a newer pause/finish or rewind the clock.
        const requestId = writing ? crypto.randomUUID() : null;
        if (writing) put(pendingKey, { action, args, requestId });
        if ((await db.auth.getSession()).data.session?.user.id !== uid ||
            sequence !== clockRequest.current) return;
        const res = await db.rpc("study", { action, args });
        if (sequence !== clockRequest.current) return;
        if (res.error?.code === "PT403") {
          if (writing && get(pendingKey)?.requestId === requestId) put(pendingKey, null);
          Sync("Acesso vitalício necessário. Consulte o pedido em Perfil.");
          return;
        }
        if (res.error) throw res.error;
        const pending = get(pendingKey);
        if (pending && pending.requestId !== requestId) return;
        if (writing) put(pendingKey, null);
        Sync(action === "start" && res.data?.id !== args.id
          ? "Sessão existente recuperada." : "Sincronizado");
        if (res.data?.closed || action === "finish") {
          tick(null);
          // Refresh the document when safe, keeping unsaved forms intact.
          requestRefresh(true);
          return;
        }
        const previous = get(uid + "timer");
        if (!res.data && previous && !previous.server && !writing) {
          T({ ...previous, legacy: true });
          return;
        }
        tick(res.data?.from
          ? { ...res.data, from: Date.now() - (res.data.server - res.data.from) }
          : res.data);
      } catch {
        if (sequence === clockRequest.current)
          Sync("Sem sincronização. Verifique a conexão, o espaço e a configuração do servidor.");
      } finally {
        if (writing) clockWriting.current = false;
      }
      return;
    }
    if (action === "start") {
      tick({ ...args, ms: 0, from: Date.now(), spans: [] });
      return;
    }
    if (action === "discard") {
      tick(null);
      return;
    }
    const spans = [...(args.spans || [])];
    if (args.from) spans.push([args.from, args.from + elapsed - args.ms]);
    if (action === "finish") {
      const record = {
        id: args.id || crypto.randomUUID(),
        t: 2,
        sub: args.sub,
        topic: args.topic,
        date: today,
        min: elapsed / 60000,
        parts: args.spans ? splitTime(spans) : null,
        block: args.block,
        origin: "timer",
      };
      if (
        await save({
          ...data,
          rows: [
            record,
            ...rows
              .filter((x: any) => x.id !== record.id)
              .map((x: any) =>
                x.id === args.block ? { ...x, done: true } : x,
              ),
          ],
        })
      ) {
        tick(null);
        go(15);
      }
    } else
      tick({
        ...args,
        ms: elapsed,
        spans,
        from: action === "pause" ? 0 : Date.now(),
      });
  }
  function totals() {
    return (
      <details>
        <summary>Hoje · semana · mês em minutos</summary>
        {["Todas", ...subs].map((s) => (
          <p key={s}>
            {s} ·{" "}
            {[today, week, today.slice(0, 8) + "01"]
              .map((a) => Math.round(Number(values(a, today, s)[0]) * 60))
              .join(" / ")}
          </p>
        ))}
      </details>
    );
  }
  function tick(o: any) {
    N(Date.now());
    put(uid + "timer", o);
    T(o);
  }
  function go(i: number) {
    MenuOpen(false);
    Note("");
    if (i === 2) return open(2);
    if (i !== 12) Block(null);
    P(i);
    window.scrollTo(0, 0);
    if (i === 13 && location.protocol !== "file:")
      QRCode.toDataURL(base).then(QR);
  }
  function update(r: any) {
    return save({
      ...data,
      rows: rows.map((a: any) => (a.id === r.id ? r : a)),
    });
  }
  function remove(r: any) {
    if (confirm(r.t === 2 ? "Excluir o estudo e as revisões e cartões automáticos ainda sem alterações?" : "Excluir este registro?"))
      save({
        ...data,
        rows: removeRecord(rows, r),
      });
  }
  function values(a: string, b: string, s = "Todas") {
    let within = (r: any) =>
        r.date >= a &&
        r.date <= b &&
        (s === "Todas" || norm(r.sub) === norm(s)),
      list = sessions.filter(within),
      m = score(list),
      h = hist.filter(within);
    return [
      m.min / 60,
      m.total,
      m.rate,
      h.filter((x: any) => x.kind === 6).length,
      h.filter((x: any) => gradedCard(x)).length,
      essays.filter(within).length,
      tests.filter(within).length,
      new Set(list.filter((x: any) => norm(x.topic)).map((x: any) => JSON.stringify([norm(x.sub), norm(x.topic)]))).size,
    ];
  }
  let stats = score(
      sessions.filter((r: any) => r.date >= week && r.date <= today),
    ),
    goal = 60 * (+p.weekly || 0);
  const exams = all(14).concat(p.day ? [{ date:p.day, title:p.exam || "Prova" }] : []);
  let intervals = (p.spacing || "1,3,7,15,30").split(",").map(Number);
  async function submit(e: any) {
    e.preventDefault();
    let form = e.target,
      f: any = Object.fromEntries(new FormData(form)),
      { t } = edit;
    if (t === 11 && f.kind === "Aproveitamento (%)" && +f.amount > 100) return alert("Escolha uma meta de até 100%.");
    if (t === 11 && f.until < f.date)
      return alert("Confira o período da meta.");
    if (t === 4) {
      let a = f.spacing.split(",").map(Number);
      if (
        a.some(
          (v: number, i: number) =>
            !Number.isInteger(v) || v < 1 || v > 3650 || (i && v <= a[i - 1]),
        )
      )
        return alert("Use dias crescentes separados por vírgula, de 1 a 3650.");
      return save({ ...data, p: { ...f, ready: true } });
    }
    if (+f.hit > +f.total || (+f.total && !f.hit))
      return alert("Informe os acertos entre zero e o total.");
    if (t === 2 && !+f.min && !+f.total)
      return alert("Informe tempo ou questões.");
    let image = edit.image;
    if (f.photo?.size) {
      if (
        !["image/png", "image/jpeg", "image/webp"].includes(f.photo.type) ||
        f.photo.size > 350000
      )
        return alert("Use uma imagem PNG, JPG ou WebP até 350 KB.");
      image = await new Promise((res) => {
        let reader = new FileReader();
        reader.onload = () => res(reader.result);
        reader.readAsDataURL(f.photo);
      });
    }
    delete f.photo;
    let r = {
        ...edit,
        ...f,
        image: f.clear ? "" : image,
        id: edit.id || crypto.randomUUID(),
      },
      add = [r];
    if (t === 2 && r.running) delete r.running;
    if (t === 2 && r.parts && (+r.min !== +edit.min || r.date !== edit.date))
      delete r.parts;
    if (t === 8) delete r.next;
    if (!edit.id && t === 1)
      for (let i = 1; i < +f.repeat; i++)
        add.push({ ...r, id: crypto.randomUUID(), date: shift(f.date, i * 7) });
    if (t === 1) {
      if (
        r.reinforce &&
        plan.some(
          (x: any) =>
            !x.done &&
            x.id !== r.id &&
            x.reinforce &&
            norm(x.sub) === norm(r.sub) &&
            norm(x.topic) === norm(r.topic),
        )
      )
        return alert("Já existe um reforço. Abra o bloco para reagendar.");
      if (
        add.some(
          (x) =>
            collision(plan, x) ||
            (data.routine && !fits(x, data.routine, plan)),
        )
      )
        return alert("Horário ocupado. Escolha outro horário ou dia.");
      if (
        r.reinforce &&
        (new Date(r.date + "T" + r.start).getTime() < Date.now() ||
          !confirm(
            r.sub +
              " · " +
              r.topic +
              " · " +
              r.date +
              " às " +
              r.start +
              " · " +
              r.min +
              " min. Confirmar reforço?",
          ))
      )
        return alert("Escolha um horário futuro para confirmar.");
    }
    if (t === 9 && f.weights) {
      let w = f.weights
        .split(";")
        .map((x: string) => x.trim().split("/").map(v => v.trim() ? Number(v.replace(",", ".")) : NaN));
      if (
        w.some(
          (a: number[]) =>
            a.length !== 2 ||
            !a.every(Number.isFinite) ||
            a[1] <= 0 ||
            a[0] < 0,
        )
      )
        return alert("Use nota/peso separados por ponto e vírgula.");
      r.grade = (
        w.reduce((v: number, a: number[]) => v + a[0] * a[1], 0) /
        w.reduce((v: number, a: number[]) => v + a[1], 0)
      ).toFixed(2);
    }
    if (t === 2 && f.review && +f.hit >= +f.total)
      add.push({
        t: 6,
        id: crypto.randomUUID(),
        sub: f.sub,
        topic: f.topic,
        date: shift(f.date, intervals[0]),
        index: 0,
      });
    if (t === 8 && f.next)
      add.push({
        t: 6,
        id: crypto.randomUUID(),
        sub: f.sub,
        topic: f.topic,
        date: f.next,
      });
    if (
      await save({
        ...data,
        rows:
          t === 2 &&
          (+r.total > +r.hit ||
            r.details ||
            rows.some((x: any) => x.general === r.id))
            ? reconcile(rows, r, shift(r.date, intervals[0]))
            : [...add, ...rows.filter((x: any) => x.id !== r.id)],
      })
    ) {
      if (t === 1 && r.reinforce) {
        Y(r.date);
        go(1);
      }
      if (edit.running) tick(null);
      if (t === 2) {
        go(15);
        Note("Estudo salvo. Seu histórico está atualizado.");
      }
      if (t === 5) {
        K("Todos");
        Q("");
        go(5);
      }
    }
  }
  async function grade(r: any, g: number) {
    const {index: idx, gap: n} = nextReview(r, g, intervals, rows);
    let log = {
      id: crypto.randomUUID(),
      t: 16,
      kind: r.t,
      ref: r.id,
      date: today,
      sub: r.sub,
      topic: r.topic,
      grade: g,
    };
    if (
      await save({
        ...data,
        rows: [
          log,
          ...rows.map((x: any) =>
            x.id === r.id
              ? { ...r, index: idx, date: shift(today, n), gap: n, last: g }
              : x,
          ),
        ],
      })
    ) {
      C("");
      H(false);
      Note("Próxima revisão em " + br(shift(today, n)));
    }
  }
  function modal() {
    let r = edit,
      t = r.t,
      f = (id: string, v = "", required = false, props = {}) => (
        <F {...{ id, v: r[id] ?? v, required, ...props }} />
      ),
      num = (
        id: string,
        v = "",
        min = 0,
        req = false,
        step: number | string = 1,
        max = 100000,
      ) => f(id, v, req, { type: "number", min, max, step }),
      sel = (id: string, opts: any[]) => f(id, opts[0], true, { opts });
    return (
      <div className="veil">
        <section className="popup" role="dialog" aria-modal="true" aria-labelledby="editor-title">
          <header>
            <h2 id="editor-title">
              {t === 4
                ? "Seu plano de estudos"
                : (r.id ? "Editar " : "Registrar ") + names[t]}
            </h2>
            <button
              aria-label="Fechar"
              onClick={() => {
                if (t === 4 && !p.ready) save({ ...data, p: { ready: true } });
                else E(null);
              }}
            >
              <X />
            </button>
          </header>
          <form onSubmit={submit}>
            {t === 4 && !p.ready && <p>Comece com seu nome e uma prioridade. O restante é opcional e pode ser ajustado no Perfil.</p>}
            {t === 4 ? (
              <>
                {f("name", "", false, {
                  placeholder: "Como quer ser chamado?",
                })}
                {f("goal", "", false, { placeholder: "Ex. Medicina" })}
                <div className="two">
                  {f("exam")}
                  {f("day", "", false, { type: "date" })}
                  {num("weekly", "", 0, false, 0.5, 168)}
                  {num("available", "", 0, false, 0.5, 24)}
                </div>
                {f("weak")}
                {f("spacing", "1,3,7,15,30", true)}
                <small>Separe os dias por vírgulas. A próxima revisão depende do seu desempenho: Esqueci = amanhã; Parcial = intervalo anterior; Com esforço = próximo intervalo; Dominei = avance dois intervalos. Após duas avaliações difíceis seguidas, o avanço diminui para aquele item. Os flashcards têm um cálculo próprio.</small>
                {f("remind", "", false, { type: "time" })}
                <div className="line">
                  {Object.entries({
                    agenda: "Agenda",
                    revs: "Revisões",
                    cards: "Cartões",
                    report: "Relatório",
                    exams: "Provas",
                  }).map(([id, x]) => (
                    <label key={id}>
                      <input
                        type="checkbox"
                        name={id}
                        defaultChecked={r.ready ? !!r[id] : true}
                      />
                      {x}
                    </label>
                  ))}
                </div>
              </>
            ) : (
              <>
                {[1, 2, 5, 6, 7, 8].includes(t) && (
                  <>
                    <F
                      id="sub"
                      opts={subs}
                      v={sub}
                      value={sub}
                      onChange={(e: any) => {
                        const next = e.target.value;
                        const topic = e.target.form?.elements.namedItem("topic") as HTMLInputElement | null;
                        if (topic) topic.value = "";
                        Sub(next);
                      }}
                    />
                    {f("topic", "", t !== 2, {
                      list: "topics",
                      placeholder: "Digite ou selecione",
                    })}
                    <datalist id="topics">
                      {topicsFor(sub, subjects, rows).map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </datalist>
                  </>
                )}
                {[9, 10, 14].includes(t) &&
                  f("title", "", true, {
                    placeholder: t === 10 ? "Tema da redação" : "Nome da prova",
                  })}
                {t !== 7 &&
                  f("date", today, true, {
                    type: "date",
                    max: [2, 9, 10].includes(t) ? today : undefined,
                  })}
                {t === 1 && (
                  <>
                    <label>
                      Lembrete
                      <select name="lead" defaultValue={r.lead ?? ""}>
                        <option value="">Desligado</option>
                        <option value="0">Na hora</option>
                        <option value="10">10 min antes</option>
                        <option value="30">30 min antes</option>
                      </select>
                    </label>
                    {f("start", "08:00", true, { type: "time" })}
                    {sel("priority", ["Normal", "Alta", "Baixa"])}
                    {!r.id && num("repeat", "1", 1, true, 1, 52)}
                  </>
                )}
                {[1, 2, 9].includes(t) &&
                  num(
                    "min",
                    t === 2 ? "0" : "",
                    t === 2 ? 0 : 1,
                    true,
                    t === 2 && r.parts ? "any" : 1,
                    1440,
                  )}
                {[2, 9].includes(t) && (
                  <div className="two">
                    {num("total", "", 0, t === 9)}
                    {num("hit")}
                  </div>
                )}
                {t === 2 && (
                  <>
                    {sel("level", [
                      "Não avaliada",
                      "Fácil",
                      "Média",
                      "Difícil",
                    ])}
                    {!r.id && (
                      <label>
                        <input type="checkbox" name="review" /> Agendar revisões
                        espaçadas
                      </label>
                    )}
                  </>
                )}
                {t === 5 && (
                  <>
                    {f("deck", "Geral", true)}
                    {f("front", "", true, { type: "area" })}
                    {f("back", "", true, { type: "area" })}
                    <p>Para fórmulas, use LaTeX entre $ e $.</p>
                  </>
                )}
                {[5, 10].includes(t) && (
                  <>
                    <label>
                      Imagem até 350 KB
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        name="photo"
                      />
                    </label>
                    {r.image && (
                      <label>
                        <input type="checkbox" name="clear" /> Remover imagem
                      </label>
                    )}
                  </>
                )}
                {t === 7 &&
                  sel("status", [
                    "Não iniciado",
                    "Em estudo",
                    "Em desenvolvimento",
                    "Em consolidação",
                    "Consolidado",
                    "Precisa de revisão",
                  ])}
                {t === 8 && (
                  <>
                    {sel("level", [
                      "Conhecimento",
                      "Cálculo",
                      "Interpretação",
                      "Distração",
                      "Esquecimento",
                      "Aplicação",
                      "Tempo",
                      "Atenção ao comando",
                    ])}
                    {sel("status", ["Em aberto", "Superada"])}
                    {f("next", "", false, { type: "date" })}
                  </>
                )}
                {[9, 10].includes(t) && (
                  <>
                    {t === 9 && f("school")}
                    {f("exam")}
                    {num("grade", "", 0, t === 10, 0.01)}
                    {t === 9 &&
                      f("weights", "", false, {
                        placeholder: "Ex. 700/2; 800/1",
                      })}
                    <div className="line">
                      {["ENEM", "UFRR"].map((x) => (
                        <button
                          key={x}
                          type="button"
                          onClick={(e) => {
                            let a = e.currentTarget.form!;
                            let box = a.elements.namedItem(
                              "criteria",
                            ) as HTMLTextAreaElement;
                            if (!box.value || confirm("Substituir critérios?"))
                              box.value = (
                                t === 9
                                  ? x === "ENEM"
                                    ? "Linguagens,Humanas,Natureza,Matemática,Redação"
                                    : "Disciplina / nota / peso"
                                  : x === "ENEM"
                                    ? "C1,C2,C3,C4,C5"
                                    : "Estrutura,Ortografia,Sintaxe,Coesão,Conteúdo"
                              )
                                .split(",")
                                .map((x) => x + " — ")
                                .join("\n");
                          }}
                        >
                          Modelo {x}
                        </button>
                      ))}
                    </div>
                    {f("criteria", "", false, { type: "area" })}
                  </>
                )}
                {t === 11 && (
                  <>
                    {sel("kind", indicators)}
                    {num("amount", "", 0.01, true, 0.01)}
                    {f("until", shift(today, 6), true, {
                      type: "date",
                      min: undefined,
                    })}
                  </>
                )}
                {![5, 11].includes(t) && f("note", "", false, { type: "area" })}
              </>
            )}
            <button className="primary" disabled={busy}>
              Salvar
            </button>
            {t === 4 && !p.ready && (
              <button
                type="button"
                onClick={() => save({ ...data, p: { ready: true } })}
              >
                Configurar depois
              </button>
            )}
          </form>
        </section>
      </div>
    );
  }
  function list(a: any[], empty = "Nenhum registro por aqui.") {
    return a.length ? (
      a.map((r) => (
        <article key={r.id} className="item">
          {r.t === 1 && (
            <button
              aria-label="Concluir"
              className={"check " + (r.done ? "checked" : "")}
              onClick={() => {
                if (r.done) return update({ ...r, done: false });
                const minutes = prompt(
                  "Já registrados " +
                    Math.round(
                      score(all(2).filter((x: any) => x.block === r.id)).min,
                    ) +
                    " min. Quantos minutos adicionais?",
                  "0",
                );
                if (
                  minutes === null ||
                  !/^\d+$/.test(minutes) ||
                  +minutes > 1440
                )
                  return;
                save({
                  ...data,
                  rows: [
                    ...(+minutes
                      ? [
                          {
                            t: 2,
                            id: crypto.randomUUID(),
                            block: r.id,
                            sub: r.sub,
                            topic: r.topic,
                            date: today,
                            min: +minutes,
                          },
                        ]
                      : []),
                    ...rows.map((x: any) =>
                      x.id === r.id ? { ...x, done: true } : x,
                    ),
                  ],
                });
              }}
            >
              {r.done && <Check />}
            </button>
          )}
          <div className="grow">
            <small>
              {[br(r.date), r.start, r.priority, r.sub, r.deck]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <h3 className={r.done ? "strike" : ""}>
              {r.front || r.title || r.topic || r.kind}
            </h3>
            <p>
              {[
                r.min && time(+r.min),
                +r.total > 0 &&
                  r.hit + "/" + r.total + " · " + pct(score([r]).rate),
                r.grade && "Nota " + r.grade,
                r.school,
                r.exam,
                r.status,
                r.level,
                r.criteria,
                r.note,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {r.t === 1 && (
              <small>
                {r.reinforce ? "Revisão" : "Estudo"} até{" "}
                {hm((minute(r.start) + Number(r.min)) % 1440)}
              </small>
            )}
            {r.t === 1 && !r.done && (
              <button
                onClick={() => {
                  Block(r);
                  go(12);
                }}
              >
                Começar
              </button>
            )}
            {r.t === 11 && (
              <>
                {br(r.until)} ·{" "}
                {
                  +(
                    values(r.date, r.until)[indicators.indexOf(r.kind)] || 0
                  ).toFixed(2)
                }{" "}
                / {r.amount}
                <progress
                  max={r.amount}
                  value={
                    values(r.date, r.until)[indicators.indexOf(r.kind)] || 0
                  }
                />
              </>
            )}
            {r.image && r.t === 10 && <img src={r.image} />}
            {r.t === 2 && +r.total > +r.hit && (
              <>
                <p>
                  {+r.total - +r.hit} erros · {r.details?.length || 0}{" "}
                  detalhados
                </p>
                {(!r.details || r.details.length < +r.total - +r.hit) && (
                  <button
                    onClick={() => {
                      const front = prompt("Qual foi a dúvida?");
                      if (!front?.trim()) return;
                      const back = prompt(
                        "Correção (deixe vazio para completar depois)",
                      );
                      if (back === null) return;
                      save({
                        ...data,
                        rows: reconcile(
                          rows,
                          {
                            ...r,
                            details: [
                              ...(r.details || []),
                              { id: crypto.randomUUID(), front, back },
                            ],
                          },
                          today,
                        ),
                      });
                    }}
                  >
                    O que você quer revisar?
                  </button>
                )}
              </>
            )}
            {r.t === 6 && (
              <>
                <p>
                  {r.remaining ? r.remaining + " erros para revisar" : r.back}
                </p>
                <button
                  onClick={() =>
                    open(
                      1,
                      plan.find((x: any) => !x.done && x.reviewId === r.id) || {
                        reviewId: r.id,
                        reinforce: true,
                        sub: r.sub,
                        topic: r.topic,
                        min: 30,
                      },
                    )
                  }
                >
                  Escolher horário
                </button>
              </>
            )}
            {r.t === 6 && (
              <div className="line">
                {["Esqueci", "Parcial", "Com esforço", "Dominei"].map(
                  (x, i) => (
                    <button key={x} onClick={() => grade(r, i)}>
                      {x}
                    </button>
                  ),
                )}
              </div>
            )}
            {r.t === 5 && (
              <button onClick={() => update({ ...r, fav: !r.fav })}>
                {r.fav ? "★ Favorito" : "☆ Favoritar"}
              </button>
            )}
            {r.t === 5 && (
              <button
                onClick={() => {
                  C(r.id);
                  H(false);
                  window.scrollTo(0, 0);
                }}
              >
                Revisar
              </button>
            )}
            {r.t === 8 && (
              <button
                onClick={() =>
                  open(5, {
                    front: r.topic,
                    back: r.note,
                    sub: r.sub,
                    topic: r.topic,
                  })
                }
              >
                Criar flashcard
              </button>
            )}
          </div>
          <button aria-label="Editar" onClick={() => open(r.t, r)}>
            <Pencil />
          </button>
          <button aria-label="Excluir" onClick={() => remove(r)}>
            <Trash2 />
          </button>
        </article>
      ))
    ) : (
      <p className="empty">{empty}</p>
    );
  }
  function chart(a: any[], title: string) {
    return (
      <section>
        <h3>{title}</h3>
        <div className="plot">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={a} margin={{ top: 15, left: -20, right: 16 }}>
              <CartesianGrid
                vertical={false}
                strokeDasharray="4 5"
                stroke="#9ab4cf55"
              />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                minTickGap={20}
              />
              <YAxis axisLine={false} tickLine={false} domain={[0, "auto"]} />
              <Tooltip
                contentStyle={{
                  background: "#142b4a",
                  color: "white",
                  borderRadius: 12,
                }}
                itemStyle={{ color: "white" }}
              />
              <Area
                name={title}
                type="monotone"
                dataKey="v"
                stroke="#528bc7"
                strokeWidth={3}
                fill="#92bdf655"
                dot={{ r: 3, fill: "#6c9bd2" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    );
  }
  function metrics(v: any[], labels: string[], ix: number[]) {
    return (
      <div className="metrics">
        {v.map((x, i) => {
          let Icon = icons[ix[i]];
          return (
            <section key={i}>
              <Icon />
              <p>{labels[i]}</p>
              <b>{x}</b>
            </section>
          );
        })}
      </div>
    );
  }
  function domain(compact = false) {
    return (
      <Dominio
        {...{ rows, subs, subjects, today, open, uid, compact }}
        dismissed={data.dismissed || []}
        dismiss={(key: string) =>
          save({
            ...data,
            dismissed: [...(data.dismissed || []).slice(-49), key],
          })
        }
        initial={map}
        show={() => {
          MapView({});
          go(3);
        }}
        schedule={(g: any) => {
          const same = (x: any) =>
            norm(x.sub) === norm(g.sub) && norm(x.topic) === norm(g.topic);
          const existing = plan.find(
            (x: any) => !x.done && same(x) && x.reinforce,
          );
          if (
            existing &&
            !confirm(
              "Reforço em " +
                existing.date +
                " às " +
                existing.start +
                ". Reagendar? Cancelar para ver revisão.",
            )
          ) {
            Y(existing.date);
            go(1);
            return;
          }
          open(
            1,
            existing || {
              sub: g.sub,
              topic: g.topic,
              min: 30,
              reinforce: true,
              reviewId: reviews.find(same)?.id,
            },
          );
        }}
      />
    );
  }
  function home() {
    return (
      <>
        <Today key={today} {...{data,now,save,busy,go,open,db,activities,timer,uid}}
          map={domain(true)}
          agenda={(day: string | null) => {
            if (!day) return list(activities);
            Y(day);
            W("Dia");
            go(1);
          }}
        />
        <header>
          <div><h2>Esta semana</h2>{goal > 0 && <p>{time(stats.min)} de {time(goal)} planejados</p>}</div>
          <button onClick={() => go(3)}>
            Ver evolução <ArrowRight />
          </button>
        </header>
        {metrics(
          [
            time(stats.min),
            stats.total,
            pct(stats.rate),
            values(week, today)[4],
          ],
          [
            "Tempo estudado",
            "Número de questões",
            "Aproveitamento",
            "Cartões revisados",
          ],
          [15, 9, 3, 5],
        )}
        {chart(
          Array.from({ length: 7 }, (_, i) => {
            let d = shift(today, i - 6);
            return {
              day: br(d).slice(0, 5),
              v: score(sessions.filter((x: any) => x.date === d)).min,
            };
          }),
          "Minutos nos últimos 7 dias",
        )}
      </>
    );
  }
  function agenda() {
    let a =
        view === "Dia"
          ? day
          : view === "Semana"
            ? shift(day, -((new Date(day + "T12:00").getDay() + 6) % 7))
            : day.slice(0, 8) + "01",
      n =
        view === "Dia"
          ? 1
          : view === "Semana"
            ? 7
            : new Date(+day.slice(0, 4), +day.slice(5, 7), 0).getDate(),
      b = shift(a, n - 1),
      rangePlan = plan.filter((x: any) => x.date >= a && x.date <= b);
    return (
      <>
        <section>
          <Alerts {...{ data, save, db }} />
          <button
            onClick={() =>
              save({
                ...data,
                snooze: Date.now() + 1800000,
                zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              })
            }
          >
            Me lembra em 30 minutos
          </button>
        </section>
        <Planner {...{ db, data, save, subs, today, subjects }} />
        <section>
          <div className="line">
            {["Dia", "Semana", "Mês", "Lista"].map((x) => (
              <button
                key={x}
                className={view === x ? "primary" : ""}
                onClick={() => W(x)}
              >
                {x}
              </button>
            ))}
            <button
              onClick={() => {
                Y(today);
                W("Dia");
              }}
            >
              Hoje
            </button>
          </div>
          <header>
            <button aria-label="Anterior" onClick={() => Y(shift(a, -1))}>
              <ChevronLeft />
            </button>
            <input
              type="date"
              value={day}
              onChange={(e) => e.target.value && Y(e.target.value)}
            />
            <button aria-label="Seguinte" onClick={() => Y(shift(b, 1))}>
              <ChevronRight />
            </button>
          </header>
          <p>
            {time(score(rangePlan).min)} planejados ·{" "}
            {time(
              score(sessions.filter((x: any) => x.date >= a && x.date <= b))
                .min,
            )}{" "}
            de estudo registrado
          </p>
          {n === 7 && rangePlan.length > 0 && (
            <button
              onClick={() => {
                const proposed = rangePlan.map((r: any) => ({
                  ...r,
                  done: false,
                  id: crypto.randomUUID(),
                  reviewId: undefined,
                  reinforce: false,
                  date: shift(r.date, 7),
                }));
                const checked = [...plan];
                for (const x of proposed) {
                  if (
                    collision(checked, x) ||
                    (data.routine && !fits(x, data.routine, checked))
                  )
                    return alert(
                      "Há um conflito na próxima semana. Ajuste os horários antes de copiar.",
                    );
                  checked.push(x);
                }
                if (confirm("Copiar para a próxima semana?"))
                  save({ ...data, rows: [...rows, ...proposed] });
              }}
            >
              Duplicar semana
            </button>
          )}
        </section>
        {Array.from({ length: n }, (_, i) => {
          let d = shift(a, i),
            x = rangePlan.filter((x: any) => x.date === d),
            y = [...cards, ...reviews].filter((r) => r.date === d);
          if (view === "Lista" && !x.length && !y.length) return null;
          return (
            <section key={i}>
              <header>
                <h3>
                  {new Date(d + "T12:00").toLocaleDateString("pt-BR", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </h3>
                <button onClick={() => open(1, { date: d })}>
                  <Plus />
                </button>
              </header>
              {exams
                .filter((x: any) => x.date === d)
                .map((x: any, i: number) => (
                  <b key={i}>{x.title}</b>
                ))}
              {y.length > 0 && <p>{y.length} revisões e cartões</p>}
              {x.length ? list(x) : <p>Descanso ou horário livre</p>}
            </section>
          );
        })}
      </>
    );
  }
  async function shareCard(lines: string[]) {
    let canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1200;
    let c = canvas.getContext("2d")!;
    c.fillStyle = "#142b4a";
    c.fillRect(0, 0, 1080, 1200);
    c.fillStyle = "#a8cef9";
    c.font = "bold 68px sans-serif";
    c.fillText("vestly.", 75, 125);
    c.font = "bold 54px sans-serif";
    c.fillStyle = "white";
    c.fillText("Minha evolução", 75, 240);
    c.font = "38px sans-serif";
    lines.forEach((x, i) => c.fillText(x, 75, 335 + i * 84, 935));
    c.fillStyle = "#a8cef9";
    c.fillText("Seu ritmo até a aprovação.", 75, 1125);
    let a = document.createElement("a");
    a.href = canvas.toDataURL();
    a.download = "Vestly-progresso.png";
    a.click();
  }
  function report() {
    let b = range ? today : end,
      a = range ? shift(b, 1 - range) : begin,
      n = Math.max(1, 1 + (Date.parse(b) - Date.parse(a)) / 86400000),
      v = values(a, b, filter),
      old = values(shift(a, -n), shift(a, -1), filter),
      s = sessions.filter(
        (x: any) =>
          x.date >= a &&
          x.date <= b &&
          (filter === "Todas" || norm(x.sub) === norm(filter)),
      ),
      step = Math.ceil(n / 32);
    let points = Array.from({ length: Math.ceil(n / step) }, (_, i) => {
      let d = shift(a, i * step),
        e = shift(d, step - 1);
      return {
        day: br(d).slice(0, 5),
        v: values(d, e > b ? b : e, filter)[metric],
      };
    });
    let previous = score(
      sessions.filter(
        (x: any) =>
          x.date >= shift(a, -n) &&
          x.date < a &&
          (filter === "Todas" || norm(x.sub) === norm(filter)),
      ),
    );
    let breakdown = uniq(s.map((x: any) => x.sub))
        .map((sub) => ({ sub, ...score(s.filter((x: any) => x.sub === sub)) }))
        .sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101)),
      weak = breakdown.find((x) => x.total >= 10),
      delta =
        Number(v[1]) >= 10 && Number(old[1]) >= 10
          ? Number(v[2]) - Number(old[2])
          : null;
    return (
      <>
        <section>
          <div className="line">
            {[1, 7, 30, 90, 365, 0].map((x) => (
              <button
                key={x}
                className={range === x ? "primary" : ""}
                onClick={() => R(x)}
              >
                {x ? x + "d" : "Período"}
              </button>
            ))}
            <select value={filter} onChange={(e) => L(e.target.value)}>
              {["Todas", ...subs].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {!range && (
            <div className="two">
              <input
                type="date"
                value={begin}
                max={end}
                onChange={(e) =>
                  e.target.value && e.target.value <= end && A(e.target.value)
                }
              />
              <input
                value={end}
                min={begin}
                max={today}
                type="date"
                onChange={(e) => e.target.value >= begin && Z(e.target.value)}
              />
            </div>
          )}
          <p>
            {br(a)} a {br(b)} · {uniq(s.map((x: any) => x.date)).length} dias de
            estudo
          </p>
        </section>
        {metrics(
          [time(score(s).min), v[1], pct(v[2]), v[3] + v[4]],
          ["Tempo", "Questões", "Acertos", "Revisões e cartões"],
          [15, 9, 3, 6],
        )}
        <section>
          <h3>Retrospectiva</h3>
          <Retrospectiva start={a} end={b} filter={filter} rows={s} previous={previous} counts={v} />
          <p>
            Período anterior · {time(previous.min)} · {previous.total} questões
            · {pct(previous.rate)}
          </p>
          <p>
            {delta == null
              ? "Registre acertos em dois períodos para acompanhar a variação."
              : (delta > 0 ? "+" : "") +
                delta.toLocaleString("pt-BR", { maximumFractionDigits: 3 }) +
                " pontos percentuais em relação ao período anterior."}
          </p>
          <p>
            {weak
              ? "Menor aproveitamento entre disciplinas com 10 ou mais questões: " +
                weak.sub +
                ". Revise os conteúdos com mais erros."
              : "Registre pelo menos 10 questões em uma disciplina para receber uma sugestão."}
          </p>
          {breakdown.map((x) => (
            <div key={x.sub} className="item">
              <b className="grow">{x.sub}</b>
              {time(x.min)} · {pct(x.rate)}
            </div>
          ))}
          <p>
            {v[7]} conteúdos · {v[4]} flashcards · {v[5]} redações · {v[6]}{" "}
            simulados
          </p>
          <button
            onClick={() =>
              file(
                {
                  de: a,
                  ate: b,
                  disciplina: filter,
                  indicadores: Object.fromEntries(
                    indicators.map((x, i) => [x, v[i]]),
                  ),
                  breakdown,
                },
                "relatorio.json",
              )
            }
          >
            <Download /> Exportar dados (JSON)
          </button>
        </section>
        <select value={metric} onChange={(e) => G(+e.target.value)}>
          {indicators.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        {chart(points, indicators[metric] + " por " + step + " dia(s)")}
        <section>
          <h3>Compartilhar progresso</h3>
          <div className="line">
            {indicators.map((x, i) => (
              <label key={i}>
                <input
                  type="checkbox"
                  checked={selected.includes(i)}
                  onChange={() =>
                    Select(
                      selected.includes(i)
                        ? selected.filter((j) => j !== i)
                        : [...selected, i],
                    )
                  }
                />{" "}
                {x}
              </label>
            ))}
          </div>
          <button
            onClick={() =>
              share(
                "Minha evolução no Vestly · " +
                  br(a) +
                  " a " +
                  br(b) +
                  "\n" +
                  selected
                    .map(
                      (i) =>
                        indicators[i] +
                        " — " +
                        (v[i] == null ? "—" : +v[i]!.toFixed(2)),
                    )
                    .join("\n"),
              )
            }
          >
            <Share2 /> Compartilhar resumo
          </button>
          <button
            onClick={() =>
              shareCard([
                br(a) + " a " + br(b),
                ...selected.map(
                  (i) =>
                    indicators[i] +
                    " — " +
                    (v[i] == null ? "—" : +v[i]!.toFixed(2)),
                ),
              ])
            }
          >
            <Download /> Baixar cartão simples
          </button>
        </section>
      </>
    );
  }
  async function share(text: string, copy = false) {
    try {
      if (!copy && navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        Note("Copiado!");
      }
    } catch (e: any) {
      if (e.name !== "AbortError") prompt("Copie o texto", text);
    }
  }
  function flash() {
    let chosen = cards.find((x: any) => x.id === card),
      items = cards.filter(
        (x: any) =>
          (deck === "Todos" ||
            (deck === "Favoritos" && x.fav) ||
            (deck === "Difíceis" && x.last < 2) ||
            x.deck === deck) &&
          [x.front, x.back, x.topic, x.sub]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
      logs = hist.filter((x: any) => gradedCard(x));
    return (
      <>
        {all(5)
          .filter((x: any) => !x.back)
          .map((x: any) => (
            <button key={x.id} onClick={() => open(5, x)}>
              Completar verso · {x.front}
            </button>
          ))}
        {chosen ? (
          <section>
            <header>
              <small>
                {chosen.sub} · {chosen.topic}
              </small>
              <button aria-label="Fechar cartão" onClick={() => C("")}>
                <X />
              </button>
            </header>
            <button className="flip" onClick={() => H(!face)}>
              <small>{face ? "VERSO" : "FRENTE"}</small>
              <div>
                {(face ? chosen.back : chosen.front)
                  .split("$")
                  .map((s: string, i: number) =>
                    i % 2 ? (
                      <span
                        key={i}
                        dangerouslySetInnerHTML={{
                          __html: katex.renderToString(s, {
                            throwOnError: false,
                            trust: false,
                          }),
                        }}
                      />
                    ) : (
                      s
                    ),
                  )}
              </div>
              {chosen.image && !face && <img src={chosen.image} />}
              <small>Toque para virar</small>
            </button>
            {face && (
              <div className="line">
                {["Errei", "Difícil", "Bom", "Fácil"].map((x, i) => (
                  <button key={x} onClick={() => grade(chosen, i)}>
                    {x} · {nextReview(chosen, i, intervals, rows).gap}d
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section>
            <h2>{due.length} para revisar</h2>
            <p>
              {cards.length} cartões · {logs.length} avaliações ·{" "}
              {logs.length
                ? pct(
                    Math.round(
                      (100 * logs.filter((x: any) => x.grade >= 2).length) /
                        logs.length,
                    ),
                  )
                : "—"}{" "}
              de respostas boas ou fáceis
            </p>
            {items.some((x: any) => x.date <= today) && (
              <button
                className="primary"
                onClick={() => {
                  C(items.find((x: any) => x.date <= today).id);
                  H(false);
                }}
              >
                Começar revisão <ArrowRight />
              </button>
            )}
          </section>
        )}
        <section>
          <div className="two">
            <input
              aria-label="Buscar cartões" placeholder="Buscar cartões"
              value={search}
              onChange={(e) => Q(e.target.value)}
            />
            <select aria-label="Baralho" value={deck} onChange={(e) => K(e.target.value)}>
              {uniq([
                "Todos",
                "Favoritos",
                "Difíceis",
                ...cards.map((x: any) => x.deck),
              ]).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {list(items, "Crie um flashcard ou altere os filtros.")}
        </section>
        <AnkiTransfer {...{items, cards, subs, today}}
          commit={(batch) => save({...data, rows: [...batch, ...rows]})}
        />
      </>
    );
  }
  function profile() {
    return (
      <>
        <section>
          {totals()}
          <button onClick={() => file(data)}><Download /> Exportar meus dados (.json)</button>
          <h2>{p.name || "Estudante"}</h2>
          {db && <h3>Acesso vitalício</h3>}
          <Shop db={db} offer={offer} />
          <p>
            {p.goal} · {db ? "Conta online" : "Somente neste navegador"}
          </p>
          <button onClick={() => open(4, p)}>
            <Pencil /> Editar perfil e revisões
          </button>
          <button
            onClick={() => {
              put("dark", !dark);
              Dark(!dark);
            }}
          >
            {dark ? <Sun /> : <Moon />} Tema {dark ? "claro" : "escuro"}
          </button>
          <button onClick={() => go(13)}>
            <Send /> Convidar amigos
          </button>
          <button onClick={() => go(14)}>
            <Flag /> Datas de provas
          </button>
          <button
            onClick={() => {
              let s = prompt("Nome da disciplina")?.trim();
              if (s && !subs.some(x => norm(x) === norm(s)) && !(s in subjects))
                save({ ...data, extra: [...extra, s] });
            }}
          >
            Adicionar disciplina
          </button>
        </section>
        <section>
          {db && (
            <>
              <h3>Cópia privada no Supabase Storage</h3>
              <p>Uma cópia opcional por conta. Substitui a anterior.</p>
              <button
                onClick={async () => {
                  let r = await db.storage.from("vestly-backups").upload(
                    uid + "/copia.json",
                    new Blob([JSON.stringify(data)], {
                      type: "application/json",
                    }),
                    { upsert: true },
                  );
                  Note(
                    r.error
                      ? "Confira a conexão e o bucket privado."
                      : "Cópia salva na sua conta.",
                  );
                }}
              >
                Salvar cópia na nuvem
              </button>
              <button
                onClick={async () => {
                  let r = await db.storage
                    .from("vestly-backups")
                    .download(uid + "/copia.json");
                  if (r.data) file(JSON.parse(await r.data.text()));
                  else Note("Não foi possível recuperar uma cópia.");
                }}
              >
                Baixar cópia da nuvem
              </button>
            </>
          )}
          {db && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                let password = String(
                  new FormData(e.currentTarget).get("password"),
                );
                let r = await db.auth.updateUser({ password });
                alert(
                  r.error
                    ? "Entre novamente ou escolha outra senha."
                    : "Senha atualizada.",
                );
              }}
            >
              <F id="password" type="password" minLength={8} required />
              <button>Alterar senha</button>
            </form>
          )}
          <button onClick={exit}>Sair</button>
          <button
            onClick={async () => {
              if (
                prompt(
                  "Para apagar os dados de estudo e a conta, digite EXCLUIR",
                ) !== "EXCLUIR"
              )
                return;
              if (db) {
                const token = (await db.auth.getSession()).data.session?.access_token;
                if (!token) return alert("Entre novamente para excluir a conta.");
                // Fixar a identidade durante a operação mesmo se outra aba trocar de conta.
                const client = createClient(url, key, {
                  global: { headers: { Authorization: "Bearer " + token } },
                  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "vestly-removal" },
                });
                const message = await removeAccount(client, uid, token);
                if (message) return alert(message);
              }
              localStorage.removeItem("vestly:pilot:" + uid);
              put(uid, null);
              tick(null);
              exit();
            }}
          >
            <Trash2 /> {db ? "Excluir conta" : "Apagar dados locais"}
          </button>
        </section>
      </>
    );
  }
  function content() {
    if (page === 0) return home();
    if (page === 1) return agenda();
    if (page === 3)
      return (
        <>
          <div className="line">
            <button
              className={!map ? "primary" : ""}
              onClick={() => MapView(null)}
            >
              Visão geral
            </button>
            <button
              className={map ? "primary" : ""}
              onClick={() => MapView({})}
            >
              Mapa de Domínio
            </button>
          </div>
          {map ? domain() : report()}
        </>
      );
    if (page === 4) return profile();
    if (page === 5) return flash();
    if (page === 7)
      return (
        <>
          <section>
            <h3>Por conteúdo</h3>
            {subs.map((s) => {
              let a = sessions.filter((x: any) => norm(x.sub) === norm(s));
              return (
                <details key={s}>
                  <summary>
                    {s} · {time(score(a).min)}
                  </summary>
                  {topicsFor(s, subjects, rows).map((x) => {
                    let r = a.filter((z: any) => norm(z.topic) === norm(x)),
                      m = score(r),
                      match = (z: any) => norm(z.topic) === norm(x) && norm(z.sub) === norm(s),
                      status = all(7).find(match),
                      next = reviews.filter(match).sort((a: any,b: any) => a.date.localeCompare(b.date))[0];
                    return (
                      <div className="item" key={x}>
                        <div className="grow">
                          <b>{x}</b>
                          <p>
                            {status?.status ||
                              (next?.date <= today
                                ? "Precisa de revisão"
                                : !r.length
                                  ? "Não iniciado"
                                  : m.total >= 10 && m.rate! >= 80
                                    ? "Em consolidação"
                                    : "Em estudo")}{" "}
                            · {time(m.min)} · {pct(m.rate)} · {m.total} questões
                          </p>
                          <small>
                            {r.length
                              ? "Último estudo " +
                                br(
                                  r
                                    .map((x: any) => x.date)
                                    .sort()
                                    .pop(),
                                )
                              : ""}
                            {next ? " · Revisão " + br(next.date) : ""}
                          </small>
                        </div>
                        <button
                          onClick={() => {
                            MapView({ sub: s, topic: x });
                            go(3);
                          }}
                        >
                          Desempenho
                        </button>
                        <button
                          onClick={() =>
                            open(7, status || { sub: s, topic: x })
                          }
                        >
                          <Pencil />
                        </button>
                      </div>
                    );
                  })}
                </details>
              );
            })}
          </section>
        </>
      );
    if (page === 12)
      return (
        <section className="focus">
          <h2>Estuda Junto · Estudar agora</h2>
          <p>Estude no seu ritmo com o cronômetro ou entre em uma sala para estudar com amigos.</p>
          {!db && <p>Salas e sincronização entre aparelhos precisam de uma conta online. O cronômetro local continua disponível.</p>}
          {totals()}
          <p role="status">{sync}</p>
          <small>{timer?.topic || "SESSÃO DE ESTUDO"}</small>
          <h1>
            {String(Math.floor(sec / 60)).padStart(2, "0")}:
            {String(sec % 60).padStart(2, "0")}
          </h1>
          {timer ? (
            <>
              {done ? (
                <h3>Tempo concluído</h3>
              ) : (
                <button
                  onClick={() =>
                    clock(capped ? "continue" : timer.from ? "pause" : "resume")
                  }
                >
                  {capped ? (
                    "Continua estudando? Confirmar"
                  ) : timer.from ? (
                    <>
                      <Pause /> Pausar
                    </>
                  ) : (
                    <>
                      <Play /> Continuar
                    </>
                  )}
                </button>
              )}
              <button
                className="primary"
                disabled={busy}
                onClick={() => clock("finish")}
              >
                Finalizar e registrar
              </button>
              <button
                onClick={() => confirm("Descartar sessão?") && clock("discard")}
              >
                Descartar
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                clock("start", {
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  id: crypto.randomUUID(),
                  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                  block: block?.id,
                });
              }}
            >
              <F id="sub" opts={subs} v={block?.sub}
                onChange={(event: React.ChangeEvent<HTMLSelectElement>) => {
                  const field = event.currentTarget.form?.elements.namedItem("topic") as HTMLInputElement;
                  if (field) field.value = "";
                }}
              />
              <F id="topic" v={block?.topic} />
              <label>
                Minutos · 0 para tempo livre
                <input
                  name="limit"
                  type="number"
                  min="0"
                  max="1440"
                  defaultValue={block?.min || 25}
                  list="modes"
                  required
                />
                <datalist id="modes">
                  {[0, 25, 50, 90].map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </datalist>
              </label>
              <button className="primary">
                <Play /> Iniciar
              </button>
            </form>
          )}
          <button onClick={() => go(0)}>Voltar ao início</button>
          <Rooms db={db} activity={timer?.from ?? null} />
        </section>
      );
    if (page === 13)
      return (
        <section>
          <h2>Convide um amigo</h2>
          {location.protocol === "file:" ? (
            <p>
              O arquivo local ainda não tem endereço público. Depois da
              publicação, esta tela gera o link e o QR Code automaticamente.
            </p>
          ) : (
            <>
              <p>{offer}</p>
              <p>{base}</p>
              {qr && <img src={qr} />}
              <button onClick={() => share(base, true)}>Copiar link</button>
              <button onClick={() => share(invitation)}>Compartilhar</button>
              <a href={"https://wa.me/?text=" + encodeURIComponent(invitation)}>
                WhatsApp
              </a>
            </>
          )}
        </section>
      );
    let source = all(page === 15 ? 2 : page).sort((x: any, y: any) =>
      [6, 14].includes(page)
        ? x.date.localeCompare(y.date)
        : y.date.localeCompare(x.date),
    );
    return (
      <>
        {[9, 10].includes(page) &&
          source.length > 0 &&
          chart(
            source
              .slice()
              .reverse()
              .map((x: any) => ({ day: br(x.date), v: +x.grade })),
            "Notas registradas",
          )}
        {(page === 8 || page === 15) && (
          <Practice
            rows={rows}
            subjects={subjects}
            subs={subs}
            questions={all(17)}
            add={(q: any) => save({ ...data, rows: [q, ...rows] })}
            answer={(r: any) =>
              save({
                ...data,
                rows: reconcile(rows, { ...r, date: today }, today),
              })
            }
          />
        )}
        {page === 8 && (
          <section>
            {uniq(source.map((x: any) => x.level)).map((x) => (
              <p key={x}>
                {x} · {source.filter((a: any) => a.level === x).length}
              </p>
            ))}
            <p>Registre o que travou seu estudo e agende uma revisão.</p>
          </section>
        )}
        {page === 6 && (
          <section>
            <h3>{pending.length} pendentes</h3>
            <p>
              Avalie como foi lembrar do conteúdo para agendar a próxima
              revisão.
            </p>
          </section>
        )}
        <section>{list(source)}</section>
      </>
    );
  }
  function nav(i: number) {
    let Icon = icons[i];
    return (
      <button
        key={i}
        className={page === i ? "active" : ""}
        aria-current={page === i ? "page" : undefined}
        onClick={() => go(i)}
      >
        <Icon />
        {i === 8 ? "Caderno de erros" : i === 15 ? "Questões e histórico" : i === 12 ? "Foco e Estuda Junto" : i === 14 ? "Datas de provas" : pages[i]}
      </button>
    );
  }
  let add = page === 15 ? 2 : page;
  return (
    <div
      className={
        "app " +
        (dark ? "dark " : "") +
        (menu ? "show " : "") +
        (page === 12 ? "zen" : "")
      }
    >
      {menu && <div className="shade" onClick={() => MenuOpen(false)} />}
      <aside>
        {logo}
        <small>PLANEJAMENTO</small>
        {[0, 1, 11, 14].map(nav)}
        <small>APRENDIZADO</small>
        {[7, 8, 6, 5, 15].map(nav)}
        <small>DESEMPENHO</small>
        {[9, 10, 3].map(nav)}
        <small>PRODUTIVIDADE</small>
        {[12].map(nav)}
        <small>CONTA</small>
        {[4, 13].map(nav)}
      </aside>
      <main>
        <header className="mobile">
          <button aria-label="Abrir menu de navegação" aria-expanded={menu} onClick={() => MenuOpen(true)}>
            <Menu />
          </button>
          {logo}
          <button aria-label="Foco" onClick={() => go(12)}>
            <Timer />
          </button>
        </header>
        <header>
          <div>
            <small>
              {page === 0
                ? new Date(now)
                    .toLocaleDateString("pt-BR", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })
                    .toUpperCase()
                : "VESTLY / " + pages[page].toUpperCase()}
            </small>
            <h1>
              {page === 0
                ? "Olá" +
                  (p.name ? ", " + p.name.trim().split(" ")[0] : "") +
                  "!"
                : pages[page]}
            </h1>
          </div>
          {names[add] ? (
            <button
              className="primary"
              onClick={() => open(add, page === 1 ? { date: day } : {})}
            >
              <Plus />
              {names[add]}
            </button>
          ) : (
            page !== 12 && (
              <button onClick={() => go(12)}>
                <Timer />
                {timer ? "Em curso" : "Foco"}
              </button>
            )
          )}
        </header>
        {content()}
        <footer>
          {db
            ? syncFailed
              ? "Falha ao buscar atualizações · Nova tentativa automática"
              : "Conta online · Sincronização automática"
            : "Modo local · Exporte seus dados no Perfil"}
        </footer>
      </main>
      <nav>{[0, 1, 2, 3, 4].map(nav)}</nav>
      {edit && modal()}
      {(notice || error) && (
        <button
          className="toast" aria-live="polite"
          onClick={() => {
            Note("");
            Err("");
          }}
        >
          {error || notice}
          <X />
        </button>
      )}
    </div>
  );
}
if (
  "serviceWorker" in navigator &&
  location.protocol !== "file:" &&
  import.meta.env.PROD
)
  navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js");
createRoot(document.getElementById("root")!).render(<Root />);
