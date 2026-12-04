"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Bot,
  BriefcaseBusiness,
  CalendarCheck,
  Camera,
  FileText,
  Lock,
  Mail,
  MessageCircle,
  Mic,
  MoreVertical,
  Paperclip,
  PencilLine,
  Phone,
  RotateCcw,
  Save,
  Smile,
  UserRound,
  UsersRound,
  Video,
} from "lucide-react";
import Swal from "sweetalert2";
import typography from "../pages/PagesTypography.module.css";
import Modal from "@/components/ui/Modal";
import { ApiRequestError } from "@/lib/api";
import { whatsappTemplateApi, type WhatsAppTemplate } from "@/lib/whatsappTemplateApi";

/* =========================================================
   TOAST HELPER
========================================================= */

const Toast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 2200,
  timerProgressBar: true,
  background: "#1e2433",
  color: "#e2e8f0",
});

const showSuccess = (title: string) => Toast.fire({ icon: "success", iconColor: "#34d399", title });
const showError = (title: string) => Toast.fire({ icon: "error", iconColor: "#f87171", title });

/* =========================================================
   WHATSAPP PREVIEW
========================================================= */

// Example values used to fill [[PLACEHOLDERS]] in the preview
const SAMPLE_VALUES: Record<string, string> = {
  NAME: "Rahul Sharma",
  PHONE: "9876543210",
  SERVICE: "Interiors — Retail Interior",
  LOCATION: "Noida, Uttar Pradesh",
  COMPANY: "UrbanCart Retail Pvt. Ltd.",
  MESSAGE: "Need a complete interior fit-out for our new 1,200 sq ft showroom.",
  SUBJECT: "Interior Designer",
  OTP: "482913",
  TIME: "Tomorrow, 11 am",
  TOPIC: "Salon interior, 200 sq ft",
};

/* The forms, each with its messages to the visitor and to the team, side by side */
const GROUPS: { key: string; title: string; sub: string; icon: typeof Mail }[] = [
  { key: "contact", title: "Contact Enquiry", sub: "Contact Us page — Enquire Now form", icon: Mail },
  { key: "booking", title: "Book a Meeting", sub: "Book a Meeting form (side tab on every page)", icon: CalendarCheck },
  { key: "career", title: "Career Application", sub: "Career page — job application form", icon: BriefcaseBusiness },
  { key: "callback", title: "Call Back — DH Assist", sub: "Website chatbot: the visitor asks for a call back", icon: Bot },
];
// (a template from before the groups: by its name)
const groupOf = (t: WhatsAppTemplate) => t.group || (t.formType.startsWith("callback") ? "callback" : t.formType.replace(/_admin$/, ""));
const audienceOf = (t: WhatsAppTemplate) => t.audience || (t.formType.endsWith("_admin") ? "team" : "visitor");

const fillSample = (text: string) => text.replace(/\[\[([A-Z_]+)\]\]/g, (match, key: string) => SAMPLE_VALUES[key] ?? match);

