import api from "../../api";
import {
  SHOP_ADDRESS,
  SHOP_EMAIL,
  SHOP_PHONE_LABEL
} from "../../utils/shopContact";

export const DEFAULT_RECEIPT_SETTINGS = {
  shopName: "MS Jewellery",
  logoUrl: "/images/MS_Jewel.png",
  address: SHOP_ADDRESS,
  gstNumber: "",
  phone: SHOP_PHONE_LABEL,
  email: SHOP_EMAIL,
  footerMessage: "Thank you for choosing us. We value your trust and look forward to serving you again."
};

const LEGACY_DEFAULT_ADDRESS = "Tirupattur – Singarapet Road, Tirupattur, Tirupathur, Tirupattur, Tamil Nadu, 635600, India";

function withReceiptDefaults(settings) {
  const mergedSettings = { ...DEFAULT_RECEIPT_SETTINGS, ...settings };
  if (!mergedSettings.address || mergedSettings.address === LEGACY_DEFAULT_ADDRESS) {
    mergedSettings.address = DEFAULT_RECEIPT_SETTINGS.address;
  }
  if (!mergedSettings.phone) {
    mergedSettings.phone = DEFAULT_RECEIPT_SETTINGS.phone;
  }
  if (!mergedSettings.email) {
    mergedSettings.email = DEFAULT_RECEIPT_SETTINGS.email;
  }
  return mergedSettings;
}

export async function getReceiptSettings() {
  const response = await api.get("/receipt-settings");
  if (!response.data || typeof response.data !== "object" || Array.isArray(response.data)) {
    throw new Error("The server returned invalid receipt settings.");
  }
  return withReceiptDefaults(response.data);
}

export async function saveReceiptSettings(settings) {
  const response = await api.put("/receipt-settings", settings);
  if (!response.data || typeof response.data !== "object" || Array.isArray(response.data)) {
    throw new Error("The server returned invalid receipt settings.");
  }
  return withReceiptDefaults(response.data);
}
