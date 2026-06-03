import type { AxiosInstance } from "axios";

export function listData<T = unknown>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const obj = data as { data?: T[]; items?: T[] } | null | undefined;
  if (Array.isArray(obj?.data)) return obj!.data!;
  if (Array.isArray(obj?.items)) return obj!.items!;
  return [];
}

export function totalCount(data: unknown): number {
  const obj = data as { totalCount?: number } | null | undefined;
  if (typeof obj?.totalCount === "number") return obj.totalCount;
  return listData(data).length;
}

export async function fetchAllPages<T = Record<string, unknown>>(
  client: AxiosInstance,
  url: string,
  extraParams: Record<string, unknown> = {},
  method: "GET" | "POST" = "GET"
): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  while (true) {
    // POST listings (e.g. /product/listing) take `page` in the request body;
    // GET listings take it as a query param.
    const { data } = method === "POST"
      ? await client.post(url, { page, ...extraParams })
      : await client.get(url, { params: { page, ...extraParams } });
    const rows = listData<T>(data);
    all.push(...rows);
    const total = totalCount(data);
    if (!rows.length || all.length >= total) break;
    if (page > 50) break;
    page++;
  }
  return all;
}

export function getPath<T = unknown>(obj: unknown, path: string | undefined): T | undefined {
  if (!obj || !path) return undefined;
  return path.split(".").reduce<unknown>((o, k) => (o == null ? o : (o as Record<string, unknown>)[k]), obj) as T | undefined;
}
