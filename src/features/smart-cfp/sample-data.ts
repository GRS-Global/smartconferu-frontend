/* Smart CFP — the public directory of Calls for Papers.
   DESIGN PREVIEW: every screen reads this sample data for now, so the client can review the look. When the backend is wired in,
   `loadCalls` / `loadCall` become API calls returning the same shapes and nothing else on the screens has to change. */

export type EventType = "Conference" | "Workshop" | "Symposium" | "Webinar" | "Journal issue";
export type Attendance = "In person" | "Online" | "Hybrid";

export type DateKind = "submission" | "notification" | "registration" | "earlybird" | "event";

export interface KeyDate {
  label: string;
  /** What the date is for — registration dates show under "Key dates" but not on the paper route. Missing = submission. */
  kind?: DateKind;
  /** ISO date, e.g. "2027-01-15". */
  date: string;
  /** The conference days themselves (shown as "Event", not as a deadline). */
  event?: boolean;
}

export interface FeeRow {
  category: string;
  inr: string;
  usd: string;
  /** Early-bird prices, when there is an early-bird rate. */
  earlyInr?: string;
  earlyUsd?: string;
  mode: string;
}

/** The look of a call's details page, picked by the organizer when posting. */
export type TemplateId = "boarding" | "spotlight" | "classic" | "tech" | "life" | "editorial";

/** A photo of the venue's city (or country) for the details page. */
export interface PlacePhoto {
  src: string;
  /** What is in it, e.g. "Vidhana Soudha, Bengaluru". */
  landmark: string;
  credit: string;
  license: string;
  /** Where the photo and its licence are published. */
  link: string;
}

export interface Person {
  name: string;
  affiliation: string;
  /** Committee role, or the talk title for a speaker. */
  role?: string;
}

export interface ProgrammeItem {
  time: string;
  title: string;
}

export interface SmartCall {
  slug: string;
  acronym: string;
  title: string;
  edition: string;
  type: EventType;
  mode: Attendance;
  featured: boolean;
  verified: boolean;
  subject: string;
  city: string;
  country: string;
  organizer: string;
  contact: { name: string; email: string };
  /** ISO dates. */
  start: string;
  end: string;
  /** The next submission deadline (ISO) and what it is for. */
  deadline: string;
  deadlineFor: string;
  /** ISO date it was listed. */
  listed: string;
  topics: string[];
  indexing: string[];
  /** Who publishes the proceedings (Springer, IEEE, ACM ...). Not the same as where they are indexed. */
  publisher: string[];
  about: string[];
  tracks: { name: string; topics: string[] }[];
  dates: KeyDate[];
  timeZone: string;
  paperTypes: string;
  pageLimit: string;
  template: string;
  review: string;
  rules: string[];
  publication: string;
  fees: FeeRow[];
  feeNote: string;
  venue: { name: string; address: string; note: string };
  website: string;
  /** Programme highlights (first day) and the UN Sustainable Development Goals the event supports (1–17). */
  programme: ProgrammeItem[];
  sdgs: number[];
  speakers: Person[];
  committee: Person[];
  language: string;
  /** ISO date the listing was last changed. */
  updated: string;
  look: TemplateId;
  /** The organizer's photo choice: missing = the city's photo found automatically, null = no photo. */
  photo?: PlacePhoto | null;
  /** The organizer's own colour for the page (hex); unset = the look's own colour. */
  accent?: string | null;
  /** The organizer's own page background (hex, shown as a light tint); unset = the look's own background. */
  background?: string | null;
}

