import "server-only";
import { cookies } from "next/headers";
import { dictionaries, LOCALES, type Locale } from "./dictionaries";

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get("tsue_locale")?.value as Locale | undefined;
  return v && LOCALES.includes(v) ? v : "uz";
}

export async function getDictionary() {
  const locale = await getLocale();
  return { locale, t: dictionaries[locale] };
}