/** WhatsApp formatting: *bold*, _italic_, ~strike~; links in WhatsApp's blue */
function renderWhatsAppText(text: string): ReactNode[] {
  return text.split(/(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|(?:https?:\/\/|www\.)[^\s]+)/g).map((part, i) => {
    if (/^\*[^*\n]+\*$/.test(part)) return <strong key={i}>{part.slice(1, -1)}</strong>;
    if (/^_[^_\n]+_$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
    if (/^~[^~\n]+~$/.test(part)) return <s key={i}>{part.slice(1, -1)}</s>;
    if (/^(?:https?:\/\/|www\.)/.test(part)) return <span key={i} className="text-[#027eb5] underline-offset-2 hover:underline">{part}</span>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/* WhatsApp's own colours (Android, light) */
const WA_GREEN = "#008069";
const WA_WALL = "#efeae2";

/** A phone with WhatsApp open on Design House's chat, the message as the person receives it */
function WhatsAppPreview({ body, team = false, height = 330 }: { body: string; team?: boolean; height?: number }) {
  return (
    <div className="mx-auto w-full max-w-[360px] rounded-[30px] bg-[#0b141a] p-[7px] shadow-[0_18px_40px_-18px_rgba(11,20,26,0.65)] ring-1 ring-black/40">
      <div className="overflow-hidden rounded-[24px] bg-white">
        {/* Status bar */}
        <div className="flex items-center justify-between px-[14px] pb-[2px] pt-[6px] text-[8.5px] font-semibold text-white" style={{ background: "#006b58" }}>
          <span>10:42</span>
          <span className="h-[12px] w-[60px] rounded-full bg-black/80" aria-hidden />
          <span className="flex items-center gap-[3px]">
            <span className="flex items-end gap-[1.5px]" aria-hidden>
              {[4, 6, 8, 10].map((h) => (
                <span key={h} className="w-[2px] rounded-[1px] bg-white" style={{ height: h }} />
              ))}
            </span>
            <span className="ml-[3px] h-[8px] w-[15px] rounded-[2px] border border-white/90 p-[1px]" aria-hidden>
              <span className="block h-full w-[75%] rounded-[1px] bg-white" />
            </span>
          </span>
        </div>
        {/* Chat header */}
        <div className="flex items-center gap-[8px] px-[8px] py-[7px] text-white" style={{ background: WA_GREEN }}>
          <ArrowLeft className="h-[15px] w-[15px] shrink-0" />
          <span className="grid h-[30px] w-[30px] shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1 ring-white/40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logotransparent-sm.webp" alt="" className="h-[22px] w-[22px] object-contain" />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="flex items-center gap-[3px] text-[11px] font-semibold">
              <span className="truncate">Design House India</span>
              <BadgeCheck className="h-[12px] w-[12px] shrink-0 fill-[#25d366] text-[#008069]" />
            </span>
            <span className="block truncate text-[8px] text-white/80">{team ? "Team alerts · Business account" : "Business account"}</span>
          </span>
          <Video className="h-[14px] w-[14px] shrink-0" />
          <Phone className="ml-[6px] h-[13px] w-[13px] shrink-0" />
          <MoreVertical className="ml-[4px] h-[14px] w-[14px] shrink-0" />
        </div>
        {/* The chat */}
        <div
          className="overflow-y-auto px-[9px] py-[8px]"
          style={{
            height,
            backgroundColor: WA_WALL,
            backgroundImage: "url(/chat-doodle.svg)",
            backgroundSize: "260px 260px",
            backgroundBlendMode: "multiply",
          }}
        >
          <p className="mx-auto mb-[6px] w-fit rounded-[6px] bg-white/95 px-[8px] py-[2px] text-[8px] font-medium uppercase tracking-wide text-[#54656f] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">Today</p>
          <p className="mx-auto mb-[8px] flex max-w-[88%] items-start gap-[4px] rounded-[6px] bg-[#ffeecd] px-[8px] py-[4px] text-center text-[7.5px] leading-[1.35] text-[#54656f] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
            <Lock className="mt-[1px] h-[8px] w-[8px] shrink-0" />
            <span>This business uses a secure service from Meta to manage this chat. Messages are end-to-end encrypted.</span>
          </p>
          {/* Her message: received, so on the left, white, with its tail */}
          <div className="relative w-fit max-w-[88%] rounded-[8px] rounded-tl-none bg-white px-[8px] pb-[3px] pt-[5px] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
            <span aria-hidden className="absolute -left-[7px] top-0 h-0 w-0 border-l-[8px] border-t-[9px] border-l-transparent border-t-white" />
            <p className="whitespace-pre-wrap break-words text-[10px] leading-[1.45] text-[#111b21]">{renderWhatsAppText(fillSample(body))}</p>
            <p className="mt-[1px] text-right text-[7.5px] text-[#667781]">10:42 am</p>
          </div>
        </div>
        {/* Typing bar */}
        <div className="flex items-center gap-[5px] px-[6px] py-[6px]" style={{ backgroundColor: WA_WALL }}>
          <span className="flex h-[28px] flex-1 items-center gap-[6px] rounded-full bg-white px-[9px] text-[9.5px] text-[#8696a0] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
            <Smile className="h-[13px] w-[13px] shrink-0" />
            <span className="flex-1">Message</span>
            <Paperclip className="h-[12px] w-[12px] shrink-0 -rotate-45" />
            <Camera className="h-[12px] w-[12px] shrink-0" />
          </span>
          <span className="grid h-[28px] w-[28px] shrink-0 place-items-center rounded-full text-white" style={{ background: WA_GREEN }}>
            <Mic className="h-[13px] w-[13px]" />
          </span>
        </div>
      </div>
    </div>
  );
}

function formatUpdated(t: WhatsAppTemplate) {
  if (!t.updatedAt) return "Never edited";
  const d = new Date(t.updatedAt);
  const when = Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
  return `Updated ${when} by ${t.updatedBy}`;
}

/* =========================================================
   WHATSAPP TEMPLATES PAGE
========================================================= */

export default function WhatsAppTemplatesPage() {
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<WhatsAppTemplate | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const fetchItems = () =>
    whatsappTemplateApi
      .list()
      .then((data) => setTemplates(Array.isArray(data) ? data : []))
      .catch((err) => setLoadError(err instanceof ApiRequestError ? err.message : "Failed to load WhatsApp templates."))
      .finally(() => setLoading(false));

  useEffect(() => {
    // First load: the state already starts as loading
    fetchItems();
  }, []);

  const openEditor = (t: WhatsAppTemplate) => {
    setEditing(t);
    setDraft(t.whatsappBody);
  };

  const replaceTemplate = (updated: WhatsAppTemplate) => {
    setTemplates((prev) => prev.map((t) => (t.formType === updated.formType ? updated : t)));
  };

  // Puts [[KEY]] where the cursor is in the editor
  const insertPlaceholder = (key: string) => {
    const token = `[[${key}]]`;
    const el = textareaRef.current;
    if (!el) {
      setDraft((d) => d + token);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + token + draft.slice(end);
    setDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const handleSave = async () => {
    if (!editing) return;
    if (!draft.trim()) {
      showError("Message cannot be empty");
      return;
    }
    setSaving(true);
    try {
      const updated = await whatsappTemplateApi.update(editing.formType, draft);
      replaceTemplate(updated);
      setEditing(null);
      showSuccess(`${updated.label} template saved`);
    } catch (err) {
      showError(err instanceof ApiRequestError ? err.message : "Failed to save template.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!editing) return;
    const result = await Swal.fire({
      title: "Reset to default message?",
      text: "Your edited text for this template will be replaced.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Reset",
      confirmButtonColor: "#fd6e15",
      background: "#1e2433",
      color: "#e2e8f0",
    });
    if (!result.isConfirmed) return;

    setSaving(true);
    try {
      const updated = await whatsappTemplateApi.reset(editing.formType);
      replaceTemplate(updated);
      setEditing(updated);
      setDraft(updated.whatsappBody);
      showSuccess("Reset to default message");
    } catch (err) {
      showError(err instanceof ApiRequestError ? err.message : "Failed to reset template.");
    } finally {
      setSaving(false);
    }
  };

  const unknownPlaceholders = useMemo(() => {
    if (!editing) return [];
    const allowed = new Set(editing.placeholders.map((p) => p.key));
    const used = Array.from(draft.matchAll(/\[\[([A-Z_]+)\]\]/g), (m) => m[1]);
    return Array.from(new Set(used.filter((k) => !allowed.has(k))));
  }, [draft, editing]);

  const isDirty = editing ? draft !== editing.whatsappBody : false;

  return (
    <div className={`${typography.pages} min-h-[calc(100vh-100px)] w-full bg-white text-[#18233b]`}>
      <div className="flex min-h-full flex-col px-[18px] pb-[16px] pt-[14px]">
        {/* HEADER */}
        <div className="mb-[14px] border-b-[2px] border-[#293681] pb-[10px]">
          <h1 className="text-[19px] font-bold leading-[1.15] tracking-[-0.018em] text-[#0A2B5E]">WhatsApp Templates</h1>
          <p className="mt-0.5 text-[9px] font-medium text-black">
            WhatsApp messages sent automatically (through Opus) when a website form is submitted — to the visitor and to the team. Click Edit to change the text.
          </p>
        </div>

        {loading ? (
          <p className="py-16 text-center text-[10px] text-[#6c7587]">Loading templates…</p>
        ) : loadError ? (
          <p className="py-16 text-center text-[10px] font-semibold text-red-600">{loadError}</p>
        ) : templates.length === 0 ? (
          <p className="py-16 text-center text-[10px] text-[#6c7587]">No WhatsApp templates found. Make sure the backend is running.</p>
        ) : (
          <>
            {/* SUMMARY */}
            <div className="mb-[14px] grid grid-cols-2 gap-[8px] md:grid-cols-4">
              {[
                { label: "Templates", value: templates.length, tone: "#0A2B5E", tint: "#d6e2f5", icon: MessageCircle },
                { label: "To visitors", value: templates.filter((t) => audienceOf(t) === "visitor").length, tone: "#23714a", tint: "#cdeed6", icon: UserRound },
                { label: "To the team", value: templates.filter((t) => audienceOf(t) === "team").length, tone: "#e85a05", tint: "#ffdcbf", icon: UsersRound },
                { label: "Edited", value: templates.filter((t) => t.isCustomised).length, tone: "#134698", tint: "#cfe2fb", icon: PencilLine },
              ].map((k) => (
                <div
                  key={k.label}
                  className="flex items-center gap-[10px] rounded-[11px] border border-[#e8e5df] px-[12px] py-[10px]"
                  style={{ background: `linear-gradient(135deg, #ffffff 0%, #ffffff 45%, ${k.tint} 100%)`, boxShadow: "rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px" }}
                >
                  <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-white shadow-sm" style={{ color: k.tone }}>
                    <k.icon className="h-[15px] w-[15px]" />
                  </span>
                  <span>
                    <span className="block text-[8.5px] font-semibold uppercase text-[#0f172a]">{k.label}</span>
                    <span className="block text-[19px] font-semibold leading-none" style={{ color: k.tone }}>
                      {k.value}
                    </span>
                  </span>
                </div>
              ))}
            </div>

            {/* EACH FORM: ITS MESSAGES, AS EACH PERSON SEES THEM ON WHATSAPP */}
            <div className="flex flex-col gap-[16px]">
              {GROUPS.map((g) => {
                // The visitor's messages first, then the team's
                const own = templates.filter((t) => groupOf(t) === g.key).sort((a, b) => Number(audienceOf(a) === "team") - Number(audienceOf(b) === "team"));
                if (!own.length) return null;
                return (
                  <section
                    key={g.key}
                    className="overflow-hidden rounded-[14px] border border-[#e5e7eb] bg-gradient-to-b from-[#f6faf8] to-white"
                    style={{ boxShadow: "rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px" }}
                  >
                    <div className="flex items-center gap-[10px] border-b border-[#e5e7eb] bg-white px-[14px] py-[10px]">
                      <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] text-white shadow-[0_6px_14px_-6px_rgba(0,128,105,0.7)]" style={{ background: `linear-gradient(135deg, #25d366, ${WA_GREEN})` }}>
                        <g.icon className="h-[16px] w-[16px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-bold text-[#0A2B5E]">{g.title}</p>
                        <p className="truncate text-[8.5px] font-medium text-[#64748b]">{g.sub}</p>
                      </div>
                      <span className="flex shrink-0 items-center gap-[6px]">
                        {own.some((t) => audienceOf(t) === "visitor") && (
                          <span className="inline-flex items-center gap-[3px] rounded-full border border-[#a5d6a7] bg-[#e8f5e9] px-[8px] py-[2px] text-[8px] font-bold text-[#15803d]">
                            <UserRound className="h-[10px] w-[10px]" /> Visitor
                          </span>
                        )}
                        {own.some((t) => audienceOf(t) === "team") && (
                          <span className="inline-flex items-center gap-[3px] rounded-full border border-[#fdc89c] bg-[#fff4ea] px-[8px] py-[2px] text-[8px] font-bold text-[#e85a05]">
                            <UsersRound className="h-[10px] w-[10px]" /> Team
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="grid gap-[18px] p-[14px] md:grid-cols-2 xl:grid-cols-3">
                      {own.map((t) => {
                        const team = audienceOf(t) === "team";
                        return (
                          <div key={t.formType} className="flex min-w-0 flex-col gap-[9px]">
                            {/* Who gets it, and what it is */}
                            <div className="flex items-start justify-between gap-[8px]">
                              <div className="min-w-0">
                                <span
                                  className={`inline-flex items-center gap-[4px] rounded-full px-[8px] py-[2px] text-[8px] font-bold uppercase tracking-wide ${
                                    team ? "bg-[#fff4ea] text-[#e85a05] ring-1 ring-[#fdc89c]" : "bg-[#e8f5e9] text-[#15803d] ring-1 ring-[#a5d6a7]"
                                  }`}
                                >
                                  {team ? <UsersRound className="h-[10px] w-[10px]" /> : <UserRound className="h-[10px] w-[10px]" />}
                                  {team ? "Team's WhatsApp" : "Visitor's WhatsApp"}
                                </span>
                                <p className="mt-[5px] truncate text-[10.5px] font-bold text-[#0A2B5E]">{t.label}</p>
                                <p className="truncate text-[8px] font-medium text-[#64748b]" title={t.sentTo}>
                                  To: {t.sentTo}
                                </p>
                              </div>
                              <span
                                className={`mt-[1px] shrink-0 rounded-[4px] border px-[6px] py-[1px] text-[7.5px] font-bold uppercase ${
                                  t.isCustomised ? "border-[#fdc89c] bg-[#fff4ea] text-[#e85a05]" : "border-[#c9d6ec] bg-[#eef3fb] text-[#0A2B5E]"
                                }`}
                              >
                                {t.isCustomised ? "Edited" : "Default"}
                              </span>
                            </div>

                            <WhatsAppPreview body={t.whatsappBody} team={team} />

                            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[#eef0f2] bg-white px-[10px] py-[6px]">
                              <span className="truncate text-[8px] font-medium text-[#94a3b8]">{formatUpdated(t)}</span>
                              <button
                                type="button"
                                onClick={() => openEditor(t)}
                                className="inline-flex h-[26px] shrink-0 items-center gap-1.5 rounded-full px-[12px] text-[9px] font-bold text-white shadow-[0_4px_10px_-2px_rgba(0,128,105,0.5)] transition hover:brightness-110 active:scale-95"
                                style={{ background: WA_GREEN }}
                              >
                                <PencilLine className="h-3 w-3" />
                                Edit message
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* EDIT MODAL */}
      <Modal
        isOpen={!!editing}
        onClose={() => !saving && setEditing(null)}
        title={editing ? `Edit WhatsApp Template — ${editing.label}` : "Edit WhatsApp Template"}
        size="lg"
        footer={
          editing && (
            <>
              <button
                type="button"
                onClick={handleReset}
                disabled={saving}
                className="mr-auto inline-flex h-[32px] items-center gap-1.5 rounded-[4px] px-[12px] text-[12px] font-semibold text-[#c2410c] transition hover:bg-orange-50 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to default
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                disabled={saving}
                className="inline-flex h-[32px] items-center rounded-[4px] border border-[#d8dce2] px-[14px] text-[12px] font-semibold text-[#334155] transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !isDirty}
                className="inline-flex h-[32px] items-center gap-1.5 rounded-[4px] bg-[#0A2B5E] px-[14px] text-[12px] font-semibold text-white transition hover:bg-[#0d3a7d] active:scale-95 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? "Saving…" : "Save Template"}
              </button>
            </>
          )
        }
      >
        {editing && (
          <div className="grid gap-4 md:grid-cols-2">
            {/* Editor */}
            <div className="flex min-w-0 flex-col">
              <p className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#64748b]">
                <FileText className="h-3 w-3" /> Message
              </p>
              <textarea
                ref={textareaRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={16}
                className="min-h-[300px] w-full flex-1 resize-y rounded-[6px] border border-[#d8dce2] bg-white p-3 font-mono text-[12px] leading-[1.55] text-[#1e293b] outline-none focus:border-[#0A2B5E] focus:ring-2 focus:ring-[#0A2B5E]/10"
              />
              <div className="mt-1 flex justify-between text-[10px] text-[#94a3b8]">
                <span>*bold* · _italic_ · ~strike~</span>
                <span>{draft.length} / 4000</span>
              </div>

              <p className="mb-1 mt-3 text-[10px] font-bold uppercase tracking-wide text-[#64748b]">Insert placeholder</p>
              <div className="flex flex-wrap gap-1.5">
                {editing.placeholders.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => insertPlaceholder(p.key)}
                    title={p.description}
                    className="rounded-[4px] border border-[#0A2B5E]/20 bg-[#0A2B5E]/[0.05] px-2 py-1 font-mono text-[10.5px] font-semibold text-[#0A2B5E] transition hover:border-[#0A2B5E]/50 hover:bg-[#0A2B5E]/[0.12]"
                  >
                    [[{p.key}]]
                  </button>
                ))}
              </div>
              <ul className="mt-2 space-y-0.5 text-[10.5px] text-[#64748b]">
                {editing.placeholders.map((p) => (
                  <li key={p.key}>
                    <span className="font-mono font-semibold text-[#334155]">[[{p.key}]]</span> — {p.description}
                  </li>
                ))}
              </ul>
              {unknownPlaceholders.length > 0 && (
                <p className="mt-2 rounded-[4px] bg-amber-50 px-2 py-1.5 text-[10.5px] font-semibold text-amber-700">
                  Not filled in automatically: {unknownPlaceholders.map((k) => `[[${k}]]`).join(", ")}
                </p>
              )}
            </div>

            {/* Live preview */}
            <div className="flex min-w-0 flex-col">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#64748b]">Preview (sample details)</p>
              <WhatsAppPreview body={draft} team={audienceOf(editing) === "team"} height={380} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
