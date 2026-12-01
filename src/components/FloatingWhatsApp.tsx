import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const FloatingWhatsApp: React.FC = () => {
  const { lang, pathname, settings } = useApp();

  if (pathname.startsWith('/admin')) return null;

  const baseUrl = settings?.contact.whatsapp_url || 'https://wa.me/962780093693';
  const greeting =
    lang === 'ar'
      ? 'مرحباً المندلي للعطور والبخور، لدي استفسار حول منتجاتكم.'
      : 'Hello ALMANDALI PERFUME & INCENSE, I have an inquiry regarding your fragrances.';

  return (
    <a
      href={`${baseUrl}?text=${encodeURIComponent(greeting)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={lang === 'ar' ? 'تواصل عبر واتساب' : 'Contact ALMANDALI on WhatsApp'}
      className="fixed bottom-5 end-5 z-30 h-12 px-4 inline-flex items-center gap-2 bg-[#171511] text-[#F5F0E7] border border-[#C6A15B]/60 hover:bg-[#704C35] transition-colors shadow-lg"
    >
      <MessageCircle className="w-5 h-5 text-[#C6A15B]" strokeWidth={1.8} />
      <span className="hidden sm:inline text-xs font-medium whitespace-nowrap">
        {lang === 'ar' ? 'واتساب' : 'WhatsApp'}
      </span>
    </a>
  );
};
