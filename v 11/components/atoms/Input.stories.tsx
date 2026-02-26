import type { Meta, StoryObj } from '@storybook/react';
import { Input } from './Input';

const meta = {
  title: 'Atoms/Input',
  component: Input,
  tags: ['autodocs'],
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    label: 'Email Address',
    placeholder: 'hello@coreply.ai',
    type: 'email',
  },
};

export const WithHint: Story = {
  args: {
    label: 'Workspace Name',
    placeholder: 'My Agency',
    hint: 'This will be visible to all team members.',
  },
};

export const WithError: Story = {
  args: {
    label: 'API Key',
    placeholder: 'sk-...',
    error: 'Invalid API key format.',
    defaultValue: 'wrong-key',
  },
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Input inputSize="sm" label="Small" placeholder="Small input" />
      <Input inputSize="md" label="Medium" placeholder="Medium input" />
      <Input inputSize="lg" label="Large" placeholder="Large input" />
    </div>
  ),
};

export const FullWidth: Story = {
  args: {
    label: 'Full Width Input',
    placeholder: 'Takes all available width',
    fullWidth: true,
  },
};
