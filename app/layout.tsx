import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Sidebar } from "@/components/Sidebar";
import { Header } from "@/components/Header";
import { FlashMessage } from "@/components/FlashMessage";
import { getCompanyName } from "@/lib/company";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "AutoCount Dashboard",
  description: "AutoCount Cloud Accounting Dashboard",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const companyName = await getCompanyName();
  return (
    <html lang="en" className={inter.variable}>
      <body className="bg-slate-50 text-slate-800 antialiased min-h-screen">
        <div className="flex min-h-screen">
          <Sidebar companyName={companyName} />
          <main className="flex-1 ml-64">
            <Header companyName={companyName} />
            <div className="p-8">
              <FlashMessage />
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
