import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service Role klienti. FAQAT serverda, FAQAT avtorizatsiya tekshiruvidan keyin
 * (requirePermission) ishlatiladi. Hech qachon client komponentga uzatilmaydi.
 */
export function createSupabaseAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY sozlanmagan");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
