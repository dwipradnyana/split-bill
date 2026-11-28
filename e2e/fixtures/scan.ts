/** The §8 worked example as /api/scan returns it. */
export const WORKED_DRAFT = {
  place: "Warung X",
  date: "2026-11-20",
  currency: "IDR",
  currencyFromReceipt: true,
  items: [
    { name: "Nasi Goreng", quantity: 1, unitPrice: 50000 },
    { name: "Mie Ayam", quantity: 1, unitPrice: 30000 },
    { name: "Sate", quantity: 1, unitPrice: 40000 },
    { name: "Es Teh", quantity: 4, unitPrice: 5000, unsure: "quantity" },
  ],
  service: { amount: 7000, basisPoints: 500 },
  tax: { amount: 14700, basisPoints: 1000 },
  discounts: [],
  total: 161700,
};
