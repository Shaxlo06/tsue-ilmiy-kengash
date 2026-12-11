"use client";
import { Archive, ArchiveRestore } from "lucide-react";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { setSpecialtyStatusAction } from "@/features/councils/actions";

export function SpecialtyStatusButton({ id, code, archived }: { id: string; code: string; archived: boolean }) {
  return (
    <ConfirmButton
      variant="ghost"
      size="icon"
      aria-label={archived ? `${code} ni tiklash` : `${code} ni arxivlash`}
      title={archived ? "Ixtisoslikni tiklash" : "Ixtisoslikni arxivlash"}
      description={archived ? `${code} ixtisosligi qayta faollashtiriladi.` : `${code} ixtisosligi arxivlanadi. Faol kengashga biriktirilgan bo‘lsa, amal rad etiladi.`}
      confirmLabel={archived ? "Tiklash" : "Arxivlash"}
      successMessage={archived ? "Tiklandi" : "Arxivlandi"}
      action={() => setSpecialtyStatusAction(id, archived ? "active" : "archived")}
    >
      {archived ? <ArchiveRestore /> : <Archive className="text-muted" />}
    </ConfirmButton>
  );
}
