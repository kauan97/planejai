// Pages load the destination and the origin before calling the engine; tests call it directly, so load everything.
import { DESTINATION_IDS } from "../data/destinations";
import { loadDestination, loadOrigins } from "../prototype/data";

await Promise.all([...DESTINATION_IDS.map(loadDestination), loadOrigins()]);
