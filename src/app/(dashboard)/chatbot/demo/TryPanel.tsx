"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, Mic, PhoneCall, PhoneOff, RotateCcw, Send } from "lucide-react";
import { getApiBaseUrl } from "@/lib/api";
import { callingApi } from "@/lib/callingApi";
import { openPipelineCall, type Call } from "@/lib/assistantCall";

/*
 * Demo Bot → "Try it here": DH Assist without opening the website. The chat goes to the same chat API the website uses
 * (POST /chatbot/session, /chatbot/message/stream, and the voice call's /chatbot/call with its WebSocket), so every step
 * is a real one and the flow beside it lights up. The phone test has DH Assist call a number from the Plivo line.
 */

const PAGE = "/admin/demo-bot";

type Line = { id: string; from: "you" | "saumya" | "note"; text: string };
type ToolCall = { type?: string; name?: string; call_id?: string; arguments?: string };
type CallEvent = { type: string; transcript?: string; response?: { status?: string; output?: ToolCall[] } };

const api = () => getApiBaseUrl().replace(/\/+$/, "");
const post = (path: string, body: object) =>
  fetch(`${api()}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
// The voice call's WebSocket, with its one-time token
const socketUrl = (token: string) => {
  const url = new URL(`${api()}/chatbot/call/ws`, window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("token", token);
  return url.toString();
};
// Why the server said no, in words
const why = async (res: Response) => {
  const body = await res.json().catch(() => null);
  if (res.status === 403 && /origin/i.test(String(body?.message || "")))
    return "This server lets only the website use the chat (ALLOWED_ORIGINS in its .env): add this admin's address there.";
  if (res.status === 429) return "Too many messages — wait a minute and try again.";
  return String(body?.message || `The server said ${res.status}.`);
};
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/* ── The chatbot: type, or talk (the website's voice call) ── */

export function ChatTry({ onActivity }: { onActivity: () => void }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [callState, setCallState] = useState<"off" | "connecting" | "on">("off");
  const [speaking, setSpeaking] = useState(false);
  const sessionRef = useRef<string | null>(null);
  const callRef = useRef<Call | null>(null);
  const endAfterRef = useRef(false);
  const endTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lines]);

  // Leaving the page ends a call going on
  useEffect(() => {
    const live = callRef;
    const session = sessionRef;
    return () => {
      const call = live.current;
      if (!call) return;
      live.current = null;
      call.stop();
      void post("/chatbot/call/end", { sessionId: session.current }).catch(() => {});
    };
  }, []);

  const add = (from: Line["from"], words: string) => setLines((l) => [...l, { id: newId(), from, text: words }]);

  // The demo visitor's chat: a new one the first time, then the same one
  const ensureSession = async () => {
    if (sessionRef.current) return sessionRef.current;
    const res = await post("/chatbot/session", { lang: "hi", pageUrl: PAGE });
    if (!res.ok) throw new Error(await why(res));
    const body = await res.json().catch(() => null);
    const id = String(body?.data?.sessionId || "");
    if (!id) throw new Error("The server didn't start a chat.");
    sessionRef.current = id;
    return id;
  };

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const message = text.trim();
    if (!message || busy || callState !== "off") return;
    onActivity();
    setText("");
    setBusy(true);
    add("you", message);
    const id = newId();
    setLines((l) => [...l, { id, from: "saumya", text: "…" }]);
    const show = (words: string) => setLines((l) => l.map((x) => (x.id === id ? { ...x, text: words } : x)));
    let reply = "";
    try {
      const sessionId = await ensureSession();
      const res = await post("/chatbot/message/stream", { sessionId, text: message, lang: "hi", pageUrl: PAGE });
      if (!res.ok || !res.body) {
        // (closed by the team: the next message starts a new chat)
        if (res.status === 409) sessionRef.current = null;
        show(res.status === 409 ? "This chat was closed in Chat Visitors — send again for a new one." : await why(res));
        return;
      }
      if ((res.headers.get("content-type") || "").includes("application/json")) {
        const body = await res.json().catch(() => null);
        show(body?.data?.agent ? "The team has taken this chat over (Chat Visitors), so DH Assist doesn't reply." : "An unexpected reply came.");
        return;
      }
      // Her reply as she writes it (server-sent events: { text } — the reply so far — then { done } with all her replies)
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let cut = buffer.indexOf("\n\n");
        while (cut >= 0) {
          const event = buffer.slice(0, cut);
          buffer = buffer.slice(cut + 2);
          cut = buffer.indexOf("\n\n");
          for (const line of event.split("\n")) {
            if (!line.startsWith("data:")) continue;
            let data: { text?: string; error?: string; done?: { replies?: { title?: string; text?: string }[]; blocked?: boolean } } = {};
            try {
              data = JSON.parse(line.slice(5).trim());
            } catch {
              continue;
            }
            if (typeof data.text === "string") reply = data.text;
            else if (typeof data.error === "string") reply = data.error;
            else if (data.done) {
              const all = (data.done.replies || []).map((r) => [r.title, r.text].filter(Boolean).join("\n")).filter(Boolean);
              if (all.length) reply = all.join("\n\n");
            } else continue;
            show(reply);
          }
        }
      }
      if (!reply) show("No reply came.");
    } catch (error) {
      if (!reply) show((error as Error).message || "The server can't be reached.");
    } finally {
      setBusy(false);
    }
  };

  const endCall = (note?: string) => {
    clearTimeout(endTimerRef.current);
    clearTimeout(maxTimerRef.current);
    endAfterRef.current = false;
    const call = callRef.current;
    if (call) {
      callRef.current = null;
      call.stop();
      void post("/chatbot/call/end", { sessionId: sessionRef.current }).catch(() => {});
    }
    setCallState("off");
    setSpeaking(false);
    if (note) add("note", note);
  };

  // What DH Assist asks for in the call (the knowledge search, a call back…): run on the server, the answer goes back to her
  const runTools = async (requested: ToolCall[]) => {
    let again = false;
    for (const tool of requested) {
      if (!callRef.current || !tool.call_id) return;
      const answer = (output: unknown) =>
        callRef.current?.send({ type: "conversation.item.create", item: { type: "function_call_output", call_id: tool.call_id, output: JSON.stringify(output) } });
      if (tool.name === "continue_typing") {
        answer({ ok: true });
        endCall("DH Assist moved to typing — type below.");
        return;
      }
      if (tool.name === "end_conversation") {
        answer({ ok: true });
        // The call ends when her goodbye has played (or in 20 s, in case that never comes)
        endAfterRef.current = true;
        clearTimeout(endTimerRef.current);
        endTimerRef.current = setTimeout(() => endAfterRef.current && endCall("Call ended."), 20000);
        continue;
      }
      let output: unknown = { ok: false };
      try {
        let args: unknown = {};
        try {
          args = JSON.parse(tool.arguments || "{}");
        } catch {
          // no arguments
        }
        const res = await post("/chatbot/call/tool", { sessionId: sessionRef.current, name: tool.name, args });
        output = (await res.json())?.data?.output ?? output;
      } catch {
        // DH Assist carries on without it
      }
      answer(output);
      add("note", `DH Assist used: ${tool.name}`);
      again = true;
    }
    if (again) callRef.current?.send({ type: "response.create" });
  };

  const onEvent = (event: CallEvent) => {
    switch (event.type) {
      case "conversation.item.input_audio_transcription.completed": {
        const words = String(event.transcript || "").trim();
        if (words) add("you", words);
        break;
      }
      case "response.output_audio_transcript.done": {
        const words = String(event.transcript || "").trim().replace(/^["“”']+|["“”']+$/g, "").trim();
        if (words) add("saumya", words);
        break;
      }
      case "output_audio_buffer.started":
        setSpeaking(true);
        callRef.current?.setAssistantTalking(true);
        break;
      case "output_audio_buffer.stopped":
      case "output_audio_buffer.cleared":
        setSpeaking(false);
        callRef.current?.setAssistantTalking(false);
        if (endAfterRef.current && event.type === "output_audio_buffer.stopped") endCall("DH Assist ended the call.");
        break;
      case "response.done": {
        const requested = (event.response?.output || []).filter((item) => item.type === "function_call");
        if (event.response?.status === "completed" && requested.length) void runTools(requested);
        break;
      }
    }
  };

  const startCall = async () => {
    if (callRef.current || callState !== "off" || busy) return;
    onActivity();
    setCallState("connecting");
    try {
      const sessionId = await ensureSession();
      const res = await post("/chatbot/call", { sessionId, lang: "hi", pageUrl: PAGE });
      if (!res.ok) throw new Error(await why(res));
      const data = ((await res.json().catch(() => null))?.data || {}) as {
        token?: string;
        sessionId?: string;
        maxSeconds?: number;
        greeting?: string;
        blocked?: boolean;
        unavailable?: boolean;
        reason?: string;
      };
      if (data.blocked) throw new Error("This chat is blocked (Chat Visitors) — press the restart button for a new one.");
      // (no call: the voice keys aren't set — Service Keys & Credits — or calls are switched off)
      if (!data.token) throw new Error(data.reason || "Voice calls aren't available on this server right now: check the OpenAI, Deepgram and Sarvam keys in Service Keys & Credits.");
      if (data.sessionId) sessionRef.current = data.sessionId;
      const call = await openPipelineCall(
        socketUrl(data.token),
        {
          onEvent: (event) => onEvent(event as unknown as CallEvent),
          onLevel: (level) => {
            const ring = ringRef.current;
            if (ring) ring.style.transform = `scale(${1 + Math.min(level * 14, 0.7)})`;
          },
          onClosed: () => endCall("The call dropped."),
        },
        { noiseCancel: true }
      );
      callRef.current = call;
      setCallState("on");
      // She opens with the server's greeting (as on the website); then it's the visitor's turn
      call.say?.(data.greeting || "नमस्ते! बताइए, मैं आपकी क्या मदद कर सकती हूँ?");
      if (data.maxSeconds && data.maxSeconds > 0) maxTimerRef.current = setTimeout(() => endCall("The call's time limit was reached."), data.maxSeconds * 1000);
    } catch (error) {
      setCallState("off");
      const reason = (error as DOMException)?.name;
      add(
        "note",
        reason === "NotAllowedError"
          ? "The microphone is blocked: allow it for this site (the icon at the left of the address bar), then press Talk again."
          : reason === "NotFoundError"
            ? "No microphone was found on this computer."
            : (error as Error).message || "The call couldn't start."
      );
    }
  };

  const restart = () => {
    endCall();
    sessionRef.current = null;
    setLines([]);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[#e2e8f0] px-[12px] py-[8px]">
        <div>
          <p className="text-[10.5px] font-bold text-[#0A2B5E]">Try it here — talk to DH Assist</p>
          <p className="text-[8.5px] text-[#64748b]">Type, or press Talk and speak. Saved in Chat Conversations like any website chat.</p>
        </div>
        <button type="button" onClick={restart} title="New chat" className="grid h-[26px] w-[26px] place-items-center rounded-[6px] border border-[#e2e8f0] text-[#475569] hover:bg-[#f8fafc]">
          <RotateCcw className="h-[12px] w-[12px]" />
        </button>
      </div>

      <div ref={listRef} className="flex-1 space-y-[6px] overflow-y-auto bg-[#f8fafc] px-[10px] py-[10px]">
        {lines.length === 0 && (
          <p className="pt-[40px] text-center text-[9.5px] leading-[1.5] text-[#94a3b8]">
            Write “namaste” below, or press <span className="font-semibold text-[#0A2B5E]">Talk</span> and speak.
            <br />
            Each step lights up on the flow as it happens.
          </p>
        )}
        {lines.map((l) =>
          l.from === "note" ? (
            <p key={l.id} className="text-center text-[8.5px] font-semibold text-[#94a3b8]">
              {l.text}
            </p>
          ) : (
            <div key={l.id} className={`flex ${l.from === "you" ? "justify-end" : "justify-start"}`}>
              <p
                className={`max-w-[85%] whitespace-pre-wrap rounded-[10px] px-[10px] py-[6px] text-[10px] leading-[1.45] ${
                  l.from === "you" ? "rounded-br-[3px] bg-[#0A2B5E] text-white" : "rounded-bl-[3px] border border-[#e2e8f0] bg-white text-[#0f172a]"
                }`}
              >
                {l.text}
              </p>
            </div>
          )
        )}
      </div>

      {callState !== "off" ? (
        <div className="flex items-center gap-[10px] border-t border-[#e2e8f0] px-[12px] py-[10px]">
          <span className="relative grid h-[30px] w-[30px] place-items-center">
            <span ref={ringRef} className="absolute inset-0 rounded-full bg-[#22c55e]/25 transition-transform duration-75" />
            <Mic className="relative h-[14px] w-[14px] text-[#15803d]" />
          </span>
          <p className="flex-1 text-[9.5px] font-semibold text-[#0A2B5E]">
            {callState === "connecting" ? "Connecting the call…" : speaking ? "DH Assist is speaking…" : "On call — speak now"}
          </p>
          <button
            type="button"
            onClick={() => endCall("You ended the call.")}
            className="inline-flex h-[28px] items-center gap-[5px] rounded-[7px] bg-[#dc2626] px-[10px] text-[9.5px] font-semibold text-white"
          >
            <PhoneOff className="h-[11px] w-[11px]" /> End
          </button>
        </div>
      ) : (
        <form onSubmit={send} className="flex items-center gap-[6px] border-t border-[#e2e8f0] px-[10px] py-[8px]">
          <button
            type="button"
            onClick={startCall}
            disabled={busy}
            title="Talk to DH Assist (voice call)"
            className="inline-flex h-[30px] shrink-0 items-center gap-[4px] rounded-[7px] bg-[#fd6e15] px-[9px] text-[9.5px] font-semibold text-white disabled:opacity-50"
          >
            <Mic className="h-[12px] w-[12px]" /> Talk
          </button>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message…"
            maxLength={1000}
            className="h-[30px] min-w-0 flex-1 rounded-[7px] border border-[#e2e8f0] px-[9px] text-[10px] outline-none focus:border-[#0A2B5E]"
          />
          <button
            type="submit"
            disabled={busy || !text.trim()}
            aria-label="Send"
            className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[7px] bg-[#0A2B5E] text-white disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-[12px] w-[12px] animate-spin" /> : <Send className="h-[12px] w-[12px]" />}
          </button>
        </form>
      )}
    </div>
  );
}

/* ── The calling agent: DH Assist calls a phone from the Plivo line ── */

export function PhoneTry({ onActivity }: { onActivity: () => void }) {
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const call = async (e?: FormEvent) => {
    e?.preventDefault();
    const to = phone.replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(to)) {
      setStatus({ ok: false, text: "Type a 10-digit mobile number." });
      return;
    }
    onActivity();
    setBusy(true);
    setStatus({ ok: true, text: "Calling…" });
    try {
      await callingApi.call({ to, testAs: "inbound" });
      setStatus({ ok: true, text: `DH Assist is calling …${to.slice(-4)}. Pick up and talk — the flow lights up as you speak.` });
    } catch (error) {
      setStatus({ ok: false, text: (error as Error).message || "The call couldn't be placed." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#e2e8f0] px-[12px] py-[8px]">
        <p className="text-[10.5px] font-bold text-[#0A2B5E]">Try it here — a real phone call</p>
        <p className="text-[8.5px] text-[#64748b]">DH Assist calls this number from the Plivo line, as the helpline agent.</p>
      </div>
      <form onSubmit={call} className="space-y-[8px] px-[12px] py-[12px]">
        <label className="block text-[9px] font-semibold text-[#475569]">Mobile number</label>
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="10-digit mobile number"
          inputMode="tel"
          className="h-[34px] w-full rounded-[7px] border border-[#e2e8f0] px-[10px] text-[11px] outline-none focus:border-[#0A2B5E]"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-[34px] w-full items-center justify-center gap-[6px] rounded-[7px] bg-[#fd6e15] text-[10.5px] font-semibold text-white disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-[13px] w-[13px] animate-spin" /> : <PhoneCall className="h-[13px] w-[13px]" />} Call this number
        </button>
        {status && <p className={`text-[9.5px] font-semibold leading-[1.45] ${status.ok ? "text-[#0A2B5E]" : "text-[#b91c1c]"}`}>{status.text}</p>}
      </form>
      <div className="mt-auto border-t border-[#e2e8f0] bg-[#f8fafc] px-[12px] py-[10px] text-[8.5px] leading-[1.55] text-[#64748b]">
        <p className="mb-[3px] font-bold text-[#0A2B5E]">What lights up</p>
        Plivo answers → live audio → Deepgram hears you → Sarvam writes it down → OpenAI replies → her voice. Ask for a senior and you&apos;ll see Transfer → Ring
        senior → Senior joined; hang up for Call ended → Summary.
        <p className="mt-[4px]">Costs a real call (Plivo) and its AI, like any call.</p>
      </div>
    </div>
  );
}
