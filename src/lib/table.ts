/** 風の並び（起家から。席の番号もこの順）。 */
export const winds = ['east', 'south', 'west', 'north'] as const;
export type Wind = (typeof winds)[number];

/** 人数ごとの、使える風。3 人麻雀に北家・北場はない。 */
export const windsOf = (players: 3 | 4): readonly Wind[] =>
  winds.slice(0, players);

export interface Table {
  round: Wind;
  seat: Wind;
  continue: number;
  deposit: number;
}
