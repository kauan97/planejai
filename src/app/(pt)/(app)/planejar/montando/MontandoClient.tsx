"use client";

import { useSearchParams } from "next/navigation";
import { arrivalFor, originOf } from "@/prototype/engine";
import { decodeTrip, withLang } from "@/prototype/trip";
import { useI18n } from "@/i18n/context";
import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { tripQuery } from "@/prototype/query";
import { chooseDestination } from "@/prototype/choose-destination";
import type { TripParams } from "@/prototype/params";
import { Icon } from "../../_ui/Icon";
import { useOriginState } from "../../_ui/useDestination";
import { Building, type BuildStep } from "./Building";
import { RouteMap } from "./RouteMap";
import { Mascot } from "../../_ui/Mascot";
import { fmt } from "@/prototype/engine";
import { haversineKm } from "@/prototype/cities";
import { hubName } from "@/prototype/text";
import s from "../../prototipo.module.css";

/**
 * The waiting screen, in the browser. "Me recomende" is answered here, once: the city goes into the URL of the next
 * screens (`rec=1`), so nothing the traveler edits later changes it. Comparing costs needs the origin's data; without
 * a budget, or when that download fails, the choice does not wait for it.
 */
export function MontandoClient() {
  const { lang, t } = useI18n();
  // Every trip built from here on spreads its meals among almost equal restaurants (`var=1`); older links do not.
  const asked: TripParams = { ...withLang(decodeTrip(Object.fromEntries(useSearchParams())), lang), var: true };
  const originState = useOriginState(asked.de);
  if (asked.destino !== "auto") return <Montando trip={asked} destino={asked.destino} originReady={originState === "ready"} />;
  if (asked.orcamento && originState === "loading")
    return (
      <div className={`${s.narrow} ${s.buildScreen}`}>
        <div className={`${s.card} ${s.building}`}>
          <div className={s.buildHead} role="status">
            <Mascot mood="thinking" size={34} />
            <h1 className={s.buildTitle}>{t.building.choosing}</h1>
          </div>
        </div>
      </div>
    );
  const { id } = chooseDestination(asked, originState === "ready");
  return <Montando trip={{ ...asked, destino: id, rec: true }} destino={id} originReady={originState === "ready"} />;
}

/** The route map and the steps, while Building downloads the destination data. */
function Montando({ trip, destino, originReady }: { trip: TripParams; destino: DestinationId; originReady: boolean }) {
  const { lang, t, T, path } = useI18n();
  const B = t.building;
  const month = trip.inicio ? Number(trip.inicio.slice(5, 7)) : trip.mes;
  // The origin's shard is usually here already (the planner prefetches it); until then, no distance.
  const origin = originReady ? originOf(trip) : null;
  const arrival = originReady ? arrivalFor(trip, false) : null;
  const destination = DESTINATIONS[destino];
  const icon = (name: Parameters<typeof Icon>[0]["name"]) => <Icon name={name} size={16} />;

  // At most three lines, each a fact the engine uses (08/12/2026, product critic): how they get there, who goes
  // for how long, then the budget (or the places they asked for, or what they like, or the month's climate).
  const kids = trip.criancas;
  const interest = trip.lugares.map((i) => B.interestNames[i]).filter(Boolean).slice(0, 2).join(lang === "es" ? " y " : " e ");
  const stops = (trip.com && trip.com !== destino ? [destino, trip.com] : [destino]) as DestinationId[];
  const names = stops.map((id) => DESTINATIONS[id].shortName).join(lang === "es" ? " y " : " e ");
  // Honest about the flight (08/12 review): an unconfirmed route says so, and a town far from its airport
  // (Urubici, Garopaba, Bombinhas, Blumenau) names the airport the plane actually lands at.
  const flight =
    arrival?.mode === "flight"
      ? {
          airport: haversineKm(destination.hubs.airport.geo, destination.hubs.bus.geo) > 40 ? hubName(lang, destino, "airport") : null,
          note: arrival.flight?.unconfirmed ? ("confirm" as const) : arrival.flight?.connection ? ("connection" as const) : null,
        }
      : undefined;
  const steps: BuildStep[] = [
    {
      icon: icon(arrival?.mode === "flight" ? "plane" : arrival?.mode === "bus" ? "bus" : arrival?.mode === "own_car" ? "car" : "route"),
      text: !arrival || !origin ? B.going(destination.shortName) : arrival.mode === "local" ? B.local(destination.shortName) : B.fromMode(origin.name, arrival.mode, destination.name, arrival.km, flight),
    },
    { icon: icon("users"), text: B.group(trip.dias, B.who(trip.adultos, kids, trip.idosos)) },
    trip.orcamento
      ? { icon: icon("wallet"), text: B.budget(`R$ ${fmt(trip.orcamento)}`) }
      : trip.quero.length
        ? { icon: icon("star"), text: B.requests(trip.quero.length) }
        : interest
          ? { icon: icon("heart"), text: B.priorities(interest) }
          : { icon: icon("thermometer"), text: B.climate(T.months[month - 1]!, names) },
  ];

  return (
    <div className={`${s.narrow} ${s.buildScreen}`}>
      <Building
        destinos={stops}
        steps={steps}
        next={`${path("/planejar/sugestoes")}?${tripQuery(trip)}`}
        map={(stage, total) => (
          <RouteMap
            origin={origin ? { name: origin.name, lat: origin.lat, lng: origin.lng } : null}
            local={arrival?.mode === "local"}
            stops={stops}
            stage={stage}
            total={total}
            fromLabel={B.mapFrom}
          />
        )}
        head={
          <div className={s.buildHead}>
            <Mascot mood="thinking" size={34} />
            <h1 className={s.buildTitle}>{B.title(names)}</h1>
          </div>
        }
        done={<Icon name="check" size={16} strokeWidth={2.6} />}
        spinner={<Icon name="loader" size={16} />}
      />
    </div>
  );
}
