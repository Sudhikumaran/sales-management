/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        outfit: ['"Outfit"', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#fff5f7',
          100: '#ffe4ec',
          200: '#ffbfd2',
          300: '#ff94b7',
          400: '#ff5c93',
          500: '#f53b72',
          600: '#e02765',
          700: '#be1753',
          800: '#991344',
          900: '#7c123a',
        },
      },
    },
  },
  plugins: [],
};
