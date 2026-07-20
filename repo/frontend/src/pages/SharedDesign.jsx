import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight, Wand2 } from "lucide-react";
import { fetchPublicDesign, fileUrl } from "@/lib/api";
import { SHARE } from "@/constants/testIds";
import { useT } from "@/i18n/LanguageContext";

export default function SharedDesign() {
  const { t } = useT();
  const { shareId } = useParams();
  const [design, setDesign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetchPublicDesign(shareId)
      .then((d) => setDesign(d))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [shareId]);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center font-mono text-white/50 text-sm">
        Loading…
      </div>
    );
  }

  if (error || !design) {
    return (
      <div
        data-testid={SHARE.notFound}
        className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-6"
      >
        <div className="border border-white/15 p-10 text-center max-w-md">
          <div className="font-display text-4xl uppercase text-white/40">
            {t("share.broken_title")}
          </div>
          <p className="mt-3 font-mono text-sm text-white/60">
            {t("share.broken_desc")}
          </p>
          <Link
            to="/studio"
            className="mt-6 inline-flex items-center gap-2 bg-acid text-black font-heavy uppercase tracking-widest px-5 py-3 text-xs hover:bg-acid-dim transition-colors"
          >
            {t("share.compose_own")} <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={3} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div data-testid={SHARE.root} className="min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1400px] px-4 md:px-8 py-10 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Preview */}
        <div className="lg:col-span-7">
          <div
            className="checker-bg border border-white/15 aspect-square flex items-center justify-center overflow-hidden"
            style={{ background: design.color }}
          >
            {design.preview_data ? (
              <img
                src={design.preview_data}
                alt={design.title}
                className="w-full h-full object-contain"
              />
            ) : design.design_path ? (
              <img
                src={fileUrl(design.design_path)}
                alt={design.title}
                className="max-w-[70%] max-h-[70%] object-contain"
              />
            ) : (
              <div className="font-mono text-white/50 uppercase tracking-widest text-sm">
                No preview
              </div>
            )}
          </div>
        </div>

        {/* Meta */}
        <div className="lg:col-span-5 space-y-6">
          <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid">
            {t("share.pre")} · /d/{design.share_id}
          </p>
          {design.licensed_for_resale && (
            <p className="inline-block border border-acid text-acid font-mono text-[9px] uppercase tracking-widest px-2 py-1">
              Diseño con licencia · su creador gana comisión en cada venta
            </p>
          )}
          <h1 className="font-display uppercase text-4xl md:text-6xl leading-none tracking-tighter">
            {design.title}
          </h1>
          <p className="font-mono text-sm text-white/60 leading-relaxed">
            {t("share.shared_desc", { product: design.product_name })}
          </p>

          <div className="grid grid-cols-2 gap-3 font-mono text-[10px] tracking-widest uppercase text-white/50">
            <div className="border border-white/10 p-3">
              <div className="text-white/60">{t("share.product")}</div>
              <div className="mt-1 text-white text-xs normal-case">
                {design.product_name}
              </div>
            </div>
            <div className="border border-white/10 p-3">
              <div className="text-white/60">{t("share.size")}</div>
              <div className="mt-1 text-white text-xs">{design.size}</div>
            </div>
            <div className="border border-white/10 p-3">
              <div className="text-white/60">{t("share.color")}</div>
              <div className="mt-1 flex items-center gap-2 text-white text-xs">
                <span
                  className="w-3 h-3 border border-white/30"
                  style={{ background: design.color }}
                />
                {design.color}
              </div>
            </div>
            <div className="border border-white/10 p-3">
              <div className="text-white/60">{t("share.view")}</div>
              <div className="mt-1 text-white text-xs capitalize">{design.view}</div>
            </div>
          </div>

          <Link
            to={`/studio?share=${design.share_id}`}
            data-testid={SHARE.remix}
            className="w-full inline-flex items-center justify-center gap-3 bg-acid text-black font-heavy uppercase tracking-widest px-6 py-4 text-sm hover:bg-acid-dim transition-colors"
          >
            <Wand2 className="h-4 w-4" strokeWidth={3} />
            {t("share.remix")}
          </Link>
          <p className="font-mono text-[10px] text-white/40 uppercase tracking-widest">
            {t("share.remix_hint")}
          </p>
        </div>
      </div>
    </div>
  );
}
