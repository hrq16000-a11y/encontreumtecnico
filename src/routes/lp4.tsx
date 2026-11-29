import { createFileRoute } from "@tanstack/react-router";
import { Lp4Home } from "@/components/lp4/home";

const SITE = "https://www.encontreumtecnico.com.br";
const TITLE = "Encontre um Técnico — Console Técnico de Precisão | LP4";
const DESCRIPTION = "Descubra serviços técnicos, modalidades de atendimento e profissionais compatíveis com a sua necessidade. Negocie diretamente com o profissional.";
const IMAGE = `${SITE}/lp4-assets/social-preview.jpg`;

export const Route = createFileRoute("/lp4")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE}/lp4` },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:image", content: IMAGE },
      { property: "og:image:secure_url", content: IMAGE },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Encontre um Técnico — Console Técnico de Precisão" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
      { name: "twitter:image", content: IMAGE },
      { name: "twitter:image:alt", content: "Encontre um Técnico — Console Técnico de Precisão" },
    ],
    links: [{ rel: "canonical", href: `${SITE}/lp4` }],
  }),
  component: Lp4Home,
});
