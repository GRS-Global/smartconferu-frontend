"use client";

import { useEffect, useState } from "react";
import { getChairService } from "@/services/chair";
import type { ChairConference } from "@/types/chair";
import { ConferenceShell } from "@/features/workspace/components/conference-shell";
import { workspaceGate } from "@/features/workspace/components/workspace-gate";
import { useConferenceFrame } from "@/features/workspace/use-conference-frame";
import { NotificationsPage } from "./notifications-page";

/** Updates in a conference's Author, Reviewer or Chair menu (the prototype's NotificationsPage with a conference): the same inbox as the
 *  global Notifications page, narrowed to what this conference sent to this role, inside the conference frame (a chair sees only what concerns the conference being worked on,
 *  never the notifications of the account's other conferences). */
export function ConferenceUpdatesPage({ slug, role }: { slug: string; role: "author" | "reviewer" | "chair" }) {
  const { state, retry } = useConferenceFrame(slug, role);
  // The chair's menu hides the screening steps the conference does not run, so it needs to know which ones it runs.
  const [screening, setScreening] = useState<ChairConference["screening"] | undefined>(undefined);
  useEffect(() => {
    if (role !== "chair") return;
    let cancelled = false;
    getChairService()
      .then((chair) => (chair.loadScreeningSteps ? chair.loadScreeningSteps(slug) : chair.loadConference(slug).then((c) => c.screening)))
      .then((steps) => { if (!cancelled) setScreening(steps); })
      .catch(() => undefined); // the menu then shows both steps, as before they are known
    return () => { cancelled = true; };
  }, [slug, role]);
  const gate = workspaceGate(state, retry, { title: "Updates", loadingLabel: "Loading your updates", missingTitle: "We couldn't find that conference.", missingText: "It doesn't exist, or you hold no such role in it. Pick one from My Conferences.", errorTitle: "Couldn't load your updates." });
  if (gate || state.status !== "ready") return gate;
  return (
    <ConferenceShell role={role} conference={state.conference} roles={state.roles} others={state.others} active="updates" screening={screening}>
      <NotificationsPage scope={{ slug, role, acronym: state.conference.acronym }} />
    </ConferenceShell>
  );
}
