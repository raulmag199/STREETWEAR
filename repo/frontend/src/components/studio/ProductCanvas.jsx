import { useEffect, useImperativeHandle, useRef, forwardRef } from "react";
import * as fabric from "fabric";
import { GARMENTS, PRINT_AREAS, CANVAS_W, CANVAS_H } from "./garments";

/**
 * ProductCanvas
 * A Fabric.js canvas rendering a garment silhouette + printable area guides,
 * with an optional user-uploaded design that is draggable / resizable inside
 * the guides.
 *
 * Props:
 *  - slug: "tshirt" | "hoodie"
 *  - view: "front" | "back"
 *  - color: hex string (fill of body)
 *  - designUrl: string | null
 *  - onDesignChange: (transform | null) => void
 */
const ProductCanvas = forwardRef(function ProductCanvas(
  {
    slug = "tshirt",
    view = "front",
    color = "#111111",
    designUrl = null,
    initialDesignTransform = null,
    texts = [],
    onDesignChange,
    onTextUpdate,
  },
  ref,
) {
  const wrapperRef = useRef(null);
  const canvasElRef = useRef(null);
  const fabricRef = useRef(null);
  const designObjRef = useRef(null);
  const bodyRef = useRef(null);
  const detailsRef = useRef([]);
  const printAreaRef = useRef(null);
  const clipRectRef = useRef(null);
  const currentDesignUrl = useRef(null);
  const pendingTransformRef = useRef(null);
  const textObjectsRef = useRef(new Map());

  // Resize helper to fit wrapper width while keeping aspect ratio
  const resizeCanvas = () => {
    const canvas = fabricRef.current;
    if (!canvas || !wrapperRef.current) return;
    const wrapperW = wrapperRef.current.clientWidth;
    const maxW = Math.min(wrapperW, 620);
    const scale = maxW / CANVAS_W;
    canvas.setDimensions(
      { width: CANVAS_W * scale, height: CANVAS_H * scale },
      { cssOnly: false },
    );
    canvas.setZoom(scale);
    canvas.requestRenderAll();
  };

  // Initialize once
  useEffect(() => {
    const c = new fabric.Canvas(canvasElRef.current, {
      backgroundColor: "transparent",
      selection: false,
      preserveObjectStacking: true,
      controlsAboveOverlay: true,
    });
    fabricRef.current = c;

    // Nice looking corner controls
    fabric.InteractiveFabricObject.ownDefaults = {
      ...fabric.InteractiveFabricObject.ownDefaults,
      cornerStyle: "rect",
      cornerColor: "#CCFF00",
      cornerStrokeColor: "#000",
      transparentCorners: false,
      borderColor: "#CCFF00",
      borderScaleFactor: 2,
      cornerSize: 10,
      padding: 2,
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    if (wrapperRef.current) ro.observe(wrapperRef.current);

    return () => {
      ro.disconnect();
      c.dispose();
      fabricRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild garment silhouette when slug/view/color changes
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    // Remove old body + details + print area, keep design if any
    if (bodyRef.current) canvas.remove(bodyRef.current);
    detailsRef.current.forEach((d) => canvas.remove(d));
    detailsRef.current = [];
    if (printAreaRef.current) canvas.remove(printAreaRef.current);

    const garment = GARMENTS[slug]?.[view] || GARMENTS.tshirt.front;

    const body = new fabric.Path(garment.body, {
      fill: color,
      stroke: "rgba(255,255,255,0.28)",
      strokeWidth: 1.5,
      selectable: false,
      evented: false,
      hoverCursor: "default",
    });
    bodyRef.current = body;
    canvas.add(body);
    canvas.sendObjectToBack(body);

    (garment.details || []).forEach((d) => {
      const p = new fabric.Path(d, {
        fill: "transparent",
        stroke: "rgba(255,255,255,0.18)",
        strokeWidth: 1.2,
        selectable: false,
        evented: false,
        hoverCursor: "default",
      });
      detailsRef.current.push(p);
      canvas.add(p);
    });

    // Printable area guide
    const area = PRINT_AREAS[slug]?.[view] || PRINT_AREAS.tshirt.front;
    const guide = new fabric.Rect({
      left: area.left,
      top: area.top,
      width: area.width,
      height: area.height,
      fill: "rgba(204,255,0,0.04)",
      stroke: "#CCFF00",
      strokeDashArray: [6, 6],
      strokeWidth: 1,
      selectable: false,
      evented: false,
      hoverCursor: "default",
      objectCaching: false,
    });
    printAreaRef.current = guide;
    canvas.add(guide);

    // Move design to front if exists
    if (designObjRef.current) {
      canvas.bringObjectToFront(designObjRef.current);
    }

    canvas.requestRenderAll();
    resizeCanvas();
  }, [slug, view, color]);

  // Load/refresh design image
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    // Remove old design
    if (designObjRef.current) {
      canvas.remove(designObjRef.current);
      designObjRef.current = null;
      onDesignChange?.(null);
    }

    currentDesignUrl.current = designUrl;
    pendingTransformRef.current = initialDesignTransform;
    if (!designUrl) {
      canvas.requestRenderAll();
      return;
    }

    fabric.FabricImage.fromURL(designUrl, { crossOrigin: "anonymous" })
      .then((img) => {
        // Ignore if url changed while loading
        if (currentDesignUrl.current !== designUrl) return;
        const area = PRINT_AREAS[slug]?.[view] || PRINT_AREAS.tshirt.front;
        const pt = pendingTransformRef.current;
        // Fit inside area maintaining aspect ratio
        const scale = Math.min(
          (area.width * 0.8) / img.width,
          (area.height * 0.8) / img.height,
        );
        img.set({
          left: pt?.left ?? area.left + area.width / 2,
          top: pt?.top ?? area.top + area.height / 2,
          originX: "center",
          originY: "center",
          scaleX: pt?.scaleX ?? scale,
          scaleY: pt?.scaleY ?? scale,
          angle: pt?.angle ?? 0,
          hasRotatingPoint: true,
          lockUniScaling: true,
          objectCaching: false,
        });
        pendingTransformRef.current = null;

        img.on("modified", () => {
          onDesignChange?.({
            left: img.left,
            top: img.top,
            scaleX: img.scaleX,
            scaleY: img.scaleY,
            angle: img.angle || 0,
          });
        });

        designObjRef.current = img;
        canvas.add(img);
        canvas.setActiveObject(img);
        canvas.requestRenderAll();
        onDesignChange?.({
          left: img.left,
          top: img.top,
          scaleX: img.scaleX,
          scaleY: img.scaleY,
          angle: img.angle || 0,
        });
      })
      .catch((e) => {
        console.error("Failed to load design", e);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designUrl]);

  // Sync text layers with fabric IText objects
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const currentIds = new Set(texts.map((t) => t.id));

    // Remove missing
    for (const [id, obj] of Array.from(textObjectsRef.current.entries())) {
      if (!currentIds.has(id)) {
        canvas.remove(obj);
        textObjectsRef.current.delete(id);
      }
    }

    // Add or update
    texts.forEach((t) => {
      let obj = textObjectsRef.current.get(t.id);
      if (!obj) {
        obj = new fabric.IText(t.text || "TEXT", {
          left: t.left,
          top: t.top,
          originX: "center",
          originY: "center",
          fontFamily: t.fontFamily || "Anton",
          fontSize: t.fontSize || 48,
          fill: t.fill || "#ffffff",
          scaleX: t.scaleX || 1,
          scaleY: t.scaleY || 1,
          angle: t.angle || 0,
          editable: true,
          textAlign: "center",
          objectCaching: false,
        });
        const bindId = t.id;
        obj.on("modified", () => {
          onTextUpdate?.(bindId, {
            left: obj.left,
            top: obj.top,
            scaleX: obj.scaleX,
            scaleY: obj.scaleY,
            angle: obj.angle || 0,
          });
        });
        obj.on("changed", () => {
          onTextUpdate?.(bindId, { text: obj.text });
        });
        textObjectsRef.current.set(t.id, obj);
        canvas.add(obj);
      } else {
        const patch = {};
        if (obj.text !== t.text) patch.text = t.text;
        if (obj.fontFamily !== (t.fontFamily || "Anton")) patch.fontFamily = t.fontFamily || "Anton";
        if (obj.fill !== (t.fill || "#ffffff")) patch.fill = t.fill || "#ffffff";
        if (obj.fontSize !== (t.fontSize || 48)) patch.fontSize = t.fontSize || 48;
        if (Math.abs((obj.left || 0) - t.left) > 0.5) patch.left = t.left;
        if (Math.abs((obj.top || 0) - t.top) > 0.5) patch.top = t.top;
        if (Math.abs((obj.scaleX || 1) - (t.scaleX || 1)) > 0.01) patch.scaleX = t.scaleX || 1;
        if (Math.abs((obj.scaleY || 1) - (t.scaleY || 1)) > 0.01) patch.scaleY = t.scaleY || 1;
        if (Math.abs((obj.angle || 0) - (t.angle || 0)) > 0.1) patch.angle = t.angle || 0;
        if (Object.keys(patch).length > 0) {
          obj.set(patch);
          obj.setCoords();
        }
      }
    });

    canvas.requestRenderAll();
  }, [texts, onTextUpdate]);

  // Expose imperative controls
  useImperativeHandle(ref, () => ({
    centerDesign: () => {
      const canvas = fabricRef.current;
      const img = designObjRef.current;
      if (!canvas || !img) return;
      const area = PRINT_AREAS[slug]?.[view] || PRINT_AREAS.tshirt.front;
      img.set({
        left: area.left + area.width / 2,
        top: area.top + area.height / 2,
        angle: 0,
      });
      img.setCoords();
      canvas.requestRenderAll();
      onDesignChange?.({
        left: img.left,
        top: img.top,
        scaleX: img.scaleX,
        scaleY: img.scaleY,
        angle: 0,
      });
    },
    deleteDesign: () => {
      const canvas = fabricRef.current;
      const img = designObjRef.current;
      if (!canvas || !img) return;
      canvas.remove(img);
      designObjRef.current = null;
      canvas.requestRenderAll();
      onDesignChange?.(null);
    },
    clearAll: () => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      if (designObjRef.current) {
        canvas.remove(designObjRef.current);
        designObjRef.current = null;
      }
      for (const [, obj] of textObjectsRef.current) {
        canvas.remove(obj);
      }
      textObjectsRef.current.clear();
      canvas.requestRenderAll();
      onDesignChange?.(null);
    },
    exportPng: () => {
      const canvas = fabricRef.current;
      if (!canvas) return null;
      // Hide print guide during export
      const guide = printAreaRef.current;
      if (guide) guide.set({ visible: false });
      canvas.discardActiveObject();
      canvas.requestRenderAll();
      const url = canvas.toDataURL({
        format: "png",
        multiplier: 1,
        enableRetinaScaling: false,
      });
      if (guide) guide.set({ visible: true });
      canvas.requestRenderAll();
      return url;
    },
  }));

  return (
    <div
      ref={wrapperRef}
      className="w-full flex items-center justify-center checker-bg border border-white/15 py-4 md:py-8"
      data-testid="studio-canvas-wrapper"
    >
      <canvas
        ref={canvasElRef}
        data-testid="studio-canvas"
        aria-label="Garment preview canvas"
      />
    </div>
  );
});

export default ProductCanvas;
