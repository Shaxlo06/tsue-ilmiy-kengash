import { z } from "zod";
import { ROLES } from "@/types/domain";
import { USERNAME_RE } from "@/lib/security/username";

const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);

export const userSchema = z.object({
  username: z.string().trim().toLowerCase().min(3, "Login kamida 3 belgi").max(64).regex(USERNAME_RE, "Format: kichik lotin harflari, raqamlar va nuqta (masalan, kotib.2303)"),
  full_name: z.string().trim().min(3, "F.I.Sh. kiriting").max(200),
  email: z.union([z.literal(""), z.email("Email noto‘g‘ri")]).transform((v) => v || null),
  phone: opt(32),
  academic_degree: opt(64),
  academic_title: opt(64),
  position: opt(200),
});

export const assignmentSchema = z.object({
  user_id: z.uuid(),
  role: z.enum(ROLES),
  council_id: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
});
