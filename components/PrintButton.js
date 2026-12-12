'use client';

// Rose pink / champagne gold / soft pink tokens (same as Navbar).
const ROSE = '#D96B91';   // rose pink: primary button
const HOVER = '#C77A91';  // dusty pink: hover
const WHITE = '#FFFFFF';  // button text

export default function PrintButton({ label = 'Print / Save as PDF' }) {
  return (
    <div className="text-center mt-6 print:hidden">
      <button
        onClick={() => window.print()}
        className="rounded-full px-7 py-2.5 text-sm font-semibold tracking-wide transition-colors"
        style={{ background: ROSE, color: WHITE }}
        onMouseEnter={(e) => (e.currentTarget.style.background = HOVER)}
        onMouseLeave={(e) => (e.currentTarget.style.background = ROSE)}
      >
        {label}
      </button>
    </div>
  );
}