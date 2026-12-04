import { api } from "./api";

// (*_admin: the team's alert for that form; callback_*: the website chatbot's call back — its code, the visitor's
// confirmation and the team's alert)
export type WhatsAppTemplateType =
  | "contact"
  | "contact_admin"
  | "booking"
  | "booking_admin"
  | "career"
  | "career_admin"
  | "callback_otp"
  | "callback"
  | "callback_admin";

export interface TemplatePlaceholder {
  key: string;
  description: string;
}

// WhatsApp message sent (via Opus) after a website form: to the visitor, or to the team
export interface WhatsAppTemplate {
  formType: WhatsAppTemplateType;
  label: string;
  usedOn: string;
  sentTo: string;
  /** the form it belongs to ("contact", "booking", "career", "callback") */
  group?: string;
  /** who gets it */
  audience?: "visitor" | "team";
  placeholders: TemplatePlaceholder[];
  whatsappBody: string;
  defaultBody: string;
  isCustomised: boolean;
  updatedBy: string;
  updatedAt: string | null;
}

export const whatsappTemplateApi = {
  list: () => api.get<WhatsAppTemplate[]>("/whatsapp-templates"),
  update: (formType: WhatsAppTemplateType, whatsappBody: string, updatedBy?: string) =>
    api.put<WhatsAppTemplate>(`/whatsapp-templates/${formType}`, { whatsappBody, updatedBy }),
  reset: (formType: WhatsAppTemplateType, updatedBy?: string) =>
    api.post<WhatsAppTemplate>(`/whatsapp-templates/${formType}/reset`, { updatedBy }),
};
