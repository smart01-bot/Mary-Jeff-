import type { Product } from "../data/products";
import type { CartLine } from "../components/react/Storefront";
import { store } from "../data/store";
import { formatCurrency } from "./currency";

export function createOrderMessage(
  lines: CartLine[],
  catalogue: Product[],
  customerName: string,
  deliveryArea: string,
): string {
  const lookup = new Map(catalogue.map((product) => [product.id, product]));
  const orderLines = lines.flatMap((line) => {
    const product = lookup.get(line.productId);
    const variant = product?.variants.find((item) => item.id === line.variantId);
    if (!product || !variant) return [];
    const priceText = variant.price === null
      ? "Price to be confirmed"
      : formatCurrency(variant.price, store.currency);
    return [`• ${product.name} — ${variant.label} × ${line.quantity} (${priceText} each)`];
  });

  const pricesKnown = lines.every((line) => {
    const product = lookup.get(line.productId);
    return product?.variants.find((item) => item.id === line.variantId)?.price != null;
  });
  const total = lines.reduce((sum, line) => {
    const product = lookup.get(line.productId);
    const variant = product?.variants.find((item) => item.id === line.variantId);
    return sum + (variant?.price ?? 0) * line.quantity;
  }, 0);

  return [
    `Hello ${store.name}! I'd like to enquire about placing an order.`,
    "",
    "*My selection:*",
    ...orderLines,
    ...(pricesKnown ? ["", `*Product subtotal: ${formatCurrency(total, store.currency)}*`] : []),
    "",
    `Name: ${customerName.trim() || "Not provided"}`,
    `Delivery area: ${deliveryArea.trim() || "To be confirmed"}`,
    "",
    "Please confirm availability, delivery charges and payment arrangements. Thank you!",
  ].join("\n");
}

export function createWhatsAppUrl(message: string): string | null {
  const number = store.whatsappNumber.replace(/\D/g, "");
  if (number.length < 8) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
