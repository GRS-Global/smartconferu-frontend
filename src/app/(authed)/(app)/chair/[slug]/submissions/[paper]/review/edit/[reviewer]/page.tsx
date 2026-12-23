import type { Metadata } from "next";
import { ChairAddReviewPage } from "@/features/chair/components/chair-add-review-page";

export const metadata: Metadata = { title: "Edit review" };

// Any slug / label is valid (they are matched against the signed-in user's own conferences and papers on the client); one is listed so the route can be prerendered.
export function generateStaticParams() {
  return [{ slug: "your-conference", paper: "PAPER-1", reviewer: "ASSIGNMENT-1" }];
}

/** A chair editing one reviewer's review, on a page like the reviewer's own. */
export default async function ChairEditReview({ params }: PageProps<"/chair/[slug]/submissions/[paper]/review/edit/[reviewer]">) {
  const { paper, reviewer } = await params;
  return <ChairAddReviewPage label={decodeURIComponent(paper)} assignmentId={decodeURIComponent(reviewer)} />;
}
