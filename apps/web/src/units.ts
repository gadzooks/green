const KG_PER_LB = 0.45359237;
type Units = "lb" | "kg";

export const toKg = (value: number, units: Units) => (units === "lb" ? value * KG_PER_LB : value);

const ML_PER_OZ = 29.5735;
/** One tap of the water button. */
export const GLASS_ML = 250;
/** Water is shown in fluid ounces to people who use pounds. */
export const toMl = (value: number, units: Units) => (units === "lb" ? value * ML_PER_OZ : value);
export const fromMl = (ml: number, units: Units) => Math.round(units === "lb" ? ml / ML_PER_OZ : ml);
export const waterUnit = (units: Units) => (units === "lb" ? "oz" : "ml");

/** Rounded to one decimal, for display and form fields. */
export const fromKg = (kg: number, units: Units) => Math.round((units === "lb" ? kg / KG_PER_LB : kg) * 10) / 10;
