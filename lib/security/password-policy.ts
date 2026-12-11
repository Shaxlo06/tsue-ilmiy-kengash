import { z } from "zod";

/** Doimiy parol siyosati (foydalanuvchi o'zi o'rnatadigan parol). */
export const passwordSchema = z
  .string()
  .min(12, "Parol kamida 12 belgidan iborat bo‘lishi kerak")
  .max(128, "Parol juda uzun")
  .regex(/[a-z]/, "Kamida bitta kichik harf bo‘lishi kerak")
  .regex(/[A-Z]/, "Kamida bitta katta harf bo‘lishi kerak")
  .regex(/[0-9]/, "Kamida bitta raqam bo‘lishi kerak")
  .regex(/[^A-Za-z0-9]/, "Kamida bitta maxsus belgi bo‘lishi kerak");
