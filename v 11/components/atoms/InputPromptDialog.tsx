import React, { useEffect, useState } from 'react';
import Modal from './Modal';

interface InputPromptDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  inputLabel: string;
  inputPlaceholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
  onConfirm: (value: string) => void | Promise<void>;
  onClose: () => void;
}

const InputPromptDialog: React.FC<InputPromptDialogProps> = ({
  isOpen,
  title,
  message,
  inputLabel,
  inputPlaceholder,
  initialValue = '',
  confirmLabel = 'Continue',
  cancelLabel = 'Cancel',
  isLoading = false,
  onConfirm,
  onClose,
}) => {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (isOpen) {
      setValue(initialValue);
    }
  }, [isOpen, initialValue]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle="Input required"
      size="sm"
      persistent={isLoading}
      footer={(
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-semibold rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => void onConfirm(value.trim())}
            disabled={isLoading || !value.trim()}
            className="px-4 py-2 text-sm font-semibold rounded-lg text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-60"
          >
            {isLoading ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      )}
    >
      <div className="space-y-3">
        <p className="text-sm text-gray-300 leading-relaxed">{message}</p>
        <label className="block text-xs font-bold uppercase tracking-wider text-gray-400" htmlFor="dialog-input">
          {inputLabel}
        </label>
        <input
          id="dialog-input"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={inputPlaceholder}
          className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm text-gray-900 dark:text-white"
        />
      </div>
    </Modal>
  );
};

export default InputPromptDialog;
