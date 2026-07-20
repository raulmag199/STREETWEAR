import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  Shirt,
  UploadCloud,
  Trash2,
  Target,
  RotateCcw,
  ShoppingBag,
  Eye,
  ArrowLeftRight,
  ChevronRight,
  Save,
  Share2,
  Plus,
} from "lucide-react";
import ProductCanvas from "@/components/studio/ProductCanvas";
import ReviewsSection from "@/components/studio/ReviewsSection";
import {
  addToCart,
  fetchProducts,
  fileUrl,
  uploadDesign,
  saveDesign,
  shareDesign,
  fetchDesign,
  fetchPublicDesign,
} from "@/lib/api";
import { STUDIO } from "@/constants/testIds";
import { useT } from "@/i18n/LanguageContext";

const COLORS = [
  { hex: "#0a0a0a", label: "Void" },
  { hex: "#f5f5f5", label: "Bone" },
  { hex: "#7a7a7a", label: "Cement" },
  { hex: "#b1b1a0", label: "Sand" },
  { hex: "#4d3a2a", label: "Rust" },
  { hex: "#153c2e", label: "Moss" },
  { hex: "#0f2f5a", label: "Deep" },
  { hex: "#5a1414", label: "Blood" },
  { hex: "#CCFF00", label: "Acid" },
  { hex: "#ff5c33", label: "Flare" },
  { hex: "#ffd400", label: "Ion" },
  { hex: "#ff2fa0", label: "Static" },
];

const SIZES = ["S", "M", "L", "XL", "XXL"];

const PRODUCT_SLUGS = ["tshirt", "longsleeve", "hoodie", "pants"];

const FONTS = [
  { family: "Anton", label: "Anton · Display" },
  { family: "Archivo Black", label: "Archivo Black · Heavy" },
  { family: "Bebas Neue", label: "Bebas Neue · Condensed" },
  { family: "Monoton", label: "Monoton · Neon" },
  { family: "Rubik Mono One", label: "Rubik Mono · Blocky" },
  { family: "VT323", label: "VT323 · Terminal" },
  { family: "IBM Plex Mono", label: "Plex Mono · Technical" },
  { family: "Space Grotesk", label: "Space Grotesk · Clean" },
];

const TEXT_COLORS = ["#ffffff", "#000000", "#CCFF00", "#ff2fa0", "#ffd400", "#ff5c33"];

