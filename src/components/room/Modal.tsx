import { type FC, type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';

interface ModalProps {
  title: ReactNode;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
}

export const Modal: FC<ModalProps> = ({ title, onClose, children, footer }) => {
  const { t } = useTranslation();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-2 sm:items-center"
      onClick={onClose}
      onKeyDown={() => void 0}
      role="presentation"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-md bg-white p-4 text-neutral-900 shadow-lg dark:bg-neutral-900 dark:text-neutral-100"
        onClick={e => e.stopPropagation()}
        onKeyDown={() => void 0}
        // biome-ignore lint/a11y/useSemanticElements: 独自の重ね表示にするため
        role="dialog"
        aria-modal="true"
      >
        <div className="text-lg font-bold">{title}</div>
        {children}
        <div className="flex flex-wrap justify-end gap-2">
          {footer}
          <Button onClick={onClose}>{t('room.close')}</Button>
        </div>
      </div>
    </div>
  );
};

interface ConfirmProps {
  title: ReactNode;
  message?: ReactNode;
  confirmLabel: ReactNode;
  danger?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

/** 確認の表示。 */
export const Confirm: FC<ConfirmProps> = ({
  title,
  message,
  confirmLabel,
  danger = false,
  busy = false,
  error = null,
  onConfirm,
  onClose
}) => (
  <Modal
    title={title}
    onClose={onClose}
    footer={
      <Button
        color={danger ? 'danger' : 'none'}
        disabled={busy}
        onClick={onConfirm}
      >
        {confirmLabel}
      </Button>
    }
  >
    {message !== undefined && <div>{message}</div>}
    {error !== null && (
      <div className="text-red-600 dark:text-red-400">{error}</div>
    )}
  </Modal>
);
