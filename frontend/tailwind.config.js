/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F0F4F8',
          100: '#D9E2EC',
          200: '#BCCCDC',
          300: '#9FB3C8',
          400: '#829AB1',
          500: '#627D98',
          600: '#486581',
          700: '#334E68',
          800: '#17243A',
          900: '#101B2D',
          950: '#091220',
        },
        emeraldBrand: {
          50: '#DDF5EA',
          100: '#D1FAE5',
          500: '#10A878',
          600: '#0F8A5F',
          700: '#047857',
        },
        surface: {
          bg: '#F8F8F3',
          card: '#FFFFFF',
          border: '#E2E8F0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(16, 27, 45, 0.06), 0 1px 2px -1px rgba(16, 27, 45, 0.04)',
        elevated: '0 8px 24px -4px rgba(16, 27, 45, 0.10), 0 2px 6px -2px rgba(16, 27, 45, 0.05)',
      },
    },
  },
  plugins: [],
};
