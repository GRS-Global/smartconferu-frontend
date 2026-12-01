"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { getAssetService, type AssetRecord } from "@/services/assets";
import { getChairService } from "@/services/chair";
import { getConferenceService } from "@/services/conferences";
import { AuthRequiredError, ServiceConfigError } from "@/services/errors";
import { registrations } from "@/services/registrations";
import type { ChairPaper } from "@/types/chair";
import type { Conference, ConferenceRole } from "@/types/conference";
import type { AuthorRow, ReceiptData, ReceiptDesign, ReceiptSignature, RegistrationRecord, RegistrationSettings } from "@/types/registration";
import { defaultReceiptDoc } from "./receipt/receipt-templates";
import type { Screening } from "@/features/chair/stage";

/** What a receipt prints of the conference (and the currency its fees default to). */
export interface ReceiptConference { info: ReceiptData["conference"]; currency: string | null }

export interface RegistrationData {
  /** The conference's database id (the picture library asks for it). */
  dbId: string;
  conference: Conference;
  roles: ConferenceRole[];
  others: Conference[];
  screening: Screening;
  /** The accepted papers (not withdrawn). */
  papers: ChairPaper[];
  records: RegistrationRecord[];
  settings: RegistrationSettings;
  /** The conference's receipt signatures (its own, not the certificates'). */
  signatures: ReceiptSignature[];
  /** The conference's receipt designs; one is in use. */
  designs: ReceiptDesign[];
  pictures: AssetRecord[];
  receiptConference: ReceiptConference;
}

export type RegistrationState =
  | { status: "loading" }
  | ({ status: "ready" } & RegistrationData)
  | { status: "missing" }
  | { status: "auth" }
  | { status: "error"; message: string; config: boolean };

const ACCEPTED = new Set(["accept", "registered"]);

interface ConferenceRow { id: string; title: string; acronym: string; startDate: string | null; endDate: string | null; venue: string | null; city: string | null; country: string | null; logoPath: string | null; currency?: string | null }

/** Loads the Registration page: the conference frame, its accepted papers, every record, the settings and the receipt libraries. */
export function useRegistration(slug: string) {
  const [state, setState] = useState<RegistrationState>({ status: "loading" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    Promise.all([getConferenceService(), getChairService(), getAssetService()])
      .then(async ([conferences, chair, assetService]): Promise<RegistrationState> => {
        const { source } = await conferences.loadDashboard();
        const mine = source.conferences.find((c) => c.conference.id === slug && c.roles.includes("chair"));
        if (!mine) return { status: "missing" };
        const data = await chair.loadConference(slug);
        const [records, settings, signatures, pictures, row, found] = await Promise.all([
          registrations.list(slug),
          registrations.settings(slug),
          registrations.signatures(slug),
          assetService.list(data.dbId),
          api<ConferenceRow>(`/conferences/${encodeURIComponent(slug)}`),
          registrations.designs(slug),
        ]);
        // The conference's Default design (Classic, A5 landscape) is kept in the database from the first visit: the server makes the
        // first design the one in use.
        let designs = found;
        if (designs.length === 0) {
          designs = [await makeDefaultDesign(slug)];
          settings.activeDesignId = designs[0].id;
        }
        return {
          status: "ready",
          dbId: data.dbId,
          conference: mine.conference,
          roles: mine.roles,
          others: source.conferences.filter((c) => c.conference.id !== slug && c.roles.includes("chair")).map((c) => c.conference),
          screening: data.screening,
          papers: data.papers.filter((p) => !p.withdrawn && ACCEPTED.has(p.outcome)),
          records, settings, signatures, pictures, designs,
          receiptConference: {
            info: { title: row.title, acronym: row.acronym, startDate: row.startDate, endDate: row.endDate, venue: row.venue, city: row.city, country: row.country, logoPath: row.logoPath },
            currency: row.currency ?? null,
          },
        };
      })
      .then((next) => { if (!cancelled) setState(next); })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (e instanceof AuthRequiredError) setState({ status: "auth" });
        else setState({ status: "error", message: e instanceof Error ? e.message : "Something went wrong.", config: e instanceof ServiceConfigError });
      });
    return () => { cancelled = true; };
  }, [slug, tick]);
  const retry = useCallback(() => { setState({ status: "loading" }); setTick((t) => t + 1); }, []);
  /** Puts a saved record in place (or adds it) without reloading the page. */
  const putRecord = useCallback((r: RegistrationRecord) => {
    setState((s) => (s.status === "ready" ? { ...s, records: s.records.some((x) => x.id === r.id) ? s.records.map((x) => (x.id === r.id ? r : x)) : [...s.records, r] } : s));
  }, []);
  const putPicture = useCallback((p: AssetRecord) => {
    setState((s) => (s.status === "ready" ? { ...s, pictures: [...s.pictures, p] } : s));
  }, []);
  /** Keeps the designs list in step after a change (the one in use is marked in the list and in the settings). */
  const setDesigns = useCallback((designs: ReceiptDesign[]) => {
    setState((s) => (s.status === "ready" ? { ...s, designs, settings: { ...s.settings, activeDesignId: designs.find((d) => d.inUse)?.id ?? s.settings.activeDesignId } } : s));
  }, []);
  /** Keeps the signature list in step after one is added or removed in the payment form. */
  const setSignatures = useCallback((signatures: ReceiptSignature[]) => {
    setState((s) => (s.status === "ready" ? { ...s, signatures } : s));
  }, []);
  const putSettings = useCallback((settings: RegistrationSettings) => {
    setState((s) => (s.status === "ready" ? { ...s, settings } : s));
  }, []);
  return { state, retry, putRecord, putSettings, putPicture, setSignatures, setDesigns };
}

/** Default designs being made, by conference: a second load at the same moment (React runs effects twice in development) waits for the first. */
const makingDefault = new Map<string, Promise<ReceiptDesign>>();
function makeDefaultDesign(slug: string): Promise<ReceiptDesign> {
  let p = makingDefault.get(slug);
  if (!p) {
    p = registrations.addDesign(slug, { name: "Default", templateKey: "classic", design: defaultReceiptDoc(), use: true });
    makingDefault.set(slug, p);
    p.finally(() => setTimeout(() => makingDefault.delete(slug), 5000)).catch(() => undefined);
  }
  return p;
}

/** Every author of every accepted paper, in paper and author order, with their own record when the chair made one (matched by email). */
export function authorRows(papers: ChairPaper[], records: RegistrationRecord[]): AuthorRow[] {
  return papers.flatMap((p) =>
    p.authors.map((a, i) => ({
      key: `${p.dbId}:${i}`,
      submissionId: p.dbId,
      paperId: p.id,
      paperTitle: p.title,
      position: i,
      name: a.name,
      email: a.email,
      affiliation: a.affiliation,
      country: a.country,
      corresponding: a.corresponding,
      record: (a.email && records.find((r) => r.submissionId === p.dbId && r.email.toLowerCase() === a.email.toLowerCase())) || null,
    })),
  );
}
