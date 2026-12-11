// Client-safe Rate Card types shared between the server-only initial fetch
// (lib/api/rate-cards.ts) and the client component that renders the table +
// add/edit form (components/settings/rate-card-panel.tsx).

export type ShipmentModeValue = "SEA" | "AIR" | "ROAD";
export type ContainerTypeValue = "FT20" | "FT40" | "FT40_HC";

export interface RateCard {
  id: string;
  origin: string;
  destination: string;
  mode: ShipmentModeValue;
  containerType: ContainerTypeValue | null;
  carrier: string | null;

  baseRate: number;
  fuelSurchargePercent: number;
  portCharges: number;
  marginPercent: number;
  currency: string;

  minUnits: number | null;
  maxUnits: number | null;

  transitDays: number | null;
  validFrom: string | null;
  validTo: string | null;

  isActive: boolean;
  notes: string | null;

  createdAt: string;
  updatedAt: string;
}

/** The subset of fields the add/edit form collects (everything else is server-assigned). */
export interface RateCardFormInput {
  origin: string;
  destination: string;
  mode: ShipmentModeValue;
  containerType: ContainerTypeValue | "" ;
  carrier: string;
  baseRate: string;
  fuelSurchargePercent: string;
  portCharges: string;
  marginPercent: string;
  currency: string;
  minUnits: string;
  maxUnits: string;
  transitDays: string;
  notes: string;
  isActive: boolean;
}
