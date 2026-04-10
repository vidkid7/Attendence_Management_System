/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#eff6ff', 100: '#dbeafe', 200: '#bfdbfe', 300: '#93c5fd',
          400: '#60a5fa', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8',
          800: '#1e40af', 900: '#1e3a8a',
        },
        nepal: {
          blue: '#1B4FD8', 'blue-dark': '#1440B3',
          navy: '#0A1628', dark: '#030B1A',
          gold: '#D4AF37', 'gold-light': '#F5D36A',
          crimson: '#C0392B', 'crimson-light': '#E74C3C',
        },
      },
      backgroundImage: {
        'nepal-mesh': 'linear-gradient(135deg, #030B1A 0%, #0A1628 40%, #0D2137 70%, #030B1A 100%)',
        'glass-shine': 'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.04) 100%)',
        'blue-glass': 'linear-gradient(135deg, rgba(27,79,216,0.25) 0%, rgba(27,79,216,0.08) 100%)',
        'green-glass': 'linear-gradient(135deg, rgba(22,163,74,0.25) 0%, rgba(22,163,74,0.08) 100%)',
        'amber-glass': 'linear-gradient(135deg, rgba(217,119,6,0.25) 0%, rgba(217,119,6,0.08) 100%)',
        'red-glass': 'linear-gradient(135deg, rgba(220,38,38,0.25) 0%, rgba(220,38,38,0.08) 100%)',
        'gold-glass': 'linear-gradient(135deg, rgba(212,175,55,0.3) 0%, rgba(212,175,55,0.08) 100%)',
      },
      boxShadow: {
        'glass': '0 4px 24px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.08)',
        'glass-hover': '0 8px 40px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.12)',
        'glow-blue': '0 0 24px rgba(27,79,216,0.5)',
        'glow-green': '0 0 24px rgba(22,163,74,0.5)',
        'glow-amber': '0 0 24px rgba(217,119,6,0.4)',
        'glow-red': '0 0 24px rgba(220,38,38,0.5)',
        'glow-gold': '0 0 20px rgba(212,175,55,0.5)',
      },
      animation: {
        'float': 'floatOrb 10s ease-in-out infinite',
        'float-2': 'floatOrb 14s ease-in-out 4s infinite',
        'float-3': 'floatOrb 18s ease-in-out 8s infinite',
        'fade-in': 'fadeIn 0.5s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        'ping-slow': 'ping 2s ease-out infinite',
        'spin-slow': 'spin 8s linear infinite',
        'pulse-glow': 'pulseGlow 2.5s ease-in-out infinite',
      },
      keyframes: {
        floatOrb: {
          '0%,100%': { transform: 'translateY(0) translateX(0) rotate(0deg)' },
          '25%': { transform: 'translateY(-30px) translateX(15px) rotate(2deg)' },
          '50%': { transform: 'translateY(-12px) translateX(-10px) rotate(-1deg)' },
          '75%': { transform: 'translateY(-22px) translateX(8px) rotate(1deg)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseGlow: {
          '0%,100%': { boxShadow: '0 0 12px rgba(27,79,216,0.25)' },
          '50%': { boxShadow: '0 0 28px rgba(27,79,216,0.6)' },
        },
      },
    },
  },
  plugins: [],
};