const BASE = {
  verified: true,
  look: "boarding" as TemplateId,
  language: "English",
  programme: [
    { time: "09:00", title: "Registration & welcome" },
    { time: "10:00", title: "Opening keynote" },
    { time: "11:30", title: "Technical sessions (parallel tracks)" },
    { time: "13:00", title: "Lunch & networking" },
    { time: "14:30", title: "Paper presentations & Q&A" },
    { time: "17:00", title: "Best paper awards" },
  ],
  sdgs: [4, 9],
  speakers: [] as Person[],
  committee: [] as Person[],
  timeZone: "IST (UTC+05:30)",
  paperTypes: "Full · Short · Poster",
  pageLimit: "8 pages (full)",
  template: "IEEE two-column",
  review: "Double-blind",
  rules: [
    "Manuscripts must be original and not under review elsewhere; the similarity index must be below 15%.",
    "Submit as PDF through Smartconferu. Remove author names and affiliations for blind review.",
    "At least one author of each accepted paper must register and present.",
  ],
  publication: "Accepted and presented papers will be submitted for inclusion in the conference proceedings. Selected extended papers will be invited to a special issue of a partner journal.",
  feeNote: "Early-bird discount of 10% until 31 Jan 2027. Fees include proceedings, kit and lunch.",
};

const FEES: FeeRow[] = [
  { category: "Student author", inr: "₹ 6,000", usd: "$ 150", earlyInr: "₹ 5,400", earlyUsd: "$ 135", mode: "In person or online" },
  { category: "Academic / Researcher", inr: "₹ 9,000", usd: "$ 250", earlyInr: "₹ 8,100", earlyUsd: "$ 225", mode: "In person or online" },
  { category: "Industry professional", inr: "₹ 12,000", usd: "$ 350", earlyInr: "₹ 10,800", earlyUsd: "$ 315", mode: "In person" },
  { category: "Listener (no paper)", inr: "₹ 3,000", usd: "$ 80", mode: "In person or online" },
];

