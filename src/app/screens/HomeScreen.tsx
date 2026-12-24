import {
  ArrowUpRight,
  Calculator,
  ChevronRight,
  Clock3,
  FileText,
  LayoutGrid,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "../../components/ui/Button";
import { clearProductsCache, fetchProducts } from "../../lib/api/products";
import type { Product } from "../../lib/api/types";
import {
  calculatorSessionMinutes,
  formatProductPrice,
  lowestProductPrice,
} from "../../lib/products/pricing";
import type { AppView } from "../navigation";

interface HomeScreenProps {
  onNavigate: (view: AppView) => void;
}

const CALCULATOR_MODES = ["Comercio", "Producción", "Servicios"];

type PriceStatus = "loading" | "ready" | "error";

export function HomeScreen({ onNavigate }: HomeScreenProps) {
  const [status, setStatus] = useState<PriceStatus>("loading");
  const [products, setProducts] = useState<Product[]>([]);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((result) => {
        if (!active) return;
        setProducts(result);
        setStatus("ready");
      })
      .catch(() => {
        if (!active) return;
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const priceLabel = (value: string | null): string =>
    status === "loading"
      ? "Consultando precio…"
      : status === "error" || !value
        ? "Precio no disponible"
        : value;

  const calculator = products.find((item) => item.id === "calculator");
  const calculatorLabel = priceLabel(
    formatProductPrice(calculator)
      ? `${formatProductPrice(calculator)} · ${calculatorSessionMinutes(calculator)} min`
      : null,
  );
  const catalogLabel = priceLabel(
    lowestProductPrice(products, ["catalog-30d", "catalog-90d"])
      ? `desde ${lowestProductPrice(products, ["catalog-30d", "catalog-90d"])}`
      : null,
  );
  const quoteLabel = priceLabel(
    formatProductPrice(products.find((item) => item.id === "quote")),
  );

  function retryPrices() {
    clearProductsCache();
    setStatus("loading");
    setAttempt((previous) => previous + 1);
  }

  return (
    <div className="view-enter app-gutter app-bottom mx-auto flex w-full max-w-xl flex-col gap-6 pt-7">
      <div className="flex flex-col gap-2">
        <h1 className="text-[1.75rem] leading-[1.15] font-bold tracking-[-0.035em] text-ink">
          Herramientas
        </h1>
        <p className="max-w-[46ch] text-[15px] leading-relaxed text-muted">
          Elige una y empieza. Sin registro ni datos guardados.
        </p>
      </div>

      <section aria-labelledby="calculadora-titulo" className="flex flex-col">
        <h2 id="calculadora-titulo" className="sr-only">
          Calculadora de precios
        </h2>
        <article className="relative overflow-hidden rounded-card bg-brand p-5 text-brand-ink shadow-[0_18px_40px_-24px_var(--brand)] sm:p-6">
          <Calculator
            size={180}
            strokeWidth={1}
            aria-hidden="true"
            className="pointer-events-none absolute -top-9 -right-9 z-0 text-brand-ink/10"
          />
          <div className="relative z-10 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-ink/15 ring-1 ring-inset ring-brand-ink/20">
                <Calculator size={24} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-ink/15 px-3 py-1.5 text-[11px] font-semibold tabular">
                <Clock3 size={13} strokeWidth={2} aria-hidden="true" />
                {calculatorLabel}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="text-[1.375rem] leading-tight font-bold tracking-tight">
                Calculadora de precios
              </h3>
              <p className="max-w-[40ch] text-sm leading-relaxed text-brand-ink/85">
                Descubre tu precio de venta, margen real y beneficio antes de
                vender.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CALCULATOR_MODES.map((mode) => (
                <span
                  key={mode}
                  className="rounded-full border border-brand-ink/15 bg-brand-ink/10 px-2.5 py-1 text-[11px] font-medium"
                >
                  {mode}
                </span>
              ))}
            </div>

            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onClick={() => onNavigate("calculator")}
              icon={
                <ArrowUpRight
                  size={18}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              }
              className="group border-brand-ink/25! bg-brand-ink! text-brand! hover:brightness-95!"
            >
              Calcular ahora
            </Button>
          </div>
        </article>
      </section>

      <section aria-label="Más herramientas" className="flex flex-col gap-3">
        <ToolRow
          icon={<LayoutGrid size={21} strokeWidth={1.8} aria-hidden="true" />}
          title="Catálogos QR"
          description="Muestra tus productos y comparte tu catálogo con un QR."
          price={catalogLabel}
          onOpen={() => onNavigate("catalog")}
        />
        <ToolRow
          icon={<FileText size={21} strokeWidth={1.8} aria-hidden="true" />}
          title="Cotizaciones PDF"
          description="Prepara presupuestos profesionales y compártelos por WhatsApp."
          price={quoteLabel}
          onOpen={() => onNavigate("quote")}
        />
        {status === "error" ? (
          <button
            type="button"
            onClick={retryPrices}
            className="min-h-12 self-start text-xs font-semibold text-brand underline"
          >
            Reintentar precios
          </button>
        ) : null}
      </section>

      <p className="mt-1 flex items-start gap-2.5 rounded-2xl border border-line bg-surface/80 px-4 py-3 text-xs leading-relaxed text-muted">
        <ShieldCheck
          size={16}
          strokeWidth={2}
          className="mt-0.5 shrink-0 text-positive"
          aria-hidden="true"
        />
        <span>
          Todo se calcula en tu dispositivo. No guardamos tus productos ni tus
          clientes.
        </span>
      </p>
    </div>
  );
}

interface ToolRowProps {
  icon: ReactNode;
  title: string;
  description: string;
  price: string;
  onOpen: () => void;
}

function ToolRow({ icon, title, description, price, onOpen }: ToolRowProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex min-h-22 w-full items-center gap-4 rounded-card border border-line bg-surface px-4 py-3.5 text-left shadow-[0_8px_24px_-18px_rgba(16,26,44,0.55)] transition-[border-color,box-shadow] hover:border-brand/45 hover:shadow-[0_12px_28px_-18px_rgba(16,26,44,0.6)] active:brightness-[0.98]"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand ring-1 ring-inset ring-brand/10">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[15px] leading-tight font-semibold tracking-[-0.01em] text-ink">
          {title}
        </span>
        <span className="line-clamp-2 text-xs leading-snug text-muted">
          {description}
        </span>
        <span className="mt-0.5 w-fit rounded-full bg-positive-soft px-2 py-0.5 text-[11px] font-semibold tabular text-positive-ink">
          {price}
        </span>
      </span>
      <ChevronRight
        size={18}
        strokeWidth={2}
        aria-hidden="true"
        className="shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5"
      />
    </button>
  );
}
