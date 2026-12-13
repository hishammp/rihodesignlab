import { useEffect, useState } from "react";
import axios from "axios";
import { MapPin } from "lucide-react";
import { API } from "@/lib/api";

export const projectImg = (id) => `${API}/projects/${id}/image`;

export const Portfolio = () => {
  const [projects, setProjects] = useState(null);
  useEffect(() => { axios.get(`${API}/projects`).then((r) => setProjects(r.data)).catch(() => setProjects([])); }, []);
  if (projects === null) return null;
  if (!projects.length) return (
    <section id="portfolio" data-testid="portfolio-section-empty" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 text-center">
      <p className="label-caps">Selected work</p>
      <p className="font-serif-d text-3xl text-[#0F382C] mt-4">Our project portfolio is coming soon.</p>
    </section>
  );

  return (
    <section id="portfolio" data-testid="portfolio-section" className="max-w-7xl mx-auto px-5 sm:px-8 py-24 sm:py-32">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
        <div>
          <p className="label-caps">Selected work</p>
          <h2 className="font-serif-d text-4xl sm:text-5xl text-[#0F382C] mt-4">Completed projects.</h2>
        </div>
        <p className="text-[#5C6B64] max-w-md">Homes and commercial spaces we've designed and delivered across Calicut and Malabar.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12">
        {projects.map((p, i) => (
          <article key={p.id} data-testid={`portfolio-card-${p.id}`} className={`group ${i % 3 === 1 ? "lg:mt-16" : ""}`}>
            <div className="overflow-hidden aspect-[4/3] bg-[#EFECE4]">
              <img src={projectImg(p.id)} alt={p.title} loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
            </div>
            <div className="mt-5 flex items-center gap-3 text-xs text-[#3D532B] font-mono-d uppercase tracking-widest">
              {p.category && <span>{p.category}</span>}{p.year && <span>· {p.year}</span>}
            </div>
            <h3 className="font-serif-d text-2xl text-[#0F382C] mt-2">{p.title}</h3>
            {p.location && <p className="text-sm text-[#5C6B64] mt-1 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{p.location}</p>}
            {p.description && <p className="text-sm text-[#5C6B64] mt-3 leading-relaxed">{p.description}</p>}
          </article>
        ))}
      </div>
    </section>
  );
};
