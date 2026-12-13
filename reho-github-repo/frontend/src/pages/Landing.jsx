import { useState } from "react";
import { SiteHeader, Hero } from "@/components/landing/Top";
import { Services, Categories, Sustainability, SiteFooter } from "@/components/landing/Sections";
import { AshanChat } from "@/components/AshanChat";
import { Portfolio } from "@/components/landing/Portfolio";

export default function Landing() {
  const [chatOpen, setChatOpen] = useState(false);
  const openChat = () => setChatOpen(true);
  return (
    <div data-testid="landing-page" className="bg-[#F8F6F0]">
      <SiteHeader onConsult={openChat} />
      <Hero onConsult={openChat} />
      <Services />
      <Categories onConsult={openChat} />
      <Portfolio />
      <Sustainability />
      <SiteFooter onConsult={openChat} />
      <AshanChat open={chatOpen} setOpen={setChatOpen} />
    </div>
  );
}