export const SAMPLE_CALLS: SmartCall[] = [
  {
    ...BASE,
    slug: "icaids-2027", look: "boarding", acronym: "ICAIDS 2027", edition: "5th", type: "Conference", mode: "Hybrid", featured: true,
    title: "International Conference on Artificial Intelligence and Data Science",
    subject: "Computer Science & IT", city: "New York", country: "United States", organizer: "Columbia University", contact: { name: "Dr. Meera Raghavan", email: "cfp@icaids2027.org" },
    start: "2027-03-18", end: "2027-03-20", deadline: "2027-01-15", deadlineFor: "Full paper", listed: "2026-12-02", updated: "2026-12-18",
    topics: ["Machine Learning", "NLP", "Computer Vision"], indexing: ["Scopus", "IEEE Xplore", "DBLP"], publisher: ["IEEE"], timeZone: "ET (UTC−05:00)",
    about: [
      "ICAIDS 2027 brings together researchers, practitioners and industry leaders to present original work in artificial intelligence, machine learning and data science. The programme includes keynote talks, peer-reviewed paper sessions, a doctoral symposium and hands-on tutorials.",
      "Authors are invited to submit unpublished research papers, short papers and case studies. All submissions undergo double-blind peer review by at least three members of the programme committee.",
    ],
    tracks: [
      { name: "Machine Learning", topics: ["Deep learning", "Reinforcement learning", "Federated learning"] },
      { name: "Language & Vision", topics: ["NLP", "Large language models", "Computer vision"] },
      { name: "Data Engineering", topics: ["Big data platforms", "Data governance", "MLOps"] },
      { name: "AI for Society", topics: ["Healthcare AI", "Responsible AI", "AgriTech"] },
    ],
    dates: [
      { label: "Abstract submission", date: "2026-12-15" },
      { label: "Full paper submission", date: "2027-01-15" },
      { label: "Acceptance notification", date: "2027-02-10", kind: "notification" },
      { label: "Camera-ready & registration", date: "2027-02-25" },
      { label: "Early-bird registration ends", date: "2027-01-31", kind: "earlybird" },
      { label: "Registration closes", date: "2027-03-05", kind: "registration" },
      { label: "Conference days", date: "2027-03-18", event: true },
    ],
    fees: FEES,
    venue: { name: "Low Memorial Library, Columbia University", address: "535 W 116th St, New York, NY 10027, United States", note: "Online participation via live stream for remote presenters." },
        sdgs: [4, 9, 3],
    speakers: [
      { name: "Prof. Anil Kumar", affiliation: "Columbia University", role: "Trustworthy AI at scale" },
      { name: "Dr. Sarah Lin", affiliation: "University of Toronto", role: "Learning from little data" },
      { name: "Dr. Kenji Watanabe", affiliation: "University of Tokyo", role: "Vision models in the wild" },
      { name: "Priya Nair", affiliation: "Google Research New York", role: "Language tech for 22 languages" },
    ],
    committee: [
      { name: "Prof. R. Srinivasan", affiliation: "Columbia University", role: "General chair" },
      { name: "Dr. Meera Raghavan", affiliation: "Columbia University", role: "Programme chair" },
      { name: "Prof. Laura Becker", affiliation: "TU Munich", role: "Programme co-chair" },
      { name: "Dr. Omar Haddad", affiliation: "KAUST", role: "Publications chair" },
      { name: "Dr. Ananya Das", affiliation: "IIT Delhi", role: "Tutorials chair" },
      { name: "Dr. Wei Zhang", affiliation: "NUS", role: "Publicity chair" },
    ],
website: "https://icaids2027.org",
  },
  {
    ...BASE,
    slug: "trustllm-2027", look: "classic", acronym: "TrustLLM", edition: "2nd", type: "Workshop", mode: "Online", featured: false,
    title: "Workshop on Trustworthy Large Language Models",
    subject: "Computer Science & IT", city: "", country: "", organizer: "ACM SIGAI", contact: { name: "Dr. Elena Ruiz", email: "chairs@trustllm-workshop.org" },
    start: "2027-01-22", end: "2027-01-22", deadline: "2026-12-30", deadlineFor: "Paper", listed: "2026-11-20", updated: "2026-12-12",
    topics: ["LLM Safety", "Evaluation"], indexing: ["ACM DL"], publisher: ["ACM"], timeZone: "AoE (UTC−12)",
    about: ["A one-day online workshop on making large language models safer, more honest and easier to evaluate."],
    tracks: [{ name: "Safety & Evaluation", topics: ["Red teaming", "Benchmarks", "Alignment"] }],
    dates: [
      { label: "Paper submission", date: "2026-12-30" },
      { label: "Acceptance notification", date: "2027-01-10", kind: "notification" },
      { label: "Registration closes", date: "2027-01-20", kind: "registration" },
      { label: "Workshop day", date: "2027-01-22", event: true },
    ],
    fees: [{ category: "All participants", inr: "Free", usd: "Free", mode: "Online" }], feeNote: "Participation is free.",
    venue: { name: "Online", address: "Live sessions on the workshop's video platform", note: "Links are sent to registered participants." },
        sdgs: [9, 16],
    speakers: [{ name: "Dr. Elena Ruiz", affiliation: "ETH Zürich", role: "Measuring honesty in LLMs" }],
    committee: [{ name: "Dr. Elena Ruiz", affiliation: "ETH Zürich", role: "Workshop chair" }, { name: "Dr. Sam Okafor", affiliation: "ACM SIGAI", role: "Programme chair" }],
website: "https://trustllm-workshop.org",
  },
  {
    ...BASE,
    slug: "cloudsec-2027", verified: false, look: "spotlight", acronym: "CloudSec 2027", edition: "3rd", type: "Conference", mode: "In person", featured: false,
    title: "International Conference on Cloud Computing and Security",
    subject: "Computer Science & IT", city: "Singapore", country: "Singapore", organizer: "NUS School of Computing", contact: { name: "Prof. Daniel Tan", email: "info@cloudsec2027.org" },
    start: "2027-04-08", end: "2027-04-09", deadline: "2027-02-03", deadlineFor: "Abstract", listed: "2026-12-10", updated: "2026-12-15",
    topics: ["Cloud Security", "Zero Trust", "DevSecOps"], indexing: ["Scopus"], publisher: ["Springer"], timeZone: "SGT (UTC+08:00)",
    about: ["CloudSec 2027 covers the security of cloud platforms, from zero-trust architecture to secure software supply chains."],
    tracks: [{ name: "Cloud Security", topics: ["Zero trust", "Confidential computing", "DevSecOps"] }],
    dates: [
      { label: "Abstract submission", date: "2027-02-03" },
      { label: "Full paper submission", date: "2027-02-20" },
      { label: "Acceptance notification", date: "2027-03-10", kind: "notification" },
      { label: "Early-bird registration ends", date: "2027-02-28", kind: "earlybird" },
      { label: "Registration closes", date: "2027-03-31", kind: "registration" },
      { label: "Conference days", date: "2027-04-08", event: true },
    ],
    fees: FEES,
    venue: { name: "NUS University Town", address: "2 College Avenue West, Singapore 138607", note: "In-person only." },
    website: "https://cloudsec2027.org",
  },
  {
    ...BASE,
    slug: "edgeiot-2027", verified: false, look: "tech", acronym: "EdgeIoT 2027", edition: "4th", type: "Symposium", mode: "Hybrid", featured: false,
    title: "Symposium on Edge AI and Internet of Things",
    subject: "Engineering & Technology", city: "Paris", country: "France", organizer: "Sorbonne University", contact: { name: "Dr. Camille Laurent", email: "edgeiot@sorbonne-univ.fr" },
    start: "2027-02-26", end: "2027-02-27", deadline: "2027-01-05", deadlineFor: "Full paper", listed: "2026-11-28", updated: "2026-12-01",
    topics: ["IoT", "Embedded ML", "5G"], indexing: ["IEEE Xplore"], publisher: ["IEEE"], timeZone: "CET (UTC+01:00)",
    about: ["A two-day symposium on running machine learning at the edge, IoT systems and next-generation networks."],
    tracks: [{ name: "Edge AI", topics: ["TinyML", "Embedded ML", "5G networks"] }],
    dates: [
      { label: "Full paper submission", date: "2027-01-05" },
      { label: "Acceptance notification", date: "2027-01-30", kind: "notification" },
      { label: "Registration closes", date: "2027-02-15", kind: "registration" },
      { label: "Symposium days", date: "2027-02-26", event: true },
    ],
    fees: FEES,
    venue: { name: "Sorbonne University, Jussieu Campus", address: "4 Place Jussieu, 75005 Paris, France", note: "Remote presentation available." },
    website: "https://edgeiot2027.org",
  },
  {
    ...BASE,
    slug: "wcisa-2027", look: "classic", accent: "#1d4ed8", acronym: "WCISA 2027", edition: "7th", type: "Conference", mode: "In person", featured: true,
    title: "World Congress on Information Systems and Analytics",
    subject: "Business & Economics", city: "London", country: "United Kingdom", organizer: "University College London", contact: { name: "Dr. Hannah Clarke", email: "wcisa@ucl.ac.uk" },
    start: "2027-05-12", end: "2027-05-14", deadline: "2027-01-28", deadlineFor: "Abstract", listed: "2026-12-05", updated: "2026-12-09",
    topics: ["Business Analytics", "Information Systems"], indexing: ["Scopus", "Web of Science"], publisher: [], timeZone: "GMT (UTC+00:00)",
    about: ["WCISA brings together researchers in information systems, analytics and decision science."],
    tracks: [{ name: "Analytics", topics: ["Business analytics", "Decision support", "Data visualisation"] }],
    dates: [
      { label: "Abstract submission", date: "2027-01-28" },
      { label: "Full paper submission", date: "2027-03-01" },
      { label: "Acceptance notification", date: "2027-03-30", kind: "notification" },
      { label: "Early-bird registration ends", date: "2027-03-15", kind: "earlybird" },
      { label: "Registration closes", date: "2027-04-30", kind: "registration" },
      { label: "Congress days", date: "2027-05-12", event: true },
    ],
    fees: FEES,
    venue: { name: "UCL Bloomsbury Campus", address: "Gower Street, London WC1E 6BT, United Kingdom", note: "In-person only." },
    website: "https://wcisa2027.org",
  },
  {
    ...BASE,
    slug: "icmhi-2027", look: "life", acronym: "ICMHI 2027", edition: "9th", type: "Conference", mode: "Hybrid", featured: true,
    title: "International Conference on Medical and Health Informatics",
    subject: "Medical & Health Sciences", city: "Dubai", country: "United Arab Emirates", organizer: "Dubai Medical University", contact: { name: "Dr. Layla Hassan", email: "icmhi@dmu.ac.ae" },
    start: "2027-03-04", end: "2027-03-05", deadline: "2027-01-20", deadlineFor: "Full paper", listed: "2026-12-16", updated: "2026-12-19",
    topics: ["Health Informatics", "Medical Imaging", "Digital Health"], indexing: ["Scopus"], publisher: ["Springer"], timeZone: "GST (UTC+04:00)",
    about: ["ICMHI brings clinicians, data scientists and hospital IT leaders together to share research on digital health, medical imaging and patient data."],
    tracks: [
      { name: "Digital Health", topics: ["Telemedicine", "Wearables", "Patient apps", "Remote monitoring"] },
      { name: "Medical Imaging", topics: ["Radiology AI", "Segmentation", "Imaging data sets"] },
    ],
    dates: [
      { label: "Full paper submission", date: "2027-01-20" },
      { label: "Acceptance notification", date: "2027-02-05", kind: "notification" },
      { label: "Registration closes", date: "2027-02-25", kind: "registration" },
      { label: "Conference days", date: "2027-03-04", event: true },
    ],
    sdgs: [3, 9],
    fees: FEES,
    venue: { name: "Dubai World Trade Centre", address: "Sheikh Zayed Road, Dubai, United Arab Emirates", note: "Remote presentation available." },
    website: "https://icmhi2027.org",
  },
  {
    ...BASE,
    slug: "icsse-2027", look: "editorial", acronym: "ICSSE 2027", edition: "3rd", type: "Conference", mode: "In person", featured: false,
    title: "International Conference on Social Sciences and Education",
    subject: "Social Sciences & Humanities", city: "Berlin", country: "Germany", organizer: "Humboldt University of Berlin", contact: { name: "Dr. Jonas Weber", email: "icsse@hu-berlin.de" },
    start: "2027-06-10", end: "2027-06-11", deadline: "2027-02-14", deadlineFor: "Abstract", listed: "2026-12-11", updated: "2026-12-11",
    topics: ["Education", "Sociology", "Public Policy"], indexing: ["Web of Science", "Google Scholar"], publisher: [], timeZone: "CET (UTC+01:00)",
    about: ["ICSSE invites research on education, society and public policy, with a strong focus on teaching practice."],
    tracks: [{ name: "Education", topics: ["Teacher training", "EdTech", "Higher education"] }, { name: "Society & Policy", topics: ["Migration", "Inequality", "Public policy"] }],
    dates: [
      { label: "Abstract submission", date: "2027-02-14" },
      { label: "Acceptance notification", date: "2027-03-15", kind: "notification" },
      { label: "Early-bird registration ends", date: "2027-04-01", kind: "earlybird" },
      { label: "Conference days", date: "2027-06-10", event: true },
    ],
    sdgs: [4, 10, 16],
    fees: FEES,
    venue: { name: "Humboldt University, Main Building", address: "Unter den Linden 6, 10117 Berlin, Germany", note: "In-person only." },
    website: "https://icsse2027.org",
  },
  {
    ...BASE,
    slug: "icrae-2027", verified: false, look: "spotlight", acronym: "ICRAE 2027", edition: "6th", type: "Conference", mode: "In person", featured: false,
    title: "International Conference on Robotics and Automation Engineering",
    subject: "Engineering & Technology", city: "Tokyo", country: "Japan", organizer: "Tokyo Institute of Technology", contact: { name: "Prof. Hiro Sato", email: "icrae@titech.ac.jp" },
    start: "2027-04-22", end: "2027-04-24", deadline: "2027-02-10", deadlineFor: "Full paper", listed: "2026-12-14", updated: "2026-12-17",
    topics: ["Robotics", "Automation", "Control Systems"], indexing: ["IEEE Xplore", "Scopus"], publisher: ["IEEE"], timeZone: "JST (UTC+09:00)",
    about: ["ICRAE covers robot design, industrial automation and control, from lab prototypes to the factory floor."],
    tracks: [{ name: "Robotics", topics: ["Mobile robots", "Manipulation", "Human-robot interaction", "Soft robotics", "Swarm robotics"] }, { name: "Automation", topics: ["Industrial automation", "Control systems", "Digital twins"] }],
    dates: [
      { label: "Full paper submission", date: "2027-02-10" },
      { label: "Acceptance notification", date: "2027-03-10", kind: "notification" },
      { label: "Registration closes", date: "2027-04-05", kind: "registration" },
      { label: "Conference days", date: "2027-04-22", event: true },
    ],
    sdgs: [8, 9],
    fees: FEES,
    venue: { name: "Tokyo Tech Ookayama Campus", address: "2-12-1 Ookayama, Meguro-ku, Tokyo 152-8550, Japan", note: "In-person only." },
    website: "https://icrae2027.org",
  },
];

