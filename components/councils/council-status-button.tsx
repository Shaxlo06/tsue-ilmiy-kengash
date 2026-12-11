"use client";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { setCouncilStatusAction } from "@/features/councils/actions";

export function CouncilStatusButton({ id, archived, icon }: { id: string; archived: boolean; icon: React.ReactNode }) {
  return archived ? (
    <ConfirmButton variant="secondary" title="Kengashni tiklash" description="Kengash qayta faol holatga o‘tkaziladi va statistikada hisobga olinadi." action={() => setCouncilStatusAction(id, "active")} successMessage="Kengash tiklandi">
      {icon} Tiklash
    </ConfirmButton>
  ) : (
    <ConfirmButton variant="danger" title="Kengashni arxivlash" description="Arxivlangan kengash faol ro‘yxatlar va statistikadan chiqariladi. Ma’lumotlar o‘chirilmaydi va istalgan vaqtda tiklanadi." confirmLabel="Arxivlash" action={() => setCouncilStatusAction(id, "archived")} successMessage="Kengash arxivlandi">
      {icon} Arxivlash
    </ConfirmButton>
  );
}
