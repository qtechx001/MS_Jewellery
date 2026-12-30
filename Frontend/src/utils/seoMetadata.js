import {
  SHOP_LOGO_URL,
  SHOP_NAME,
  SHOP_SEO_IMAGE_URL,
  SHOP_SITE_URL,
} from "./shopContact";

const canonicalUrl = `${SHOP_SITE_URL}/`;

const setMeta = (attribute, key, content) => {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
};

export const setRobotsMeta = (content) => {
  if (typeof document !== "undefined") setMeta("name", "robots", content);
};

export const updatePageMetadata = ({
  title,
  description,
  robots = "index,follow,max-image-preview:large",
  image = SHOP_SEO_IMAGE_URL,
  type = "website",
}) => {
  if (typeof document === "undefined") return;

  const imageUrl = new URL(image || SHOP_LOGO_URL, `${SHOP_SITE_URL}/`).href;
  document.title = title;
  setMeta("name", "description", description);
  setMeta("name", "robots", robots);
  setMeta("property", "og:site_name", SHOP_NAME);
  setMeta("property", "og:locale", "en_IN");
  setMeta("property", "og:type", type);
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:url", canonicalUrl);
  setMeta("property", "og:image", imageUrl);
  setMeta("property", "og:image:alt", `Gold, diamond and silver jewellery from ${SHOP_NAME}, Tirupattur`);
  setMeta("name", "twitter:card", "summary_large_image");
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
  setMeta("name", "twitter:image", imageUrl);

  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;
};
