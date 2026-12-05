/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Pretendard"', '"Jua"', '"Malgun Gothic"', '"Apple SD Gothic Neo"', 'sans-serif'],
        display: ['"Jua"', '"Pretendard"', '"Malgun Gothic"', 'sans-serif'],
      },
      colors: {
        ac: {
          cream: '#FFF9EC',
          parchment: '#F8F0DC',
          wood: '#8C6239',
          woodDark: '#5C3D22',
          leaf: '#58B970',
          leafDark: '#368F4D',
          sky: '#88D4E6',
          coral: '#F27D72',
          sun: '#F7C948',
          mint: '#B8E8C4',
          ink: '#4A3B2C',
        },
      },
      boxShadow: {
        ac: '0 4px 0 rgba(92, 61, 34, 0.16), 0 8px 20px rgba(92, 61, 34, 0.08)',
        'ac-sm': '0 2px 0 rgba(92, 61, 34, 0.14)',
      },
    },
  },
  plugins: [],
};
