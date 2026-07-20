import { useState } from "react";
import { Star } from "lucide-react";

/**
 * Star rating widget.
 * - Read-only mode: pass `value` (can be fractional, e.g. 4.3) to render an average.
 * - Interactive mode: pass `interactive` + `onChange` to let the user pick 1-5.
 */
export default function StarRating({
  value = 0,
  onChange,
  interactive = false,
  size = "h-4 w-4",
  testId,
}) {
  const [hover, setHover] = useState(0);
  const display = interactive && hover > 0 ? hover : value;

  return (
    <div
      data-testid={testId}
      className={`inline-flex items-center gap-0.5 ${interactive ? "cursor-pointer" : ""}`}
      onMouseLeave={() => interactive && setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = display >= n;
        const halfFilled = !filled && display >= n - 0.5;
        return (
          <button
            key={n}
            type="button"
            disabled={!interactive}
            data-testid={testId ? `${testId}-star-${n}` : undefined}
            onClick={() => interactive && onChange?.(n)}
            onMouseEnter={() => interactive && setHover(n)}
            className={`${interactive ? "hover:scale-110 transition-transform" : ""} ${
              interactive ? "" : "pointer-events-none"
            }`}
          >
            <Star
              className={`${size} ${
                filled || halfFilled ? "text-acid fill-acid" : "text-white/25"
              }`}
              strokeWidth={1.5}
            />
          </button>
        );
      })}
    </div>
  );
}
