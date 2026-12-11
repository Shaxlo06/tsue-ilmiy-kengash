import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Birinchi himoya qatlami: sessiya cookie'si bo'lmasa /login'ga yo'naltirish va
// Supabase tokenlarini yangilash. Haqiqiy tekshiruv server tomonda
// (requireSession / requirePermission) va RLS'da.
const PUBLIC = ["/login", "/forgot-password", "/support"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  let response = NextResponse.next({ request });
  let authed = false;

  const supabaseConfigured = process.env.APP_MODE !== "demo" && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (supabaseConfigured) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    authed = Boolean(data.user);
  } else {
    authed = Boolean(request.cookies.get("tsue_session")?.value);
  }

  if (!authed && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // /login -> /dashboard yo'naltirish login sahifasining o'zida, sessiya to'liq
  // tekshirilgandan keyin bajariladi (bekor qilingan cookie bilan sikl bo'lmasligi uchun).
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|.*\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
