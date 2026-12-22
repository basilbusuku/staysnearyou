const locations = [
  [
    "Nairobi",
    "Kilimani|Westlands|Kileleshwa|Lavington|Karen|Riverside|Upper Hill|Kitisuru",
    [0, 6, 3, 1, 5, 4, 29, 7],
    -1.286,
    36.81,
  ],
  [
    "Diani Beach",
    "Galu|Diani|Tiwi|Diani|Galu|Diani|Tiwi|Diani",
    [13, 8, 10, 9, 14, 12, 23, 15],
    -4.32,
    39.56,
  ],
  [
    "Naivasha",
    "Kongoni|Moi South Lake|Karagita|Lake View|Kabati|Malewa|Kinamba|Longonot",
    [16, 19, 11, 20, 18, 22, 2, 17],
    -0.72,
    36.43,
  ],
  [
    "Mombasa",
    "Nyali|Bamburi|Shanzu|Tudor|Kizingo|Mtwapa|Nyali|Shanzu",
    [28, 31, 24, 15, 23, 3, 8, 6],
    -4.03,
    39.71,
  ],
] as const;

export const cities: string[] = locations.map((l) => l[0]);
export const stays: Stay[] = locations.flatMap(
  ([city, areas, pics, lat, lng], row) =>
    pics.map((photo, i) => {
      const area = areas.split("|")[i];
      const kind = [
        [
          "Apartment",
          "Loft",
          "Studio",
          "Apartment",
          "Home",
          "Condo",
          "Apartment",
          "Villa",
        ],
        [
          "Resort",
          "Villa",
          "Cottage",
          "Villa",
          "House",
          "Villa",
          "Apartment",
          "Suite",
        ],
        [
          "Cabin",
          "Cottage",
          "Villa",
          "Cabin",
          "House",
          "Home",
          "Villa",
          "Cottage",
        ],
        [
          "Apartment",
          "Studio",
          "Suite",
          "Suite",
          "Villa",
          "Condo",
          "Villa",
          "Apartment",
        ],
      ][row][i];
      const rate =
        [4500, 6200, 3800, 5600, 12500, 7200, 4900, 14500][i] + row * 800;
      return {
        id: row * 8 + i,
        city,
        area,
        photo,
        kind,
        rate,
        monthly: rate * 18,
        guests: [4, 2, 2, 4, 6, 4, 4, 8][i],
        name: kind + " in " + area,
        host: [
          "Amina",
          "Brian",
          "Wambui",
          "Ali",
          "Grace",
          "David",
          "Leila",
          "Joy",
        ][i],
        rating: [4.96, 4.91, 4.88, 4.97, 4.99, 4.92, 4.89, 4.94][i],
        position: [
          lat +
            [
              [-0.008, 0.019, 0.006, 0.008, -0.058, 0.018, -0.015, 0.064],
              [-0.045, 0.018, 0.06, 0.009, -0.038, 0.023, 0.065, -0.012],
              [-0.1, -0.045, -0.034, 0.008, 0.005, 0.085, 0.04, -0.17],
              [-0.006, 0.032, 0.065, -0.013, -0.043, 0.082, 0.005, 0.06],
            ][row][i],
          lng +
            [
              [-0.024, -0.002, -0.029, -0.048, -0.102, -0.019, 0.001, -0.043],
              [-0.014, 0.018, 0.027, 0.013, -0.009, 0.019, 0.026, 0.002],
              [-0.14, -0.025, 0.015, 0.02, 0.011, -0.04, 0.038, 0.06],
              [-0.005, 0.012, 0.037, -0.04, -0.045, 0.034, 0.003, 0.035],
            ][row][i],
        ] as [number, number],
      };
    }),
);
export type Stay = {
  id: number;
  city: string;
  area: string;
  name: string;
  host: string;
  rating: number;
  rate: number;
  monthly: number;
  guests: number;
  kind: string;
  position: [number, number];
  photo: number | string;
  photos?: string[];
  live?: boolean;
  rules?: string;
  description?: string;
  bedrooms?: number;
  beds?: number;
  baths?: number;
  amenities?: string[];
  blocks?: Range[];
  stale?: boolean;
  verified?: boolean;
  featuredUntil?: string | null;
};
export type Range = [string, string];
export const money = (value: number) => "KSh " + value.toLocaleString("en-KE");
export function price(stay: Stay, long: boolean) {
  const monthly = !stay.rate || (long && !!stay.monthly);
  return money(monthly ? stay.monthly : stay.rate) + (monthly ? " / month" : " / night");
}
export const dateKey = (date = new Date()) =>
  date.toLocaleDateString("sv-SE", { timeZone: "Africa/Nairobi" });
export const pretty = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
export const plusDays = (start: string, n: number) =>
  dateKey(new Date(Date.parse(start + "T12:00:00Z") + n * 86400000));
export function overlaps(blocks: Range[], start: string, end: string) {
  return blocks.some(([a, b]) => start < b && end > a);
}
