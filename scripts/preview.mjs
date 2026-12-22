import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

export const branch = "codex/vestly-preparacao-comercial";
const ref = "refs/heads/" + branch;

export function stateFor(deployments, sha) {
  const found = deployments.find(
    (d) =>
      d.name === "vestly-teste" &&
      d.target == null &&
      d.meta?.githubCommitSha === sha &&
      d.meta?.githubCommitRef === branch,
  );
  return found?.readyState || found?.state || "WAITING";
}

async function watch(sha) {
  const token = process.env.VERCEL_TOKEN;
  if (!token)
    throw Error(
      "GitHub confirmado. Prévia sem confirmação porque VERCEL_TOKEN está inativo.",
    );
  const url = new URL("https://api.vercel.com/v6/deployments");
  url.searchParams.set("app", "vestly-teste");
  url.searchParams.set("target", "preview");
  url.searchParams.set("meta-githubCommitSha", sha);
  if (process.env.VERCEL_TEAM_ID)
    url.searchParams.set("teamId", process.env.VERCEL_TEAM_ID);
  let previous;
  for (let i = 0; i < 24; i++) {
    if (i) await sleep(10000);
    const response = await fetch(url, {
      headers: { Authorization: "Bearer " + token },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    }).catch(() => {
      throw Error(
        "Falha de conexão com api.vercel.com. Prévia não confirmada.",
      );
    });
    if (!response.ok) throw Error("Vercel respondeu HTTP " + response.status);
    const state = stateFor((await response.json()).deployments, sha);
    if (state !== previous) console.log("Prévia da Vercel", state);
    if (state === "READY") return;
    if (["ERROR", "CANCELED", "BLOCKED"].includes(state))
      throw Error("Prévia interrompida.");
    previous = state;
  }
  throw Error(
    "Prévia ainda sem confirmação. Confira a equipe e repita npm run preview:status.",
  );
}

async function run() {
  const git = (...args) =>
    execFileSync("git", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  const sha = git("rev-parse", "HEAD");
  const check = () => {
    if (
      git("branch", "--show-current") !== branch ||
      git("rev-parse", "HEAD") !== sha ||
      git("status", "--porcelain") ||
      !["fetch", "push"].every((kind) =>
        /^https:\/\/github\.com\/Jefferson-Luis22\/Vestly(\.git)?$/i.test(
          git(
            "remote",
            "get-url",
            "--all",
            ...(kind === "push" ? ["--push"] : []),
            "origin",
          ),
        ),
      )
    )
      throw Error(
        "Confira a branch, o repositório e as alterações sem commit.",
      );
  };
  check();
  if (process.argv[2] === "--send") {
    const env = { ...process.env };
    delete env.VERCEL_TOKEN;
    for (const command of [
      ["run", "check"],
      ["test"],
      ["run", "build:homologacao"],
    ])
      execFileSync("npm", command, { env, stdio: "inherit" });
    check();
    git("push", "origin", sha + ":" + ref);
  } else if (process.argv[2] !== "--status")
    throw Error("Use --send ou --status.");
  if (git("ls-remote", "origin", ref).split("\t")[0] !== sha)
    throw Error("Commit remoto diferente.");
  console.log("Commit confirmado no GitHub", sha);
  await watch(sha);
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  run().catch((error) => {
    console.error(
      error.status != null
        ? "Falha na validação ou no Git. Confira a saída e a origem."
        : error.message,
    );
    process.exitCode = 1;
  });
