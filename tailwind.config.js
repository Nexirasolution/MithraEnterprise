/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}'
  ],
  theme: {
    extend: {
      animation: {
        marquee: 'marquee 22s linear infinite',
      },
      keyframes: {
        marquee: {
          '0%':   { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      colors: {
        brand: {
          // ── New palette (use these going forward) ──
          rosepink: '#D96B91',     // Rose Pink: primary (buttons, prices, links)
          blush: '#F8DDE6',        // Blush Pink: secondary (soft fills, placeholders)
          softpink: '#FDF2F5',     // Soft Pink: page background
          champagne: '#D4AF37',    // Champagne Gold: accent (badges, rings, stars)
          maroon: '#702D24',       // Deep Maroon: headings
          brown: '#4A211B',        // Dark Brown: text
          white: '#FFFFFF',        // Pure White: cards
          lightgold: '#F5E6A8',    // Light Gold: highlights
          dustypink: '#C77A91',    // Dusty Pink: hover
          rosegold: '#B76E79',     // Rose Gold: borders
          brownsoft: '#8A5F58',    // muted brown: secondary text (derived)

          // ── Previous palette names ──
          // Kept so existing classes (bg-brand-gold, text-brand-purple, ...) keep
          // working. Each now points to the new color for the same ROLE it had.
          purple: '#702D24',       // was headings / prices / links -> Deep Maroon
          purpledark: '#5A231C',   // was purple hover -> darker maroon (derived)
          gold: '#D96B91',         // was main buttons -> Rose Pink
          golddark: '#C77A91',     // was button hover -> Dusty Pink
          ivory: '#FDF2F5',        // was page background -> Soft Pink
          lavender: '#E8C3CB',     // was borders / soft fills -> light rose gold (derived)
          ink: '#4A211B',          // was text -> Dark Brown

          // ── Legacy names from the original theme ──
          teal: '#702D24',         // primary -> Deep Maroon
          tealdark: '#5A231C',     // dark hover -> darker maroon
          cream: '#FDF2F5',        // background -> Soft Pink
          sand: '#E8C3CB',         // borders -> light rose gold
          magenta: '#D96B91',      // primary -> Rose Pink
          rose: '#C77A91',         // hover -> Dusty Pink
          pink: '#D96B91',         // accent -> Rose Pink
          green: '#D4AF37',        // highlight -> Champagne Gold
          deepgreen: '#702D24'     // -> Deep Maroon
        }
      },
      fontFamily: {
        display: ['var(--font-display)'],
        body: ['var(--font-body)']
      },
      boxShadow: {
        soft: '0 8px 30px -8px rgba(183,110,121,0.25)'   // rose-gold tinted
      },
      borderRadius: {
        xl2: '1.25rem'
      }
    }
  },
  plugins: []
};