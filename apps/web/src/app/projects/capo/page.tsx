import type { Metadata } from "next";
import { CapoPage } from "@/features/capo";
import { getSiteContent } from "@/lib/content/server";
import { generatePageMetadata } from "@/lib/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return generatePageMetadata((await getSiteContent()).profile, "capo");
}

export default CapoPage;