/** The listing's filter choices. */
export const SUBJECTS = ["Computer Science & IT", "Engineering & Technology", "Medical & Health Sciences", "Business & Economics", "Social Sciences & Humanities"];
export const EVENT_TYPES: EventType[] = ["Conference", "Workshop", "Symposium", "Webinar", "Journal issue"];
export const INDEXES = ["Scopus", "Web of Science", "IEEE Xplore", "DBLP"];
/** Publishers the post form offers (the publisher prints the proceedings; an index only lists them). */
export const PUBLISHERS = ["Springer", "IEEE", "ACM", "Elsevier", "Taylor & Francis", "Wiley"];

/* Venue photos. DESIGN PREVIEW: a fixed set from Wikimedia Commons (free licences, credit shown on the page). When the backend is
   wired in, posting a CFP looks the city up once (Unsplash / Wikimedia), stores the photo per city, and every later CFP there reuses it. */
const P = (file: string, landmark: string, credit: string, license: string, page: string): PlacePhoto =>
  ({ src: `/smart-cfp/places/${file}.jpg`, landmark, credit, license, link: `https://commons.wikimedia.org/wiki/File:${page}` });

export const PLACE_PHOTOS: Record<string, PlacePhoto> = {
  bengaluru: P("bengaluru", "Vidhana Soudha, Bengaluru", "Yashaswi.jayakumar", "CC BY-SA 4.0", "Lighting_of_Vidhana_Soudha.jpg"),
  singapore: P("singapore", "Marina Bay Sands, Singapore", "Supanut Arunoprayote", "CC BY 4.0", "Marina_Bay_Sands_(I).jpg"),
  pune: P("pune", "Shaniwar Wada, Pune", "DesiBoy101", "CC BY 4.0", "Front_view_of_Shaniwar_Wada_illuminated.jpg"),
  london: P("london", "Tower Bridge, London", "Fuzzypiggy", "CC BY-SA 3.0", "Tower_Bridge_at_Dawn.jpg"),
  dubai: P("dubai", "Burj Khalifa, Dubai", "imran shahabuddin", "CC BY 2.0", "Burj_Khalifa_(worlds_tallest_building)_and_the_Dubai_skyline_(25781049892).jpg"),
  berlin: P("berlin", "Brandenburg Gate, Berlin", "Thomas Wolf, foto-tw.de", "CC BY-SA 3.0", "Brandenburger_Tor_abends.jpg"),
  tokyo: P("tokyo", "Shibuya Crossing, Tokyo", "David Kernan", "CC BY 4.0", "Shibuya_Crossing,_Aerial.jpg"),
  newyork: P("newyork", "Manhattan skyline from Brooklyn Bridge Park, New York", "Jakub Hałun", "CC BY 4.0", "View_of_Manhattan_from_Brooklyn_Bridge_Park,_New_York_City,_20231005_0856_2141.jpg"),
  paris: P("paris", "Eiffel Tower and Pont Alexandre III, Paris", "Getfunky Paris", "CC BY 2.0", "Eiffel_Tower_and_Pont_Alexandre_III_at_night.jpg"),
  delhi: P("india", "India Gate, New Delhi", "AKS.9955", "CC BY-SA 4.0", "India_Gate_front.jpg"),
};
const CITY_ALIAS: Record<string, string> = { bangalore: "bengaluru", "new delhi": "delhi", poona: "pune", nyc: "newyork", "new york city": "newyork" };
const COUNTRY_PHOTO: Record<string, string> = { india: "delhi", singapore: "singapore", "united kingdom": "london", "united arab emirates": "dubai", germany: "berlin", japan: "tokyo", "united states": "newyork", france: "paris" };

