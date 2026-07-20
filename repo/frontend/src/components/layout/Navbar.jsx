import { Link, NavLink, useLocation } from "react-router-dom";
import { ShoppingBag, Menu, X, FolderOpen, Globe, User, Percent } from "lucide-react";
import { useEffect, useState } from "react";
import { listCart } from "@/lib/api";
import { NAV } from "@/constants/testIds";
import { useT } from "@/i18n/LanguageContext";
import { useAuth } from "@/auth/AuthContext";

const linkBase =
  "text-xs tracking-[0.25em] uppercase font-mono transition-colors duration-150";

export default function Navbar() {
  const { t, lang, setLang } = useT();
  const { user } = useAuth();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const refresh = async () => {
    try {
      const items = await listCart();
      setCount(items.reduce((a, b) => a + (b.quantity || 1), 0));
    } catch (_) { /* noop */ }
  };

  useEffect(() => {
    refresh();
    const onStorage = () => refresh();
    window.addEventListener("cart:update", onStorage);
    return () => window.removeEventListener("cart:update", onStorage);
  }, []);

  useEffect(() => {
    refresh();
    setOpen(false);
  }, [location.pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-white/15 bg-void/95 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 md:px-8">
        <Link
          to="/"
          data-testid={NAV.logo}
          className="flex items-center gap-2 group"
        >
          <span className="font-display text-3xl leading-none tracking-tight text-white">
            VOID<span className="text-acid">/</span>LAB
          </span>
          <span className="hidden md:inline text-[10px] font-mono text-white/40 tracking-[0.3em] uppercase mt-2">
            Custom Studio · 026
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-10">
          <NavLink
            to="/"
            end
            data-testid={NAV.home}
            className={({ isActive }) =>
              `${linkBase} ${isActive ? "text-acid" : "text-white/70 hover:text-white"}`
            }
          >
            {t("nav.home")}
          </NavLink>
          <NavLink
            to="/studio"
            data-testid={NAV.studio}
            className={({ isActive }) =>
              `${linkBase} ${isActive ? "text-acid" : "text-white/70 hover:text-white"}`
            }
          >
            {t("nav.studio")}
          </NavLink>
          <NavLink
            to="/closet"
            data-testid={NAV.closet}
            className={({ isActive }) =>
              `${linkBase} flex items-center gap-2 ${isActive ? "text-acid" : "text-white/70 hover:text-white"}`
            }
          >
            <FolderOpen className="h-4 w-4" strokeWidth={2.4} />
            {t("nav.closet")}
          </NavLink>
          <NavLink
            to="/cart"
            data-testid={NAV.cart}
            className={({ isActive }) =>
              `${linkBase} flex items-center gap-2 ${isActive ? "text-acid" : "text-white/70 hover:text-white"}`
            }
          >
            <ShoppingBag className="h-4 w-4" strokeWidth={2.4} />
            <span>{t("nav.cart")}</span>
            <span
              data-testid={NAV.cartCount}
              className="min-w-[22px] px-1.5 py-0.5 text-[10px] bg-acid text-black text-center font-heavy leading-none"
            >
              {count}
            </span>
          </NavLink>

          <NavLink
            to={user ? "/closet" : "/login"}
            data-testid="nav-account"
            className={({ isActive }) =>
              `${linkBase} flex items-center gap-2 ${isActive ? "text-acid" : "text-white/70 hover:text-white"}`
            }
          >
            <User className="h-4 w-4" strokeWidth={2.4} />
            {user ? (user.name || user.email) : t("auth.sign_in")}
          </NavLink>

          {user && (
            <NavLink
              to="/affiliate"
              data-testid="nav-affiliate"
              className={({ isActive }) =>
                `${linkBase} flex items-center gap-2 ${isActive ? "text-acid" : "text-white/70 hover:text-white"}`
              }
            >
              <Percent className="h-4 w-4" strokeWidth={2.4} />
              Afiliados
            </NavLink>
          )}

          <div
            data-testid={NAV.langToggle}
            className="flex items-center border border-white/20 divide-x divide-white/15"
          >
            <button
              onClick={() => setLang("en")}
              data-testid={NAV.langEn}
              aria-label="English"
              className={`px-2.5 py-1 font-mono text-[10px] tracking-[0.25em] uppercase transition-colors ${
                lang === "en" ? "bg-acid text-black" : "text-white/70 hover:bg-white/5"
              }`}
            >
              EN
            </button>
            <button
              onClick={() => setLang("es")}
              data-testid={NAV.langEs}
              aria-label="Español"
              className={`px-2.5 py-1 font-mono text-[10px] tracking-[0.25em] uppercase transition-colors ${
                lang === "es" ? "bg-acid text-black" : "text-white/70 hover:bg-white/5"
              }`}
            >
              ES
            </button>
          </div>
        </nav>

        <button
          onClick={() => setOpen((s) => !s)}
          data-testid="nav-mobile-toggle"
          aria-label="Menu"
          className="md:hidden p-2 border border-white/25 text-white"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-white/15 bg-obsidian px-4 py-4 flex flex-col gap-4">
          <NavLink to="/" end data-testid={`${NAV.home}-mobile`} className={linkBase + " text-white/80"}>
            {t("nav.home")}
          </NavLink>
          <NavLink to="/studio" data-testid={`${NAV.studio}-mobile`} className={linkBase + " text-white/80"}>
            {t("nav.studio")}
          </NavLink>
          <NavLink to="/closet" data-testid={`${NAV.closet}-mobile`} className={linkBase + " text-white/80 flex items-center gap-2"}>
            <FolderOpen className="h-4 w-4" />
            {t("nav.closet")}
          </NavLink>
          <NavLink to="/cart" data-testid={`${NAV.cart}-mobile`} className={linkBase + " text-white/80 flex items-center gap-2"}>
            <ShoppingBag className="h-4 w-4" />
            {t("nav.cart")} · {count}
          </NavLink>
          <NavLink to={user ? "/closet" : "/login"} data-testid="nav-account-mobile" className={linkBase + " text-white/80 flex items-center gap-2"}>
            <User className="h-4 w-4" />
            {user ? (user.name || user.email) : t("auth.sign_in")}
          </NavLink>
          {user && (
            <NavLink to="/affiliate" data-testid="nav-affiliate-mobile" className={linkBase + " text-white/80 flex items-center gap-2"}>
              <Percent className="h-4 w-4" />
              Afiliados
            </NavLink>
          )}
          <div className="flex items-center gap-2 pt-2 border-t border-white/10">
            <Globe className="h-3.5 w-3.5 text-white/50" />
            <button
              onClick={() => setLang("en")}
              data-testid={`${NAV.langEn}-mobile`}
              className={`px-3 py-1 font-mono text-[10px] tracking-widest uppercase ${lang === "en" ? "bg-acid text-black" : "text-white/70 border border-white/20"}`}
            >
              EN
            </button>
            <button
              onClick={() => setLang("es")}
              data-testid={`${NAV.langEs}-mobile`}
              className={`px-3 py-1 font-mono text-[10px] tracking-widest uppercase ${lang === "es" ? "bg-acid text-black" : "text-white/70 border border-white/20"}`}
            >
              ES
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
