// ルームの作成と参加。
// 仕様: docs/spec/game-room.md#ルームの作成, #参加
import { type FC, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdRefresh } from 'react-icons/md';
import { useRoom } from '../../contexts/room';
import { useStore } from '../../contexts/store';
import { defaultRoomConfig, validateRoomConfig } from '../../lib/room/engine';
import { nameMaxLength } from '../../lib/room/types';
import {
  isValidCode,
  isValidPass,
  normalizeCode,
  randomPass
} from '../../lib/room/view';
import { findRuleName } from '../../lib/rule';
import { windsOf } from '../../lib/table';
import { Button } from '../ui/Button';
import { ConfigItem } from '../ui/ConfigItem';
import { Segment } from '../ui/Segment';
import { Confirm } from './Modal';
import { rememberPass } from './pass';
import { ErrorText, inputBaseClasses, inputClasses } from './ui';

export const Lobby: FC = () => {
  const { t } = useTranslation();
  const { state, invite } = useRoom();
  const [mode, setMode] = useState<'create' | 'join'>(
    invite === null ? 'create' : 'join'
  );
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]">
      {state.lost !== null && (
        <div className="rounded-md bg-amber-100 p-2 text-amber-900 dark:bg-amber-900 dark:text-amber-100">
          {t(`room.lost-${state.lost}`)}
        </div>
      )}
      <Segment
        items={[t('room.create-room'), t('room.join-room')]}
        index={mode === 'create' ? 0 : 1}
        onChange={i => setMode(i === 0 ? 'create' : 'join')}
      />
      {mode === 'create' ? <CreateForm /> : <JoinForm />}
    </div>
  );
};

const NumberField: FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  step?: number;
}> = ({ label, value, onChange, step = 100 }) => (
  <ConfigItem label={label}>
    <input
      type="number"
      inputMode="numeric"
      className={inputClasses}
      value={value}
      step={step}
      onChange={e => onChange(e.target.value)}
    />
  </ConfigItem>
);

const CreateForm: FC = () => {
  const { t } = useTranslation();
  const { client } = useRoom();
  const [{ currentRule, savedRules }] = useStore();
  const defaults = defaultRoomConfig(currentRule);
  const players = currentRule.players;
  const ruleName =
    findRuleName(savedRules, currentRule) ?? t('settings.untitled-rule');

  const [name, setName] = useState('');
  const [seat, setSeat] = useState(0);
  const [pass, setPass] = useState(randomPass);
  const [length, setLength] = useState(defaults.length);
  const [start, setStart] = useState(String(defaults.startPoints));
  const [ret, setRet] = useState(String(defaults.returnPoints));
  const [uma, setUma] = useState(defaults.uma.map(String));
  const [noten, setNoten] = useState(String(defaults.notenPenalty));
  const [bustEnds, setBustEnds] = useState(defaults.bustEnds);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // メイン画面で選んでいる人数が変わったら、標準の設定に戻す。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 人数が変わったときだけ
  useEffect(() => {
    const d = defaultRoomConfig(currentRule);
    setStart(String(d.startPoints));
    setRet(String(d.returnPoints));
    setUma(d.uma.map(String));
    setNoten(String(d.notenPenalty));
    setSeat(0);
  }, [players]);

  const config = {
    rule: currentRule,
    length,
    startPoints: Number(start),
    returnPoints: Number(ret),
    uma: uma.map(Number),
    notenPenalty: Number(noten),
    bustEnds
  };
  const validConfig = validateRoomConfig(config) !== null;
  const trimmed = name.trim();
  const validName = trimmed.length >= 1 && [...trimmed].length <= nameMaxLength;
  const canCreate = validConfig && validName && isValidPass(pass) && !busy;

  const create = async () => {
    setBusy(true);
    setError(null);
    const r = await client.create({ config, pass, name: trimmed, seat });
    setBusy(false);
    if (r.ok) rememberPass(r.value.code, pass);
    else setError(t(`room.errors.${r.error}`));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="text-sm text-neutral-600 dark:text-neutral-400">
        {t('room.rule-fixed', { rule: ruleName })}
        {' · '}
        {t('settings.players-count', { count: players })}
      </div>
      <ConfigItem label={t('room.your-name')}>
        <input
          className={inputClasses}
          value={name}
          maxLength={nameMaxLength * 2}
          onChange={e => setName(e.target.value)}
        />
      </ConfigItem>
      <ConfigItem label={t('room.your-seat')}>
        <Segment
          items={windsOf(players).map(w => t(`table-settings.${w}`))}
          index={seat}
          onChange={setSeat}
        />
      </ConfigItem>
      <ConfigItem label={t('room.length')}>
        <Segment
          items={[t('room.tonpu'), t('room.tonnan')]}
          index={length === 'tonpu' ? 0 : 1}
          onChange={i => setLength(i === 0 ? 'tonpu' : 'tonnan')}
        />
      </ConfigItem>
      <div className="flex gap-2">
        <div className="flex-1">
          <NumberField
            label={t('room.start-points')}
            value={start}
            onChange={setStart}
          />
        </div>
        <div className="flex-1">
          <NumberField
            label={t('room.return-points')}
            value={ret}
            onChange={setRet}
          />
        </div>
      </div>
      <ConfigItem label={t('room.uma')}>
        <div className="flex gap-2">
          {uma.map((u, i) => (
            <input
              key={i}
              type="number"
              inputMode="numeric"
              className={inputClasses}
              value={u}
              aria-label={t('room.uma-rank', { count: i + 1 })}
              onChange={e =>
                setUma(uma.map((x, j) => (j === i ? e.target.value : x)))
              }
            />
          ))}
        </div>
      </ConfigItem>
      <NumberField
        label={t('room.noten-penalty')}
        value={noten}
        onChange={setNoten}
      />
      <ConfigItem label={t('room.bust-ends')}>
        <Segment
          items={[t('settings.off'), t('settings.on')]}
          index={bustEnds ? 1 : 0}
          onChange={i => setBustEnds(i === 1)}
        />
      </ConfigItem>
      <ConfigItem label={t('room.passphrase')}>
        {/* 仕様: docs/spec/bugs/room-passphrase-field.md */}
        <div className="flex items-stretch gap-2">
          <input
            className={`${inputBaseClasses} w-28 text-center font-mono tracking-widest`}
            inputMode="numeric"
            maxLength={4}
            value={pass}
            onChange={e => setPass(e.target.value.replace(/\D/g, ''))}
          />
          <Button
            title={t('room.regenerate')}
            label={t('room.regenerate')}
            onClick={() => setPass(randomPass())}
          >
            <MdRefresh size="1.25rem" />
          </Button>
          {/* 合言葉の隣に置いて、スクロールなしで作れるようにする。仕様: docs/spec/game-room.md#ルームの作成 */}
          <div className="flex-1 [&>button]:w-full [&>button]:justify-center">
            <Button disabled={!canCreate} onClick={create}>
              {t('room.create-room')}
            </Button>
          </div>
        </div>
      </ConfigItem>
      {!validConfig && (
        <div className="text-red-600 dark:text-red-400">
          {t('room.invalid-config')}
        </div>
      )}
      <ErrorText error={error} />
    </div>
  );
};

