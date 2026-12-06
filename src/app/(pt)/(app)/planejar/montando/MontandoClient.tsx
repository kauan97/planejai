"use client";

import { useSearchParams } from "next/navigation";
import { arrivalFor, originOf } from "@/prototype/engine";
import { decodeTrip, withLang } from "@/prototype/trip";
import { useI18n } from "@/i18n/context";
import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { RUNTIME_PLACE_COUNTS } from "@/prototype/runtime/manifest";
import { tripQuery } from "@/prototype/query";
import { destinoOf } from "@/prototype/recommend";
import { Icon } from "../../_ui/Icon";
import { useOriginReady } from "../../_ui/useDestination";
import { Building, type BuildStep } from "./Building";
import { TripArt } from "./TripArt";
import { sunsetLocal } from "@/prototype/sun";
import { fmt } from "@/prototype/engine";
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
  const places = (RUNTIME_PLACE_COUNTS as Partial<Record<DestinationId, number>>)[destino] ?? 0;
  const icon = (name: Parameters<typeof Icon>[0]["name"]) => <Icon name={name} size={16} />;

  // Each step says something about this trip (02/12/2026): who goes, from where, the month, what they like.
  const kids = trip.criancas;
  const firstRegion = Object.values(destination.regions)[0]!;
  const day = trip.inicio ?? `2027-${String(month).padStart(2, "0")}-15`;
  const interest = trip.lugares.map((i) => B.interestNames[i]).filter(Boolean).slice(0, 2).join(lang === "es" ? " y " : " e ");
  const steps: BuildStep[] = [
    {
      icon: icon("route"),
      text: !arrival || !origin ? B.going(destination.shortName) : arrival.mode === "local" ? B.local(destination.shortName) : B.fromMode(origin.name, arrival.mode, destination.name, arrival.km),
    },
    { icon: icon("users"), text: B.group(trip.dias, B.who(trip.adultos, kids, trip.idosos)) },
    { icon: icon("sunset"), text: B.sunsetAt(T.months[month - 1]!, sunsetLocal(day, firstRegion.center.lat, firstRegion.center.lng)) },
    interest
      ? { icon: icon("map"), text: B.interests(places, interest) }
      : { icon: icon("map"), text: B.places(places, destination.kind === "mountain") },
    trip.orcamento
      ? { icon: icon("wallet"), text: B.budget(`R$ ${fmt(trip.orcamento)}`) }
      : trip.quero.length
        ? { icon: icon("star"), text: B.requests(trip.quero.length) }
        : destination.windSides
          ? { icon: icon("wind"), text: B.wind }
          : { icon: icon("thermometer"), text: B.climate(T.months[month - 1]!, destination.shortName) },
  ];

  return (
    <div className={s.narrow}>
    <Building
      destino={destino}
      steps={steps}
      next={`${path("/planejar/sugestoes")}?${tripQuery(trip)}`}
      guide={
        <>
          <TripArt destino={destino} />
          <p className={s.buildOwl} role="status">
            {B.owl}
          </p>
        </>
      }
      done={<Icon name="check" size={16} strokeWidth={2.6} />}
      spinner={<Icon name="loader" size={16} />}
      labels={{ done: B.stepDone, active: B.stepActive }}
    />
    </div>
  );
}
