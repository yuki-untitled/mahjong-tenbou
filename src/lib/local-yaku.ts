// ローカル役の一覧（名前・飜数・読み・牌の例）。役の判定は hora/local.ts。
// 仕様: docs/spec/local-yaku.md#役の表

/** 飜数の種類。`menzen` は門前のみ。 */
export type LocalHan =
  | { kind: 'fixed'; han: number }
  | { kind: 'kui'; menzen: number; open: number }
  | { kind: 'menzen-only'; han: number }
  | { kind: 'yakuman' };

const fixed = (han: number) => ({ kind: 'fixed', han }) as const;
const kui = (menzen: number, open: number) =>
  ({ kind: 'kui', menzen, open }) as const;
const menzen = (han: number) => ({ kind: 'menzen-only', han }) as const;
const yakuman = { kind: 'yakuman' } as const;

export interface LocalYakuInfo {
  han: LocalHan;
  /** 日本語の役名の読み。`{漢字|カタカナ}` の部分にルビを付ける。 */
  reading: string;
  /** 和了形の例。場風は東・自風は南で、手牌は和了牌を除く 13 枚。 */
  example?: { hand: string; hora: string };
  /** 3 人麻雀では作れない（2〜8 萬か、萬子の順子が要る） */
  yonmaOnly?: true;
}

const info = (
  han: LocalHan,
  reading: string,
  hand?: string,
  hora?: string,
  yonmaOnly?: true
): LocalYakuInfo => ({
  han,
  reading,
  ...(hand === undefined || hora === undefined
    ? {}
    : { example: { hand, hora } }),
  ...(yonmaOnly ? { yonmaOnly } : {})
});