interface Preview {
  players: number;
  members: (string | null)[];
  started: boolean;
}

const JoinForm: FC = () => {
  const { t } = useTranslation();
  const { client, invite, clearInvite } = useRoom();
  // 入力の途中では、入力欄の中身を書き換えない（変換中の文字が重複するため）。
  // 大文字にそろえた値は、確認・参加のときに使う。
  // 仕様: docs/spec/bugs/room-code-duplicate-input.md
  const [rawCode, setRawCode] = useState(invite?.code ?? '');
  const code = normalizeCode(rawCode);
  const [pass, setPass] = useState(invite?.pass ?? '');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [name, setName] = useState('');
  const [takeover, setTakeover] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = async (c = code, p = pass) => {
    setBusy(true);
    setError(null);
    const r = await client.preview(c, p);
    setBusy(false);
    if (r.ok) {
      setPreview(r.value);
    } else {
      setPreview(null);
      setError(t(`room.errors.${r.error}`));
    }
  };

  // 参加リンクで開いたときは、入力済みの内容をそのまま確認する。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 最初の 1 回だけ
  useEffect(() => {
    if (invite !== null && isValidCode(invite.code) && isValidPass(invite.pass))
      void check(invite.code, invite.pass);
  }, []);

  const join = async (s: number, take: boolean) => {
    setBusy(true);
    setError(null);
    const r = await client.join({
      code,
      pass,
      seat: s,
      ...(take ? { takeover: true } : { name: name.trim() })
    });
    setBusy(false);
    if (r.ok) {
      rememberPass(code, pass);
      clearInvite();
    } else {
      setTakeover(null);
      setError(t(`room.errors.${r.error}`));
    }
  };

  const trimmed = name.trim();
  const validName = trimmed.length >= 1 && [...trimmed].length <= nameMaxLength;

  return (
    <div className="flex flex-col gap-3">
      <ConfigItem label={t('room.room-code')}>
        <input
          className={`${inputClasses} font-mono uppercase`}
          value={rawCode}
          maxLength={16}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          disabled={preview !== null}
          onChange={e => setRawCode(e.target.value)}
        />
      </ConfigItem>
      <ConfigItem label={t('room.passphrase')}>
        <input
          className={inputClasses}
          inputMode="numeric"
          maxLength={4}
          value={pass}
          disabled={preview !== null}
          onChange={e => setPass(e.target.value.replace(/\D/g, ''))}
        />
      </ConfigItem>
      <ErrorText error={error} />
      {preview === null ? (
        <Button
          disabled={busy || !isValidCode(code) || !isValidPass(pass)}
          onClick={() => check()}
        >
          {t('room.check-room')}
        </Button>
      ) : (
        <>
          <ConfigItem label={t('room.your-name')}>
            <input
              className={inputClasses}
              value={name}
              maxLength={nameMaxLength * 2}
              onChange={e => setName(e.target.value)}
            />
          </ConfigItem>
          <ConfigItem label={t('room.choose-seat')}>
            <div className="flex flex-col gap-1">
              {preview.members.map((m, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-2 rounded-md border border-neutral-300 bg-white p-2 dark:border-neutral-700 dark:bg-black"
                >
                  <div>
                    {t(
                      `table-settings.${windsOf(preview.players as 3 | 4)[i] ?? 'east'}`
                    )}
                    {' · '}
                    {m ?? (
                      <span className="opacity-60">{t('room.empty-seat')}</span>
                    )}
                  </div>
                  {m === null ? (
                    <Button
                      disabled={busy || !validName}
                      onClick={() => join(i, false)}
                    >
                      {t('room.sit')}
                    </Button>
                  ) : (
                    <Button disabled={busy} onClick={() => setTakeover(i)}>
                      {t('room.take-over')}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </ConfigItem>
          <Button onClick={() => setPreview(null)}>{t('room.back')}</Button>
        </>
      )}
      {takeover !== null && (
        <Confirm
          title={t('room.take-over-title')}
          message={t('room.take-over-message', {
            name: preview?.members[takeover] ?? ''
          })}
          confirmLabel={t('room.take-over')}
          busy={busy}
          onConfirm={() => join(takeover, true)}
          onClose={() => setTakeover(null)}
        />
      )}
    </div>
  );
};
