/** Injection tokens for collaborators that tests replace with doubles. */
export const STALWART = Symbol('STALWART');
export const CLOCK = Symbol('CLOCK');
export const DNS_QUERY = Symbol('DNS_QUERY');

export type Clock = () => Date;
