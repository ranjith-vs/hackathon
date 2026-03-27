/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        vitos: {
          bg: '#050508',
          card: '#0d0d1a',
          border: '#1a1a2e',
          cyan: '#22d3ee',
          purple: '#a855f7',
          indigo: '#6366f1',
          green: '#10b981',
        },
      },
      backgroundImage: {
        'gradient-vitos': 'linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #22d3ee 100%)',
        'gradient-card': 'linear-gradient(145deg, rgba(99,102,241,0.1) 0%, rgba(168,85,247,0.05) 100%)',
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'shimmer': 'shimmer 2.5s linear infinite',
        'spin-slow': 'spin 8s linear infinite',
        'pulse-fast': 'pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        glow: {
          '0%': { boxShadow: '0 0 20px rgba(99,102,241,0.3)' },
          '100%': { boxShadow: '0 0 40px rgba(168,85,247,0.6), 0 0 80px rgba(99,102,241,0.3)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      boxShadow: {
        'neon': '0 0 20px rgba(99,102,241,0.4), 0 0 40px rgba(99,102,241,0.1)',
        'neon-cyan': '0 0 20px rgba(34,211,238,0.4)',
        'neon-purple': '0 0 20px rgba(168,85,247,0.4)',
      },
    },
  },
  plugins: [],
}
