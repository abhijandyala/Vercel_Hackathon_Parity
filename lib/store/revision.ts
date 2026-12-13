/**
 * Which build of the sample store this is. The frozen baseline is B1.
 * Person 3's isolated copy sets NEXT_PUBLIC_STORE_REVISION (P0, P1, ...) on each preview,
 * so every quote and page says exactly which revision produced it.
 */
export const STORE_REVISION = process.env.NEXT_PUBLIC_STORE_REVISION ?? 'B1'
