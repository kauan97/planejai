import type { ReactNode } from "react";
import { DESTINATIONS } from "@/data/destinations";
import type { UiText } from "@/i18n/ui/pt";
import { decodeTrip, travelerCount } from "@/prototype/trip";
import { Icon } from "./Icon";
import { Mascot } from "./Mascot";
import s from "../prototipo.module.css";

/**
 * The itinerary while its data downloads (06/12/2026, tech lead + ux-critic): the shape of the real screen,
 * with the words we already know from the query (shared card, "Bombinhas, 4 dias", "2 pessoas", Dia 1…N)
 * and shimmer bars only where we do not (version, dates, prices, stops). Nothing invented: no fake price,
 * date or place. One animation with a meaning: the owl unfolding the map. Shimmer and map stop when slow
 * (a living skeleton over a stuck download feels broken) and with prefers-reduced-motion.
 * Plain component (no hooks): the server renders it on /r, the client on /roteiro.
 */
/** `places`: the city names, for sentences ("Florianópolis e Bombinhas"); `place`: the title form ("A + B"). */
export type SkeletonTrip = { place: string | null; places: string[]; days: number; people: number; shared: boolean };

export function skeletonTripOf(query: string | URLSearchParams | null): SkeletonTrip | null {
  if (query === null) return null;
  const raw = Object.fromEntries(new URLSearchParams(query));
  if (!raw.destino && !raw.dias) return null;
  const trip = decodeTrip(raw);
  const name = (id: string) => (id in DESTINATIONS ? DESTINATIONS[id as keyof typeof DESTINATIONS].name : null);
  const first = trip.destino === "auto" ? null : name(trip.destino);
  const second = trip.com && trip.com !== trip.destino ? name(trip.com) : null;
  return { place: first && second ? `${first} + ${second}` : first, places: [first, second].flatMap((x) => (x ? [x as string] : [])), days: trip.dias, people: travelerCount(trip), shared: raw.ver === "1" };
}

const Bar = ({ w, h = 14 }: { w: number | string; h?: number }) => <span className={s.skelBar} style={{ width: w, height: h }} aria-hidden />;

export function TripSkeleton({ t, trip, status, slow, after }: { t: UiText; trip: SkeletonTrip | null; status: string; slow?: boolean; after?: ReactNode }) {
  const I = t.itinerary;
  const days = Math.min(trip?.days ?? 4, 5);
  return (
    <div className={`${s.tripSkel} ${slow ? s.tripSkelStill : ""}`} aria-busy="true">
      <div className={s.tripSkelStatus}>
        <Mascot mood="thinking" size={30} />
        <span className={s.mapFold} aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <p role="status">{status}</p>
      </div>
      {after}
      <div className={s.exampleBanner} role="note">
        <Icon name="info" size={16} />
        <span>{I.examples}</span>
      </div>
      {trip?.shared && (
        <div className={`${s.card} ${s.stackSm}`}>
          <strong>{I.shared}</strong>
          <span className={`${s.small} ${s.muted}`}>{I.sharedText}</span>
          <div className={s.row} aria-hidden>
            <Bar w={150} h={44} />
            <Bar w={190} h={44} />
          </div>
        </div>
      )}
      <div className={`${s.card} ${s.stackSm}`}>
        <Bar w={140} h={12} />
        {trip?.place ? <h1 className={s.h2}>{I.title(trip.place, trip.days)}</h1> : <Bar w="70%" h={30} />}
        <div className={s.tripSkelMeta}>
          {trip ? <span className={`${s.small} ${s.muted}`}>{t.common.people(trip.people)}</span> : null}
          <Bar w="55%" />
          <Bar w="35%" />
        </div>
        <div className={s.row} style={{ alignItems: "baseline" }} aria-hidden>
          <Bar w={200} h={40} />
          <Bar w={110} />
        </div>
      </div>
      <div className={s.tripSkelChips} aria-hidden>
        {Array.from({ length: days }, (_, i) => (
          <span key={i} className={s.tripSkelChip}>
            <b>{I.day(i + 1)}</b>
            <Bar w={36} h={10} />
          </span>
        ))}
      </div>
      <h2 className={s.h3} style={{ margin: 0 }}>
        {I.dayByDay}
      </h2>
      {[0, 1].map((i) => (
        <div key={i} className={`${s.card} ${s.tripSkelStop}`} aria-hidden>
          <span className={s.skelBar} style={{ width: 64, height: 64, borderRadius: 12 }} />
          <span className={s.stackSm} style={{ flex: 1, minWidth: 0 }}>
            <Bar w={i ? "60%" : "75%"} h={16} />
            <Bar w={i ? "40%" : "50%"} />
          </span>
        </div>
      ))}
    </div>
  );
}
