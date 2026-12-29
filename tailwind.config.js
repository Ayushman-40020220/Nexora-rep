/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: [
          '"Plus Jakarta Sans"',
          'Inter',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        subtle: 'var(--bg-subtle)',
        hover: 'var(--bg-hover)',
        line: 'var(--border-default)',
        'line-strong': 'var(--border-strong)',
        ink: 'var(--text-primary)',
        'ink-secondary': 'var(--text-secondary)',
        'ink-muted': 'var(--text-muted)',
        brand: {
          DEFAULT: 'var(--brand)',
          hover: 'var(--brand-hover)',
          soft: 'var(--brand-soft)',
          ink: 'var(--brand-ink)',
          glow: 'var(--brand-glow)',
        },
        rail: {
          DEFAULT: 'var(--rail-bg)',
          border: 'var(--rail-border)',
          hover: 'var(--rail-hover)',
          ink: 'var(--rail-ink)',
          muted: 'var(--rail-muted)',
        },
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(13, 17, 23, 0.05)',
        card: '0 1px 2px rgba(13, 17, 23, 0.04), 0 8px 24px -18px rgba(13, 17, 23, 0.14)',
        'card-hover': '0 4px 12px -4px rgba(13, 17, 23, 0.08), 0 18px 34px -20px rgba(13, 17, 23, 0.2)',
        rail: '0 18px 42px -18px rgba(2, 6, 23, 0.48), 0 0 0 1px var(--rail-border)',
        popover: '0 16px 40px -10px rgba(2, 6, 23, 0.22), 0 4px 12px -4px rgba(2, 6, 23, 0.08)',
        modal: '0 24px 60px -14px rgba(2, 6, 23, 0.38)',
        glow: '0 0 28px -6px var(--brand-glow)',
      },
      borderRadius: {
        card: '14px',
        control: '9px',
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      animation: {
        'fade-in': 'fadeIn 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-up': 'slideUp 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-right': 'slideRight 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-left': 'slideLeft 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        'pulse-soft': 'pulseSoft 2.4s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(10px) scale(0.985)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        slideRight: {
          from: { opacity: '0', transform: 'translateX(22px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        slideLeft: {
          from: { opacity: '0', transform: 'translateX(-22px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.55', transform: 'scale(1.18)' },
        },
      },
    },
  },
  plugins: [],
};
