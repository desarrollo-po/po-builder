import { useEffect, useRef, useState } from "react";
import type Anthropic from "@anthropic-ai/sdk";
import { runTool, TOOL_LABELS } from "./herramientas";
import PixelRobot from "./PixelRobot";
import { responderLocal } from "./modoLocal";

type MessageParam = Anthropic.Beta.BetaMessageParam;
type Message = Anthropic.Beta.BetaMessage;

// What the chat shows (the conversation sent to Claude has more: tool calls,
// tool results, thinking blocks).
type ChatLine =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string }
  | { kind: "action"; text: string; error?: boolean }
  | { kind: "error"; text: string };

// A runaway loop shouldn't keep spending: after this many model calls in one
// turn, stop and say so.
const MAX_STEPS = 12;

const GREETINGS = [
  "¡Hola! ¿Necesitás ayuda?",
  "Che, ¿te puedo ayudar con algo?",
];
// Typed after the greeting, on a new line, after a short pause.
const GREETING_FOLLOW_UP = "Escribime haciendo click si necesitás algo.";
const TYPE_MS = 55;
const LINE_PAUSE_MS = 1300;

// Frosted glass over the editor, the terminal font and its block cursor.
const GLASS_CSS = `
.asis-glass {
  background: linear-gradient(140deg, rgba(255,255,255,.42), rgba(255,255,255,.14));
  backdrop-filter: blur(26px) saturate(1.9);
  -webkit-backdrop-filter: blur(26px) saturate(1.9);
  border: 1px solid rgba(255,255,255,.6);
  box-shadow: 0 24px 60px rgba(40,10,30,.28), inset 0 1px 0 rgba(255,255,255,.85), inset 0 -1px 0 rgba(255,255,255,.25);
}
/* Soft color blobs behind the chat's content, so the frosted layers on top
   have something to blur: that's what makes glass read as glass. */
.asis-blobs { position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 0; }
.asis-blobs i { position: absolute; border-radius: 9999px; filter: blur(38px); opacity: .55; animation: asis-drift 14s ease-in-out infinite alternate; }
.asis-blobs i:nth-child(1) { width: 220px; height: 220px; left: -60px; top: 60px; background: #ff3d5a; }
.asis-blobs i:nth-child(2) { width: 200px; height: 200px; right: -50px; top: 220px; background: #5fd8ff; animation-delay: -5s; }
.asis-blobs i:nth-child(3) { width: 180px; height: 180px; left: 90px; bottom: -40px; background: #ffc94d; animation-delay: -9s; }
@keyframes asis-drift { from { transform: translate(0, 0) scale(1); } to { transform: translate(30px, -24px) scale(1.15); } }
.asis-pane { background: rgba(255,255,255,.32); backdrop-filter: blur(14px) saturate(1.5); -webkit-backdrop-filter: blur(14px) saturate(1.5); border: 1px solid rgba(255,255,255,.65); box-shadow: inset 0 1px 0 rgba(255,255,255,.8); }
.asis-mono { font-family: 'VT323', ui-monospace, monospace !important; }
.asis-cursor { display: inline-block; width: .5em; height: 1em; margin-left: 2px; vertical-align: -0.12em; background: currentColor; animation: asis-cursor 1s steps(2, start) infinite; }
@keyframes asis-cursor { to { visibility: hidden; } }
@keyframes asis-pop { from { opacity: 0; transform: translateY(10px) scale(.96); } to { opacity: 1; transform: none; } }
.asis-pop { animation: asis-pop .22s ease-out; transform-origin: bottom right; }
@media (prefers-reduced-motion: reduce) { .asis-cursor, .asis-pop, .asis-blobs i { animation: none; } }
`;

const SUGGESTIONS = [
  "¿Cómo agrego una nota a la portada?",
  "¿Qué hay en la página ahora?",
  "Agregá un Video + nota al principio",
];

// Reads the server's newline-separated JSON stream, showing text as it
// arrives; resolves with the complete reply.
async function callAssistant(
  messages: MessageParam[],
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<Message> {
  const res = await fetch("/api/asistente", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages }),
    signal,
  });
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      res.status === 502 || res.status === 504 || res.status === 500
        ? "No hay conexión con el servidor del asistente (npm run asistente)."
        : `Error ${res.status}: ${detail}`,
    );
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let final: Message | null = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      const event = JSON.parse(line) as {
        type: string;
        text?: string;
        message?: Message;
      };
      if (event.type === "text" && event.text) onText(event.text);
      else if (event.type === "message" && event.message) final = event.message;
      else if (event.type === "error")
        throw new Error(
          event.text ?? (event as { message?: string }).message ?? "Error",
        );
    }
  }
  if (!final) throw new Error("La respuesta se cortó; probá de nuevo.");
  return final;
}

