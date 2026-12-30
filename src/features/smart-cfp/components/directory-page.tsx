"use client";

import { useRef } from "react";
import type { Listing } from "./use-listing";
import { useRise } from "./motion";
import { useDepth3d } from "./depth-3d";
import { ListingHero } from "./listing-hero";
import { PublishFilm } from "./publish-film";
import { LiveDashboard } from "./live-dashboard";
import { DirectorySheet } from "./directory-sheet";
import { FinalCta, ScrollLine } from "./final-cta";
import "./smart-cfp.css";
import "./listing.css";
import "./effects.css";

/* Smart CFP listing, "Showcase" design: the landing of the design file. Hero with the globe, the publish film, the live call
   dashboard, then the directory sheet ("Find your next call.") with every open call and its filters.
   DESIGN PREVIEW: reads sample data (see ../sample-data.ts); search, filters and saving work on it so the flow can be tried. */

export function DirectoryPage({ listing }: { listing: Listing }) {
  const root = useRef<HTMLDivElement>(null);
  const { open, shown, query, setQuery, place, setPlace, toResults } = listing;
  useRise(root, shown);
  useDepth3d(root);

  return (
    <div ref={root} className="min-h-screen bg-[#f6f7fd] text-ink leading-[1.55]">
      <ScrollLine />
      <ListingHero calls={open} query={query} place={place} onQuery={setQuery} onPlace={setPlace} onSearch={toResults} />
      <PublishFilm />
      <LiveDashboard />
      <DirectorySheet listing={listing} />
      <FinalCta />
    </div>
  );
}
