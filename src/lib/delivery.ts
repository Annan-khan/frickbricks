export type DeliveryZoneKey = 'dhaka' | 'dhaka_sub' | 'outside_dhaka';

export interface DeliveryOption {
  key: DeliveryZoneKey;
  label: string;
  description: string;
  charge: number;
}

export const DELIVERY_OPTIONS: DeliveryOption[] = [
  {
    key: 'dhaka',
    label: 'Dhaka',
    description: 'Inside Dhaka City',
    charge: 70,
  },
  {
    key: 'dhaka_sub',
    label: 'Dhaka Sub',
    description: 'Dhaka Sub-urban Area (Savar, Narayanganj, Keraniganj)',
    charge: 80,
  },
  {
    key: 'outside_dhaka',
    label: 'Outside Dhaka',
    description: 'All Other Districts',
    charge: 120,
  },
];

export function getDeliveryOption(zone?: string | null): DeliveryOption {
  const normalized = (zone || '').trim().toLowerCase();
  const match = DELIVERY_OPTIONS.find(
    (opt) =>
      opt.key === normalized ||
      opt.label.toLowerCase() === normalized ||
      opt.description.toLowerCase() === normalized
  );
  return match || DELIVERY_OPTIONS[0];
}
