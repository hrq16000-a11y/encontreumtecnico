import { CustomerLocationButton } from "./customer-location-button";
import type { CustomerArea } from "@/lib/customer-location";

/** Last resort, only from the expanded location correction panel. */
export function ManualSearchGps({ onLocated }: { onLocated: (area: CustomerArea) => void }) {
  return <CustomerLocationButton autoIfGranted={false} onLocated={onLocated} />;
}

/** Only when passive location has failed. Already-granted GPS is automatic;
 * a new browser permission is requested solely after the visitor's click. */
export function AutomaticSearchGps({ onLocated }: { onLocated: (area: CustomerArea) => void }) {
  return <CustomerLocationButton autoIfGranted={true} compact onLocated={onLocated} />;
}
