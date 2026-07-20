import { Link } from "react-router-dom";
import { ArrowUpRight, Palette, Upload, Layers3, Ruler, User } from "lucide-react";
import { HOME } from "@/constants/testIds";
import { COOKIES } from "@/constants/testIds";
import { openCookiePreferences } from "@/components/common/CookieConsent";
import { useT } from "@/i18n/LanguageContext";
import { useAuth } from "@/auth/AuthContext";

export default function Home() {
  const { t } = useT();
  const { user } = useAuth();
  const features = [
    { icon: Upload, label: t("home.f01_label"), text: t("home.f01_text") },
    { icon: Palette, label: t("home.f02_label"), text: t("home.f02_text") },
    { icon: Layers3, label: t("home.f03_label"), text: t("home.f03_text") },
    { icon: Ruler, label: t("home.f04_label"), text: t("home.f04_text") },
  ];

  return (
    <div className="relative">
      {/* Ticker */}
      <div className="border-b border-white/15 bg-acid text-black overflow-hidden">
        <div className="marquee-track py-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="flex shrink-0 items-center gap-8 pr-8">
              {[
                "PRINT ON DEMAND",
                "MADE IN THE VOID",
                "NO MOCK. NO MASS.",
                "SHIPPED IN 72H",
                "1 OF 1 · CUSTOM",
                "240GSM HEAVYWEIGHT",
              ].map((t, j) => (
                <span
                  key={j}
                  className="font-heavy uppercase text-sm tracking-[0.3em] whitespace-nowrap"
                >
                  {t} <span className="mx-6 text-black/50">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Hero */}
      <section className="relative border-b border-white/15">
        <div className="mx-auto max-w-[1600px] px-4 md:px-8 py-16 md:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs tracking-[0.3em] uppercase text-acid mb-6">
              {t("home.hero_pre")}
            </p>
            <h1 className="font-display uppercase leading-[0.85] text-[clamp(3rem,10vw,9rem)] tracking-tighter">
              {t("home.hero_line_1a")}
              <br />
              <span className="text-acid">{t("home.hero_line_2").split(" ")[0]}</span>{" "}
              {t("home.hero_line_2").split(" ").slice(1).join(" ")}
              <br />
              {t("home.hero_line_3")}
            </h1>
            <p className="mt-8 max-w-xl text-white/70 font-mono text-sm md:text-base leading-relaxed">
              {t("home.hero_desc")}
            </p>

            <div className="mt-10 flex flex-col sm:flex-row gap-4">
              <Link
                to="/studio"
                data-testid={HOME.ctaStart}
                className="inline-flex items-center justify-center gap-3 bg-acid text-black font-heavy uppercase tracking-widest px-8 py-4 text-sm hover:bg-acid-dim transition-colors"
              >
                {t("home.cta_studio")}
                <ArrowUpRight className="h-4 w-4" strokeWidth={3} />
              </Link>
              <Link
                to="/studio/hoodie"
                data-testid={HOME.ctaCatalog}
                className="inline-flex items-center justify-center gap-3 border border-white/40 text-white font-mono uppercase tracking-widest px-8 py-4 text-xs hover:bg-white hover:text-black transition-colors"
              >
                {t("home.cta_hoodie")}
              </Link>
              {!user && (
                <Link
                  to="/register"
                  data-testid="home-cta-register"
                  className="inline-flex items-center justify-center gap-3 border border-acid text-acid font-mono uppercase tracking-widest px-8 py-4 text-xs hover:bg-acid hover:text-black transition-colors"
                >
                  <User className="h-4 w-4" strokeWidth={2.4} />
                  {t("auth.no_account")}
                </Link>
              )}
            </div>

            <div className="mt-14 grid grid-cols-3 gap-6 max-w-md">
              {[
                ["12", t("home.stats_colorways")],
                ["5", t("home.stats_sizes")],
                ["∞", t("home.stats_combinations")],
              ].map(([n, l]) => (
                <div key={l} className="border-l border-white/15 pl-4">
                  <div className="font-display text-4xl leading-none">{n}</div>
                  <div className="mt-1 font-mono text-[10px] tracking-[0.3em] uppercase text-white/50">
                    {l}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <div className="relative border border-white/20 bg-obsidian aspect-[4/5] overflow-hidden">
              <img
                src="https://images.pexels.com/photos/11317811/pexels-photo-11317811.jpeg"
                alt="Streetwear model"
                className="w-full h-full object-cover object-center opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-void via-transparent to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 flex items-end justify-between">
                <div>
                  <div className="font-mono text-[10px] tracking-[0.3em] uppercase text-white/60">
                    {t("home.drop_live")}
                  </div>
                  <div className="font-display text-2xl uppercase leading-tight text-white">
                    {t("home.drop_title")}
                  </div>
                </div>
                <div className="border border-acid text-acid px-3 py-1 font-mono text-[10px] tracking-widest uppercase">
                  026 / ∞
                </div>
              </div>
            </div>

            {/* Floating spec card */}
            <div className="hidden lg:block absolute -bottom-8 -left-10 bg-void border border-white/25 p-5 shadow-brutal max-w-[240px]">
              <div className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-2">
                {t("home.spec_title")}
              </div>
              <div className="font-mono text-xs text-white/80 leading-relaxed">
                {t("home.spec_body")}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Process grid */}
      <section className="border-b border-white/15">
        <div className="mx-auto max-w-[1600px] px-4 md:px-8 py-16 md:py-24">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-14">
            <div>
              <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-3">
                {t("home.process_pre")}
              </p>
              <h2 className="font-display uppercase text-4xl md:text-6xl leading-none tracking-tight">
                {t("home.process_h_1")}
                <br /> {t("home.process_h_2")}
              </h2>
            </div>
            <p className="max-w-md font-mono text-sm text-white/60">
              {t("home.process_desc")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-0 border border-white/15">
            {features.map(({ icon: Icon, label, text }, i) => (
              <div
                key={label}
                data-testid={HOME.featureCard(i)}
                className="p-8 border-r border-b border-white/15 last:border-r-0 md:[&:nth-child(2)]:border-r-0 lg:[&:nth-child(2)]:border-r lg:[&:nth-child(4)]:border-r-0 md:[&:nth-child(3)]:border-b-0 md:[&:nth-child(4)]:border-b-0 lg:border-b-0 hover:bg-obsidian transition-colors group"
              >
                <Icon
                  className="h-8 w-8 text-acid group-hover:scale-110 transition-transform"
                  strokeWidth={1.6}
                />
                <div className="mt-8 font-mono text-[10px] tracking-[0.3em] uppercase text-white/50">
                  {label}
                </div>
                <div className="mt-3 font-mono text-sm text-white/90 leading-relaxed">
                  {text}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Manifest / CTA */}
      <section className="bg-obsidian border-b border-white/15">
        <div className="mx-auto max-w-[1600px] px-4 md:px-8 py-20 md:py-32 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-8">
            <h2 className="font-display uppercase leading-[0.9] text-[clamp(2.5rem,7vw,6.5rem)] tracking-tighter">
              {t("home.manifest_a")}
              <br />
              {t("home.manifest_b")} <span className="text-acid">{t("home.manifest_c")}</span>
            </h2>
            <p className="mt-8 max-w-2xl font-mono text-sm md:text-base text-white/60 leading-relaxed">
              {t("home.manifest_desc")}
            </p>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <Link
              to="/studio"
              className="inline-flex items-center gap-3 bg-white text-black font-heavy uppercase tracking-widest px-8 py-5 text-sm hover:bg-acid transition-colors"
            >
              {t("home.cta_build")}
              <ArrowUpRight className="h-4 w-4" strokeWidth={3} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="py-10 px-4 md:px-8 max-w-[1600px] mx-auto flex flex-col md:flex-row justify-between gap-6 font-mono text-[11px] tracking-[0.25em] uppercase text-white/40">
        <div>{t("home.footer_rights")}</div>
        <div className="flex gap-6">
          <span>{t("home.footer_ships")}</span>
          <span>{t("home.footer_print")}</span>
          <span>{t("home.footer_made")}</span>
          <button
            onClick={() => openCookiePreferences()}
            data-testid={COOKIES.reopenLink}
            className="underline hover:text-white normal-case tracking-normal"
          >
            {t("cookies.preferences_link")}
          </button>
        </div>
      </footer>
    </div>
  );
}
