import { api, ApiRequestError } from "./api";

export type ProjectStatus = "Published" | "Draft" | "Scheduled";

export interface ProjectItem {
  id: string | number;
  _id?: string;
  title: string;
  category: string;
  location: string;
  image: string;
  imageAlt?: string;
  href: string;
  status: ProjectStatus;
  views: number;
  date: string;
  dateTime?: string;
  author: string;
  description: string;
  content?: string;
  featured?: boolean;
  galleryImages?: Array<{ image: string; altText?: string }>;
  metaTitle?: string;
  metaDescription?: string;
  metaKeywords?: string;
}

export const DEFAULT_PROJECT_CATEGORIES = [
  "Corporate Interiors",
  "Retail Showrooms",
  "Restaurant Interiors",
  "Exhibition Stalls",
  "Retail Kiosks",
  "Signage & Branding",
  "Commercial Fit-Outs",
  "Hospitality Interiors",
  "Residential Interiors",
];

export const DEFAULT_PROJECT_LOCATIONS = [
  "Gurugram, Haryana",
  "Noida, Uttar Pradesh",
  "Delhi NCR",
  "Pragati Maidan, New Delhi",
  "Various Locations",
  "New Delhi",
  "Mumbai, Maharashtra",
  "Lucknow, Uttar Pradesh",
  "Kanpur, Uttar Pradesh",
];

/*
 * The project cards of the website's Projects page (/projects → Our Projects), kept on the backend
 * (/site-projects, backend/src/modules/site-projects). The website shows the Published ones. Photos are uploaded to
 * Cloudinary (uploadApi), never kept in the browser.
 */

type ProjectRecord = Omit<ProjectItem, "id" | "date" | "dateTime"> & { _id: string; updatedAt?: string; updatedBy?: string };

const formatDate = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return { date: "", dateTime: "" };
  const date = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  return { date, dateTime: `${date}, ${time}` };
};

const toItem = (p: ProjectRecord): ProjectItem => ({ ...p, id: p._id, ...formatDate(p.updatedAt) });

// What the backend keeps (it sets the id, the dates and the place in the grid)
const toPayload = (data: Partial<ProjectItem>) => ({
  title: data.title,
  category: data.category,
  location: data.location,
  image: data.image,
  imageAlt: data.imageAlt,
  href: data.href,
  description: data.description,
  content: data.content,
  status: data.status,
  featured: data.featured,
  author: data.author,
  views: data.views,
  metaTitle: data.metaTitle,
  metaDescription: data.metaDescription,
  metaKeywords: data.metaKeywords,
  updatedBy: data.author,
});

export const projectsApi = {
  list: async (): Promise<ProjectItem[]> => {
    const list = await api.get<ProjectRecord[]>("/site-projects", { forceFresh: true });
    return Array.isArray(list) ? list.map(toItem) : [];
  },

  get: async (id: string | number): Promise<ProjectItem | null> => {
    try {
      return toItem(await api.get<ProjectRecord>(`/site-projects/${encodeURIComponent(String(id))}`, { forceFresh: true }));
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) return null;
      throw err;
    }
  },

  create: async (data: Partial<ProjectItem>): Promise<ProjectItem> =>
    toItem(await api.post<ProjectRecord>("/site-projects", toPayload(data))),

  update: async (id: string | number, data: Partial<ProjectItem>): Promise<ProjectItem> =>
    toItem(await api.put<ProjectRecord>(`/site-projects/${encodeURIComponent(String(id))}`, toPayload(data))),

  delete: async (id: string | number): Promise<boolean> => {
    await api.delete(`/site-projects/${encodeURIComponent(String(id))}`);
    return true;
  },

  /** The website's original projects in place of the list */
  resetDefaults: async (): Promise<ProjectItem[]> => {
    const list = await api.post<ProjectRecord[]>("/site-projects/reset");
    return Array.isArray(list) ? list.map(toItem) : [];
  },
};
