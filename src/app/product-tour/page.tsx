import type { Metadata } from "next";
import { ProductTourPage } from "@/features/product-tour/product-tour-page";

export const metadata: Metadata = { title: "Smartconferu product tour" };

/** Public product walkthrough (read-only, no data from the app). */
export default function ProductTourRoute() {
  return <ProductTourPage />;
}
