"use client";

import { useSearchParams } from "next/navigation";
import { arrivalFor, MONTHS, originOf } from "@/prototype/engine";
import { decodeTrip as parseTrip } from "@/prototype/trip";
import { DESTINATIONS } from "@/data/destinations";
import { RUNTIME_PLACE_COUNTS } from "@/prototype/runtime/manifest";
import { tripQuery } from "@/prototype/query";
import { destinoOf } from "@/prototype/recommend";
import { Icon } from "../_ui/Icon";
import { Mascot } from "../_ui/Mascot";
import { useOriginReady } from "../_ui/useDestination";
import { Building, type BuildStep } from "./Building";
import s from "../prototipo.module.css";

/** The waiting screen, in the browser: it also downloads the destination data (see Building). */
export function MontandoClient() {
  const trip = parseTrip(Object.fromEntries(useSearchParams()));
  const destino = destinoOf(trip);
  const month = trip.inicio ? Number(trip.inicio.slice(5, 7)) : trip.mes;
  // The origin's shard is usually here already (the planner prefetches it); until then, no distance.
  const originReady = useOriginReady(trip.de);
  const origin = originReady ? originOf(trip) : null;
  const arrival = originReady ? arrivalFor(trip, false) : null;
  const destination = DESTINATIONS[destino];
  const places = RUNTIME_PLACE_COUNTS[destino];
  const icon = (name: Parameters<typeof Icon>[0]["name"]) => <Icon name={name} size={16} />;

  const steps: BuildStep[] = [
    {
      icon: icon("route"),
      text: !arrival || !origin
        ? `Calculando a ida até ${destination.shortName}`
        : arrival.mode === "local"
          ? `Você já está em ${destination.shortName}: sem deslocamento`
          : `Calculando a ida desde ${origin.name} (~${arrival.km} km)`,
    },
    { icon: icon("thermometer"), text: `Lendo 10 anos de clima de ${MONTHS[month - 1]} em cada região de ${destination.shortName}` },
    destination.windSides
      ? { icon: icon("wind"), text: "Vendo de onde costuma soprar o vento, para escolher as praias" }
      : { icon: icon("mountain"), text: destination.kind === "mountain" ? "Conferindo frio, neblina e estradas da serra" : "Separando as praias mais abrigadas" },
    { icon: icon("map"), text: `Separando entre ${places} ${destination.kind === "mountain" ? "cachoeiras, mirantes, trilhas e restaurantes" : "praias, trilhas, restaurantes e atrações"} do mapa` },
    { icon: icon("sunset"), text: "Calculando o horário do pôr do sol de cada dia" },
  ];

  return (
    <div className={s.narrow}>
    <Building
      destino={destino}
      steps={steps}
      next={`/prototipo/sugestoes?${tripQuery(trip)}`}
      guide={<Mascot mood="thinking" live>Deixa comigo, tô montando sua viagem</Mascot>}
      done={<Icon name="check" size={16} strokeWidth={2.6} />}
      spinner={<Icon name="loader" size={16} />}
    />
    </div>
  );
}
