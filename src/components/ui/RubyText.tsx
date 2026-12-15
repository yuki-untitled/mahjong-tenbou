import { type FC, Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { parseReading } from '../../lib/yaku-list';

/**
 * 名前を表示する。言語が日本語で、読み（`{漢字|カタカナ}` の表記）があるときは、漢字の上にカタカナのルビを付ける。
 * 日本語以外の言語では、ルビを付けない。
 */
// 仕様: docs/spec/yaku-list.md#役名の読み方ルビ
export const RubyText: FC<{ name: string; reading?: string | undefined }> = ({
  name,
  reading
}) => {
  const { i18n } = useTranslation();
  if (reading === undefined || !i18n.language.startsWith('ja'))
    return <>{name}</>;
  return (
    <>
      {parseReading(reading).map((segment, i) =>
        segment.ruby === undefined ? (
          <Fragment key={i}>{segment.text}</Fragment>
        ) : (
          <ruby key={i}>
            {segment.text}
            <rp>(</rp>
            <rt className="font-normal">{segment.ruby}</rt>
            <rp>)</rp>
          </ruby>
        )
      )}
    </>
  );
};
