import { CalendarDays, Package, MapPin } from 'lucide-react';

const MAROON = '#702D24';
const INK = '#3F1512';
const BERRY = '#A32D50';
const PINK = '#EE4C82';

// All sizes use "cqw" (% of the badge's width), so it shrinks cleanly on small phones.
export default function DeliveryBadge() {
  return (
    <div className="w-full max-w-[300px]" style={{ containerType: 'inline-size' }}>
      <div
        className="relative flex items-center"
        style={{
          border: '1px solid #EFA9BF',
          borderRadius: '9cqw',
          background: '#FDEFF4',
          padding: '2cqw 1.5cqw 2cqw 2cqw',
          color: INK,
        }}
      >
        {/* Heart */}
        <svg viewBox="0 0 24 24" className="absolute" style={{ width: '6cqw', top: '-3cqw', right: '3cqw', transform: 'rotate(12deg)' }} aria-hidden="true">
          <path fill={PINK} d="M12 21S3 14.5 3 8.500C3 5.500 5.200 3.500 7.800 3.500c1.800 0 3.300 1 4.200 2.500.9-1.500 2.400-2.500 4.200-2.500C18.800 3.500 21 5.500 21 8.500 21 14.500 12 21 12 21z" />
        </svg>

        {/* Delivery truck with gift */}
        <svg viewBox="0 0 64 40" className="shrink-0" style={{ width: '26cqw' }} aria-hidden="true">
          <path d="M2 12h11M5 18h10M1 24h9" stroke={MAROON} strokeWidth="2.5" strokeLinecap="round" />
          <rect x="15" y="5" width="30" height="25" rx="3" fill={MAROON} />
          <path d="M45 13h9l8 9v8H45z" fill={MAROON} />
          <path d="M48 16h5l5 6H48z" fill="#FDEFF4" />
          <rect x="23" y="13" width="14" height="12" rx="1" fill="#F2B632" />
          <path d="M30 13v12M23 17h14M30 13c-7-1-5-8 0 0 5-8 7-1 0 0" stroke="#FFF3C4" strokeWidth="1.5" fill="none" />
          {[24, 52].map((x) => (
            <circle key={x} cx={x} cy="31" r="5" fill="#fff" stroke={MAROON} strokeWidth="3" />
          ))}
        </svg>

        <div className="self-stretch shrink-0" style={{ width: '1px', background: '#D99AAC', margin: '1cqw 2.5cqw' }} />

        <div className="flex-1 min-w-0 whitespace-nowrap font-bold leading-none">
          <p className="flex items-center" style={{ gap: '2cqw', fontSize: '4.9cqw' }}>
            <CalendarDays className="shrink-0" style={{ width: '7cqw', height: '7cqw' }} strokeWidth={1.75} />
            <span>2 Days <span style={{ fontSize: '4.2cqw' }}>to Dispatch</span></span>
          </p>
          <p className="flex items-center" style={{ gap: '1.5cqw', fontSize: '4.1cqw', marginTop: '1.5cqw' }}>
            <Package className="shrink-0" style={{ width: '7cqw', height: '7cqw' }} strokeWidth={1.75} />
            <span>3 Working Days to Delivery</span>
          </p>

          <div className="relative flex justify-center" style={{ marginTop: '2cqw' }}>
            <span
              className="inline-flex items-center rounded-full text-white"
              style={{ background: BERRY, gap: '1.5cqw', padding: '1.6cqw 5cqw', fontSize: '4.3cqw' }}
            >
              <MapPin style={{ width: '5cqw', height: '5cqw' }} strokeWidth={2.25} />
              Tamil Nadu Only
            </span>
            {/* Sparkle lines */}
            <svg viewBox="0 0 16 20" className="absolute" style={{ width: '4.5cqw', right: 0, top: 0 }} aria-hidden="true">
              <path d="M2 6l5-4M4 11h9M2 15l6 4" stroke={PINK} strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
