import axios, { AxiosError } from "axios";

const autocount = axios.create({
  baseURL: process.env.AUTOCOUNT_BASE_URL,
  headers: {
    "API-Key": process.env.AUTOCOUNT_API_KEY,
    "Key-ID": process.env.AUTOCOUNT_KEY_ID,
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

export interface AutoCountError extends AxiosError {
  friendlyMessage: string;
  status?: number;
}

autocount.interceptors.response.use(
  (res) => res,
  (err: AxiosError) => {
    const data = err.response?.data as { message?: string; Message?: string } | undefined;
    (err as AutoCountError).friendlyMessage =
      (data && (data.message || data.Message || JSON.stringify(data))) ||
      err.message ||
      "Unknown AutoCount API error";
    (err as AutoCountError).status = err.response?.status;
    return Promise.reject(err);
  }
);

export function friendly(e: unknown): string {
  const err = e as AutoCountError;
  return err?.friendlyMessage || (e instanceof Error ? e.message : "Unknown error");
}

export default autocount;
