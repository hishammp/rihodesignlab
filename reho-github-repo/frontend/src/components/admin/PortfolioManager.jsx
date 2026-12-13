import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { API, admin, errorText } from "@/lib/api";
import { projectImg } from "@/components/landing/Portfolio";

const EMPTY = { title: "", location: "", category: "Residences", year: "", description: "" };
const field = "w-full bg-[#F8F6F0] border border-[#E0DAD0] rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[#0F382C]";

export const PortfolioManager = () => {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const load = () => axios.get(`${API}/projects`).then((r) => setItems(r.data));
  useEffect(() => { load(); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return toast.error("Please choose a photo");
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      fd.append("file", file);
      await admin.post("/admin/projects", fd);
      toast.success("Project added to the website");
      setForm(EMPTY);
      setFile(null);
      fileRef.current.value = "";
      load();
    } catch (ex) {
      toast.error(errorText(ex));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Remove this project from the website?")) return;
    try { await admin.delete(`/admin/projects/${id}`); setItems((p) => p.filter((x) => x.id !== id)); }
    catch (ex) { toast.error(errorText(ex)); }
  };

  return (
    <section data-testid="portfolio-manager" className="bg-white border border-[#E0DAD0] rounded-xl p-6">
      <p className="label-caps">Website</p>
      <h2 className="font-serif-d text-2xl text-[#0F382C] mt-1">Project portfolio</h2>
      <div className="grid lg:grid-cols-5 gap-8 mt-6">
        <form onSubmit={submit} className="lg:col-span-2 space-y-3" data-testid="portfolio-form">
          <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-[#C8C0B2] rounded-lg py-6 cursor-pointer hover:bg-[#F8F6F0] text-sm text-[#5C6B64]">
            <ImagePlus className="w-5 h-5 text-[#3D532B]" />
            <span data-testid="portfolio-file-name">{file ? file.name : "Choose a photo (JPG, PNG, WEBP · max 10 MB)"}</span>
            <input ref={fileRef} data-testid="portfolio-file-input" type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={(e) => setFile(e.target.files[0] || null)} />
          </label>
          <input data-testid="portfolio-title-input" required minLength={2} value={form.title} onChange={set("title")} placeholder="Project name, e.g. Riverside Villa" className={field} />
          <div className="grid grid-cols-2 gap-3">
            <input data-testid="portfolio-location-input" value={form.location} onChange={set("location")} placeholder="Location" className={field} />
            <input data-testid="portfolio-year-input" value={form.year} onChange={set("year")} placeholder="Year" className={field} />
          </div>
          <select data-testid="portfolio-category-select" value={form.category} onChange={set("category")} className={field}>
            {["Residences", "Apartments", "Commercial", "Institutions", "Interiors"].map((c) => <option key={c}>{c}</option>)}
          </select>
          <textarea data-testid="portfolio-description-input" value={form.description} onChange={set("description")} rows={3} maxLength={600}
            placeholder="Short description (optional)" className={`${field} resize-none`} />
          <button data-testid="portfolio-submit-btn" disabled={busy}
            className="rounded-full bg-[#0F382C] hover:bg-[#3D532B] text-white px-5 py-2.5 text-sm flex items-center gap-2 disabled:opacity-50 transition-colors">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Add to website
          </button>
        </form>
        <div className="lg:col-span-3">
          {!items.length && <p data-testid="portfolio-empty" className="text-sm text-[#5C6B64] py-10 text-center">No projects yet. Added projects appear on your website's portfolio section.</p>}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {items.map((p) => (
              <div key={p.id} data-testid={`portfolio-item-${p.id}`} className="group relative rounded-lg overflow-hidden aspect-square bg-[#EFECE4]">
                <img src={projectImg(p.id)} alt={p.title} className="w-full h-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2.5 text-white">
                  <p className="text-xs font-medium truncate">{p.title}</p>
                  <p className="text-[10px] text-white/70 truncate">{[p.location, p.year].filter(Boolean).join(" · ")}</p>
                </div>
                <button data-testid={`portfolio-delete-${p.id}`} onClick={() => remove(p.id)}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 text-red-700 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