/** ルールで切り替えられるローカル役（オープン立直は、ルールの別の項目）。並びは、表示の順。 */
export const localYakuTable = {
  // 刻子・順子の役
  sanrenko: info(fixed(2), '{三連刻|サンレンコー}', '222333444p78s99s', '6s'),
  surenko: info(yakuman, '{四連刻|スーレンコー}', '222333444555p9s', '9s'),
  'isshoku-sanjun': info(
    menzen(3),
    '{一色三順|イーソーサンジュン}',
    '222333444p78s99s',
    '6s'
  ),
  'isshoku-yonjun': info(
    yakuman,
    '{一色四順|イーソースージュン}',
    '222233334444p9s',
    '9s'
  ),
  sanfonko: info(fixed(2), '{三風刻|サンプーコー}', '111222333z45p99s', '6p'),
  'otakaze-sanko': info(fixed(3), '{客風三刻|オタカゼサンコー}'),
  suutsuko: info(yakuman, '{四字刻|スーツーコー}', '111333555777z9p', '9p'),
  'sanshoku-renko': info(
    fixed(2),
    '{三色連刻|サンショクレンコー}',
    '111m222p333s45p99s',
    '6p'
  ),
  chosanko: info(fixed(2), '{頂三刻|チョウサンコー}', '111555999p23s44s', '1s'),
  chopaiko: info(fixed(2), '{跳牌刻|チョウパイコー}', '111333555p78s99s', '6s'),
  sujipaiko: info(fixed(2), '{筋牌刻|スジパイコー}', '222555888p34s99s', '5s'),
  nidoko: info(fixed(2), '{二同刻|リャンドーコー}', '222p222s456p78s99s', '6s'),
  shotate: info(fixed(2), '{小|ショー}タテ', '999p999s234p78s99m', '6s'),
  kyandonho: info(
    kui(2, 1),
    '{鏡同和|キャンドンホー}',
    '234p234s789p45s11z',
    '6s'
  ),
  chinpeko: info(menzen(1), '{清盃口|チンペーコー}', '223344p223344s9s', '9s'),
  'shanron-chonchu': info(
    fixed(5),
    '{双竜争珠|シャンロンチョンチュ}',
    '123789m123789s5p',
    '5p',
    true
  ),
  'sanshoku-tsukan': info(
    kui(2, 1),
    '{三色通貫|サンショクツウカン}',
    '123m456p789s234p9s',
    '9s',
    true
  ),
  tanron: info(menzen(3), '{単竜|タンロン}', '123m456p789s111z9p', '9p', true),
  'ushin-tsukan': info(
    fixed(1),
    '{五心通貫|ウーシンツウカン}',
    '12346789p234s99s',
    '5p'
  ),
  kinmonkyo: info(yakuman, '{金門橋|キンモンキョウ}', '123345567789p9s', '9s'),
  // 牌の種類・特定の形の役
  umensai: info(fixed(2), '{五門斉|ウーメンサイ}', '111m234p567s111z5z', '5z'),
  tanhonho: info(
    kui(3, 2),
    '{断紅和|タンフォンホー}',
    '222444p234s66s88s',
    '8s'
  ),
  benikujaku: info(yakuman, '{紅孔雀|ベニクジャク}', '111555777999s7z', '7z'),
  koitten: info(yakuman, '{紅一点|コウイッテン}', '222333444s88s77z', '7z'),
  ryuisorin: info(
    yakuman,
    '{緑一色輪|リューイーソーリン}',
    '234666888s666z5s',
    '5s'
  ),
  heiiso: info(yakuman, '{黒一色|ヘイイーソー}', '222444888p111z3z', '3z'),
  hyakumangoku: info(
    yakuman,
    '{百万石|ヒャクマンゴク}',
    '666777888999m5m',
    '5m',
    true
  ),
  'ao-no-domon': info(
    yakuman,
    '{青|アオ}ノ{洞門|ドウモン}',
    '222444888p666z3z',
    '3z'
  ),
  'tohoku-jidoshado': info(
    yakuman,
    '{東北自動車道|トウホクジドウシャドウ}',
    '222444666p111z4z',
    '4z'
  ),
  'fuka-setsugetsu': info(
    yakuman,
    '{風花雪月|フウカセツゲツ}',
    '222z555p555z111p9s',
    '9s'
  ),
  'kacho-fugetsu': info(
    yakuman,
    '{花鳥風月|カチョウフウゲツ}',
    '555p111s222z111p9s',
    '9s'
  ),
  'tohoku-shinkansen': info(
    yakuman,
    '{東北新幹線|トウホクシンカンセン}',
    '123456789p11z44z',
    '4z'
  ),
  // 七対子の形・特殊な形の役
  'sangen-chitoi': info(
    fixed(1),
    '{三元七対子|サンゲンチートイツ}',
    '1199p11s556677z9s',
    '9s'
  ),
  'sushi-chitoi': info(
    fixed(1),
    '{四喜七対子|スーシーチートイツ}',
    '11223344z1199p5s',
    '5s'
  ),
  daichisei: info(yakuman, '{大七星|ダイチセイ}', '1122334455667z', '7z'),
  daisharin: info(yakuman, '{大車輪|ダイシャリン}', '2233445566778p', '8p'),
  daichikurin: info(yakuman, '{大竹林|ダイチクリン}', '2233445566778s', '8s'),
  daisurin: info(
    yakuman,
    '{大数隣|ダイスウリン}',
    '2233445566778m',
    '8m',
    true
  ),
  shosharin: info(yakuman, '{小車輪|ショウシャリン}', '1122334455667p', '7p'),
  'nanboku-senso': info(
    yakuman,
    '{南北戦争|ナンボクセンソウ}',
    '222444z1168s156p',
    '8p'
  ),
  'chiishin-uushii': info(
    yakuman,
    '{七星無靠|チーシンウーシー}',
    '1234567z147p258s',
    '9m'
  ),
  'chiiren-poto': info(yakuman, '{七連宝燈|チーレンポートウ}'),
  'paaren-poto': info(yakuman, '{八連宝燈|パーレンポートウ}'),
  // 第 1 ツモ・配牌の役
  'shisan-puto': info(yakuman, '{十三不塔|シーサンプトウ}'),
  'shisan-uushii': info(yakuman, '{十三無靠|シーサンウーシー}'),
  // 状況で決まる役
  'upin-kaiho': info(fixed(5), '{五筒開花|ウーピンカイホウ}'),
  'ryanzo-chankan': info(fixed(5), '{二索槍槓|リャンゾーチャンカン}'),
  'iipin-moyue': info(fixed(5), '{一筒摸月|イーピンモーユエ}'),
  'chupin-raoyui': info(fixed(5), '{九筒撈魚|チューピンラオユイ}'),
  'shiaru-raotai': info(fixed(1), '{十二落抬|シーアルラオタイ}'),
  'kinkei-dokuritsu': info(fixed(5), '{金鶏独立|キンケイドクリツ}'),
  'dokucho-kankosetsu': info(fixed(5), '{独釣寒江雪|ドクチョウカンコウセツ}'),
  renho: info(yakuman, '{人和|レンホー}'),
  'tokan-ho': info(yakuman, '{頭槓和|トウカンホー}'),
  kanfuri: info(fixed(1), '{槓振|カンフ}り'),
  'tsubame-gaeshi': info(fixed(1), '{燕返|ツバメガエ}し'),
  renkaiho: info(fixed(2), '{連開花|レンカイホウ}'),
  paarenchan: info(yakuman, '{八連荘|パーレンチャン}'),
  'pohoi-paarenchan': info(yakuman, '{破回八連荘|ポーホイパーレンチャン}'),
  // 和了の形がない役（点数計算はしない）
  manemangan: info(fixed(5), '{真似満|マネマン}')
} as const satisfies Record<string, LocalYakuInfo>;

export type LocalYakuId = keyof typeof localYakuTable;

export const localYakuIds = Object.keys(localYakuTable) as LocalYakuId[];

export const isLocalYakuId = (name: string): name is LocalYakuId =>
  Object.hasOwn(localYakuTable, name);

/** 役の名前が、ローカル役（オープン立直を含む）か。縛りの判定に使う。 */
// 仕様: docs/spec/local-yaku.md#ローカル役縛り
export const isLocalYakuName = (name: string): boolean =>
  isLocalYakuId(name) ||
  name === 'open-riichi' ||
  name === 'double-open-riichi';

/** 指定した id を、重複なく、表の順に並べる。 */
export const sortLocalYaku = (ids: readonly unknown[]): LocalYakuId[] =>
  localYakuIds.filter(id => ids.includes(id));
