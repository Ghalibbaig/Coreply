import type { Meta, StoryObj } from '@storybook/react';
import React, { useState } from 'react';
import { Tabs } from './Tabs';
import type { Tab } from './Tabs';

const DEMO_TABS: Tab[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'analytics', label: 'Analytics', badge: 3 },
  { id: 'settings', label: 'Settings' },
  { id: 'disabled', label: 'Disabled', disabled: true },
];

const meta = {
  title: 'Atoms/Tabs',
  component: Tabs,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['underline', 'pill', 'segment'],
    },
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
    },
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

const ControlledTabs = ({ variant, size }: { variant?: 'underline' | 'pill' | 'segment'; size?: 'sm' | 'md' | 'lg' }) => {
  const [active, setActive] = useState('overview');
  return (
    <div className="space-y-4">
      <Tabs tabs={DEMO_TABS} activeTabId={active} onTabChange={setActive} variant={variant} size={size} />
      <div className="p-4 bg-white/5 rounded-xl text-xs text-gray-300">
        Active tab: <span className="font-bold text-white">{active}</span>
      </div>
    </div>
  );
};

export const Underline: Story = {
  render: () => <ControlledTabs variant="underline" />,
};

export const Pill: Story = {
  render: () => <ControlledTabs variant="pill" />,
};

export const Segment: Story = {
  render: () => <ControlledTabs variant="segment" />,
};

export const AllVariants: Story = {
  render: () => (
    <div className="space-y-8">
      {(['underline', 'pill', 'segment'] as const).map(v => (
        <div key={v}>
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">{v}</p>
          <ControlledTabs variant={v} />
        </div>
      ))}
    </div>
  ),
};
