import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { Toaster } from "sonner";
import { getLocale } from "@/lib/i18n/server";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin", "cyrillic"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "TSUE Ilmiy Kengash", template: "%s — TSUE Ilmiy Kengash" },
  description: "Ilmiy kengashlar faoliyatini raqamli boshqarish va real vaqt rejimida monitoring qilish platformasi",
  robots: { index: false, follow: false },
};

// Mavzu (light/dark) bo'yicha miltillashning oldini olish
const themeScript = `try{if(localStorage.getItem('tsue-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${manrope.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full font-sans">
        {children}
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
