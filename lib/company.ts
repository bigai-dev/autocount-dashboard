import autocount from "./autocount";

let cached: string | null = null;

export async function getCompanyName(): Promise<string> {
  if (cached) return cached;
  try {
    const { data } = await autocount.get("/companyprofile");
    cached = (data as { companyName?: string })?.companyName || "AutoCount Company";
  } catch {
    cached = "AutoCount Company";
  }
  return cached;
}