// Chat with the PO Builder assistant: a button bottom-right opens a panel.
// The conversation lives here (the API keeps none); each turn loops: ask
// Claude, run the tools it calls on the editor, send back the results, until
// it answers without tools.
export default function AsistentePanel() {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const conversation = useRef<MessageParam[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [lines, open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // AI (Claude key on the dev server) or the free local mode. No server, no
  // answer or no key: local.
  const [ia, setIa] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/asistente/estado")
      .then((r) =>
        r.ok ? (r.json() as Promise<{ ia?: boolean }>) : { ia: false },
      )
      .then((data) => alive && setIa(data.ia === true))
      .catch(() => alive && setIa(false));
    return () => {
      alive = false;
    };
  }, []);

  // Greeting: a moment after the editor loads, one of the phrases types
  // itself out letter by letter, stays a while and goes away.
  const [greeting, setGreeting] = useState<string | null>(null);
  const [typed, setTyped] = useState(0);
  useEffect(() => {
    const show = window.setTimeout(() => {
      setGreeting(
        `${GREETINGS[Math.floor(Math.random() * GREETINGS.length)]}\n${GREETING_FOLLOW_UP}`,
      );
    }, 1200);
    return () => window.clearTimeout(show);
  }, []);
  useEffect(() => {
    if (!greeting) return;
    if (typed < greeting.length) {
      // A beat before starting the second line, like someone thinking.
      const delay = greeting[typed] === "\n" ? LINE_PAUSE_MS : TYPE_MS;
      const next = window.setTimeout(() => setTyped((n) => n + 1), delay);
      return () => window.clearTimeout(next);
    }
    const hide = window.setTimeout(() => setGreeting(null), 12000);
    return () => window.clearTimeout(hide);
  }, [greeting, typed]);

  const openChat = () => {
    setGreeting(null);
    setOpen(true);
  };

  const push = (line: ChatLine) => setLines((prev) => [...prev, line]);
  // Appends streamed text to the assistant line being written.
  const appendText = (text: string) =>
    setLines((prev) => {
      const last = prev[prev.length - 1];
      if (last?.kind === "assistant")
        return [...prev.slice(0, -1), { ...last, text: last.text + text }];
      return [...prev, { kind: "assistant", text }];
    });

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    setInput("");
    setBusy(true);
    push({ kind: "user", text: question });
    const controller = new AbortController();
    abortRef.current = controller;

    if (!ia) {
      // Local mode: answer, then type it out like the AI's stream.
      try {
        const answer = await responderLocal(question, (line) =>
          push({ kind: "action", text: line.text, error: line.error }),
        );
        for (let i = 0; i < answer.length; i += 3) {
          if (controller.signal.aborted) return;
          appendText(answer.slice(i, i + 3));
          await new Promise((resolve) => window.setTimeout(resolve, 12));
        }
      } finally {
        setBusy(false);
        abortRef.current = null;
      }
      return;
    }

    // Work on a copy; it becomes the conversation only if the turn ends
    // cleanly, so a failed turn doesn't leave half a tool exchange behind.
    const messages: MessageParam[] = [
      ...conversation.current,
      { role: "user", content: question },
    ];

    try {
      for (let step = 0; ; step++) {
        if (step >= MAX_STEPS) {
          push({
            kind: "error",
            text: "Corté acá: el pedido llevaba demasiados pasos. Probá dividirlo.",
          });
          break;
        }
        const reply = await callAssistant(
          messages,
          appendText,
          controller.signal,
        );
        // The whole content goes back next time, thinking blocks included.
        messages.push({ role: "assistant", content: reply.content });

        if (reply.stop_reason === "refusal") {
          push({
            kind: "error",
            text: "El asistente no puede ayudar con ese pedido.",
          });
          break;
        }
        const toolCalls = reply.content.filter(
          (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use",
        );
        if (reply.stop_reason !== "tool_use" || toolCalls.length === 0) {
          if (reply.stop_reason === "max_tokens")
            push({ kind: "error", text: "La respuesta quedó cortada." });
          break;
        }

        const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
        for (const call of toolCalls) {
          const result = await runTool(call.name, call.input);
          push({
            kind: "action",
            text: result.isError
              ? `${TOOL_LABELS[call.name] ?? call.name}: ${result.content}`
              : (TOOL_LABELS[call.name] ?? call.name),
            error: result.isError,
          });
          results.push({
            type: "tool_result",
            tool_use_id: call.id,
            content: result.content,
            is_error: result.isError,
          });
        }
        // All results of one step in a single message.
        messages.push({ role: "user", content: results });
      }
      conversation.current = messages;
    } catch (err) {
      if (!controller.signal.aborted)
        push({
          kind: "error",
          text: err instanceof Error ? err.message : String(err),
        });
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const reset = () => {
    abortRef.current?.abort();
    conversation.current = [];
    setLines([]);
  };

  const lastIsAssistant = lines[lines.length - 1]?.kind === "assistant";

  return (
    <>
      <style>{GLASS_CSS}</style>
      {open && (
        <aside className="asis-glass asis-pop fixed bottom-[96px] right-5 z-[70] flex h-[min(600px,calc(100vh-120px))] w-[min(400px,calc(100vw-40px))] flex-col overflow-hidden rounded-3xl [&>*:not(.asis-blobs)]:relative [&>*:not(.asis-blobs)]:z-[1]">
          <div className="asis-blobs" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/40 bg-gradient-to-r from-[#9C0015]/75 to-[#c8102e]/45 px-3 py-2.5 text-white backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="shrink-0">
                <PixelRobot size={34} talking={busy} />
              </span>
              <div className="min-w-0">
                <p className="asis-mono m-0 text-[20px] leading-none">PO-BOT</p>
                <p className="m-0 truncate text-[11px] text-white/80">
                  {ia === false
                    ? "Modo local · sin IA, gratis"
                    : "Preguntale cómo hacer algo o pedile que lo haga"}
                </p>
              </div>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={reset}
                title="Nueva conversación"
                className="cursor-pointer rounded-md border-0! bg-white/15! px-2! py-1! text-[11px] font-semibold text-white hover:bg-white/25!"
              >
                Nueva
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar asistente"
                className="cursor-pointer rounded-md border-0! bg-white/15! px-2! py-1! text-sm leading-none text-white hover:bg-white/25!"
              >
                ✕
              </button>
            </div>
          </header>

          <div
            ref={listRef}
            className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-3 text-[13.5px] leading-snug"
          >
            {lines.length === 0 && (
              <div className="flex flex-col gap-2 text-neutral-600">
                <p className="asis-mono m-0 text-[17px] text-neutral-700">
                  &gt; ¿En qué te ayudo?
                </p>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="cursor-pointer asis-pane rounded-xl px-3! py-2! text-left text-[13px] text-neutral-700 transition hover:bg-white/60!"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {lines.map((line, i) =>
              line.kind === "user" ? (
                <p
                  key={i}
                  className="m-0 max-w-[85%] self-end whitespace-pre-wrap rounded-2xl rounded-br-sm bg-[#9C0015]/75 px-3 py-2 text-white shadow-sm ring-1 ring-white/30 backdrop-blur-md"
                >
                  {line.text}
                </p>
              ) : line.kind === "assistant" ? (
                <p
                  key={i}
                  className="m-0 max-w-[90%] self-start whitespace-pre-wrap asis-pane rounded-2xl rounded-bl-sm px-3 py-2 text-neutral-800"
                >
                  {line.text}
                  {busy && i === lines.length - 1 && (
                    <span className="asis-cursor" aria-hidden="true" />
                  )}
                </p>
              ) : line.kind === "action" ? (
                <p
                  key={i}
                  className={`m-0 self-start pl-1 text-[11.5px] ${line.error ? "text-amber-800" : "text-neutral-600"}`}
                >
                  {line.error ? "⚠ " : "✓ "}
                  {line.text}
                </p>
              ) : (
                <p
                  key={i}
                  className="m-0 self-stretch rounded-xl border border-red-200/70 bg-red-50/75 px-3 py-2 text-[12.5px] text-red-800 backdrop-blur-sm"
                >
                  {line.text}
                </p>
              ),
            )}
            {busy && !lastIsAssistant && (
              <p className="asis-mono m-0 self-start pl-1 text-[16px] text-neutral-500">
                procesando
                <span className="asis-cursor" aria-hidden="true" />
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="flex shrink-0 gap-2 asis-pane rounded-none! border-x-0! border-b-0! p-2"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              rows={2}
              placeholder="Escribí tu pregunta o pedido…"
              className="min-h-0 flex-1 resize-none rounded-xl border border-white/70 bg-white/40 px-3 py-2 text-[13.5px] outline-none backdrop-blur-sm placeholder:text-neutral-500 focus:border-[#9C0015]/40 focus:bg-white/75"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="cursor-pointer self-end rounded-xl border-0! bg-[#9C0015]/90! px-3! py-2! text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Enviar
            </button>
          </form>
        </aside>
      )}

      {/* The robot, just above "Agregar región" (bottom-right), so they never
          overlap. Its greeting types itself out like an old terminal. */}
      {!open && (
        <div className="fixed bottom-[92px] right-8 z-[70] flex items-end gap-2">
          {greeting && (
            <div className="asis-glass asis-pop relative mb-6 max-w-[250px] rounded-2xl rounded-br-sm px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => setGreeting(null)}
                aria-label="Cerrar saludo"
                className="absolute -right-2 -top-2 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border-0! bg-white/90! p-0! text-[11px] text-neutral-500 shadow"
              >
                ✕
              </button>
              <button
                type="button"
                onClick={openChat}
                className="asis-mono block cursor-pointer whitespace-pre-line border-0! bg-transparent! p-0! text-left text-[19px] leading-[1.1] text-neutral-800"
              >
                {greeting.slice(0, typed)}
                <span className="asis-cursor" aria-hidden="true" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={openChat}
            aria-label="Abrir el asistente"
            title="Asistente"
            className="cursor-pointer rounded-none! border-0! bg-transparent! p-0! drop-shadow-[0_6px_10px_rgba(0,0,0,0.18)] transition hover:scale-105"
          >
            <PixelRobot
              size={76}
              talking={!!greeting && typed < greeting.length}
            />
          </button>
        </div>
      )}
    </>
  );
}
