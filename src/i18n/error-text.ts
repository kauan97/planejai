import type { Lang } from "./lang";

/** The error screens' words, apart from the dictionaries: the guides load them and must not carry a whole dictionary. */
export type ErrorText = { title: string; body: string; retry: string; home: string };

export const ERROR_TEXT: Record<Lang, ErrorText> = {
  pt: {
    title: "Algo deu errado por aqui",
    body: "Não foi culpa sua: a página não carregou direito. Tente de novo; se continuar, volte daqui a pouco. Se você estava num roteiro, ele continua neste endereço.",
    retry: "Tentar de novo",
    home: "Ir para o início",
  },
  es: {
    title: "Algo salió mal",
    body: "No fue culpa tuya: la página no cargó bien. Probá de nuevo; si sigue igual, volvé en un rato. Si estabas en un itinerario, sigue en esta misma dirección.",
    retry: "Probar de nuevo",
    home: "Ir al inicio",
  },
};
