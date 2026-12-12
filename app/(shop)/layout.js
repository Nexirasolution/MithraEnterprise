import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import WhatsAppButton from '@/components/WhatsAppButton';
import { getNavCategories } from '@/lib/navCategories';

export default async function ShopLayout({ children }) {
  // Cached on the server, so the navbar needs no /api/categories call per visitor
  const categories = await getNavCategories();

  return (
    <>
      {/* Pink lives here, not on <body>, so space below the footer can't turn pink */}
      <div style={{ background: '#FDF2F5' }}>
        <Navbar categories={categories} />
        <main className="min-h-screen">{children}</main>
      </div>
      <Footer />
      <WhatsAppButton phone="917708213567" />
    </>
  );
}