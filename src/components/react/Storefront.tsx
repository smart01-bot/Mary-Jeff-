import { useEffect, useMemo, useRef, useState } from "react";
import { products, type Product, type ProductVariant } from "../../data/products";
import { store, whatsappIsConfigured } from "../../data/store";
import { formatCurrency } from "../../lib/currency";
import { createOrderMessage, createWhatsAppUrl } from "../../lib/whatsapp";

export type CartLine = {
  productId: string;
  variantId: string;
  quantity: number;
};

const STORAGE_KEY = "mary-jeff-cart-v1";

function ProductCard({
  product,
  onAdd,
}: {
  product: Product;
  onAdd: (product: Product, variant: ProductVariant) => void;
}) {
  const variants = product.variants.filter((variant) => variant.available);
  const [variantId, setVariantId] = useState(variants[0]?.id ?? "");
  const selected = variants.find((variant) => variant.id === variantId);

  return (
    <article className="product-card">
      <div className="product-card__image">
        <img
          src={product.image ? `${import.meta.env.BASE_URL}${product.image.replace(/^\\//, "")}` : `${import.meta.env.BASE_URL}images/product-placeholder.svg`}
          alt={product.name}
          loading="lazy"
        />
        {product.note && <span className="product-card__note">{product.note}</span>}
      </div>
      <div className="product-card__body">
        {product.category && <span className="product-card__category">{product.category}</span>}
        <h3>{product.name}</h3>
        <p>{product.description}</p>
        <div className="product-card__purchase">
          <label className="sr-only" htmlFor={`variant-${product.id}`}>Choose size for {product.name}</label>
          <select id={`variant-${product.id}`} value={variantId} onChange={(event) => setVariantId(event.target.value)}>
            {variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.label}</option>)}
          </select>
          <strong>
            {selected?.price == null ? "Price on request" : formatCurrency(selected.price, store.currency)}
          </strong>
        </div>
        <button className="button button--dark product-card__add" type="button" disabled={!selected} onClick={() => selected && onAdd(product, selected)}>
          Add to basket <span aria-hidden="true">＋</span>
        </button>
      </div>
    </article>
  );
}

