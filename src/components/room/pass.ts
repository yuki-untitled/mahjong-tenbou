// 招待文を後から作り直せるように、合言葉をこの端末にだけ保存する。サーバーには保存しない。
// 仕様: docs/spec/game-room.md#ルームの作成
const KEY = 'room-pass';

export const rememberPass = (code: string, pass: string): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, pass }));
  } catch {
    // 保存できなくても、対局には影響しない。
  }
};

export const recallPass = (code: string): string | null => {
  try {
    const raw = localStorage.getItem(KEY);
    const v: unknown = raw === null ? null : JSON.parse(raw);
    if (
      typeof v === 'object' &&
      v !== null &&
      (v as { code?: unknown }).code === code &&
      typeof (v as { pass?: unknown }).pass === 'string'
    )
      return (v as { pass: string }).pass;
  } catch {
    // 読めなければ、無いものとして扱う。
  }
  return null;
};
