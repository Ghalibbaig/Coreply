import type { Meta, StoryObj } from '@storybook/react';
import React, { useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';

const meta = {
  title: 'Atoms/Modal',
  component: Modal,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
} satisfies Meta<typeof Modal>;

export default meta;
type Story = StoryObj<typeof meta>;

const ModalDemo = ({ size, title }: { size?: 'sm' | 'md' | 'lg' | 'xl' | 'full'; title?: string }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        Open {size ?? 'md'} Modal
      </Button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={title ?? 'Modal Title'}
        subtitle="Optional subtitle for context"
        size={size}
        footer={
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setOpen(false)}>Confirm</Button>
          </div>
        }
      >
        <p className="text-sm text-gray-400">
          This is the modal body content. You can place any React component here —
          forms, confirmations, media previews, etc.
        </p>
      </Modal>
    </>
  );
};

const noop = () => {};

export const Medium: Story = {
  args: { isOpen: false, onClose: noop, children: '' },
  render: () => <ModalDemo size="md" />,
};

export const Small: Story = {
  args: { isOpen: false, onClose: noop, children: '' },
  render: () => <ModalDemo size="sm" title="Confirm Action" />,
};

export const Large: Story = {
  args: { isOpen: false, onClose: noop, children: '' },
  render: () => <ModalDemo size="lg" title="Large Modal" />,
};

export const AllSizes: Story = {
  args: { isOpen: false, onClose: noop, children: '' },
  render: () => (
    <div className="flex flex-wrap gap-3">
      {(['sm', 'md', 'lg', 'xl'] as const).map(s => (
        <ModalDemo key={s} size={s} title={`${s.toUpperCase()} Modal`} />
      ))}
    </div>
  ),
};
