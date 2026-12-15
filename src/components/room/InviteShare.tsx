// 招待文のコピー・共有。
// 仕様: docs/spec/game-room.md#ルームの作成, docs/spec/bugs/room-invite-missing.md
import copy from 'copy-to-clipboard';
import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IoMdCopy } from 'react-icons/io';
import { MdIosShare } from 'react-icons/md';
import { inviteLink } from '../../lib/room/view';
import { Button } from '../ui/Button';
import { usePass } from './pass';

export const InviteShare: FC<{ code: string }> = ({ code }) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const pass = usePass(code);
  if (pass === null) return null;
  const base = `${location.origin}${location.pathname}`;
  const link = inviteLink(base, code, pass);
  const text = t('room.invite-text', { link, code, pass });
  const canShare = typeof navigator.share === 'function';
  return (
    <div className="flex flex-col gap-2 rounded-md border border-neutral-300 bg-white p-2 dark:border-neutral-700 dark:bg-black">
      <div className="font-bold">{t('room.invite')}</div>
      <pre className="whitespace-pre-wrap break-all font-sans text-sm">
        {text}
      </pre>
      <div className="flex gap-2">
        <Button
          onClick={() => {
            copy(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          <IoMdCopy />
          {copied ? t('room.copied') : t('room.copy')}
        </Button>
        {canShare && (
          <Button
            onClick={() => {
              navigator.share({ text }).catch(() => void 0);
            }}
          >
            <MdIosShare />
            {t('room.share')}
          </Button>
        )}
      </div>
    </div>
  );
};
