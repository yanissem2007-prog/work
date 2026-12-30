/** Theme colours are plain CSS variables, so alpha utilities (bg-accent/10) mix them. */
const color = (name) => `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`;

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
      colors: Object.fromEntries(
        [
          'bg',
          'bg-elev',
          'fg',
          'fg-soft',
          'muted',
          'muted-2',
          'surface',
          'surface-2',
          'border',
          'border-strong',
          'accent',
          'accent-hover',
          'accent-fg',
          'plate',
          'plate-ink',
          'success',
          'warning',
          'danger',
          'info'
        ].map((name) => [name, color(name)])
      ),
      fontFamily: {
        sans: ['var(--font-sans)'],
        display: ['var(--font-display)'],
        mono: ['var(--font-mono)'],
        // Always the Latin sign face: codes and scores keep plate shapes in Arabic too.
        sign: ['var(--font-sign)']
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
        tightest: '0',
        tighter: '0',
        tight: '0',
        snug: '0',
        caps: '0'
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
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