/** The venue's photo: the city's, else the country's best-known one, else none. */
/** True when the organizer changed the call in the last 14 days (shows a "Recently updated" tag). */
export const recentlyUpdated = (c: Pick<SmartCall, "updated">) => daysLeft(c.updated) >= -14;

export function photoFor(city: string, country: string): PlacePhoto | null {
  const c = city.trim().toLowerCase();
  const key = CITY_ALIAS[c] ?? c;
  return PLACE_PHOTOS[key] ?? PLACE_PHOTOS[COUNTRY_PHOTO[country.trim().toLowerCase()] ?? ""] ?? null;
}

const PHOTO_COUNTRY: Record<string, string> = { bengaluru: "india", pune: "india", delhi: "india", singapore: "singapore", london: "united kingdom", dubai: "united arab emirates", berlin: "germany", tokyo: "japan", newyork: "united states", paris: "france" };

/** Photos an organizer can pick from: the city's own first, then others from the same country (at most 4). */
export function photoOptions(city: string, country: string): PlacePhoto[] {
  const first = photoFor(city, country);
  const c = country.trim().toLowerCase();
  const same = Object.entries(PLACE_PHOTOS).filter(([k]) => PHOTO_COUNTRY[k] === c).map(([, ph]) => ph);
  return [...new Set([first, ...same].filter((x): x is PlacePhoto => !!x))].slice(0, 4);
}

