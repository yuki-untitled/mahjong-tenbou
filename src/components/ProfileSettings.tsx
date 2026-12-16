// プロフィール（名前とアイコン画像）の設定。
// 仕様: docs/spec/profile.md#プロフィールの詳細
import { type ChangeEvent, type FC, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import { type Profile, limitName, profileName } from '../lib/profile';
import { IconCropper } from './IconCropper';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { SettingsGroup } from './ui/SettingsList';

export const ProfileSettings: FC = () => {
  const { t } = useTranslation();
  const [{ profile }, dispatch] = useStore();
  // 入力欄の中身は、保存する値（前後の空白を除いたもの）とは別に持つ。
  const [name, setName] = useState(profile.name);
  const composing = useRef(false);
  const file = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);

  const save = (next: Profile) =>
    dispatch({ type: 'set-profile', payload: next });

  const changeName = (text: string) => {
    // 日本語などの変換中は、欄の中身を書き換えない。
    const shown = composing.current ? text : limitName(text);
    setName(shown);
    save({ ...profile, name: profileName(shown) });
  };

  useEffect(() => {
    if (photo === null) return;
    return () => URL.revokeObjectURL(photo.src);
  }, [photo]);

  const choose = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    // 同じ写真を選び直せるように、欄を空にする。
    e.target.value = '';
    if (selected === undefined) return;
    setFailed(false);
    const image = new Image();
    const url = URL.createObjectURL(selected);
    const fail = () => {
      URL.revokeObjectURL(url);
      setFailed(true);
    };
    image.onload = () =>
      image.naturalWidth > 0 && image.naturalHeight > 0
        ? setPhoto(image)
        : fail();
    image.onerror = fail;
    image.src = url;
  };

  return (
    <div className="flex flex-col gap-3">
      <SettingsGroup>
        <div className="flex flex-col items-center gap-3 p-4">
          <button
            type="button"
            data-profile-icon
            className="rounded-full transition active:opacity-60"
            aria-label={t('profile.choose')}
            onClick={() => file.current?.click()}
          >
            <Avatar name={profile.name} icon={profile.icon} size="7rem" />
          </button>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => file.current?.click()}>
              {t('profile.choose')}
            </Button>
            {profile.icon !== null && (
              <Button onClick={() => save({ ...profile, icon: null })}>
                {t('profile.remove')}
              </Button>
            )}
          </div>
          {failed && (
            <div className="text-sm text-red-700 dark:text-red-300">
              {t('profile.load-error')}
            </div>
          )}
          <input
            ref={file}
            data-profile-file
            type="file"
            accept="image/*"
            className="hidden"
            onChange={choose}
          />
        </div>
        <label className="flex min-h-11 cursor-text flex-col gap-1.5 px-3 py-2">
          <span>{t('profile.name')}</span>
          <input
            type="text"
            data-profile-name
            className="min-h-11 rounded-md border border-neutral-300 bg-white px-2 transition focus:outline-none focus:ring-2 dark:border-neutral-700 dark:bg-black"
            value={name}
            onChange={e => changeName(e.target.value)}
            onCompositionStart={() => {
              composing.current = true;
            }}
            onCompositionEnd={e => {
              composing.current = false;
              changeName(e.currentTarget.value);
            }}
          />
        </label>
      </SettingsGroup>
      <p className="px-3 text-xs text-neutral-600 dark:text-neutral-400">
        {t('profile.note')}
      </p>
      {photo !== null && (
        <IconCropper
          image={photo}
          onDecide={icon => {
            if (icon === null) setFailed(true);
            else save({ ...profile, icon });
            setPhoto(null);
          }}
          onCancel={() => setPhoto(null)}
        />
      )}
    </div>
  );
};
