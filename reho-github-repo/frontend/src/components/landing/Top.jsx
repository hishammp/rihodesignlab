import { ArrowRight, MessageCircle } from "lucide-react";

const HERO = "https://images.unsplash.com/photo-1756272219589-20843abee772?crop=entropy&cs=srgb&fm=jpg&q=85&w=2000";

export const Logo = ({ className = "h-12" }) => (
  <img src="/riho-logo.png" alt="Riho Design Lab — Beyond Buildings" className={`${className} w-auto object-contain`} />
);

export const SiteHeader = ({ onConsult }) => (
  <header className="sticky top-0 z-40 backdrop-blur-md bg-[#F8F6F0]/90 border-b border-[#E0DAD0]">
    <div className="max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
      <a href="#top" data-testid="header-logo-link"><Logo className="h-14 sm:h-16" /></a>
      <nav className="hidden md:flex items-center gap-9 text-sm text-[#5C6B64]">
        {[["Services", "#services"], ["Projects", "#categories"], ["Portfolio", "#portfolio"], ["Sustainability", "#green"]].map(([l, h]) => (
          <a key={l} href={h} data-testid={`nav-${l.toLowerCase()}-link`} className="hover:text-[#0F382C] transition-colors">{l}</a>
        ))}
      </nav>
      <button data-testid="header-consult-btn" onClick={onConsult}
        className="rounded-full bg-[#3D532B] hover:bg-[#0F382C] text-white text-sm px-5 py-2.5 transition-colors">
        Consultation
      </button>
    </div>
  </header>
);

export const Hero = ({ onConsult }) => (
  <section id="top" className="relative min-h-[88vh] flex items-end overflow-hidden grain">
    <img src={HERO} alt="Tropical modern villa in Kerala" className="absolute inset-0 w-full h-full object-cover scale-105" />
    <div className="absolute inset-0 bg-gradient-to-r from-[#0F382C]/90 via-[#0F382C]/55 to-transparent" />
    <div className="relative max-w-7xl mx-auto w-full px-5 sm:px-8 pb-20 pt-32">
      <p className="label-caps !text-[#C9D6A8] rise">Architecture / Interiors / Sustainability — Calicut, Kerala</p>
      <h1 className="font-serif-d text-white text-5xl sm:text-6xl lg:text-8xl leading-[0.95] mt-6 max-w-3xl rise d1">
        Beyond<br />buildings.
      </h1>
      <p className="text-white/80 text-base sm:text-lg max-w-xl mt-8 leading-relaxed rise d2">
        Climate-responsive homes, apartments, commercial and institutional spaces — from first sketch to statutory approvals and IGBC / GRIHA green certification.
      </p>
      <div className="flex flex-wrap gap-4 mt-10 rise d3">
        <button data-testid="hero-chat-ashan-btn" onClick={onConsult}
          className="group rounded-full bg-[#3D532B] hover:bg-[#4d6a36] text-white px-7 py-3.5 flex items-center gap-2 transition-colors">
          <MessageCircle className="w-4 h-4" /> Talk to Ashaan, our AI assistant
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </button>
        <a href="#services" data-testid="hero-services-link"
          className="rounded-full border border-white/50 text-white px-7 py-3.5 hover:bg-white/10 transition-colors">
          Explore services
        </a>
      </div>
    </div>
  </section>
);