export default function Storefront() {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [deliveryArea, setDeliveryArea] = useState("");
  const [status, setStatus] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((line): line is CartLine =>
            line && typeof line.productId === "string" &&
            typeof line.variantId === "string" &&
            Number.isInteger(line.quantity) && line.quantity > 0
          );
          setCart(valid);
        }
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      setStatus("Your basket could not be saved on this device, but you can still continue with your selection.");
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!cartOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setCartOpen(false);
        return;
      }
      if (event.key !== "Tab" || !drawerRef.current) return;
      const focusable = Array.from(drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'
      ));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      triggerRef.current?.focus();
    };
  }, [cartOpen]);

  const validCart = useMemo(() => cart.filter((line) => {
    const product = products.find((item) => item.id === line.productId);
    return product?.variants.some((variant) => variant.id === line.variantId && variant.available);
  }), [cart]);

  const itemCount = validCart.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = validCart.reduce((sum, line) => {
    const product = products.find((item) => item.id === line.productId);
    const variant = product?.variants.find((item) => item.id === line.variantId);
    return sum + (variant?.price ?? 0) * line.quantity;
  }, 0);
  const allPricesKnown = validCart.every((line) => {
    const product = products.find((item) => item.id === line.productId);
    return product?.variants.find((variant) => variant.id === line.variantId)?.price != null;
  });

  function addToCart(product: Product, variant: ProductVariant) {
    setCart((current) => {
      const existing = current.find((line) => line.productId === product.id && line.variantId === variant.id);
      if (existing) {
        return current.map((line) =>
          line.productId === product.id && line.variantId === variant.id
            ? { ...line, quantity: line.quantity + 1 }
            : line
        );
      }
      return [...current, { productId: product.id, variantId: variant.id, quantity: 1 }];
    });
    setStatus(`${product.name} added to your basket.`);
    setCartOpen(true);
  }

  function changeQuantity(productId: string, variantId: string, amount: number) {
    setCart((current) => current.flatMap((line) => {
      if (line.productId !== productId || line.variantId !== variantId) return [line];
      const quantity = line.quantity + amount;
      return quantity > 0 ? [{ ...line, quantity }] : [];
    }));
  }

  function removeLine(productId: string, variantId: string) {
    setCart((current) => current.filter((line) => line.productId !== productId || line.variantId !== variantId));
  }

  const message = createOrderMessage(validCart, products, customerName, deliveryArea);
  const whatsappUrl = whatsappIsConfigured ? createWhatsAppUrl(message) : null;

  return (
    <section className="storefront" id="collection" aria-labelledby="collection-title">
      <div className="container">
        <div className="collection-heading">
          <div>
            <p className="eyebrow eyebrow--left">THE MARY-JEFF COLLECTION</p>
            <h2 id="collection-title">A jar for <em>every occasion.</em></h2>
            <p className="collection-heading__copy">Find a little something lovely for your table, your kitchen or someone special.</p>
          </div>
          <button ref={triggerRef} className="basket-trigger" type="button" onClick={() => setCartOpen(true)} aria-label={`Open basket, ${itemCount} items`}>
            <span className="basket-trigger__icon" aria-hidden="true">♧</span>
            <span>My basket</span>
            <b>{itemCount}</b>
          </button>
        </div>

        {products.length > 0 ? (
          <div className="product-grid">
            {products.map((product) => <ProductCard key={product.id} product={product} onAdd={addToCart} />)}
          </div>
        ) : (
          <div className="collection-empty">
            <div className="collection-empty__visual">
              <img src={`${import.meta.env.BASE_URL}images/product-placeholder.svg`} alt="" loading="lazy" />
              <span className="collection-empty__sun" aria-hidden="true"></span>
            </div>
            <div className="collection-empty__copy">
              <span className="collection-empty__overline">A LITTLE PATIENCE, PLEASE</span>
              <h3>Something golden<br /><em>is on its way.</em></h3>
              <p>We're preparing the collection. Product varieties, sizes and prices will appear here as they're confirmed.</p>
              <a className="text-link text-link--dark" href="#contact">Stay in touch <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        )}

        <div className="storefront__reassurance">
          <span><b aria-hidden="true">✳</b> Carefully considered details</span>
          <span><b aria-hidden="true">✳</b> A simple ordering experience</span>
          <span><b aria-hidden="true">✳</b> A personal touch, always</span>
        </div>
      </div>

      {cartOpen && (
        <div className="cart-layer" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCartOpen(false);
        }}>
          <aside ref={drawerRef} className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
            <div className="cart-drawer__header">
              <div><span className="cart-drawer__eyebrow">YOUR SELECTION</span><h2 id="cart-title">Your basket <em>({itemCount})</em></h2></div>
              <button ref={closeRef} className="icon-button" type="button" onClick={() => setCartOpen(false)} aria-label="Close basket">×</button>
            </div>

            {validCart.length > 0 ? (
              <>
                <div className="cart-lines">
                  {validCart.map((line) => {
                    const product = products.find((item) => item.id === line.productId)!;
                    const variant = product.variants.find((item) => item.id === line.variantId)!;
                    return (
                      <div className="cart-line" key={`${line.productId}-${line.variantId}`}>
                        <img src={product.image ? `${import.meta.env.BASE_URL}${product.image.replace(/^\\//, "")}` : `${import.meta.env.BASE_URL}images/product-placeholder.svg`} alt="" />
                        <div className="cart-line__main">
                          <strong>{product.name}</strong>
                          <span>{variant.label} · {variant.price === null ? "Price on request" : formatCurrency(variant.price, store.currency)}</span>
                          <div className="quantity-control" aria-label={`Quantity for ${product.name}`}>
                            <button type="button" onClick={() => changeQuantity(line.productId, line.variantId, -1)} aria-label="Decrease quantity">−</button>
                            <span>{line.quantity}</span>
                            <button type="button" onClick={() => changeQuantity(line.productId, line.variantId, 1)} aria-label="Increase quantity">＋</button>
                          </div>
                        </div>
                        <button className="remove-line" type="button" onClick={() => removeLine(line.productId, line.variantId)} aria-label={`Remove ${product.name}`}>Remove</button>
                      </div>
                    );
                  })}
                </div>

                <div className="cart-drawer__details">
                  <label>Name <span>(optional)</span><input value={customerName} onChange={(event) => setCustomerName(event.target.value)} autoComplete="name" placeholder="Your name" /></label>
                  <label>Delivery area <span>(optional)</span><input value={deliveryArea} onChange={(event) => setDeliveryArea(event.target.value)} autoComplete="address-level2" placeholder="Town or area" /></label>
                </div>
                <div className="cart-total">
                  <span>{allPricesKnown ? "Product subtotal" : "Estimated subtotal"}</span>
                  <strong>{allPricesKnown ? formatCurrency(subtotal, store.currency) : "To be confirmed"}</strong>
                  <small>Delivery charges and final availability are confirmed by the store.</small>
                </div>
                {whatsappUrl ? (
                  <a className="button button--dark cart-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={() => setStatus("Your order message is ready in WhatsApp. Review it and press Send to contact the store.")}>Continue to WhatsApp <span aria-hidden="true">↗</span></a>
                ) : (
                  <button className="button button--dark cart-whatsapp" type="button" disabled>WhatsApp ordering will be enabled soon</button>
                )}
              </>
            ) : (
              <div className="cart-empty">
                <span className="cart-empty__icon" aria-hidden="true">✳</span>
                <h3>Your basket is waiting.</h3>
                <p>Once the honey collection is published, you can add jars here and prepare your order.</p>
                <button className="button button--dark" type="button" onClick={() => setCartOpen(false)}>Continue browsing</button>
              </div>
            )}
            <p className="cart-status" aria-live="polite">{status}</p>
            <p className="cart-disclaimer">Your order is only sent after you review and send the message in WhatsApp.</p>
          </aside>
        </div>
      )}
    </section>
  );
}
