/** Theme colour that still accepts an opacity, as in `bg-accent/10`. */
const token = (name) => `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    screens: {
      xs: '420px',
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
      '3xl': '1920px'
    },
    extend: {
      colors: {
        bg: token('--bg'),
        'bg-elev': token('--bg-elev'),
        fg: token('--fg'),
        'fg-soft': token('--fg-soft'),
        muted: token('--muted'),
        'muted-2': token('--muted-2'),
        surface: token('--surface'),
        'surface-2': token('--surface-2'),
        border: token('--border'),
        'border-strong': token('--border-strong'),
        accent: token('--accent'),
        'accent-hover': token('--accent-hover'),
        'accent-fg': token('--accent-fg'),
        blue: token('--blue'),
        midnight: token('--midnight'),
        success: token('--success'),
        warning: token('--warning'),
        danger: token('--danger'),
        info: token('--info')
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        display: ['var(--font-display)'],
        mono: ['var(--font-mono)']
      },
      fontSize: {
        '2xs': 'var(--text-2xs)',
        xs: 'var(--text-xs)',
        sm: 'var(--text-sm)',
        base: 'var(--text-base)',
        lg: 'var(--text-lg)',
        xl: 'var(--text-xl)',
        '2xl': 'var(--text-2xl)',
        '3xl': 'var(--text-3xl)',
        '4xl': 'var(--text-4xl)',
        '5xl': 'var(--text-5xl)',
        display: 'var(--text-display)'
      },
      letterSpacing: {
        tightest: '-0.045em',
        tighter: '-0.03em',
        snug: '-0.015em',
        caps: '0.16em'
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
        '3xl': 'var(--radius-3xl)',
        pill: 'var(--radius-pill)'
      },
      boxShadow: {
        xs: 'var(--shadow-xs)',
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        xl: 'var(--shadow-xl)',
        inset: 'var(--shadow-inset)'
      },
      backdropBlur: {
        xs: '6px',
        sm: '12px',
        md: '20px',
        lg: '40px',
        xl: '80px',
        '2xl': '140px'
      },
      transitionTimingFunction: {
        'out-expo': 'var(--ease-out-expo)',
        'out-quart': 'var(--ease-out-quart)',
        'in-out-quart': 'var(--ease-in-out-quart)',
        spring: 'var(--ease-spring)'
      },
      transitionDuration: {
        instant: '80ms',
        fast: '160ms',
        normal: '260ms',
        slow: '480ms',
        cinematic: '1200ms'
      }
    }
  },
  plugins: [require('tailwindcss-animate')]
};
