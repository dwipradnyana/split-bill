/** Test fixtures shared by the scan tests. */

/** The §8 worked example as the model would return it. */
export const WORKED_REPLY = {
  place: "Warung X",
  date: "2026-11-20",
  currency: "IDR",
  items: [
    { name: "Nasi Goreng", quantity: 1, unitPrice: 50000 },
    { name: "Mie Ayam", quantity: 1, unitPrice: 30000 },
    { name: "Sate", quantity: 1, unitPrice: 40000 },
    { name: "Es Teh", quantity: 4, unitPrice: 5000, unsure: "quantity" },
  ],
  service: { amount: 7000, percent: 5 },
  tax: { amount: 14700, percent: 10 },
  discounts: [],
  total: 161700,
};
