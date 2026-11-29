import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Share2 } from "lucide-react";
import { getApprovedTechnician } from "@/lib/technicians.functions";

type Props = {
  ownerId: string;
  profileId: string;
  children: ReactNode;
  promote?: boolean;
};

export function TechnicianPublicProfileLink({
  ownerId,
  profileId,
  children,
  promote = false,
}: Props) {
  const [shareMessage, setShareMessage] = useState("");
  const listing = useQuery({
    queryKey: ["technician-public-link", ownerId, profileId],
    queryFn: async () => {
      // Stable database ID avoids false negatives after a public slug changes.
      const profile = await getApprovedTechnician({ data: { id: profileId } });
      return profile?.id === profileId ? profile.public_slug : null;
    },
    refetchOnMount: "always",
    retry: false,
  });

  const noticeStyle = "mt-3 text-sm text-muted-foreground";
  if (listing.isPending || listing.isFetching) {
    return (
      <p role="status" className={noticeStyle}>
        Consultando a visibilidade da ficha no catálogo…
      </p>
    );
  }
  if (listing.isError) {
    return (
      <p role="status" className={noticeStyle}>
        A ficha está salva. A consulta ao catálogo está indisponível.{" "}
        <button
          type="button"
          className="font-semibold underline"
          onClick={() => void listing.refetch()}
        >
          Consultar novamente
        </button>
      </p>
    );
  }
  if (!listing.data) {
    return (
      <p role="status" className={noticeStyle}>
        A ficha está salva e ainda não aparece no catálogo público.{" "}
        <button
          type="button"
          className="font-semibold underline"
          onClick={() => void listing.refetch()}
        >
          Consultar novamente
        </button>
      </p>
    );
  }
  const publicUrl =
    "https://www.encontreumtecnico.com.br/tecnicos/" + encodeURIComponent(listing.data);
  async function copy() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setShareMessage("Link público copiado.");
    } catch {
      setShareMessage("Selecione o endereço para copiar manualmente.");
    }
  }
  async function share() {
    if (!navigator.share) {
      await copy();
      return;
    }
    try {
      await navigator.share({
        title: "Meu perfil profissional — Encontre um Técnico",
        url: publicUrl,
      });
      setShareMessage("");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      await copy();
    }
  }
  const profileLink = (
    <Link
      to="/tecnicos/$tecnicoId"
      params={{ tecnicoId: listing.data }}
      className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary px-4 py-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {children}
    </Link>
  );
  if (!promote) return profileLink;
  return (
    <div className="flex flex-wrap gap-2">
      {profileLink}
      {promote && (
        <Dialog onOpenChange={() => setShareMessage("")}>
          <DialogTrigger asChild>
            <button
              type="button"
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" /> Divulgar meu perfil
            </button>
          </DialogTrigger>
          <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Seu trabalho merece ser encontrado</DialogTitle>
              <DialogDescription>
                Compartilhe sua ficha profissional com clientes e nas redes sociais. Seu perfil é
                gratuito e o contato é direto, sem intermediação do serviço.
              </DialogDescription>
            </DialogHeader>
            <label className="grid gap-1 text-sm font-medium">
              Seu link público
              <input
                readOnly
                value={publicUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copy()}
                className="min-h-11 rounded-md border border-input px-4 text-sm font-semibold"
              >
                Copiar link do perfil
              </button>
              <button
                type="button"
                onClick={() => void share()}
                className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                Compartilhar perfil
              </button>
            </div>
            {shareMessage && (
              <p role="status" className="text-sm">
                {shareMessage}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Seu link público é diferente do convite de indicação para novos técnicos.
            </p>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
