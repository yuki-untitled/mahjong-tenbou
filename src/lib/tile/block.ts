import type { TileCountsIndex } from '.';

export interface Block {
  type: 'kotsu' | 'shuntsu' | 'ryammen' | 'penchan' | 'kanchan' | 'toitsu';
  tile: TileCountsIndex;
}