/** The photo a call's page shows (the organizer's choice, or the automatic one; never for online-only events). */
export function callPhoto(c: Pick<SmartCall, "photo" | "city" | "country" | "mode">): PlacePhoto | null {
  if (c.photo !== undefined) return c.photo;
  return c.mode === "Online" ? null : photoFor(c.city, c.country);
}

/** The UN Sustainable Development Goals, short names. */
export const SDG_NAMES: Record<number, string> = {
  1: "No poverty", 2: "Zero hunger", 3: "Good health", 4: "Quality education", 5: "Gender equality", 6: "Clean water",
  7: "Clean energy", 8: "Decent work", 9: "Industry & innovation", 10: "Reduced inequalities", 11: "Sustainable cities",
  12: "Responsible consumption", 13: "Climate action", 14: "Life below water", 15: "Life on land", 16: "Peace & justice", 17: "Partnerships",
};

export async function loadCalls(): Promise<SmartCall[]> {
  return SAMPLE_CALLS;
}

export async function loadCall(slug: string): Promise<SmartCall | null> {
  return SAMPLE_CALLS.find((c) => c.slug === slug) ?? null;
}

/* ---- date helpers ---- */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function utc(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Whole days from today until the date (negative once it has passed). */
export function daysLeft(iso: string, now = new Date()): number {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((utc(iso) - today) / 86_400_000);
}

/** "15 Jan 2027". */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function monthDay(iso: string): { mon: string; day: string; year: string } {
  const [y, m, d] = iso.split("-").map(Number);
  return { mon: MONTHS[m - 1].toUpperCase(), day: String(d).padStart(2, "0"), year: String(y) };
}

/** "2027-03" for the month a date falls in. */
export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

/** "Mar 2027" for "2027-03". */
export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** Whole days the event runs, counting both ends. */
export function eventDays(c: Pick<SmartCall, "start" | "end">): number {
  return Math.round((utc(c.end || c.start) - utc(c.start)) / 86_400_000) + 1;
}

/** Downloads an all-day calendar entry (.ics) — works in Google, Outlook and Apple calendars. */
export function downloadIcs(title: string, startIso: string, endIso: string, details: string, file: string): void {
  const day = (iso: string, add = 0) => {
    const d = new Date(utc(iso) + add * 86_400_000);
    return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  };
  const esc = (v: string) => v.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
  const body = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Smartconferu//Smart CFP//EN", "BEGIN:VEVENT",
    `UID:${file}-${startIso}@smartconferu`, `DTSTAMP:${day(startIso)}T000000Z`,
    `DTSTART;VALUE=DATE:${day(startIso)}`, `DTEND;VALUE=DATE:${day(endIso, 1)}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(details)}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url; a.download = `${file}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function placeOf(c: SmartCall): string {
  return [c.city, c.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ") || "Online";
}
