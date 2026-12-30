const KG_PER_LB = 0.45359237;
type Units = "lb" | "kg";

export const toKg = (value: number, units: Units) => (units === "lb" ? value * KG_PER_LB : value);

/** Rounded to one decimal, for display and form fields. */
export const fromKg = (kg: number, units: Units) => Math.round((units === "lb" ? kg / KG_PER_LB : kg) * 10) / 10;
