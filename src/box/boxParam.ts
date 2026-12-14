import { BOX_COUNT } from '../rules';

/** The box a `?box=` param names (1-based), as a 0-based index; Box 1 when missing or out of range. */
export function boxFromParam(param: string | null): number {
  const n = Number(param);
  return Number.isInteger(n) && n >= 1 && n <= BOX_COUNT ? n - 1 : 0;
}

/** The `?box=` param for a 0-based box. */
export function boxParam(box: number): string {
  return String(box + 1);
}