const genId = () =>
  `t_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

export default function Studio() {
  const { t } = useT();
  const { slug: paramSlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const canvasRef = useRef(null);

  const [products, setProducts] = useState([]);
  const [slug, setSlug] = useState(paramSlug || "tshirt");
  const [color, setColor] = useState("#0a0a0a");
  const [size, setSize] = useState("M");
  const [view, setView] = useState("front");
  const [design, setDesign] = useState(null);
  const [transform, setTransform] = useState(null);
  const [initialTransform, setInitialTransform] = useState(null);
  const [texts, setTexts] = useState([]);
  const [savedDesignId, setSavedDesignId] = useState(null);
  const [sourceDesignId, setSourceDesignId] = useState(null);
  const [sourceLicensed, setSourceLicensed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingDesign, setSavingDesign] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [activeTab, setActiveTab] = useState("color");

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => {});
  }, []);

  useEffect(() => {
    if (paramSlug && paramSlug !== slug) setSlug(paramSlug);
    // eslint-disable-next-line
  }, [paramSlug]);

  // Load a saved (owned) or shared design from URL params
  const loadId = searchParams.get("load");
  const shareParam = searchParams.get("share");
  useEffect(() => {
    const applyDesign = (d) => {
      setSlug(d.product_slug);
      setColor(d.color);
      setSize(d.size);
      setView(d.view || "front");
      if (d.design_path) {
        setDesign({
          url: fileUrl(d.design_path),
          path: d.design_path,
          filename: d.design_filename || "design",
        });
        if (d.transform) setInitialTransform(d.transform);
      } else {
        setDesign(null);
        setInitialTransform(null);
      }
      setTexts(Array.isArray(d.texts) ? d.texts : []);
      setSavedDesignId(d.id || null);
      toast.success(shareParam ? "Remix loaded — make it yours" : "Design loaded");
    };

    if (loadId) {
      fetchDesign(loadId).then(applyDesign).catch(() => toast.error("Could not load design"));
    } else if (shareParam) {
      fetchPublicDesign(shareParam)
        .then((d) => {
          applyDesign(d);
          // Remixing someone else's shared design: keep the original design id
          // so a licensed sale can be attributed to its creator.
          setSourceDesignId(d.id || null);
          setSourceLicensed(!!d.licensed_for_resale);
          // This is a remix, not the owner's own saved copy — don't treat it
          // as already saved.
          setSavedDesignId(null);
        })
        .catch(() => toast.error("Shared design not found"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadId, shareParam]);

  const product = useMemo(
    () => products.find((p) => p.slug === slug),
    [products, slug],
  );

  const onTextUpdate = useCallback((id, patch) => {
    setTexts((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }, []);

  const addText = () => {
    const id = genId();
    setActiveTab("text");
    setTexts((prev) => [
      ...prev,
      {
        id,
        text: "YOUR TEXT",
        fontFamily: "Anton",
        fill: "#ffffff",
        fontSize: 56,
        left: 240,
        top: 280,
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
    ]);
  };

  const updateTextField = (id, patch) => {
    setTexts((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeText = (id) => {
    setTexts((prev) => prev.filter((it) => it.id !== id));
  };

  const onFile = async (file) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error("File exceeds 8MB");
      return;
    }
    try {
      setUploading(true);
      const res = await uploadDesign(file);
      setDesign({
        url: fileUrl(res.path),
        path: res.path,
        filename: res.filename,
      });
      toast.success(t("studio.upload_ok"));
    } catch (e) {
      console.error(e);
      toast.error(t("studio.upload_failed"));
    } finally {
      setUploading(false);
    }
  };

  const handleAddToCart = async () => {
    try {
      setSaving(true);
      const preview = canvasRef.current?.exportPng?.();
      await addToCart({
        product_slug: slug,
        color,
        size,
        quantity: 1,
        design_path: design?.path || null,
        design_filename: design?.filename || null,
        design_side: view,
        transform: transform || null,
        preview_data: preview,
        source_design_id: sourceLicensed ? sourceDesignId : null,
      });
      toast.success(t("studio.cart_added"));
      window.dispatchEvent(new Event("cart:update"));
    } catch (e) {
      toast.error(t("studio.cart_failed"));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDesign = async () => {
    try {
      setSavingDesign(true);
      const preview = canvasRef.current?.exportPng?.();
      const saved = await saveDesign({
        product_slug: slug,
        color,
        size,
        view,
        design_path: design?.path || null,
        design_filename: design?.filename || null,
        transform: transform || null,
        texts,
        preview_data: preview,
      });
      setSavedDesignId(saved.id);
      toast.success("Saved to your closet");
    } catch (e) {
      toast.error("Could not save design");
    } finally {
      setSavingDesign(false);
    }
  };

  const handleShareDesign = async () => {
    try {
      setSharing(true);
      // Ensure it's saved first
      let designId = savedDesignId;
      if (!designId) {
        const preview = canvasRef.current?.exportPng?.();
        const saved = await saveDesign({
          product_slug: slug,
          color,
          size,
          view,
          design_path: design?.path || null,
          design_filename: design?.filename || null,
          transform: transform || null,
          texts,
          preview_data: preview,
        });
        designId = saved.id;
        setSavedDesignId(designId);
      }
      const { share_id } = await shareDesign(designId);
      const shareUrl = `${window.location.origin}/d/${share_id}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast.success(t("studio.copied"), { description: shareUrl });
      } catch (_) {
        toast.success(`${t("studio.copied")}: ${shareUrl}`);
      }
    } catch (e) {
      toast.error(t("studio.could_not_share"));
    } finally {
      setSharing(false);
    }
  };

  const changeSlug = (s) => {
    setSlug(s);
    navigate(`/studio/${s}`, { replace: true });
  };

  return (
    <div data-testid={STUDIO.root} className="min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="border-b border-white/15 px-4 md:px-8 py-6 bg-obsidian">
        <div className="mx-auto max-w-[1600px] flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-2">
              {t("studio.pre_title")}
            </p>
            <h1 className="font-display uppercase text-4xl md:text-6xl leading-none tracking-tighter">
              {product?.name || "ESSENTIAL TEE"}
            </h1>
            <p className="mt-2 font-mono text-xs text-white/50 max-w-lg">
              {product?.description || t("studio.desc_default")}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="font-mono text-[10px] tracking-[0.3em] uppercase text-white/40">
              {t("studio.base_price")}
            </div>
            <div className="font-display text-4xl">
              ${product?.base_price?.toFixed(2) || "39.00"}
            </div>
          </div>
        </div>
      </div>

      {/* Body: Split pane on desktop, stacked on mobile */}
      <div className="mx-auto max-w-[1600px] px-4 md:px-8 py-6 md:py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-10 items-start">
        {/* Canvas column */}
        <div className="lg:col-span-7 xl:col-span-8 lg:sticky lg:top-20">
          {/* Product & view toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="inline-flex border border-white/20 overflow-x-auto max-w-full">
              {PRODUCT_SLUGS.map((s, idx) => (
                <button
                  key={s}
                  onClick={() => changeSlug(s)}
                  data-testid={`studio-product-${s}`}
                  className={`px-3 md:px-4 py-2 font-mono text-[11px] tracking-[0.2em] uppercase flex items-center gap-2 transition-colors whitespace-nowrap ${
                    idx > 0 ? "border-l border-white/20" : ""
                  } ${
                    slug === s
                      ? "bg-acid text-black"
                      : "text-white/80 hover:bg-white/5"
                  }`}
                >
                  <Shirt className="h-3.5 w-3.5" />
                  {t(`product.${s}`)}
                </button>
              ))}
            </div>

            <div className="inline-flex border border-white/20">
              <button
                onClick={() => setView("front")}
                data-testid={STUDIO.viewFront}
                className={`px-4 py-2 font-mono text-[11px] tracking-[0.25em] uppercase flex items-center gap-2 transition-colors ${
                  view === "front"
                    ? "bg-white text-black"
                    : "text-white/80 hover:bg-white/5"
                }`}
              >
                <Eye className="h-3.5 w-3.5" /> {t("studio.view_front")}
              </button>
              <button
                onClick={() => setView("back")}
                data-testid={STUDIO.viewBack}
                className={`px-4 py-2 font-mono text-[11px] tracking-[0.25em] uppercase flex items-center gap-2 border-l border-white/20 transition-colors ${
                  view === "back"
                    ? "bg-white text-black"
                    : "text-white/80 hover:bg-white/5"
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" /> {t("studio.view_back")}
              </button>
            </div>
          </div>

          <ProductCanvas
            ref={canvasRef}
            slug={slug}
            view={view}
            color={color}
            designUrl={design?.url || null}
            initialDesignTransform={initialTransform}
            texts={texts}
            onDesignChange={setTransform}
            onTextUpdate={onTextUpdate}
          />

          {/* Canvas action row */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              onClick={() => canvasRef.current?.centerDesign?.()}
              data-testid={STUDIO.centerDesign}
              disabled={!design}
              className="inline-flex items-center gap-2 border border-white/25 px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-white/80 hover:bg-white/5 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <Target className="h-3.5 w-3.5" /> {t("studio.center")}
            </button>
            <button
              onClick={() => canvasRef.current?.deleteDesign?.()}
              data-testid={STUDIO.deleteDesign}
              disabled={!design}
              className="inline-flex items-center gap-2 border border-white/25 px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-white/80 hover:bg-white/5 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" /> {t("studio.delete")}
            </button>
            <button
              onClick={() => {
                canvasRef.current?.clearAll?.();
                setDesign(null);
                setTexts([]);
                setSavedDesignId(null);
                setInitialTransform(null);
                setColor("#0a0a0a");
                toast(t("studio.canvas_reset"));
              }}
              data-testid={STUDIO.clearAll}
              className="inline-flex items-center gap-2 border border-white/25 px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-white/80 hover:bg-white/5 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {t("studio.reset")}
            </button>
            <div className="ml-auto font-mono text-[10px] tracking-[0.25em] uppercase text-white/40">
              {t("studio.print_area")}
            </div>
          </div>
        </div>

        {/* Controls column */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-6">
          {/* Tabs (mobile-friendly) */}
          <div className="flex border border-white/20 divide-x divide-white/15 overflow-hidden">
            {[
              { id: "color", label: t("studio.tab_color") },
              { id: "design", label: t("studio.tab_design") },
              { id: "text", label: t("studio.tab_text") },
              { id: "fit", label: t("studio.tab_fit") },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                data-testid={STUDIO.toolTab(tab.id)}
                className={`flex-1 px-3 py-3 font-mono text-[11px] tracking-[0.25em] uppercase transition-colors ${
                  activeTab === tab.id
                    ? "bg-acid text-black"
                    : "text-white/70 hover:bg-white/5"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Panel content */}
          {activeTab === "color" && (
            <div className="border border-white/15 p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid">
                  {t("studio.base_colorway")}
                </div>
                <div className="font-mono text-[10px] tracking-widest uppercase text-white/50">
                  {COLORS.find((c) => c.hex === color)?.label || color}
                </div>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c.hex}
                    onClick={() => setColor(c.hex)}
                    data-testid={STUDIO.colorSwatch(c.hex)}
                    aria-label={c.label}
                    className={`aspect-square border-2 transition-transform ${
                      color === c.hex
                        ? "border-acid scale-95"
                        : "border-white/15 hover:border-white/50"
                    }`}
                    style={{ background: c.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {activeTab === "design" && (
            <div className="border border-white/15 p-5">
              <div className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-4">
                {t("studio.your_artwork")}
              </div>
              <label
                htmlFor="upload-input"
                data-testid={STUDIO.uploadTrigger}
                className="cursor-pointer flex flex-col items-center justify-center border-2 border-dashed border-white/20 hover:border-acid transition-colors p-8 text-center"
              >
                <UploadCloud className="h-8 w-8 text-acid mb-3" strokeWidth={1.6} />
                <div className="font-mono text-sm text-white/80">
                  {uploading ? t("studio.uploading") : t("studio.upload_hint")}
                </div>
                <div className="mt-1 font-mono text-[10px] tracking-widest uppercase text-white/40">
                  {t("studio.upload_meta")}
                </div>
                <input
                  id="upload-input"
                  data-testid={STUDIO.uploadInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  className="hidden"
                  onChange={(e) => onFile(e.target.files?.[0])}
                />
              </label>

              {design && (
                <div className="mt-4 flex items-center justify-between border border-white/15 p-3 bg-black/40">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={design.url}
                      alt="preview"
                      className="w-10 h-10 object-contain border border-white/15 bg-black"
                    />
                    <div className="min-w-0">
                      <div className="font-mono text-xs truncate max-w-[160px]">
                        {design.filename}
                      </div>
                      <div className="font-mono text-[10px] uppercase tracking-widest text-white/40">
                        {t("studio.drag_reposition")}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      canvasRef.current?.deleteDesign?.();
                      setDesign(null);
                    }}
                    aria-label="Remove design"
                    className="p-2 border border-white/20 text-white/70 hover:bg-destructive hover:border-destructive hover:text-white transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === "text" && (
            <div className="border border-white/15 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid">
                  {t("studio.text_layers")}
                </div>
                <button
                  onClick={addText}
                  data-testid={STUDIO.addTextButton}
                  className="inline-flex items-center gap-2 border border-white/25 px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest hover:bg-white/5 transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  {t("studio.add_text")}
                </button>
              </div>

              {texts.length === 0 && (
                <div className="font-mono text-xs text-white/40 leading-relaxed border border-dashed border-white/15 p-4">
                  {t("studio.no_text")}
                </div>
              )}

              <div className="space-y-4">
                {texts.map((tx, i) => (
                  <div key={tx.id} className="border border-white/10 p-3 space-y-3 bg-black/30">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                        {t("studio.layer")} {String(i + 1).padStart(2, "0")}
                      </span>
                      <button
                        onClick={() => removeText(tx.id)}
                        data-testid={STUDIO.textDelete(tx.id)}
                        aria-label="Remove text layer"
                        className="p-1.5 border border-white/20 text-white/70 hover:bg-destructive hover:border-destructive hover:text-white transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <input
                      value={tx.text}
                      data-testid={STUDIO.textInput(tx.id)}
                      onChange={(e) => updateTextField(tx.id, { text: e.target.value })}
                      placeholder={t("studio.type_placeholder")}
                      className="w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
                    />

                    <select
                      value={tx.fontFamily}
                      data-testid={STUDIO.textFont(tx.id)}
                      onChange={(e) => updateTextField(tx.id, { fontFamily: e.target.value })}
                      className="w-full bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none"
                      style={{ fontFamily: tx.fontFamily }}
                    >
                      {FONTS.map((f) => (
                        <option key={f.family} value={f.family} style={{ fontFamily: f.family }}>
                          {f.label}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5">
                        {TEXT_COLORS.map((c) => (
                          <button
                            key={c}
                            onClick={() => updateTextField(tx.id, { fill: c })}
                            aria-label={`text color ${c}`}
                            className={`w-6 h-6 border-2 transition-transform ${
                              tx.fill === c ? "border-acid scale-90" : "border-white/20 hover:border-white/50"
                            }`}
                            style={{ background: c }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                          {t("studio.size")}
                        </span>
                        <input
                          type="range"
                          min={16}
                          max={140}
                          value={tx.fontSize || 48}
                          onChange={(e) =>
                            updateTextField(tx.id, { fontSize: Number(e.target.value) })
                          }
                          className="accent-[#CCFF00] w-24"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "fit" && (
            <div className="border border-white/15 p-5">
              <div className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-4">
                {t("studio.size")}
              </div>
              <div className="grid grid-cols-5 gap-2">
                {SIZES.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSize(s)}
                    data-testid={STUDIO.sizeButton(s)}
                    className={`aspect-square border font-heavy uppercase transition-colors ${
                      size === s
                        ? "bg-acid text-black border-acid"
                        : "border-white/25 text-white hover:bg-white/5"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3 font-mono text-[10px] tracking-widest uppercase text-white/50">
                <div className="border border-white/10 p-3">
                  <div className="text-white/70">{t("studio.fit")}</div>
                  <div className="mt-1 text-white">{t("studio.boxy")}</div>
                </div>
                <div className="border border-white/10 p-3">
                  <div className="text-white/70">{t("studio.weight")}</div>
                  <div className="mt-1 text-white">
                    {slug === "hoodie"
                      ? "400gsm"
                      : slug === "pants"
                      ? "320gsm"
                      : slug === "longsleeve"
                      ? "260gsm"
                      : "240gsm"}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Order summary + add to cart */}
          <div className="border border-white/15 p-5 space-y-4">
            <div className="flex justify-between font-mono text-xs uppercase tracking-widest text-white/60">
              <span>{t("studio.product")}</span>
              <span className="text-white">{product?.name || "Tee"}</span>
            </div>
            <div className="flex justify-between font-mono text-xs uppercase tracking-widest text-white/60">
              <span>{t("studio.size")}</span>
              <span className="text-white">{size}</span>
            </div>
            <div className="flex justify-between font-mono text-xs uppercase tracking-widest text-white/60 items-center">
              <span>{t("studio.color")}</span>
              <span className="flex items-center gap-2">
                <span
                  className="w-4 h-4 border border-white/30"
                  style={{ background: color }}
                />
                <span className="text-white">{color}</span>
              </span>
            </div>
            <div className="flex justify-between font-mono text-xs uppercase tracking-widest text-white/60">
              <span>{t("studio.design")}</span>
              <span className="text-white truncate max-w-[180px]">
                {design ? design.filename : t("studio.none")}
              </span>
            </div>
            <div className="h-px bg-white/10" />
            <div className="flex justify-between items-baseline">
              <span className="font-mono text-[10px] tracking-[0.3em] uppercase text-white/50">
                {t("studio.total")}
              </span>
              <span className="font-display text-4xl">
                ${product?.base_price?.toFixed(2) || "39.00"}
              </span>
            </div>

            <button
              onClick={handleAddToCart}
              disabled={saving}
              data-testid={STUDIO.addToCart}
              className="w-full inline-flex items-center justify-center gap-3 bg-acid text-black font-heavy uppercase tracking-widest px-6 py-4 text-sm hover:bg-acid-dim transition-colors disabled:opacity-60 disabled:pointer-events-none"
            >
              <ShoppingBag className="h-4 w-4" strokeWidth={3} />
              {saving ? t("studio.adding") : t("studio.add_to_cart")}
              <ChevronRight className="h-4 w-4" strokeWidth={3} />
            </button>

            {sourceLicensed && (
              <p className="font-mono text-[10px] text-white/40 uppercase tracking-widest">
                Este diseño tiene licencia — su creador recibe una comisión por tu compra.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleSaveDesign}
                disabled={savingDesign}
                data-testid={STUDIO.saveDesign}
                className="inline-flex items-center justify-center gap-2 border border-white/25 text-white font-mono text-[11px] uppercase tracking-widest px-4 py-3 hover:bg-white hover:text-black transition-colors disabled:opacity-60 disabled:pointer-events-none"
              >
                <Save className="h-3.5 w-3.5" />
                {savingDesign ? t("studio.saving") : t("studio.save")}
              </button>
              <button
                onClick={handleShareDesign}
                disabled={sharing}
                data-testid={STUDIO.shareDesign}
                className="inline-flex items-center justify-center gap-2 border border-acid text-acid font-mono text-[11px] uppercase tracking-widest px-4 py-3 hover:bg-acid hover:text-black transition-colors disabled:opacity-60 disabled:pointer-events-none"
              >
                <Share2 className="h-3.5 w-3.5" />
                {sharing ? t("studio.sharing") : t("studio.share")}
              </button>
            </div>
          </div>
        </div>
      </div>

      <ReviewsSection productSlug={product?.slug} />
    </div>
  );
}
