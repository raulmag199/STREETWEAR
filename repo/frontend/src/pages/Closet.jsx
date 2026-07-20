import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Trash2, Share2, ExternalLink, ArrowUpRight, DollarSign } from "lucide-react";
import { listDesigns, deleteDesign, shareDesign, setDesignLicense } from "@/lib/api";
import { CLOSET } from "@/constants/testIds";
import { useT } from "@/i18n/LanguageContext";
import { useAuth } from "@/auth/AuthContext";

export default function Closet() {
  const { t } = useT();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [licensing, setLicensing] = useState(null);

  const load = async () => {
    try {
      setLoading(true);
      const data = await listDesigns();
      setItems(data);
    } catch (e) {
      toast.error("Could not load your closet");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (id) => {
    await deleteDesign(id);
    toast.success(t("closet.removed"));
    load();
  };

  const share = async (id) => {
    try {
      const { share_id } = await shareDesign(id);
      const url = `${window.location.origin}/d/${share_id}`;
      try {
        await navigator.clipboard.writeText(url);
        toast.success(t("closet.copied"), { description: url });
      } catch (_) {
        toast.success(`${t("closet.copied")}: ${url}`);
      }
      load();
    } catch (e) {
      toast.error("Could not share");
    }
  };

  const toggleLicense = async (design) => {
    if (!user) {
      toast.error("Inicia sesión para autorizar la reventa de tus diseños");
      return;
    }
    try {
      setLicensing(design.id);
      await setDesignLicense(design.id, !design.licensed_for_resale);
      toast.success(
        !design.licensed_for_resale
          ? "Reventa autorizada — ganarás comisión en cada venta"
          : "Reventa desactivada",
      );
      load();
    } catch (e) {
      toast.error("No se pudo actualizar la licencia");
    } finally {
      setLicensing(null);
    }
  };

  return (
    <div data-testid={CLOSET.root} className="min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1600px] px-4 md:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
          <div>
            <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-2">
              {t("closet.pre")}
            </p>
            <h1 className="font-display uppercase text-5xl md:text-7xl leading-none tracking-tighter">
              {t("closet.title")}
            </h1>
            <p className="mt-3 max-w-lg font-mono text-xs text-white/50">
              {t("closet.desc")}
            </p>
          </div>
          <Link
            to="/studio"
            className="self-start md:self-auto inline-flex items-center gap-2 bg-acid text-black font-heavy uppercase tracking-widest px-5 py-3 text-xs hover:bg-acid-dim transition-colors"
          >
            {t("closet.new_piece")} <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={3} />
          </Link>
        </div>

        {loading ? (
          <div className="font-mono text-white/50 text-sm">Loading…</div>
        ) : items.length === 0 ? (
          <div
            data-testid={CLOSET.empty}
            className="border border-white/15 p-12 text-center"
          >
            <div className="font-display text-4xl md:text-5xl uppercase text-white/40">
              {t("closet.empty_title")}
            </div>
            <p className="mt-4 font-mono text-sm text-white/50">
              {t("closet.empty_desc")}
            </p>
            <Link
              to="/studio"
              className="mt-8 inline-flex items-center gap-3 bg-acid text-black font-heavy uppercase tracking-widest px-6 py-3 text-sm hover:bg-acid-dim transition-colors"
            >
              {t("closet.new_piece")}
              <ArrowUpRight className="h-4 w-4" strokeWidth={3} />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {items.map((d) => (
              <div
                key={d.id}
                data-testid={CLOSET.item(d.id)}
                className="border border-white/15 flex flex-col group"
              >
                <div
                  className="aspect-square checker-bg border-b border-white/10 relative overflow-hidden"
                  style={{ background: d.color }}
                >
                  {d.preview_data ? (
                    <img
                      src={d.preview_data}
                      alt={d.title}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-mono text-[10px] uppercase tracking-widest text-black/60">
                      {d.product_slug}
                    </div>
                  )}
                  <div className="absolute top-2 left-2 border border-white/40 bg-black/60 backdrop-blur px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-white">
                    {d.product_name}
                  </div>
                  {d.is_public && d.share_id && (
                    <div className="absolute top-2 right-2 bg-acid text-black px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest">
                      {t("closet.shared")}
                    </div>
                  )}
                </div>
                <div className="p-3 flex-1 flex flex-col gap-2">
                  <div className="font-display uppercase text-lg leading-none truncate">
                    {d.title}
                  </div>
                  <div className="flex flex-wrap gap-1 font-mono text-[9px] uppercase tracking-widest text-white/50">
                    <span className="border border-white/15 px-1.5 py-0.5">
                      Size {d.size}
                    </span>
                    <span className="border border-white/15 px-1.5 py-0.5 flex items-center gap-1">
                      <span
                        className="w-2 h-2 border border-white/30"
                        style={{ background: d.color }}
                      />
                      {d.color}
                    </span>
                    <span className="border border-white/15 px-1.5 py-0.5">
                      {d.view}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1">
                    <Link
                      to={`/studio?load=${d.id}`}
                      data-testid={CLOSET.loadItem(d.id)}
                      className="inline-flex items-center justify-center gap-1 border border-white/25 text-white/90 font-mono text-[10px] uppercase tracking-widest px-2 py-2 hover:bg-white hover:text-black transition-colors"
                    >
                      {t("closet.load")}
                    </Link>
                    <button
                      onClick={() => share(d.id)}
                      data-testid={CLOSET.shareItem(d.id)}
                      className="inline-flex items-center justify-center gap-1 border border-acid text-acid font-mono text-[10px] uppercase tracking-widest px-2 py-2 hover:bg-acid hover:text-black transition-colors"
                    >
                      <Share2 className="h-3 w-3" /> {t("closet.share")}
                    </button>
                    <button
                      onClick={() => remove(d.id)}
                      data-testid={CLOSET.deleteItem(d.id)}
                      className="inline-flex items-center justify-center gap-1 border border-white/25 text-white/80 font-mono text-[10px] uppercase tracking-widest px-2 py-2 hover:bg-destructive hover:border-destructive hover:text-white transition-colors"
                      aria-label="Delete"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  {d.is_public && d.share_id && (
                    <a
                      href={`/d/${d.share_id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-white/50 hover:text-acid mt-1"
                    >
                      /d/{d.share_id}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <button
                    onClick={() => toggleLicense(d)}
                    disabled={licensing === d.id}
                    className={`mt-1 inline-flex items-center justify-center gap-1 border font-mono text-[10px] uppercase tracking-widest px-2 py-2 transition-colors disabled:opacity-50 ${
                      d.licensed_for_resale
                        ? "border-acid text-acid hover:bg-acid hover:text-black"
                        : "border-white/25 text-white/60 hover:text-white"
                    }`}
                  >
                    <DollarSign className="h-3 w-3" />
                    {d.licensed_for_resale ? "Reventa autorizada" : "Autorizar reventa (21%/38%)"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
