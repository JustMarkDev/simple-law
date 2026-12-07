import { spawn, spawnSync, type ChildProcess, type SpawnSyncReturns } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const SCRIPT_DIR = path.join(ROOT, "e2e", "ardia");
const SESSION = (process.env.E2E_SESSION ?? "simple-law-e2e").trim() || "simple-law-e2e";
const BASE_URL = (process.env.E2E_BASE_URL ?? "http://127.0.0.1:3200").replace(/\/+$/, "");
const BASE_PLACEHOLDER = "__BASE_URL__";
const EXTERNAL_SERVER = process.env.E2E_EXTERNAL_SERVER === "1";

function print(result: SpawnSyncReturns<string>): void {
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
}

function ardia(args: string[]): SpawnSyncReturns<string> {
  return spawnSync("ardia", args, {
    cwd: ROOT,
    encoding: "utf8",
    env: process.env,
  });
}

function ardiaOrThrow(args: string[]): void {
  const result = ardia(args);
  print(result);
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`ardia ${args.join(" ")} e' uscito con codice ${result.status ?? "null"}`);
  }
}

function ardiaAvailable(): boolean {
  const result = spawnSync("ardia", ["--version"], { encoding: "utf8", env: process.env });
  if (result.error) {
    if ((result.error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw result.error;
  }
  if (result.stdout) process.stdout.write(result.stdout);
  return result.status === 0;
}

async function serverIsUp(): Promise<boolean> {
  try {
    const response = await fetch(`${BASE_URL}/api/health`, {
      signal: AbortSignal.timeout(3000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForServer(timeoutMs = 90_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await serverIsUp()) return true;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

function startServer(): ChildProcess {
  const url = new URL(BASE_URL);
  const port = url.port || (url.protocol === "https:" ? "443" : "80");
  console.log(`Avvio Next.js su ${BASE_URL}`);
  return spawn("bun", ["run", "start", "-p", port], {
    cwd: ROOT,
    env: { ...process.env, SL_OPENCODE: "off" },
    stdio: ["ignore", "inherit", "inherit"],
  });
}

function stopServer(server: ChildProcess | null): void {
  if (server && !server.killed) {
    server.kill();
  }
}

async function main(): Promise<void> {
  if (!ardiaAvailable()) {
    throw new Error(
      "ardia non e' nel PATH: installa l'Ardia CLI e riprova. Il test e2e gira sul Mac che ha Ardia aperto.",
    );
  }

  let server: ChildProcess | null = null;
  const runtimeDir = mkdtempSync(path.join(tmpdir(), "simple-law-ardia-"));

  try {
    if (!(await serverIsUp())) {
      if (EXTERNAL_SERVER) {
        throw new Error(
          `${BASE_URL} non risponde e E2E_EXTERNAL_SERVER=1: avvia il server a mano.`,
        );
      }
      server = startServer();
      if (!(await waitForServer())) {
        throw new Error(`${BASE_URL} non risponde dopo l'avvio di Next.js.`);
      }
    }

    ardiaOrThrow(["browse", "--session", SESSION, "open", `${BASE_URL}/`]);

    const scripts = readdirSync(SCRIPT_DIR)
      .filter((name) => name.endsWith(".js"))
      .sort();
    if (scripts.length === 0) throw new Error(`Nessuno script Ardia in ${SCRIPT_DIR}`);

    for (const name of scripts) {
      const source = readFileSync(path.join(SCRIPT_DIR, name), "utf8");
      if (!source.includes(BASE_PLACEHOLDER)) {
        throw new Error(`${name} non contiene ${BASE_PLACEHOLDER}`);
      }
      const runtimeScript = path.join(runtimeDir, name);
      writeFileSync(runtimeScript, source.replaceAll(BASE_PLACEHOLDER, BASE_URL));

      console.log(`\n> ${name}`);
      const result = ardia([
        "browse",
        "--session",
        SESSION,
        "script",
        runtimeScript,
        "--timeout",
        "180s",
      ]);
      print(result);
      if (result.error) throw result.error;
      if (result.status !== 0) {
        throw new Error(`${name} e' fallito con codice ${result.status ?? "null"}`);
      }
    }
  } finally {
    try {
      ardiaOrThrow(["browse", "--session", SESSION, "close"]);
    } catch (error) {
      console.warn(`Pulizia sessione Ardia non riuscita: ${String(error)}`);
    }
    stopServer(server);
    rmSync(runtimeDir, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
