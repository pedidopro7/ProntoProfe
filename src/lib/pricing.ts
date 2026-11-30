export type Plan = { id: string; price_cents: number; max_grades: number; dual_position_addon_cents: number; interval: string };
export type Coupon = { percent_off: number | null; amount_off_cents: number | null; is_active: boolean; valid_from: string | null; valid_until: string | null; max_redemptions: number | null; redemptions: number };

export function couponUsable(c: Coupon | null, now = new Date()) {
  if (!c || !c.is_active) return false;
  if (c.valid_from && new Date(c.valid_from) > now) return false;
  if (c.valid_until && new Date(c.valid_until) < now) return false;
  if (c.max_redemptions != null && c.redemptions >= c.max_redemptions) return false;
  return true;
}

/** Preço final em centavos: plano + adicional de acúmulo (se configurado) − cupom. Nunca negativo. */
export function finalPrice(plan: Plan, gradesCount: number, coupon: Coupon | null) {
  let cents = plan.price_cents + (gradesCount > 1 ? plan.dual_position_addon_cents : 0);
  if (couponUsable(coupon)) {
    if (coupon!.percent_off) cents = Math.round(cents * (1 - Number(coupon!.percent_off) / 100));
    if (coupon!.amount_off_cents) cents -= coupon!.amount_off_cents;
  }
  return Math.max(0, cents);
}
