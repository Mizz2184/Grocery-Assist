/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        success: '#10b981',
        background: 'var(--surface)',
        foreground: 'var(--ink)',
        card: {
          DEFAULT: 'var(--surface)',
          foreground: 'var(--ink)',
        },
        popover: {
          DEFAULT: 'var(--surface)',
          foreground: 'var(--ink)',
        },
        primary: {
          DEFAULT: 'var(--brand-primary-bg)',
          foreground: 'var(--on-accent)',
        },
        secondary: {
          DEFAULT: 'var(--canvas)',
          foreground: 'var(--ink)',
        },
        muted: {
          DEFAULT: 'var(--canvas)',
          foreground: 'var(--ink-muted)',
        },
        accent: {
          DEFAULT: 'var(--mint)',
          foreground: 'var(--brand-green)',
        },
        destructive: {
          DEFAULT: '#b71c1c',
          foreground: '#ffffff',
        },
        border: 'var(--border)',
        input: 'var(--border)',
        ring: 'var(--brand-green)',
      },
    },
  },
  plugins: [],
  variants: {
    extend: {
      scrollbar: ['rounded']
    },
  },
}; 