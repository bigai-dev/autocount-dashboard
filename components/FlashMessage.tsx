import { getFlash } from "@/lib/flash";
import { FlashAlert } from "./FlashAlert";

export async function FlashMessage() {
  const flash = await getFlash();
  if (!flash) return null;
  return <FlashAlert flash={flash} />;
}
