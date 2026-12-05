// Chat handler of the PO Builder assistant (prototype). Mounted by the Vite
// dev server at /api/asistente (vite.config.ts), so `npm run dev` is all it
// takes; server/asistente.ts runs it on its own as an alternative.
//
// It holds the Claude credential and relays: the browser sends the whole
// conversation (the API keeps no state), this adds the fixed instructions and
// tools, calls Claude and streams the answer back as newline-separated JSON:
//   {"type":"text","text":"…"}          pieces of the reply as they arrive
//   {"type":"message","message":{…}}    the complete reply (with tool calls)
//   {"type":"error","message":"…"}      something failed
// The browser runs the tools on the editor and calls again with the results.
import type http from "node:http";
import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, TOOLS } from "./asistente-definiciones.ts";

const MAX_BODY = 2_000_000;

const NO_CREDENTIAL =
  "Falta la clave de Claude. Agregá ANTHROPIC_API_KEY=tu-clave en po-builder/.env.local (o iniciá sesión con `ant auth login`) y reiniciá npm run dev.";

type Effort = "low" | "medium" | "high";

// Settings from .env / .env.local (Vite's loadEnv, or the process env when
// run on its own).
export interface AsistenteEnv {
  ANTHROPIC_API_KEY?: string;
  ANTHROPIC_AUTH_TOKEN?: string;
  ASISTENTE_MODEL?: string;
  ASISTENTE_EFFORT?: string;
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(
          new Error("La conversación es demasiado larga: empezá una nueva."),
        );
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function errorText(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) {
    return "La clave de Claude no es válida. Revisá ANTHROPIC_API_KEY en po-builder/.env.local.";
  }
  if (err instanceof Anthropic.RateLimitError)
    return "Claude está saturado; probá de nuevo en un rato.";
  if (err instanceof Anthropic.BadRequestError)
    return `Pedido inválido: ${err.message}`;
  if (err instanceof Anthropic.APIError)
    return `Error de Claude (${err.status ?? "sin conexión"}): ${err.message}`;
  // The SDK's own error, not the API's: almost always no credential at all.
  if (err instanceof Anthropic.AnthropicError) return NO_CREDENTIAL;
  return err instanceof Error ? err.message : String(err);
}

function sendError(res: http.ServerResponse, message: string) {
  res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8" });
  res.end(`${JSON.stringify({ type: "error", message })}\n`);
}

// Whether the AI can answer: without a key the browser uses the free local
// mode (src/asistente/modoLocal.ts) and never calls this handler.
export function asistenteTieneIA(env: AsistenteEnv): boolean {
  return Boolean(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN);
}

export function createAsistenteHandler(env: AsistenteEnv) {
  const model = env.ASISTENTE_MODEL || "claude-opus-5-5";
  // Chat and small edits: low effort keeps replies quick and cheap. "medium"
  // if it starts getting multi-step requests wrong.
  const effort = (env.ASISTENTE_EFFORT || "low") as Effort;
  const hasKey = Boolean(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN);
  process.stdout.write(
    `[asistente] modelo ${model} · esfuerzo ${effort}${hasKey ? "" : " · sin ANTHROPIC_API_KEY en .env.local (se intenta con ant auth login)"}\n`,
  );
  let client: Anthropic | null = null;

  return (req: http.IncomingMessage, res: http.ServerResponse) => {
    // Created on first use, so a missing credential shows up in the chat.
    try {
      client ??= new Anthropic({
        ...(env.ANTHROPIC_API_KEY ? { apiKey: env.ANTHROPIC_API_KEY } : {}),
        ...(env.ANTHROPIC_AUTH_TOKEN
          ? { authToken: env.ANTHROPIC_AUTH_TOKEN }
          : {}),
      });
    } catch (err) {
      sendError(res, errorText(err));
      return;
    }
    void handleChat(client, model, effort, req, res);
  };
}

async function handleChat(
  client: Anthropic,
  model: string,
  effort: Effort,
  req: http.IncomingMessage,
  res: http.ServerResponse,
) {
  let messages: Anthropic.Beta.BetaMessageParam[];
  try {
    const body = JSON.parse(await readBody(req)) as { messages?: unknown };
    if (!Array.isArray(body.messages) || body.messages.length === 0)
      throw new Error("Faltan los mensajes");
    messages = body.messages as Anthropic.Beta.BetaMessageParam[];
  } catch (err) {
    sendError(res, errorText(err));
    return;
  }

  res.writeHead(200, {
    "content-type": "application/x-ndjson; charset=utf-8",
    "cache-control": "no-cache",
  });
  const send = (event: object) => res.write(`${JSON.stringify(event)}\n`);

  const stream = client.beta.messages.stream({
    model,
    max_tokens: 16000,
    output_config: { effort },
    // Fixed instructions, cached; the top-level cache_control also caches the
    // conversation so far, so each turn only pays full price for what's new.
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    cache_control: { type: "ephemeral" },
    tools: TOOLS,
    messages,
    // If a safety classifier declines, the API retries on a suitable model
    // inside the same call instead of just stopping.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  // The editor closed the panel or reloaded: stop paying for the answer.
  res.on("close", () => {
    if (!res.writableFinished) stream.abort();
  });
  stream.on("text", (text) => send({ type: "text", text }));

  try {
    const message = await stream.finalMessage();
    const u = message.usage;
    process.stdout.write(
      `[asistente] ${message.stop_reason} · entrada ${u.input_tokens} (+${u.cache_read_input_tokens ?? 0} de caché, ${u.cache_creation_input_tokens ?? 0} guardados) · salida ${u.output_tokens}\n`,
    );
    send({ type: "message", message });
  } catch (err) {
    if (!res.writableEnded) send({ type: "error", message: errorText(err) });
    console.error("[asistente]", err);
  }
  res.end();
}
