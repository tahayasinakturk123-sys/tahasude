/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        cream: {
          50: '#FFFEFC',
          100: '#FDFBF7',
          200: '#F6F0E6',
          300: '#EDE2D3',
        },
        blush: {
          50: '#FFF5F8',
          100: '#FCEBF0',
          200: '#F9DCE6',
          300: '#F2BFD1',
          400: '#E593B0',
          500: '#D46E94',
        },
        lavender: {
          50: '#F8F5FE',
          100: '#EFEAFD',
          200: '#E4DBFA',
          300: '#CFC0F5',
          400: '#B09AE9',
          500: '#8F73D8',
        },
        night: {
          950: '#0B0812',
          900: '#0E0B16',
          850: '#141021',
          800: '#1B162C',
          700: '#27203E',
          600: '#393056',
        },
      },
      boxShadow: {
        glass: '0 8px 32px rgba(143, 115, 216, 0.08), 0 2px 8px rgba(212, 110, 148, 0.06)',
        'glass-dark': '0 10px 36px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
        soft: '0 16px 48px -12px rgba(139, 108, 150, 0.14)',
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
    },
  },
  plugins: [],
};
