import type { Preview } from '@storybook/react';
import '../index.css';
import '../styles/tokens.css';
import '../styles/animations.css';
import '../styles/utilities.css';
import '../styles/responsive.css';

const preview: Preview = {
  parameters: {
    actions: { argTypesRegex: '^on[A-Z].*' },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
    },
    backgrounds: {
      default: 'dark',
      values: [
        { name: 'dark',  value: '#020617' },
        { name: 'light', value: '#ffffff' },
        { name: 'muted', value: '#f8fafc' },
      ],
    },
  },
  decorators: [
    (Story) => (
      <div className="dark font-sans antialiased p-6 min-h-screen bg-[#020617]">
        <Story />
      </div>
    ),
  ],
};

export default preview;
