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
  extractInvite,
  isValidCode,
  isValidPass,
  normalizeCode,
  randomPass
} from '../../lib/room/view';
import { type Rule, resolveDefaultRule } from '../../lib/rule';
import { windsOf } from '../../lib/table';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { ConfigItem } from '../ui/ConfigItem';
import { RulePicker } from '../ui/RulePicker';
import { Segment } from '../ui/Segment';
import { Switch } from '../ui/Switch';
import { Confirm } from './Modal';
import { EmptyAvatar } from './SeatAvatar';
import { rememberPass } from './pass';
import { ErrorText, inputBaseClasses, inputClasses } from './ui';

export const Lobby: FC = () => {
  const { t } = useTranslation();
  const { state, invite } = useRoom();
  const [mode, setMode] = useState<'create' | 'join'>(
    invite === null ? 'create' : 'join'
  );
  // 招待を受け取ったら、参加の画面にする。仕様: docs/spec/pwa-invite-link.md
  const nonce = invite?.nonce ?? 0;
  useEffect(() => {
    if (nonce > 0) setMode('join');
  }, [nonce]);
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
      {mode === 'create' ? <CreateForm /> : <JoinForm key={nonce} />}
    </div>
  );
};

const CreateForm: FC = () => {
  const { t } = useTranslation();
  const { client } = useRoom();
  const [{ currentRule, savedRules, defaultRuleNames, profile }] = useStore();
  // ルームのルールと人数は、ここで選ぶ。計算画面のルールは変わらない。
  // 仕様: docs/spec/room-rule.md#ルーム作成画面
  const [rule, setRule] = useState<Rule>(currentRule);
  const players = rule.players;

  // 名前は、プロフィールの名前を入力済みにする。仕様: docs/spec/profile.md#対局ルームでの使い方
  const [name, setName] = useState(profile.name);
  const [seat, setSeat] = useState(0);
  const [pass, setPass] = useState(randomPass);
  const [length, setLength] = useState(defaultRoomConfig(rule).length);
  const [bustEnds, setBustEnds] = useState(rule.bustEnds);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chooseRule = (next: Rule) => {
    setRule(next);
    setBustEnds(next.bustEnds);
    if (next.players !== players) setSeat(0);
  };

  const config = { ...defaultRoomConfig(rule), length, bustEnds };
  // 「あり」になっている追加ルール。仕様: docs/spec/room-options.md#ルールの新しい項目
  const options = [
    ...(rule.riichiBelow1000 ? [t('settings.riichi-below-1000')] : []),
    ...(rule.warime ? [t('settings.warime')] : []),
    ...(rule.yakitoriPoints > 0
      ? [`${t('settings.yakitori-points')} ${rule.yakitoriPoints}`]
      : []),
    ...(rule.yakitoriPt > 0
      ? [`${t('settings.yakitori-pt')} ${rule.yakitoriPt}`]
      : [])
  ];
  const validConfig = validateRoomConfig(config) !== null;
  const trimmed = name.trim();
  const validName = trimmed.length >= 1 && [...trimmed].length <= nameMaxLength;
  const canCreate = validConfig && validName && isValidPass(pass) && !busy;

  const create = async () => {
    setBusy(true);
    setError(null);
    const r = await client.create({
      config,
      pass,
      name: trimmed,
      seat,
      ...(profile.icon === null ? {} : { icon: profile.icon })
    });
    setBusy(false);
    if (r.ok) rememberPass(r.value.code, pass);
    else setError(t(`room.errors.${r.error}`));
  };

  return (
    <div className="flex flex-col gap-3">
      <ConfigItem label={t('room.your-name')}>
        <input
          className={inputClasses}
          value={name}
          maxLength={nameMaxLength * 2}
          onChange={e => setName(e.target.value)}
        />
      </ConfigItem>
      <ConfigItem label={t('settings.room-players')}>
        <Segment
          items={([4, 3] as const).map(count =>
            t('settings.players-count', { count })
          )}
          index={players === 4 ? 0 : 1}
          onChange={i => {
            const next = i === 0 ? 4 : 3;
            if (next !== players)
              chooseRule(
                resolveDefaultRule(savedRules, defaultRuleNames, next).rule
              );
          }}
        />
      </ConfigItem>
      <ConfigItem label={t('settings.room-rule')}>
        <RulePicker
          rule={rule}
          savedRules={savedRules}
          defaultRuleNames={defaultRuleNames}
          onSelect={chooseRule}
        />
      </ConfigItem>
      {/* 選んだルールの値。ここでは変えられない（設定のルールで編集する）。 */}
      <dl
        data-room-rule-summary
        className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-sm text-neutral-700 dark:text-neutral-300"
      >
        <dt>{t('room.start-points')}</dt>
        <dd className="text-right">{rule.startPoints}</dd>
        <dt>{t('room.return-points')}</dt>
        <dd className="text-right">{rule.returnPoints}</dd>
        <dt>{t('room.uma')}</dt>
        <dd className="text-right">
          {rule.uma.map(u => (u > 0 ? `+${u}` : String(u))).join(' ')}
        </dd>
        <dt>{t('room.noten-penalty')}</dt>
        <dd className="text-right">{rule.notenPenalty}</dd>
      </dl>
      {options.length > 0 && (
        <div
          data-room-options-summary
          className="text-sm text-neutral-700 dark:text-neutral-300"
        >
          {options.join(' · ')}
        </div>
      )}
      <div className="flex min-h-11 items-center gap-3">
        <span className="flex-1">{t('room.bust-ends')}</span>
        <Switch
          checked={bustEnds}
          label={t('room.bust-ends')}
          onChange={setBustEnds}
        />
      </div>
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
  icons: (string | null)[];
  started: boolean;
}

const JoinForm: FC = () => {
  const { t } = useTranslation();
  const { client, invite, clearInvite } = useRoom();
  const [{ profile }] = useStore();
  // 入力の途中では、入力欄の中身を書き換えない（変換中の文字が重複するため）。
  // 大文字にそろえた値は、確認・参加のときに使う。
  // 仕様: docs/spec/bugs/room-code-duplicate-input.md
  const [rawCode, setRawCode] = useState(invite?.code ?? '');
  const code = normalizeCode(rawCode);
  const [pass, setPass] = useState(invite?.pass ?? '');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [name, setName] = useState(profile.name);
  const [takeover, setTakeover] = useState<number | null>(null);
  // 席に着かず、点数を表示するだけの端末として入る。仕様: docs/spec/room-display.md#参加
  const [displayOnly, setDisplayOnly] = useState(false);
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
      // 引き継ぐときに名前が空なら、席の名前とアイコンのままにする。
      ...(take ? { takeover: true } : {}),
      ...(!take || validName
        ? {
            name: name.trim(),
            ...(profile.icon === null ? {} : { icon: profile.icon })
          }
        : {})
    });
    setBusy(false);
    if (r.ok) {
      rememberPass(code, pass);
      clearInvite();
    } else {
      setTakeover(null);
      // 一覧が古いので、取り直す。仕様: docs/spec/game-room.md#参加
      if (r.error === 'seat-taken') {
        const latest = await client.preview(code, pass);
        if (latest.ok) setPreview(latest.value);
      }
      setError(t(`room.errors.${r.error}`));
    }
  };

  const trimmed = name.trim();
  const validName = trimmed.length >= 1 && [...trimmed].length <= nameMaxLength;

  const joinAsDisplay = async () => {
    setBusy(true);
    setError(null);
    const r = await client.join({ code, pass, display: true });
    setBusy(false);
    if (r.ok) {
      rememberPass(code, pass);
      clearInvite();
    } else {
      setError(t(`room.errors.${r.error}`));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <ConfigItem label={t('room.room-code')}>
        <input
          className={`${inputClasses} font-mono uppercase`}
          value={rawCode}
          maxLength={500}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          disabled={preview !== null}
          onChange={e => setRawCode(e.target.value)}
          onPaste={e => {
            // 招待リンクを含む文を貼り付けたときだけ、コードと合言葉を取り出す。
            // 仕様: docs/spec/pwa-invite-link.md#招待文の貼り付けで入力する
            const v = extractInvite(e.clipboardData.getData('text'));
            if (v === null) return;
            e.preventDefault();
            setRawCode(v.code);
            if (v.pass !== '') setPass(v.pass);
          }}
        />
        {preview === null && (
          <div data-paste-hint className="mt-1 text-sm opacity-70">
            {t('room.paste-hint')}
          </div>
        )}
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
      {preview === null && (
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-bold">{t('room.display-join')}</div>
            <div className="text-sm opacity-70">
              {t('room.display-join-caption')}
            </div>
          </div>
          <Switch
            checked={displayOnly}
            label={t('room.display-join')}
            onChange={setDisplayOnly}
          />
        </div>
      )}
      <ErrorText error={error} />
      {preview === null ? (
        <Button
          disabled={busy || !isValidCode(code) || !isValidPass(pass)}
          onClick={() => (displayOnly ? joinAsDisplay() : check())}
        >
          {displayOnly ? t('room.display-join-action') : t('room.check-room')}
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
                  <div className="flex min-w-0 items-center gap-2">
                    {m === null ? (
                      <EmptyAvatar size="2.25rem" />
                    ) : (
                      <Avatar
                        name={m}
                        icon={preview.icons[i] ?? null}
                        size="2.25rem"
                      />
                    )}
                    <div>
                      {t(
                        `table-settings.${windsOf(preview.players as 3 | 4)[i] ?? 'east'}`
                      )}
                      {' · '}
                      {m ?? (
                        <span className="opacity-60">
                          {t('room.empty-seat')}
                        </span>
                      )}
                    </div>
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
          message={`${t('room.take-over-message', {
            name: preview?.members[takeover] ?? ''
          })}${
            validName && trimmed !== preview?.members[takeover]
              ? ` ${t('room.take-over-rename', { name: trimmed })}`
              : ''
          }`}
          confirmLabel={t('room.take-over')}
          busy={busy}
          onConfirm={() => join(takeover, true)}
          onClose={() => setTakeover(null)}
        />
      )}
    </div>
  );
};
