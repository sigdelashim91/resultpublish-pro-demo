export default {
  content: ['./index.html', './App.tsx', './components/**/*.tsx'],
  theme: { extend: {
    fontFamily: { sans: 'var(--font)' },
    colors: { accent: 'var(--pick)', // neutral greys, so the colour comes from the content
      gray: { 50: '#fafafa', 100: '#f4f4f4', 200: '#e6e6e6', 300: '#c9c9cb', 400: '#a1a1a6', 500: '#68686e', 600: '#525256', 700: '#36363a', 800: '#28282b', 850: '#1b1b1d', 900: '#141415', 950: '#0f0f10' } },
  } },
};
