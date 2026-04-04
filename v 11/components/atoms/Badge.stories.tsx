import type { Meta, StoryObj } from '@storybook/react';
import { Badge } from './Badge';

const meta = {
  title: 'Atoms/Badge',
  component: Badge,
  tags: ['autodocs'],
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { children: 'Default' },
};

export const Primary: Story = {
  args: { variant: 'primary', children: 'Primary' },
};

export const Success: Story = {
  args: { variant: 'success', children: 'Live' },
};

export const Warning: Story = {
  args: { variant: 'warning', children: 'Training' },
};

export const Error: Story = {
  args: { variant: 'error', children: 'Offline' },
};

export const WithDot: Story = {
  args: { variant: 'success', children: 'Online', dot: true },
};

export const WithPulseDot: Story = {
  args: { variant: 'success', children: 'Live', dot: true, pulse: true },
};

export const AllVariants: Story = {
  args: { children: '' },
  render: () => (
    <div className="flex flex-wrap gap-2">
      {(['default', 'primary', 'success', 'warning', 'error', 'info', 'outline'] as const).map(v => (
        <Badge key={v} variant={v}>{v}</Badge>
      ))}
    </div>
  ),
};

export const WithDots: Story = {
  args: { children: '' },
  render: () => (
    <div className="flex flex-wrap gap-2">
      {(['success', 'warning', 'error', 'info'] as const).map(v => (
        <Badge key={v} variant={v} dot pulse>{v}</Badge>
      ))}
    </div>
  ),
};
