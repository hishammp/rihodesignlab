import { Link } from "react-router-dom";
import { Compass, FileStack, Ruler, Stamp, HardHat, Leaf, ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/landing/Top";

const SERVICES = [
  [Compass, "Planning & Designing", "Contextual, climate-responsive planning tailored to Kerala's terrain, monsoon and light."],
  [FileStack, "Construction Documentation", "Complete architectural, structural and services drawing sets for seamless execution."],
  [Ruler, "Working Details", "Precise joinery, millwork, staircase and façade details your builder can trust."],
  [Stamp, "Statutory Approvals", "KMBR / KPBR sanction drawings and permit coordination with local bodies."],
  [HardHat, "Construction Management", "Site supervision, contractor coordination, quality and timeline tracking."],
  [Leaf, "Green Building Certification", "IGBC & GRIHA consulting — passive cooling, daylight, water and energy efficiency."],
];

const IMG = "https://static.prod-images.emergentagent.com/jobs/d2927fff-15f1-456d-8687-1ba9dd04f922/images/";
const CATS = [
  ["Residences", "Villas, family homes & tharavad renovations", `${IMG}e0f0b6c9b4754e1964eafb309a5c20d164169b1b283a7ab6f502433b25815c7a.jpeg`],
  ["Apartments", "Multi-dwelling living with light & cross-ventilation", `${IMG}b78cfbb7ad5959d415b9bd86dbe078b6e54bc25654bec48f9daad8d8b3476388.jpeg`],
  ["Commercial Buildings", "Offices, retail & hospitality that work hard", `${IMG}cb98b411072e190ad2e217a3485463d1e2352a6a9dfc2a108420194f9f1346d6.jpeg`],
  ["Institutions", "Schools, colleges, hospitals & community buildings", `${IMG}f0c4b554281bfdde66fcc215611cc4ce3c0249a085fcf59e2f051688215e821a.jpeg`],
];

const SCOPES = [["01", "New Construction"], ["02", "Renovation"], ["03", "Additions"]];

export const Services = () => (
  <section id="services" className="max-w-7xl mx-auto px-5 sm:px-8 py-24 sm:py-32">
    <div className="grid lg:grid-cols-12 gap-10 mb-16">
      <div className="lg:col-span-5">
        <p className="label-caps">What we do</p>
        <h2 className="font-serif-d text-4xl sm:text-5xl text-[#0F382C] mt-4 leading-tight">Six disciplines, one studio.</h2>
      </div>
      <p className="lg:col-span-6 lg:col-start-7 text-[#5C6B64] text-base md:text-lg leading-relaxed self-end">
        Engage us for a single stage or the full journey — we stay with your project from concept to keys.
      </p>
    </div>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#E0DAD0]">
      {SERVICES.map(([Icon, t, d], i) => (
        <div key={t} data-testid={`service-card-${i}`}
          className="group border-r border-b border-[#E0DAD0] p-8 sm:p-10 bg-white/40 hover:bg-white transition-colors">
          <div className="flex items-center justify-between">
            <Icon className="w-6 h-6 text-[#3D532B]" strokeWidth={1.4} />
            <span className="font-mono-d text-xs text-[#5C6B64]">0{i + 1}</span>
          </div>
          <h3 className="font-serif-d text-2xl text-[#0F382C] mt-10">{t}</h3>
          <p className="text-sm text-[#5C6B64] mt-3 leading-relaxed">{d}</p>
        </div>
      ))}
    </div>
  </section>
);

export const Categories = ({ onConsult }) => (
  <section id="categories" className="bg-[#EFECE4] py-24 sm:py-32">
    <div className="max-w-7xl mx-auto px-5 sm:px-8">
      <p className="label-caps">Project categories</p>
      <h2 className="font-serif-d text-4xl sm:text-5xl text-[#0F382C] mt-4">Spaces we shape.</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-14">
        {CATS.map(([t, d, img], i) => (
          <button key={t} onClick={onConsult} data-testid={`category-card-${i}`}
            className={`group text-left ${i % 2 === 1 ? "lg:mt-12" : ""}`}>
            <div className="overflow-hidden aspect-[4/3] bg-[#F8F6F0] border border-[#E0DAD0]">
              <img src={img} alt={`${t} illustration`} loading="lazy" className="w-full h-full object-cover object-center mix-blend-multiply group-hover:scale-105 transition-transform duration-700" />
            </div>
            <div className="flex items-start justify-between gap-3 mt-5">
              <div>
                <h3 className="font-serif-d text-xl sm:text-2xl text-[#0F382C]">{t}</h3>
                <p className="text-sm text-[#5C6B64] mt-1">{d}</p>
              </div>
              <ArrowUpRight className="w-5 h-5 text-[#3D532B] group-hover:rotate-45 transition-transform" />
            </div>
          </button>
        ))}
      </div>
      <div className="mt-20 grid sm:grid-cols-3 border-t border-[#0F382C]/20">
        {SCOPES.map(([n, s]) => (
          <div key={s} className="py-8 sm:pr-8 border-b sm:border-b-0 border-[#0F382C]/20">
            <span className="font-mono-d text-xs text-[#3D532B]">{n} / Scope</span>
            <p className="font-serif-d text-3xl text-[#0F382C] mt-2">{s}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export const Sustainability = () => (
  <section id="green" className="relative bg-[#0F382C] text-white py-24 sm:py-32 overflow-hidden grain">
    <div className="relative max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-2 gap-16 items-center">
      <div>
        <p className="label-caps !text-[#C9D6A8]">Building sustainability</p>
        <h2 className="font-serif-d text-4xl sm:text-5xl mt-4 leading-tight">Certified green — IGBC &amp; GRIHA.</h2>
        <p className="text-white/70 mt-6 leading-relaxed max-w-lg">
          We design with the Kerala climate, not against it: deep verandahs, laterite and lime, rainwater harvesting and solar-ready roofs — documented end to end for certification.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-px bg-white/15">
        {[["30%", "lower energy use"], ["IGBC", "Green Homes rating"], ["GRIHA", "assessment support"], ["100%", "rainwater planned"]].map(([a, b]) => (
          <div key={b} className="bg-[#0F382C] p-8">
            <p className="font-serif-d text-4xl text-[#C9D6A8]">{a}</p>
            <p className="text-sm text-white/60 mt-2">{b}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export const SiteFooter = ({ onConsult }) => (
  <footer className="bg-[#F8F6F0] border-t border-[#E0DAD0]">
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 grid md:grid-cols-3 gap-10 items-center">
      <Logo className="h-20" />
      <div className="text-sm text-[#5C6B64] leading-relaxed">
        Riho Design Lab<br />Calicut (Kozhikode), Kerala, India<br />Serving Calicut, Wayanad, Malappuram &amp; Kannur
      </div>
      <button data-testid="footer-consult-btn" onClick={onConsult}
        className="justify-self-start md:justify-self-end rounded-full bg-[#0F382C] hover:bg-[#3D532B] text-white px-7 py-3.5 transition-colors">
        Start your project with Ashaan
      </button>
    </div>
    <div className="bg-[#3D532B] text-white/90">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 pr-20 sm:pr-48 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="label-caps !text-white/90">Beyond buildings.</span>
        <span className="text-[11px] text-white/60">© {new Date().getFullYear()} Riho Design Lab</span>
        <Link to="/admin/login" data-testid="nav-admin-link"
          className="text-[11px] tracking-wide text-white/70 hover:text-white border border-white/25 hover:border-white/60 rounded-full px-3 py-1 transition-colors">
          Studio login
        </Link>
      </div>
    </div>
  </footer>
);
