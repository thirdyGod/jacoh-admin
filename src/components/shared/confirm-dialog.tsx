'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AppButton } from './app-button';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'destructive' | 'primary';
  isLoading?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'destructive',
  isLoading = false,
}: ConfirmDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-white border-[#E6DCD0] p-6 rounded-xl">
        <DialogHeader className="flex flex-col gap-2">
          <div className="w-10 h-10 rounded-full bg-[#B3382C]/10 text-[#B3382C] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <DialogTitle className="text-lg font-bold text-[#5A1A2E]">{title}</DialogTitle>
          <DialogDescription className="text-sm text-[#6B5A5F]">{description}</DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-5 flex items-center justify-end gap-2.5">
          <AppButton variant="ghost" size="md" onClick={onClose} disabled={isLoading}>
            {cancelLabel}
          </AppButton>
          <AppButton
            variant={variant === 'destructive' ? 'destructive' : 'primary'}
            size="md"
            onClick={onConfirm}
            isLoading={isLoading}
          >
            {confirmLabel}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
