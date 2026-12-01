import React, { useState } from 'react';
import { Clock, ExternalLink, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePageSEO } from '../utils/format';

export const ContactPage: React.FC = () => {
  const { lang, t, settings, showToast } = useApp();
  const contact = settings?.contact;

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  usePageSEO({
    title: `${t.contactPage.title} | ALMANDALI PERFUME & INCENSE`,
    description: t.contactPage.subtitle,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2 || message.trim().length < 5) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال الاسم والرسالة.'
          : 'Please provide your name and message.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error');
      setSent(true);
      setName('');
      setPhone('');
      setEmail('');
      setSubject('');
      setMessage('');
      showToast(t.contactPage.sentSuccess);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F5F0E7] min-h-screen">
      <section className="bg-[#171511] text-[#F5F0E7] py-14 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          <p className="text-xs tracking-[0.24em] text-[#C6A15B]">ALMANDALI — JORDAN</p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-white">
            {t.contactPage.title}
          </h1>
          <p className="text-sm sm:text-base text-[#F5F0E7]/80 max-w-2xl">
            {t.contactPage.subtitle}
          </p>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Contact Information */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#FAF7F2] border border-[#171511]/12 p-7 space-y-6">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#704C35] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-[#171511]">
                    {t.contactPage.locationLabel}
                  </h2>
                  <p className="text-sm text-[#33302B] mt-1">
                    {lang === 'ar'
                      ? contact?.country_ar || 'المملكة الأردنية الهاشمية'
                      : contact?.country_en || 'Jordan'}
                  </p>
                  <p className="text-xs text-[#33302B]/75 mt-1">
                    {(lang === 'ar' ? contact?.address_ar : contact?.address_en) ||
                      t.sections.addressPending}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-[#704C35] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-[#171511]">
                    {t.contactPage.phoneLabel}
                  </h2>
                  <a
                    href={`tel:${contact?.phone || '+962780093693'}`}
                    dir="ltr"
                    className="text-sm text-[#33302B] hover:text-[#704C35] tabular-nums block mt-1"
                  >
                    {contact?.phone || '+962780093693'}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[#704C35] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-[#171511]">
                    {t.contactPage.hoursLabel}
                  </h2>
                  <p className="text-xs text-[#33302B]/75 mt-1">
                    {(lang === 'ar' ? contact?.hours_ar : contact?.hours_en) ||
                      t.sections.hoursPending}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#171511]/10 flex flex-col gap-3">
                <a
                  href={contact?.whatsapp_url || 'https://wa.me/962780093693'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] transition-colors inline-flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 text-[#C6A15B]" />
                  <span>{t.sections.chatWhatsapp}</span>
                </a>

                <a
                  href={contact?.maps_url || 'https://maps.app.goo.gl/5hE8aiZRMnL6Uj1q9'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 border border-[#704C35] text-[#704C35] hover:bg-[#704C35] hover:text-[#F5F0E7] text-sm font-medium transition-colors inline-flex items-center justify-center gap-2"
                >
                  <MapPin className="w-4 h-4" />
                  <span>{t.sections.openMaps}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Persistent Inquiry Form */}
          <div className="lg:col-span-7 bg-[#FAF7F2] border border-[#171511]/12 p-7 sm:p-10">
            <h2 className="text-xl font-semibold text-[#171511] mb-6">{t.contactPage.formTitle}</h2>

            {sent ? (
              <div className="bg-white border border-[#C6A15B]/50 p-6 space-y-3">
                <p className="text-sm font-medium text-[#171511]">{t.contactPage.sentSuccess}</p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="text-xs text-[#704C35] underline underline-offset-4 cursor-pointer"
                >
                  {lang === 'ar' ? 'إرسال رسالة أخرى' : 'Send another inquiry'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                      {t.contactPage.name} *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                      {t.contactPage.phone}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-2.5 text-sm outline-none text-start"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                      {t.contactPage.email}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                      {t.contactPage.subject}
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-2.5 text-sm outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#171511] mb-1.5">
                    {t.contactPage.message} *
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full bg-white border border-[#171511]/20 focus:border-[#C6A15B] px-4 py-2.5 text-sm outline-none"
                  />
                </div>

                {error && <p className="text-xs text-[#704C35]">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-8 py-3 bg-[#171511] text-[#F5F0E7] text-sm font-medium hover:bg-[#704C35] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {t.contactPage.send}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
