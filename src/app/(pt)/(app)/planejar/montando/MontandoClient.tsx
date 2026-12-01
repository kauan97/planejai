"use client";

import { useSearchParams } from "next/navigation";
import { arrivalFor, originOf } from "@/prototype/engine";
import { decodeTrip, withLang } from "@/prototype/trip";
import { useI18n } from "@/i18n/context";
import { DESTINATIONS } from "@/data/destinations";
import { RUNTIME_PLACE_COUNTS } from "@/prototype/runtime/manifest";
import { tripQuery } from "@/prototype/query";
import { destinoOf } from "@/prototype/recommend";
import { Icon } from "../../_ui/Icon";
import { Mascot } from "../../_ui/Mascot";
import { useOriginReady } from "../../_ui/useDestination";
import { Building, type BuildStep } from "./Building";
import s from "../../prototipo.module.css";

/** The waiting screen, in the browser: it also downloads the destination data (see Building). */
export function MontandoClient() {
  const { lang, t, T, path } = useI18n();
  const B = t.building;
  const trip = withLang(decodeTrip(Object.fromEntries(useSearchParams())), lang);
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
      text: !arrival || !origin ? B.going(destination.shortName) : arrival.mode === "local" ? B.local(destination.shortName) : B.from(origin.name, arrival.km),
    },
    { icon: icon("thermometer"), text: B.climate(T.months[month - 1]!, destination.shortName) },
    destination.windSides
      ? { icon: icon("wind"), text: B.wind }
      : { icon: icon("mountain"), text: destination.kind === "mountain" ? B.mountain : B.beaches },
    { icon: icon("map"), text: B.places(places, destination.kind === "mountain") },
    { icon: icon("sunset"), text: B.sunset },
  ];

  return (
    <div className={s.narrow}>
    <Building
      destino={destino}
      steps={steps}
      next={`${path("/planejar/sugestoes")}?${tripQuery(trip)}`}
      guide={<Mascot mood="thinking" live>{B.owl}</Mascot>}
      done={<Icon name="check" size={16} strokeWidth={2.6} />}
      spinner={<Icon name="loader" size={16} />}
    />
    </div>
  );
}
