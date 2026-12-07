/**
 * Add confirmed products here. Nothing appears in the public catalogue
 * until real product details and prices have been supplied by the business.
 *
 * Product shape:
 * {
 *   id: "product-slug",
 *   name: "Confirmed product name",
 *   description: "Business-approved description.",
 *   image: "/images/products/product.webp",
 *   variants: [{ id: "250g", label: "250 g", price: 12000, available: true }]
 * }
 */
export type ProductVariant = {
  id: string;
  label: string;
  price: number | null;
  available: boolean;
};

export type Product = {
  id: string;
  name: string;
  description: string;
  image?: string;
  category?: string;
  note?: string;
  variants: ProductVariant[];
  featured?: boolean;
};

export const products: Product[] = [];
