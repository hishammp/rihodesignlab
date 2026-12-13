import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { Lock, Loader2 } from "lucide-react";
import { API, setToken, errorText } from "@/lib/api";
import { Logo } from "@/components/landing/Top";

export default function AdminLogin() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const { data } = await axios.post(`${API}/auth/login`, { password: pw });
      setToken(data.token);
      nav("/admin");
    } catch (ex) {
      setErr(errorText(ex));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="relative hidden lg:block bg-[#0F382C] grain overflow-hidden">
        <img src="https://images.unsplash.com/photo-1565255822848-80db21938837?crop=entropy&cs=srgb&fm=jpg&q=85&w=1400" alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />
        <div className="relative p-14 h-full flex flex-col justify-end text-white">
          <p className="label-caps !text-[#C9D6A8]">Owner studio</p>
          <h1 className="font-serif-d text-6xl mt-4">Good morning.</h1>
          <p className="text-white/70 mt-4 max-w-sm">Your leads, follow-ups and daily snapshot — in one quiet place.</p>
        </div>
      </div>
      <div className="flex flex-col items-center justify-center px-6 py-16">
        <Link to="/" data-testid="login-home-link"><Logo className="h-24" /></Link>
        <form onSubmit={submit} className="w-full max-w-sm mt-12" data-testid="admin-login-form">
          <label className="label-caps">Admin password</label>
          <div className="relative mt-3">
            <Lock className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[#5C6B64]" />
            <input data-testid="login-password-input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus
              className="w-full bg-white border border-[#E0DAD0] rounded-full pl-11 pr-4 py-3.5 outline-none focus:border-[#0F382C]" placeholder="Enter password" />
          </div>
          {err && <p data-testid="login-error" className="text-sm text-red-700 mt-3">{err}</p>}
          <button data-testid="login-submit-button" disabled={busy || !pw}
            className="w-full mt-6 rounded-full bg-[#0F382C] hover:bg-[#3D532B] text-white py-3.5 flex items-center justify-center gap-2 disabled:opacity-50 transition-colors">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Enter dashboard
          </button>
        </form>
      </div>
    </div>
  );
}
