'use client';

import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

type BlockUserDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  confirming?: boolean;
  onConfirm: () => void | Promise<void>;
};

export function BlockUserDialog({
  open,
  onOpenChange,
  confirming,
  onConfirm,
}: BlockUserDialogProps) {
  const { t } = useTranslation('social');
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('blockConfirmTitle')}
      description={t('blockConfirmBody')}
      confirmLabel={t('block')}
      tone="danger"
      confirming={confirming}
      onConfirm={onConfirm}
    />
  );
}