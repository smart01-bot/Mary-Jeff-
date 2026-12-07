/**
 * Store details are centralized here.
 * The WhatsApp number remains blank until the business confirms it.
 * Enter an international number without +, spaces, or punctuation (Tanzania: 255...).
 */
export const store = {
  name: "Mary-Jeff",
  descriptor: "Honey Store",
  tagline: "A golden touch of nature.",
  whatsappNumber: "",
  instagramUrl: "",
  email: "",
  location: "",
  currency: "TZS",
  locale: "en-TZ",
} as const;

export const whatsappIsConfigured = store.whatsappNumber.replace(/\D/g, "").length >= 8;
