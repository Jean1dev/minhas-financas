/** Validades oferecidas ao criar um token, em dias. Nulo: sem validade. */
export const TOKEN_VALIDITY_DAYS = [30, 90, 365, null] as const;

export type TokenValidityDays = (typeof TOKEN_VALIDITY_DAYS)[number];
