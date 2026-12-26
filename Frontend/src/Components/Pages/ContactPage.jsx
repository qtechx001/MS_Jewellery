import { useState } from "react";
import {
  ArrowRight,
  Clock3,
  MapPin,
  MessageCircle,
  Phone,
  Store,
  Mail,
  Gem,
  ShoppingBag,
  CalendarDays,
} from "lucide-react";
import { FaInstagram } from "react-icons/fa";
import PageContainer from "../CommenComponents/PageContainer";
import PageHeader from "../CommenComponents/PageHeader";
import {
  SHOP_ADDRESS,
  SHOP_PHONE_E164,
  SHOP_PHONE_LABEL,
  SHOP_WHATSAPP_URL,
  SHOP_EMAIL,
  SHOP_INSTAGRAM_URL
} from "../../utils/shopContact";

const MAP_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SHOP_ADDRESS)}`;

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const sendMessage = (event) => {
    event.preventDefault();
    const message = [
      `Name: ${form.name.trim()}`,
      `Email: ${form.email.trim()}`,
      `Phone: ${form.phone.trim()}`,
      `Subject: ${form.subject}`,
      "",
      form.message.trim()
    ].join("\n");
    window.open(`${SHOP_WHATSAPP_URL}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };

  const inputClass =
    "w-full rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-3.5 py-3 text-sm text-brand-blue-dark outline-none transition placeholder:text-brand-blue-dark/50 focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20";

  return (
    <main className="bg-[var(--surface-canvas)]">
      <PageHeader title="Contact Us" />

      <PageContainer>
        <section className="grid grid-cols-1 divide-y divide-brand-blue/15 rounded-b-2xl border border-t-0 border-brand-blue/15 bg-[var(--surface-card)] shadow-sm sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-5" aria-label="Contact options">
          {[
            { icon: Phone, title: "Call Us", detail: SHOP_PHONE_LABEL, href: `tel:${SHOP_PHONE_E164}` },
            { icon: MessageCircle, title: "WhatsApp", detail: "Chat with our team", href: SHOP_WHATSAPP_URL },
            { icon: MapPin, title: "Visit Us", detail: "Tirupattur Showroom", href: MAP_URL },
            { icon: Mail, title: "Email Us", detail: SHOP_EMAIL, href: `mailto:${SHOP_EMAIL}` },
            { icon: FaInstagram, title: "Instagram", detail: "@msjewellerytpt", href: SHOP_INSTAGRAM_URL }
          ].map(({ icon: Icon, title, detail, href }) => (
            <a
              key={title}
              href={href}
              target={title === "WhatsApp" || title === "Visit Us" || title === "Instagram" ? "_blank" : undefined}
              rel={title === "WhatsApp" || title === "Visit Us" || title === "Instagram" ? "noreferrer" : undefined}
              className="flex items-center gap-3 px-5 py-4 transition hover:bg-brand-orange-light/15 sm:justify-center sm:py-5"
            >
              <Icon size={24} className="shrink-0 text-brand-orange" strokeWidth={1.8} aria-hidden="true" />
              <span>
                <span className="block font-serif text-base font-bold text-brand-blue-dark">{title}</span>
                <span className="mt-0.5 block text-xs text-brand-blue-dark/70">{detail}</span>
              </span>
            </a>
          ))}
        </section>
      </PageContainer>

      <PageContainer className="py-8 sm:py-10">
        <div className="grid min-w-0 gap-5 lg:grid-cols-2">
          <section className="min-w-0 rounded-2xl border border-brand-blue/15 bg-[var(--surface-card)] p-4 shadow-sm sm:p-7">
            <div className="mb-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-orange">We&apos;d love to hear from you</p>
              <h2 className="mt-1 font-serif text-2xl font-bold text-brand-blue-dark">Send Us a Message</h2>
              <p className="mt-1 text-xs text-brand-blue-dark/70">Fill in the details and continue to WhatsApp to send your message.</p>
            </div>
            <form id="contact-message-form" onSubmit={sendMessage} className="scroll-mt-24 space-y-3">
              <label className="sr-only" htmlFor="contact-name">Full name</label>
              <input id="contact-name" name="name" value={form.name} onChange={updateField} className={inputClass} placeholder="Full Name *" autoComplete="name" required />
              <label className="sr-only" htmlFor="contact-email">Email address</label>
              <input id="contact-email" name="email" type="email" value={form.email} onChange={updateField} className={inputClass} placeholder="Email Address *" autoComplete="email" required />
              <label className="sr-only" htmlFor="contact-phone">Phone number</label>
              <input id="contact-phone" name="phone" type="tel" value={form.phone} onChange={updateField} className={inputClass} placeholder="Phone Number *" autoComplete="tel" required />
              <label className="sr-only" htmlFor="contact-subject">Subject</label>
              <select id="contact-subject" name="subject" value={form.subject} onChange={updateField} className={inputClass} required>
                <option value="" disabled>Select Subject *</option>
                <option value="Product enquiry">Product enquiry</option>
                <option value="Order assistance">Order assistance</option>
                <option value="Store visit">Store visit</option>
                <option value="Other">Other</option>
              </select>
              <label className="sr-only" htmlFor="contact-message">Your message</label>
              <textarea id="contact-message" name="message" value={form.message} onChange={updateField} className={`${inputClass} min-h-28 resize-y`} placeholder="Your Message *" required />
              <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-full border border-brand-orange/70 bg-brand-blue-dark px-5 py-3 text-sm font-bold text-brand-orange-light shadow-sm transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark">
                Continue to WhatsApp <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>
          </section>

          <section className="min-w-0 rounded-2xl border border-brand-blue/15 bg-[var(--surface-card)] p-4 shadow-sm sm:p-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-orange">Come see us</p>
            <h2 className="mt-1 font-serif text-2xl font-bold text-brand-blue-dark">Our Showroom Location</h2>
            <p className="mt-1 text-xs text-brand-blue-dark/70">We look forward to welcoming you.</p>

            <a
              href={MAP_URL}
              target="_blank"
              rel="noreferrer"
              className="group relative mt-5 flex h-48 items-center justify-center overflow-hidden rounded-xl border border-brand-blue/20 bg-brand-blue/5 p-3 text-center sm:h-52 sm:p-5"
              style={{
                backgroundImage: "linear-gradient(30deg, transparent 46%, color-mix(in srgb, var(--surface-card) 85%, transparent) 47%, color-mix(in srgb, var(--surface-card) 85%, transparent) 50%, transparent 51%), linear-gradient(145deg, transparent 35%, color-mix(in srgb, var(--surface-card) 75%, transparent) 36%, color-mix(in srgb, var(--surface-card) 75%, transparent) 39%, transparent 40%), linear-gradient(90deg, transparent 70%, color-mix(in srgb, var(--brand-blue) 10%, transparent) 70%)"
              }}
              aria-label={`Open directions to MS Jewellery, ${SHOP_ADDRESS}`}
            >
              <span className="absolute left-[18%] top-[26%] hidden rounded-full bg-[var(--surface-card)] px-2.5 py-1 text-[10px] font-semibold text-brand-blue-dark/75 shadow-sm sm:block">Vellore</span>
              <span className="absolute right-[15%] top-[22%] hidden rounded-full bg-[var(--surface-card)] px-2.5 py-1 text-[10px] font-semibold text-brand-blue-dark/75 shadow-sm sm:block">Chennai</span>
              <span className="absolute bottom-[22%] left-[20%] hidden rounded-full bg-[var(--surface-card)] px-2.5 py-1 text-[10px] font-semibold text-brand-blue-dark/75 shadow-sm sm:block">Salem</span>
              <span className="relative flex max-w-full flex-col items-center gap-2 rounded-xl border border-brand-blue/20 bg-[var(--surface-card)] px-4 py-3 shadow-md transition group-hover:-translate-y-1 sm:px-5">
                <MapPin size={28} className="text-brand-orange" aria-hidden="true" />
                <span className="font-serif text-base font-bold text-brand-blue-dark">MS Jewellery · Tirupattur</span>
                <span className="text-xs text-brand-blue-dark/70">Open directions</span>
              </span>
            </a>

            <div className="mt-4 flex items-start gap-3 rounded-xl bg-brand-blue/5 p-4">
              <Store size={20} className="mt-0.5 shrink-0 text-brand-orange" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold text-brand-blue-dark">Tirupattur Showroom</h3>
                <p className="mt-1 text-xs leading-5 text-brand-blue-dark/75">{SHOP_ADDRESS}</p>
                <a href={MAP_URL} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-blue-dark hover:text-brand-orange-dark">
                  Get Directions <ArrowRight size={14} aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="mt-3 flex items-start gap-3 rounded-xl border border-brand-blue/15 p-4">
              <Clock3 size={20} className="mt-0.5 shrink-0 text-brand-orange" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold text-brand-blue-dark">Need Assistance?</h3>
                <p className="mt-1 text-xs text-brand-blue-dark/75">Call or WhatsApp our team for help with your enquiry.</p>
                <a href={`tel:${SHOP_PHONE_E164}`} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-blue-dark hover:text-brand-orange-dark">
                  <Phone size={13} aria-hidden="true" /> {SHOP_PHONE_LABEL}
                </a>
              </div>
            </div>
          </section>
        </div>
      </PageContainer>

      {/* How Can We Help You - Refined Premium Design */}
      <PageContainer className="py-8 sm:py-12">
        <section className="overflow-hidden rounded-2xl border border-brand-blue/20 bg-[var(--surface-card)] shadow-sm">
          <div className="grid lg:grid-cols-[0.82fr_1.5fr]">

            {/* Left: Brand introduction */}
            <div className="relative isolate flex flex-col justify-center overflow-hidden bg-gradient-to-br from-brand-blue-dark via-brand-blue to-brand-blue-dark p-6 text-[var(--surface-card)] sm:p-9 lg:p-10">
              {/* Decorative circles */}
              <div className="pointer-events-none absolute -right-16 -top-16 -z-10 h-64 w-64 rounded-full border border-brand-orange/15" />
              <div className="pointer-events-none absolute -right-8 -top-8 -z-10 h-44 w-44 rounded-full border border-brand-orange/20" />
              <div className="pointer-events-none absolute bottom-0 right-0 -z-10 h-32 w-32 rounded-tl-full bg-brand-orange/5" />

              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-orange/40 bg-[color-mix(in_srgb,var(--surface-card)_6%,transparent)] text-brand-orange shadow-inner">
                <MessageCircle size={23} strokeWidth={1.5} />
              </div>

              <p className="mt-6 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-brand-orange sm:text-xs">
                <span className="h-px w-6 bg-brand-orange" />
                We're Here for You
              </p>

              <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight sm:text-4xl">
                How Can We
                <span className="mt-1 block text-brand-orange">
                  Help You?
                </span>
              </h2>

              <p className="mt-4 max-w-sm text-sm leading-7 text-[color-mix(in_srgb,var(--surface-card)_75%,transparent)]">
                Every jewellery journey is personal. Tell us what you need,
                and our team will help you take the next step.
              </p>

              <div className="mt-7 flex items-center gap-3 border-t border-[color-mix(in_srgb,var(--surface-card)_15%,transparent)] pt-5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-orange/10 text-brand-orange">
                  <Gem size={18} strokeWidth={1.5} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--surface-card)]">
                    Personal assistance
                  </p>
                  <p className="mt-0.5 text-xs text-[color-mix(in_srgb,var(--surface-card)_60%,transparent)]">
                    Here to help you choose with confidence
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Enquiry options */}
            <div className="grid grid-cols-1 sm:grid-cols-2">
              {[
                {
                  icon: Gem,
                  number: "01",
                  title: "Product Enquiry",
                  description:
                    "Explore designs, jewellery details, and availability.",
                  subject: "Product enquiry",
                },
                {
                  icon: ShoppingBag,
                  number: "02",
                  title: "Order Assistance",
                  description:
                    "Get help with questions about your order.",
                  subject: "Order assistance",
                },
                {
                  icon: CalendarDays,
                  number: "03",
                  title: "Visit Our Showroom",
                  description:
                    "Planning a visit to our Tirupattur showroom?",
                  subject: "Store visit",
                },
                {
                  icon: MessageCircle,
                  number: "04",
                  title: "General Enquiry",
                  description:
                    "Have another question? We're happy to help.",
                  subject: "Other",
                },
              ].map(({ icon: Icon, number, title, description, subject }) => (
                <button
                  key={subject}
                  type="button"
                  onClick={() => {
                    setForm((current) => ({ ...current, subject }));
                    document
                      .getElementById("contact-message-form")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className="group relative flex min-h-[132px] min-w-0 items-start gap-3 border-b border-brand-blue/10 p-4 text-left transition-colors duration-300 last:border-b-0 hover:bg-brand-blue/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue sm:min-h-[190px] sm:gap-4 sm:border-r sm:p-6 sm:nth-[2]:border-r-0 sm:nth-[3]:border-b-0 sm:nth-[4]:border-b-0 lg:p-7"
                >
                  <span className="absolute right-5 top-3 font-serif text-3xl font-bold text-[var(--surface-border)] transition-colors group-hover:text-brand-blue/20">
                    {number}
                  </span>

                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand-blue-dark/20 bg-brand-blue-dark/5 text-brand-blue-dark transition-all duration-300 group-hover:border-brand-blue-dark group-hover:bg-brand-blue-dark group-hover:text-[var(--surface-card)] group-hover:shadow-md">
                    <Icon size={21} strokeWidth={1.6} aria-hidden="true" />
                  </span>

                  <span className="min-w-0 flex-1 pt-0.5">
                    <span className="block pr-5 font-serif text-base font-bold leading-snug text-brand-blue-dark sm:text-lg">
                      {title}
                    </span>

                    <span className="mt-2 block text-xs leading-6 text-brand-blue-dark/75 sm:text-sm">
                      {description}
                    </span>

                    <span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-brand-orange">
                      Get assistance
                      <ArrowRight
                        size={15}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </PageContainer>


    </main>
  );
}
