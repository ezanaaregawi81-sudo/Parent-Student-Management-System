/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        school: {
          red: '#a51d35',
          'red-dark': '#85162c',
          'red-soft': '#fff1f3',
          blue: '#243f91',
          'blue-dark': '#172c6c',
          'blue-soft': '#f0f3ff',
          ink: '#172032',
          muted: '#697181',
          soft: '#f4f5f7',
          canvas: '#f8f9fb',
          line: '#e4e6eb',
          input: '#d9dce3',
          gold: '#e5b54d',
        },
      },
      fontFamily: {
        sans: ['Inter', '"Segoe UI"', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        card: '0 20px 60px rgb(23 32 50 / 7%)',
      },
    },
  },
  plugins: [],
}
