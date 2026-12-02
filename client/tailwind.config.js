/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f1f7f3',
          100: '#dcece2',
          200: '#bbd9c6',
          300: '#8ebea2',
          400: '#5f9d79',
          500: '#3d7f5a',
          600: '#2d6547',
          700: '#235039',
          800: '#1d402f',
          900: '#183527',
          950: '#0d1e16',
        },
        cream: {
          50: '#fcfaf5',
          100: '#f7f3e8',
          200: '#efe6d0',
          300: '#e3d3ae',
        },
        saffron: {
          50: '#fff9eb',
          100: '#feefc7',
          200: '#fddd8a',
          300: '#fbc54d',
          400: '#f5a623',
          500: '#d9860c',
          600: '#b86407',
          700: '#92480a',
        },
        charcoal: {
          DEFAULT: '#1f2924',
          muted: '#57645d',
          light: '#7b8780',
        },
        surface: {
          DEFAULT: '#f5f5f2',
          card: '#ffffff',
          border: '#e5e5df',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Fraunces"', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 2px 10px -2px rgba(24, 53, 39, 0.06), 0 1px 3px 0 rgba(24, 53, 39, 0.04)',
        'card-hover': '0 10px 24px -6px rgba(24, 53, 39, 0.12), 0 4px 10px -2px rgba(24, 53, 39, 0.05)',
        nav: '0 -4px 20px rgba(24, 53, 39, 0.08)',
      },
    },
  },
  plugins: [],
};
