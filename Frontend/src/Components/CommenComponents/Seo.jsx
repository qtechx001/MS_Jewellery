import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  SHOP_LOCALITY,
  SHOP_NAME,
  SHOP_POSTAL_CODE,
  SHOP_REGION,
  SHOP_STREET_ADDRESS,
} from "../../utils/shopContact";
import { updatePageMetadata } from "../../utils/seoMetadata";

const defaultDescription =
  `Discover gold, diamond and silver jewellery at ${SHOP_NAME} in ${SHOP_LOCALITY}. Visit our showroom at ${SHOP_STREET_ADDRESS}, ${SHOP_LOCALITY}, ${SHOP_REGION} ${SHOP_POSTAL_CODE}.`;

const routeMetadata = {
  "/": {
    title: "MS Jewellery Tirupattur | Gold, Diamond & Silver Jewellery",
    description: defaultDescription,
  },
  "/explore": {
    title: "Shop Jewellery Online | MS Jewellery Tirupattur",
    description:
      "Explore gold, diamond and silver jewellery collections from MS Jewellery, a showroom in Tirupattur, Tamil Nadu.",
  },
  "/about": {
    title: "About MS Jewellery | Jewellery Store in Tirupattur",
    description:
      "Discover MS Jewellery's story, collections and commitment to quality. Visit our showroom in Tirupattur, Tamil Nadu.",
  },
  "/contactus": {
    title: "Visit MS Jewellery | Contact and Directions in Tirupattur",
    description:
      `Contact MS Jewellery or get directions to our showroom at ${SHOP_STREET_ADDRESS}, ${SHOP_LOCALITY}, ${SHOP_REGION} ${SHOP_POSTAL_CODE}.`,
  },
  "/privacy-policy": {
    title: "Privacy Policy | MS Jewellery",
    description: "Read the MS Jewellery website privacy policy.",
    robots: "noindex,follow",
  },
  "/profile": {
    title: "My Account | MS Jewellery",
    description: "Manage your MS Jewellery customer account.",
    robots: "noindex,nofollow",
  },
  "/account/kyc": {
    title: "Customer Verification | MS Jewellery",
    description: "Manage your MS Jewellery customer verification details.",
    robots: "noindex,nofollow",
  },
};

export default function RouteSeo() {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname.startsWith("/product/")) return;

    const metadata = { ...(routeMetadata[location.pathname] || routeMetadata["/"]) };
    if (location.pathname === "/explore") {
      const searchParams = new URLSearchParams(location.search);
      const collection =
        searchParams.get("category") ||
        searchParams.get("metal") ||
        searchParams.get("subcategory");
      if (collection) {
        metadata.title = `${collection} Jewellery | MS Jewellery Tirupattur`;
        metadata.description =
          `Explore ${collection.toLowerCase()} jewellery at MS Jewellery in Tirupattur, Tamil Nadu.`;
      }
    }

    updatePageMetadata(metadata);
  }, [location.pathname, location.search]);

  return null;
}
