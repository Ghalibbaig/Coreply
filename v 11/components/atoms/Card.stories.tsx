import type { Meta, StoryObj } from '@storybook/react';
import { Card } from './Card';

const meta = {
  title: 'Atoms/Card',
  component: Card,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'raised', 'outline', 'ghost', 'glass'],
    },
    padding: {
      control: 'select',
      options: ['none', 'sm', 'md', 'lg'],
    },
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: (
      <div>
        <h3 className="text-sm font-bold text-white mb-1">Card Title</h3>
        <p className="text-xs text-gray-400">This is a default card with some content inside.</p>
      </div>
    ),
  },
};

export const Raised: Story = {
  args: {
    variant: 'raised',
    children: (
      <div>
        <h3 className="text-sm font-bold text-white mb-1">Raised Card</h3>
        <p className="text-xs text-gray-400">Elevated with shadow for emphasis.</p>
      </div>
    ),
  },
};

export const Glass: Story = {
  args: {
    variant: 'glass',
    children: (
      <div>
        <h3 className="text-sm font-bold text-white mb-1">Glass Card</h3>
        <p className="text-xs text-gray-400">Glass morphism variant.</p>
      </div>
    ),
  },
};

export const Hoverable: Story = {
  args: {
    hoverable: true,
    children: (
      <div>
        <h3 className="text-sm font-bold text-white mb-1">Hoverable Card</h3>
        <p className="text-xs text-gray-400">Hover to see the lift effect.</p>
      </div>
    ),
  },
};

export const AllVariants: Story = {
  args: { children: '' },
  render: () => (
    <div className="grid grid-cols-2 gap-4">
      {(['default', 'raised', 'outline', 'ghost', 'glass'] as const).map(v => (
        <Card key={v} variant={v}>
          <p className="text-xs font-bold text-white uppercase tracking-widest">{v}</p>
          <p className="text-xs text-gray-400 mt-1">Card variant showcase</p>
        </Card>
      ))}
    </div>
  ),
};
