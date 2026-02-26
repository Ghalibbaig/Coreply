import type { Meta, StoryObj } from '@storybook/react';
import { Skeleton, SkeletonRow, SkeletonList } from './Skeleton';

const meta = {
  title: 'Atoms/Skeleton',
  component: Skeleton,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['text', 'circle', 'rect', 'card', 'avatar', 'badge'],
    },
  },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Text: Story = {
  args: { variant: 'text', lines: 3 },
};

export const Circle: Story = {
  args: { variant: 'circle', width: 48, height: 48 },
};

export const Avatar: Story = {
  args: { variant: 'avatar' },
};

export const Badge: Story = {
  args: { variant: 'badge' },
};

export const Card: Story = {
  args: { variant: 'card', animated: true },
};

export const Row: Story = {
  render: () => <SkeletonRow />,
};

export const List: Story = {
  render: () => (
    <div className="bg-[#0D1117] rounded-2xl overflow-hidden">
      <SkeletonList count={5} />
    </div>
  ),
};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-col gap-4 max-w-xs">
      <Skeleton variant="text" lines={2} />
      <Skeleton variant="circle" width={48} height={48} />
      <Skeleton variant="rect" width={200} height={120} />
      <Skeleton variant="badge" />
      <Skeleton variant="avatar" />
    </div>
  ),
};
