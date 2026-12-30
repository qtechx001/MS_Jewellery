import CustomSelect from "../../Components/CustomSelect.jsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  FiCamera,
  FiCheckCircle,
  FiDownload,
  FiEdit2,
  FiEye,
  FiFileText,
  FiFilter,
  FiGrid,
  FiList,
  FiMapPin,
  FiPlus,
  FiSearch,
  FiTrash2,
  FiUser,
  FiUsers,
  FiUpload,
  FiX
} from "react-icons/fi";
import { toast } from "react-hot-toast";
import api, { getPrivateFile } from "../../api";
import DateRangeFilter from "../Components/DateRangeFilter";
import { downloadXlsx, readXlsxRows } from "../../utils/xlsxWorkbook";
import { CUSTOMER_IMPORT_COLUMNS, getCustomerImportEntries } from "./loanCustomerSpreadsheet";

const MAX_IMPORT_SIZE = 10 * 1024 * 1024;
const MAX_IMPORT_ROWS = 500;

const EMPTY_CUSTOMER = {
  customer_type: "Individual",
  full_name: "",
  mobile: "",
  alternate_mobile: "",
  email: "",
  date_of_birth: "",
  gender: "",
  occupation: "",
  address: "",
  city: "",
  district: "",
  state: "",
  pincode: "",
  guarantor_name: "",
  guarantor_mobile: "",
  guarantor_email: "",
  guarantor_relationship: "",
  guarantor_address: "",
  kyc_status: "Pending",
  kyc_document_type: "",
  kyc_document_number: "",
  photo_url: "",
  notes: ""
};

const INDIAN_STATES_AND_UTS = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry"
];

const DOCUMENT_TYPES = [
  { label: "Select Document Type", value: "" },
  { label: "Aadhaar Card", value: "aadhaar" },
  { label: "PAN Card", value: "pan" },
  { label: "Voter ID Card", value: "voter_id" },
  { label: "Driving Licence", value: "driving_license" },
  { label: "Passport", value: "passport" },
  { label: "Ration Card", value: "ration_card" },
  { label: "Other Government-Issued ID", value: "other" }
];
const DOCUMENT_TYPE_LABELS = new Map([
  ...DOCUMENT_TYPES.map(({ label, value }) => [value, label]),
  ...["Aadhaar", "PAN", "Voter ID", "Driving Licence", "Passport", "Other"].map((type) => [type, type])
]);
const DOCUMENT_SIDES = ["front", "back"];
const MAX_KYC_DOCUMENT_SLOTS = (DOCUMENT_TYPES.length - 1) * DOCUMENT_SIDES.length;
const documentSlotKey = (type, side) => `${type}:${side}`;
const normalizeMobile = (value) => String(value || "").replace(/[\s()-]/g, "");
const normalizeEmail = (value) => String(value || "").trim().toLowerCase();
const DOCUMENT_NUMBER_LABELS = {
  aadhaar: "Aadhaar Number",
  pan: "PAN Number",
  voter_id: "Voter ID Number",
  driving_license: "Driving Licence Number",
  passport: "Passport Number",
  ration_card: "Ration Card Number",
  other: "Government ID Number"
};
const DOCUMENT_NUMBER_HINTS = {
  aadhaar: "12 digits; Aadhaar numbers cannot start with 0 or 1.",
  pan: "Format: ABCDE1234F.",
  voter_id: "3 letters followed by 7 digits.",
  driving_license: "Enter 5-20 letters, digits, /, or -.",
  passport: "1 letter followed by 7 digits.",
  ration_card: "Enter 5-20 letters, digits, /, or -.",
  other: "Enter 3-30 letters, digits, /, or -."
};
const DOCUMENT_NUMBER_PATTERNS = {
  aadhaar: /^[2-9]\d{11}$/,
  pan: /^[A-Z]{5}\d{4}[A-Z]$/,
  voter_id: /^[A-Z]{3}\d{7}$/,
  driving_license: /^(?=.*[A-Z])(?=.*\d)[A-Z0-9/-]{5,20}$/,
  passport: /^[A-Z]\d{7}$/,
  ration_card: /^[A-Z0-9/-]{5,20}$/,
  other: /^[A-Z0-9/-]{3,30}$/
};
const DOCUMENT_NUMBER_MAX_LENGTHS = {
  aadhaar: 12,
  pan: 10,
  voter_id: 10,
  driving_license: 20,
  passport: 8,
  ration_card: 20,
  other: 30
};
const normalizeDocumentNumberInput = (type, value) => {
  const number = String(value || "").trim().toUpperCase();
  return type === "aadhaar" ? number.replace(/[\s-]/g, "") : number.replace(/\s/g, "");
};
const isValidDocumentNumber = (type, value) => DOCUMENT_NUMBER_PATTERNS[type]?.test(value) || false;

const inputClass = "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#1687C8] focus:ring-2 focus:ring-sky-100";
const labelClass = "block text-xs font-semibold text-slate-600";

function CustomerField({ label, name, value, onChange, type = "text", required = false, placeholder = "" }) {
  return (
    <label className={labelClass}>
      {label}{required && <span className="ml-1 text-red-500">*</span>}
      <input
        className={inputClass}
        type={type}
        name={name}
        value={value ?? ""}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
        maxLength={name === "mobile" || name === "alternate_mobile" ? 15 : undefined}
      />
    </label>
  );
}

function CustomerSelect({ label, name, value, onChange, options, required = false }) {
  return (
    <label className={labelClass}>
      {label}{required && <span className="ml-1 text-red-500">*</span>}
      <CustomSelect className={inputClass} name={name} value={value ?? ""} onChange={onChange} required={required}>
        {options.map((option) => (
          <option key={option} value={option}>
            {option || `Select ${label.toLowerCase()}`}
          </option>
        ))}
      </CustomSelect>
    </label>
  );
}

function getKycStyle(status) {
  if (status === "Verified") return "bg-emerald-50 text-emerald-700";
  if (status === "Rejected") return "bg-rose-50 text-rose-700";
  return "bg-amber-50 text-amber-700";
}

export default function LoanCustomerManagement() {
  const [customers, setCustomers] = useState([]);
  const [today] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [verifyingCustomerId, setVerifyingCustomerId] = useState(null);
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState({ preset: "all", startDate: "", endDate: "" });
  const [kycFilter, setKycFilter] = useState("All");
  const [viewMode, setViewMode] = useState("table");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [contactConflict, setContactConflict] = useState(null);
  const [editLoadError, setEditLoadError] = useState("");
  const [form, setForm] = useState(EMPTY_CUSTOMER);
  const [accountPassword, setAccountPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoPreview, setPhotoPreview] = useState({ reference: "", url: "" });
  const [customerPhotoPreviews, setCustomerPhotoPreviews] = useState({});
  const [documents, setDocuments] = useState([]);
  const [pendingDocuments, setPendingDocuments] = useState([]);
  const pendingPreviewUrls = useRef(new Set());
  const importFileRef = useRef(null);
  const handledEditCustomerId = useRef(null);
  const activeEditCustomerId = useRef(null);
  const [documentType, setDocumentType] = useState("");
  const [nextPendingDocumentId, setNextPendingDocumentId] = useState(0);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/loan-customers", {
        params: { startDate: dateRange.startDate, endDate: dateRange.endDate }
      });
      if (!Array.isArray(response.data)) throw new Error("The server returned an invalid customer list.");
      setCustomers(response.data);
    } catch (error) {
      console.error("Failed to load loan customers:", error);
      toast.error(error.response?.data?.message || error.message || "Could not load customers.");
    } finally {
      setLoading(false);
    }
  }, [dateRange.startDate, dateRange.endDate]);

  useEffect(() => { loadCustomers(); }, [loadCustomers]);

  useEffect(() => {
    let active = true;
    const objectUrls = [];
    const customersWithPhotos = customers.filter((customer) => customer.photo_url);
    Promise.all(customersWithPhotos.map(async (customer) => {
      try {
        const { data } = await getPrivateFile(customer.photo_url, { responseType: "blob" });
        const url = URL.createObjectURL(data);
        objectUrls.push(url);
        return [String(customer.id), url];
      } catch (error) {
        console.error(`Failed to load profile photo for customer ${customer.customer_code}:`, error);
        return null;
      }
    })).then((entries) => {
      if (active) setCustomerPhotoPreviews(Object.fromEntries(entries.filter(Boolean)));
    });
    return () => {
      active = false;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [customers]);

  useEffect(() => {
    if (!form.photo_url) return undefined;
    let active = true;
    let previewUrl = "";
    getPrivateFile(form.photo_url, { responseType: "blob" })
      .then(({ data }) => {
        if (!active) return;
        previewUrl = URL.createObjectURL(data);
        setPhotoPreview({ reference: form.photo_url, url: previewUrl });
      })
      .catch((error) => {
        console.error("Failed to load customer photo preview:", error);
        if (active) toast.error(error.response?.data?.message || "Could not load customer photo.");
      });
    return () => {
      active = false;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [form.photo_url]);

  useEffect(() => () => {
    pendingPreviewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    pendingPreviewUrls.current.clear();
  }, []);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return customers.filter((customer) => {
      const matchesQuery = !query || [
        customer.customer_code, customer.full_name, customer.mobile,
        customer.alternate_mobile, customer.email, customer.city, customer.district
      ].some((value) => String(value || "").toLowerCase().includes(query));
      return matchesQuery && (kycFilter === "All" || customer.kyc_status === kycFilter);
    });
  }, [customers, search, kycFilter]);

  const openAddCustomer = () => {
    activeEditCustomerId.current = null;
    setEditLoadError("");
    setEditingCustomer(null);
    setContactConflict(null);
    setForm(EMPTY_CUSTOMER);
    setAccountPassword("");
    setDocuments([]);
    setPendingDocuments([]);
    setDocumentType("");
    setLoadingDocuments(false);
    setIsFormOpen(true);
  };

  const openEditCustomer = async (customer) => {
    activeEditCustomerId.current = String(customer.id);
    setEditLoadError("");
    setEditingCustomer(customer);
    setContactConflict(null);
    setDocuments([]);
    setPendingDocuments([]);
    setDocumentType(customer.kyc_document_type || "");
    setLoadingDocuments(true);
    setForm({
      ...EMPTY_CUSTOMER,
      ...customer,
      date_of_birth: customer.date_of_birth ? String(customer.date_of_birth).slice(0, 10) : "",
      photo_url: customer.photo_url || ""
    });
    setAccountPassword("");
    setIsFormOpen(true);
    try {
      const [customerResponse, documentsResponse] = await Promise.all([
        api.get(`/loan-customers/${customer.id}`),
        api.get(`/loan-customers/${customer.id}/documents`)
      ]);
      if (activeEditCustomerId.current !== String(customer.id)) return;
      if (
        !customerResponse.data
        || String(customerResponse.data.id) !== String(customer.id)
        || !Array.isArray(documentsResponse.data)
      ) {
        throw new Error("The server returned invalid customer KYC details.");
      }
      setEditingCustomer(customerResponse.data);
      setForm((current) => ({
        ...current,
        kyc_document_type: customerResponse.data.kyc_document_type || "",
        kyc_document_number: customerResponse.data.kyc_document_number || ""
      }));
      setDocumentType(customerResponse.data.kyc_document_type || "");
      setDocuments(documentsResponse.data);
    } catch (error) {
      if (activeEditCustomerId.current !== String(customer.id)) return;
      console.error("Failed to load customer documents:", error);
      const message = error.response?.data?.message || error.message || "Could not load customer KYC details.";
      setEditLoadError(message);
      toast.error(message);
    } finally {
      if (activeEditCustomerId.current === String(customer.id)) setLoadingDocuments(false);
    }
  };

  useEffect(() => {
    const editCustomerId = location.state?.editCustomerId;
    if (loading || !editCustomerId || handledEditCustomerId.current === String(editCustomerId)) return;
    handledEditCustomerId.current = String(editCustomerId);
    navigate(location.pathname, { replace: true, state: null });
    const customer = customers.find((item) => String(item.id) === String(editCustomerId));
    if (customer) {
      void openEditCustomer(customer);
      return;
    }

    api.get(`/loan-customers/${editCustomerId}`)
      .then(({ data }) => openEditCustomer(data))
      .catch((error) => {
        console.error("Failed to load customer for editing:", error);
        toast.error(error.response?.data?.message || "Could not load this customer for editing.");
      });
  }, [loading, customers, location, navigate]);

  const closeForm = () => {
    if (saving || uploadingPhoto) return;
    activeEditCustomerId.current = null;
    setIsFormOpen(false);
    setEditingCustomer(null);
    setEditLoadError("");
    pendingDocuments.forEach(({ previewUrl }) => {
      URL.revokeObjectURL(previewUrl);
      pendingPreviewUrls.current.delete(previewUrl);
    });
    setPendingDocuments([]);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setContactConflict(null);
    if (name === "mobile") {
      setAccountPassword((current) => !current || current === form.mobile ? value : current);
    }
  };

  const handleDocumentTypeChange = (event) => {
    const nextType = event.target.value;
    setDocumentType(nextType);
    setForm((current) => ({
      ...current,
      kyc_document_type: nextType,
      kyc_document_number: current.kyc_document_type === nextType ? current.kyc_document_number : ""
    }));
  };

  const handlePhotoUpload = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      toast.error("Choose a PNG or JPG photo.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Customer photo must be 5 MB or smaller.");
      return;
    }
    const data = new FormData();
    data.append("photo", file);
    try {
      setUploadingPhoto(true);
      const response = await api.post("/loan-customers/photos", data);
      setForm((current) => ({ ...current, photo_url: response.data.photo_url }));
      toast.success("Customer photo uploaded.");
    } catch (error) {
      console.error("Failed to upload customer photo:", error);
      toast.error(error.response?.data?.message || "Could not upload customer photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDocumentUpload = async (event, side) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (!documentType) {
      toast.error("Select a document type before uploading files.");
      return;
    }
    const validTypes = ["application/pdf", "image/png", "image/jpeg"];
    if (!validTypes.includes(file.type)) {
      toast.error("Choose PDF, PNG, or JPG documents.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Each KYC document must be 10 MB or smaller.");
      return;
    }
    const slotKey = documentSlotKey(documentType, side);
    const slotAlreadyExists = documents.some((document) =>
      documentSlotKey(document.document_type, document.document_side || "front") === slotKey
    );
    const slotAlreadyPending = pendingDocuments.some((document) =>
      documentSlotKey(document.document_type, document.document_side) === slotKey
    );
    if (!slotAlreadyExists && !slotAlreadyPending) {
      const usedSlots = new Set([
        ...documents.map((document) => documentSlotKey(document.document_type, document.document_side || "front")),
        ...pendingDocuments.map((document) => documentSlotKey(document.document_type, document.document_side))
      ]);
      if (usedSlots.size >= MAX_KYC_DOCUMENT_SLOTS) {
        toast.error(`A customer can have up to ${MAX_KYC_DOCUMENT_SLOTS} KYC document sides.`);
        return;
      }
    }
    const previewUrl = URL.createObjectURL(file);
    pendingPreviewUrls.current.add(previewUrl);
    const stagedFile = {
      id: `pending-${nextPendingDocumentId}`,
      document_type: documentType,
      document_side: side,
      file,
      previewUrl
    };
    setNextPendingDocumentId((current) => current + 1);
    setPendingDocuments((current) => {
      const replaced = current.find((document) =>
        documentSlotKey(document.document_type, document.document_side) === slotKey
      );
      if (replaced) {
        URL.revokeObjectURL(replaced.previewUrl);
        pendingPreviewUrls.current.delete(replaced.previewUrl);
      }
      return [...current.filter((document) =>
        documentSlotKey(document.document_type, document.document_side) !== slotKey
      ), stagedFile];
    });
    toast.success(`${side === "front" ? "Front" : "Back"} file ready to upload when the customer is saved.`);
  };

  const removePendingDocument = (id) => {
    setPendingDocuments((current) => {
      const removed = current.find((document) => document.id === id);
      if (removed) {
        URL.revokeObjectURL(removed.previewUrl);
        pendingPreviewUrls.current.delete(removed.previewUrl);
      }
      return current.filter((document) => document.id !== id);
    });
  };

  const handleOpenDocument = async (document) => {
    const previewWindow = window.open("", "_blank");
    if (!previewWindow) {
      toast.error("Allow pop-ups to open this document.");
      return;
    }
    previewWindow.opener = null;
    try {
      const response = await getPrivateFile(document.file_ref, { responseType: "blob" });
      const objectUrl = URL.createObjectURL(response.data);
      previewWindow.location = objectUrl;
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (error) {
      previewWindow.close();
      console.error("Failed to open KYC document:", error);
      toast.error(error.response?.data?.message || "Could not open this document.");
    }
  };

  const handleDeleteDocument = async (document) => {
    if (!window.confirm(`Delete ${document.document_type} document "${document.original_name}"?`)) return;
    try {
      await api.delete(`/loan-customers/${editingCustomer.id}/documents/${document.id}`);
      setDocuments((current) => current.filter((item) => item.id !== document.id));
      toast.success("KYC document deleted.");
    } catch (error) {
      console.error("Failed to delete KYC document:", error);
      toast.error(error.response?.data?.message || "Could not delete this document.");
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const mobile = normalizeMobile(form.mobile);
    const email = normalizeEmail(form.email);
    const kycDocumentNumber = normalizeDocumentNumberInput(documentType, form.kyc_document_number);
    if (Boolean(documentType) !== Boolean(kycDocumentNumber)) {
      toast.error("Select a document type and enter its document number together.");
      return;
    }
    if (kycDocumentNumber && !isValidDocumentNumber(documentType, kycDocumentNumber)) {
      toast.error(`Enter a valid ${DOCUMENT_NUMBER_LABELS[documentType] || "document number"}.`);
      return;
    }
    const duplicateCustomer = customers.find((customer) => (
      String(customer.id) !== String(editingCustomer?.id || "")
      && (
        (mobile && normalizeMobile(customer.mobile) === mobile)
        || (email && normalizeEmail(customer.email) === email)
      )
    ));
    if (duplicateCustomer) {
      const matchedMobile = normalizeMobile(duplicateCustomer.mobile) === mobile;
      const contact = matchedMobile ? "mobile number" : "email address";
      const message = `This ${contact} is already registered to ${duplicateCustomer.full_name}${duplicateCustomer.customer_code ? ` (${duplicateCustomer.customer_code})` : ""}. Open the existing customer instead of adding a duplicate.`;
      setContactConflict({ customer: duplicateCustomer, message });
      toast.error(message);
      return;
    }

    const photoUrl = String(form.photo_url ?? "").trim();
    const stagedTypes = new Set(pendingDocuments.map((document) => document.document_type));
    for (const type of stagedTypes) {
      const savedSides = new Set(documents
        .filter((document) => document.document_type === type)
        .map((document) => document.document_side || "front"));
      pendingDocuments
        .filter((document) => document.document_type === type)
        .forEach((document) => savedSides.add(document.document_side));
      if (DOCUMENT_SIDES.some((side) => !savedSides.has(side))) {
        toast.error(`${DOCUMENT_TYPE_LABELS.get(type) || type} requires both front and back files.`);
        return;
      }
    }
    setSaving(true);
    let customerPersisted = false;
    try {
      const payload = {
        ...form,
        full_name: String(form.full_name ?? "").trim(),
        mobile: String(form.mobile ?? "").trim(),
        alternate_mobile: String(form.alternate_mobile ?? "").trim(),
        kyc_document_type: documentType || null,
        kyc_document_number: kycDocumentNumber || null,
        photo_url: photoUrl
      };
      let savedCustomer;
      if (editingCustomer) {
        const response = await api.put(`/loan-customers/${editingCustomer.id}`, payload);
        savedCustomer = response.data;
      } else {
        const response = await api.post("/loan-customers", {
          ...payload,
          password: accountPassword
        });
        savedCustomer = response.data;
      }
      customerPersisted = true;
      setEditingCustomer(savedCustomer);
      for (const document of pendingDocuments) {
        const data = new FormData();
        data.append("document_type", document.document_type);
        data.append("document_side", document.document_side);
        data.append("documents", document.file);
        const response = await api.post(`/loan-customers/${savedCustomer.id}/documents`, data);
        setDocuments(response.data);
        setPendingDocuments((current) => {
          current.filter(({ id }) => id === document.id)
            .forEach(({ previewUrl }) => {
              URL.revokeObjectURL(previewUrl);
              pendingPreviewUrls.current.delete(previewUrl);
            });
          return current.filter(({ id }) => id !== document.id);
        });
      }
      toast.success(pendingDocuments.length ? "Customer and KYC documents saved." : "Customer saved.");
      setIsFormOpen(false);
      setEditingCustomer(null);
      pendingDocuments.forEach(({ previewUrl }) => {
        URL.revokeObjectURL(previewUrl);
        pendingPreviewUrls.current.delete(previewUrl);
      });
      setPendingDocuments([]);
      await loadCustomers();
    } catch (error) {
      const message = error.response?.data?.message || error.message;
      if (!customerPersisted && error.response?.status === 409) {
        setContactConflict({ customer: null, message });
      } else {
        console.error("Failed to save loan customer:", error);
      }
      toast.error(customerPersisted
        ? `Customer saved, but a KYC document could not be uploaded${message ? `: ${message}` : ". Try saving again to retry."}`
        : message || "Could not save customer.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (customer) => {
    if (!window.confirm(`Delete ${customer.full_name}? This cannot be undone.`)) return;
    try {
      await api.delete(`/loan-customers/${customer.id}`);
      setCustomers((current) => current.filter((item) => item.id !== customer.id));
      toast.success("Customer deleted.");
    } catch (error) {
      console.error("Failed to delete loan customer:", error);
      toast.error(error.response?.data?.message || "Could not delete customer.");
    }
  };

  const handleVerifyKyc = async (customer) => {
    setVerifyingCustomerId(customer.id);
    try {
      const response = await api.patch(`/loan-customers/${customer.id}/verify-kyc`);
      setCustomers((current) => current.map((item) =>
        String(item.id) === String(customer.id) ? response.data : item
      ));
      toast.success(`KYC verified for ${customer.full_name}.`);
    } catch (error) {
      console.error("Failed to verify customer KYC:", error);
      toast.error(error.response?.data?.message || "Could not verify customer KYC.");
    } finally {
      setVerifyingCustomerId(null);
    }
  };

  const exportCustomers = () => {
    const exportColumns = CUSTOMER_IMPORT_COLUMNS.filter(({ field }) => field !== "kyc_document_number");
    downloadXlsx([{
      name: "Customers",
      rows: [
        ["ID", "Customer Code", ...exportColumns.map(({ header }) => header)],
        ...filteredCustomers.map((customer) => [
          customer.id,
          customer.customer_code,
          ...exportColumns.map(({ field }) => customer[field] ?? "")
        ])
      ]
    }], "loan-customers.xlsx");
  };

  const downloadCustomerTemplate = () => {
    downloadXlsx([
      {
        name: "Customer Import Template",
        rows: [CUSTOMER_IMPORT_COLUMNS.map(({ header }) => header)]
      },
      {
        name: "Instructions",
        rows: [
          ["Customer Import Instructions"],
          ["Required columns: Full Name, Mobile, Gender."],
          ["Gender: Male, Female, or Other. Customer Type: Individual or Business."],
          ["KYC Status: Pending, Verified, or Rejected."],
          ["KYC Document Type: aadhaar, pan, voter_id, driving_license, passport, ration_card, or other."],
          ["Enter Date of Birth as YYYY-MM-DD. Keep mobile numbers as text to preserve + and leading zeros."],
          ["Importing a customer does not create login credentials. Customers can register with their own password using the matching email and mobile number."]
        ]
      }
    ], "loan-customer-import-template.xlsx");
  };

  const importCustomers = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.size > MAX_IMPORT_SIZE) {
      toast.error("The Excel file must be 10 MB or smaller.");
      return;
    }

    setImporting(true);
    try {
      const rows = readXlsxRows(
        new Uint8Array(await file.arrayBuffer()),
        "Customer Import Template"
      );
      const entries = getCustomerImportEntries(rows);
      if (entries.length > MAX_IMPORT_ROWS) {
        throw new Error(`Import up to ${MAX_IMPORT_ROWS} customers at a time.`);
      }
      if (!window.confirm(
        `Import ${entries.length} new customer${entries.length === 1 ? "" : "s"}? Existing customers will not be changed.`
      )) return;

      const failures = [];
      let importedCount = 0;
      for (const { rowNumber, customer } of entries) {
        try {
          await api.post("/loan-customers", customer);
          importedCount += 1;
        } catch (error) {
          failures.push(`Row ${rowNumber}: ${error.response?.data?.message || error.message || "Import failed."}`);
        }
      }

      if (importedCount) await loadCustomers();
      if (failures.length) {
        toast.error(
          `Imported ${importedCount} of ${entries.length} customers. ${failures.slice(0, 3).join(" ")}${failures.length > 3 ? ` ${failures.length - 3} more row(s) failed.` : ""}`,
          { duration: 8000 }
        );
      } else {
        toast.success(`Imported ${importedCount} customer${importedCount === 1 ? "" : "s"}.`);
      }
    } catch (error) {
      console.error("Failed to import loan customers:", error);
      toast.error(error.response?.data?.message || error.message || "Could not import customers.");
    } finally {
      setImporting(false);
    }
  };

  const verifiedCount = customers.filter((customer) => customer.kyc_status === "Verified").length;
  const pendingCount = customers.filter((customer) => customer.kyc_status === "Pending").length;
  const addedTodayCount = customers.filter((customer) => {
    if (!customer.created_at) return false;
    const createdAt = new Date(customer.created_at);
    return !Number.isNaN(createdAt.valueOf())
      && createdAt.getFullYear() === today.getFullYear()
      && createdAt.getMonth() === today.getMonth()
      && createdAt.getDate() === today.getDate();
  }).length;

  return (
    <main className="min-h-screen space-y-5 bg-[#F4F7F6] px-0 pb-5 pt-6 text-slate-800">
      <section className="relative isolate grid gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A416E] via-[#053f64] to-[#084a75] p-6 text-white shadow-lg shadow-blue-950/10 md:grid-cols-[minmax(0,1fr)_512px] md:items-center md:px-9 md:py-8">
        <div className="pointer-events-none absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full border-[30px] border-white/5" />
        <div className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-1/2 bg-gradient-to-l from-white/[0.06] to-transparent" />
        <div className="relative min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-sky-200">
            Loan Management · Customer Records
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Customer overview</h1>
          <p className="mt-2 text-sm text-white/75 sm:text-base">
            Manage borrower profiles, contact information, and KYC verification.
          </p>
        </div>
        <div className="relative grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            ref={importFileRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={importCustomers}
            className="hidden"
            aria-label="Choose customer Excel workbook"
          />
          <button
            type="button"
            onClick={() => importFileRef.current?.click()}
            disabled={importing || loading}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiUpload size={18} /> {importing ? "Importing..." : "Import Excel"}
          </button>
          <button
            type="button"
            onClick={exportCustomers}
            disabled={loading || !filteredCustomers.length}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiDownload size={18} /> Export Excel
          </button>
          <button
            type="button"
            onClick={downloadCustomerTemplate}
            disabled={importing}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiFileText size={18} /> Download Template
          </button>
          <button
            type="button"
            onClick={openAddCustomer}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-white bg-white px-4 py-3 text-sm font-extrabold text-[#0A416E] transition hover:bg-sky-50"
          >
            <FiPlus size={19} /> Add New Customer
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            id: "total",
            label: "Total Customers",
            value: customers.length,
            caption: "Customer profiles",
            icon: <FiUsers size={27} />,
            cardStyle: "border-sky-100 border-t-4 border-t-sky-500 bg-gradient-to-br from-sky-50 to-white",
            iconStyle: "bg-sky-600 text-white",
            captionStyle: "text-sky-700",
            dotStyle: "bg-sky-500",
            onAction: () => setKycFilter("All"),
            actionLabel: "Show all customers"
          },
          {
            id: "today",
            label: "Added Today",
            value: addedTodayCount,
            caption: "New customer profiles",
            icon: <FiPlus size={29} />,
            cardStyle: "border-sky-100 border-t-4 border-t-sky-500 bg-gradient-to-br from-sky-50 to-white",
            iconStyle: "bg-sky-600 text-white",
            captionStyle: "text-sky-700",
            dotStyle: "bg-sky-500"
          },
          {
            id: "verified",
            label: "KYC Verified",
            value: verifiedCount,
            caption: "Verified identities",
            icon: <FiCheckCircle size={27} />,
            cardStyle: "border-amber-100 border-t-4 border-t-amber-500 bg-gradient-to-br from-amber-50 to-white",
            iconStyle: "bg-amber-500 text-white",
            captionStyle: "text-amber-700",
            dotStyle: "bg-amber-500",
            onAction: () => setKycFilter((current) => current === "Verified" ? "All" : "Verified"),
            actionLabel: "Filter verified customers"
          },
          {
            id: "pending",
            label: "KYC Pending",
            value: pendingCount,
            caption: "Awaiting verification",
            icon: <FiUser size={27} />,
            cardStyle: "border-rose-100 border-t-4 border-t-rose-500 bg-gradient-to-br from-rose-50 to-white",
            iconStyle: "bg-rose-600 text-white",
            captionStyle: "text-rose-700",
            dotStyle: "bg-rose-500",
            onAction: () => setKycFilter((current) => current === "Pending" ? "All" : "Pending"),
            actionLabel: "Filter pending customers"
          }
        ].map((card) => (
          <article key={card.id} className={`relative flex min-h-[176px] items-center justify-between gap-4 rounded-[20px] border p-6 shadow-sm ${card.cardStyle}`}>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold uppercase tracking-[0.16em] text-slate-500">{card.label}</p>
              <p className="mt-3 text-4xl font-black leading-none tracking-tight text-slate-950">
                {Number(card.value).toLocaleString("en-IN")}
              </p>
              <p className={`mt-4 flex items-center gap-2 text-sm font-bold ${card.captionStyle}`}>
                <span className={`h-2 w-2 shrink-0 rounded-full ${card.dotStyle}`} />
                <span>{card.caption}</span>
              </p>
            </div>
            <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl shadow-lg ${card.iconStyle}`}>
              {card.icon}
            </div>
            {card.onAction && (
              <button
                type="button"
                onClick={card.onAction}
                aria-label={card.actionLabel}
                className="absolute inset-0 z-10 rounded-[20px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-800"
              />
            )}
          </article>
        ))}
      </section>

      <div className="rounded-[20px] border border-slate-200/80 bg-white p-4 shadow-sm sm:p-6">
        <div className="grid grid-cols-1 items-center gap-3 xl:grid-cols-[minmax(280px,1fr)_190px_175px_auto]">
          <label className="relative min-w-0 w-full">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className={`${inputClass} mt-0 min-h-14 rounded-2xl pl-12 text-base shadow-sm`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search customer, code, mobile, city..."
            />
          </label>
          <DateRangeFilter
            onApply={setDateRange}
            allLabel="All Time"
            className="w-full [&_svg]:text-sky-600"
            controlClassName="min-h-14 rounded-2xl shadow-sm"
          />
          <label className="relative min-w-0 w-full">
            <FiFilter className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sky-600" />
            <CustomSelect className={`${inputClass} mt-0 min-h-14 rounded-2xl pl-9 shadow-sm`} value={kycFilter} onChange={(event) => setKycFilter(event.target.value)}>
              {["All", "Pending", "Verified", "Rejected"].map((status) => <option key={status}>{status}</option>)}
            </CustomSelect>
          </label>
          <div className="flex min-w-0 justify-end">
            <div className="inline-flex shrink-0 rounded-2xl border border-slate-200 p-1 shadow-sm" role="group" aria-label="Customer view mode">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                title="Table view"
                className={`inline-flex h-12 w-12 items-center justify-center rounded-xl text-sm font-semibold transition ${viewMode === "table" ? "bg-[#0A416E] text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <FiList size={19} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                aria-label="Card view"
                aria-pressed={viewMode === "card"}
                title="Card view"
                className={`inline-flex h-12 w-12 items-center justify-center rounded-xl text-sm font-semibold transition ${viewMode === "card" ? "bg-[#0A416E] text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <FiGrid size={19} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm">
        {viewMode === "table" ? <div className="overflow-x-auto rounded-xl">
          <table className="w-full min-w-[850px] border-separate border-spacing-0 overflow-hidden rounded-xl text-left">
            <thead>
              <tr className="bg-[#0A416E] text-[10px] font-bold uppercase tracking-wide text-white">
                <th className="px-4 py-4">S No</th>
                <th className="px-4 py-4">Customer</th>
                <th className="px-4 py-4">Mobile</th>
                <th className="px-4 py-4">Type</th>
                <th className="px-4 py-4">Location</th>
                <th className="px-4 py-4">KYC Status</th>
                <th className="px-4 py-4">Added</th>
                <th className="text-right px-4 py-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="8" className="text-center text-sm text-slate-400 px-4 py-4">Loading customers...</td></tr>
              ) : filteredCustomers.length === 0 ? (
                <tr><td colSpan="8" className="text-center text-sm text-slate-400 px-4 py-4">No customers found.</td></tr>
              ) : filteredCustomers.map((customer, index) => (
                <tr key={customer.id} className="transition hover:bg-sky-50/50">
                  <td className="text-sm font-semibold text-slate-500 px-4 py-4">{index + 1}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      {customerPhotoPreviews[String(customer.id)] ? (
                        <img src={customerPhotoPreviews[String(customer.id)]} alt={`${customer.full_name} profile`} className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover" />
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sm font-bold text-[#1687C8]">
                          {customer.full_name.trim().charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-800">{customer.full_name}</p>
                        <p className="text-xs text-slate-500">{customer.customer_code}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-sm px-4 py-4">
                    <p>{customer.mobile}</p>
                    {customer.alternate_mobile && <p className="text-xs text-slate-400">{customer.alternate_mobile}</p>}
                    {customer.email && <p className="text-xs text-slate-500">{customer.email}</p>}
                  </td>
                  <td className="text-sm px-4 py-4">{customer.customer_type}</td>
                  <td className="text-sm text-slate-600 px-4 py-4">
                    <span className="inline-flex items-center gap-1"><FiMapPin className="shrink-0" />{[customer.city, customer.district].filter(Boolean).join(", ") || "—"}</span>
                  </td>
                  <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${getKycStyle(customer.kyc_status)}`}>{customer.kyc_status}</span></td>
                  <td className="text-sm text-slate-500 px-4 py-4">{customer.created_at ? new Date(customer.created_at).toLocaleDateString("en-IN") : "—"}</td>
                  <td className="px-4 py-4">
                    <div className="flex justify-end gap-2">
                      {customer.kyc_status !== "Verified" && (
                        <button
                          type="button"
                          onClick={() => handleVerifyKyc(customer)}
                          disabled={verifyingCustomerId !== null}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-2 text-xs font-semibold text-[#0A416E] transition hover:bg-sky-100 disabled:cursor-wait disabled:opacity-60"
                        >
                          <FiCheckCircle />
                          {verifyingCustomerId === customer.id ? "Verifying..." : "Verify KYC"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate("/admin/loans/createloan", { state: { customerId: customer.id } })}
                        aria-label={`Create loan for ${customer.full_name}`}
                        title="Create loan"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1687C8] px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-[#00416b]"
                      >
                        <FiPlus /> Create Loan
                      </button>
                      <button type="button" onClick={() => navigate(`/admin/loans/customers/${customer.id}`)} aria-label={`View ${customer.full_name}`} title="View customer" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><FiEye /></button>
                      <button type="button" onClick={() => openEditCustomer(customer)} aria-label={`Edit ${customer.full_name}`} className="rounded-lg p-2 text-[#1687C8] hover:bg-sky-50"><FiEdit2 /></button>
                      <button type="button" onClick={() => handleDelete(customer)} aria-label={`Delete ${customer.full_name}`} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><FiTrash2 /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div> : (
          <div className="p-4">
            {loading ? (
              <p className="py-12 text-center text-sm text-slate-400">Loading customers...</p>
            ) : filteredCustomers.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-400">No customers found.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredCustomers.map((customer, index) => (
                  <article key={customer.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-sky-200 hover:shadow-md">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {customerPhotoPreviews[String(customer.id)] ? (
                          <img src={customerPhotoPreviews[String(customer.id)]} alt={`${customer.full_name} profile`} className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover" />
                        ) : (
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky-50 text-lg font-bold text-[#1687C8]">
                            {customer.full_name.trim().charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <h3 className="truncate font-bold text-slate-800">{customer.full_name}</h3>
                          <p className="text-xs text-slate-500">S No: {index + 1} · {customer.customer_code}</p>
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${getKycStyle(customer.kyc_status)}`}>{customer.kyc_status}</span>
                    </div>
                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm">
                      <p><span className="text-slate-500">Mobile:</span> <span className="font-medium text-slate-800">{customer.mobile}</span></p>
                      {customer.alternate_mobile && <p><span className="text-slate-500">Alternate:</span> <span className="text-slate-700">{customer.alternate_mobile}</span></p>}
                      {customer.email && <p className="break-all"><span className="text-slate-500">Email:</span> <span className="text-slate-700">{customer.email}</span></p>}
                      <p><span className="text-slate-500">Type:</span> <span className="text-slate-700">{customer.customer_type}</span></p>
                      <p className="flex items-center gap-1 text-slate-600">
                        <FiMapPin className="shrink-0" />
                        {[customer.city, customer.district].filter(Boolean).join(", ") || "Location not provided"}
                      </p>
                      <p className="text-xs text-slate-400">Added {customer.created_at ? new Date(customer.created_at).toLocaleDateString("en-IN") : "—"}</p>
                    </div>
                    <div className="mt-3 flex justify-end gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => navigate("/admin/loans/createloan", { state: { customerId: customer.id } })}
                        aria-label={`Create loan for ${customer.full_name}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1687C8] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#00416b]"
                      >
                        <FiPlus /> Create Loan
                      </button>
                      <button type="button" onClick={() => navigate(`/admin/loans/customers/${customer.id}`)} aria-label={`View ${customer.full_name}`} title="View customer" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><FiEye /></button>
                      <button type="button" onClick={() => openEditCustomer(customer)} aria-label={`Edit ${customer.full_name}`} className="rounded-lg p-2 text-[#1687C8] hover:bg-sky-50"><FiEdit2 /></button>
                      <button type="button" onClick={() => handleDelete(customer)} aria-label={`Delete ${customer.full_name}`} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><FiTrash2 /></button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          Showing {filteredCustomers.length} of {customers.length} customers
        </div>
      </section>

      {isFormOpen && (
        <div className="fixed inset-0 z-[100] flex justify-end bg-slate-950/50" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeForm();
        }}>
          <section className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="customer-form-title">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 id="customer-form-title" className="text-lg font-extrabold text-[#0A3556]">{editingCustomer ? "Edit Customer" : "Add New Customer"}</h2>
                <p className="text-xs text-slate-500">Enter borrower details and KYC status.</p>
              </div>
              <button type="button" onClick={closeForm} aria-label="Close form" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><FiX size={20} /></button>
            </header>
            <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {editLoadError && (
                  <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                    {editLoadError} Close and reopen this customer before saving changes.
                  </p>
                )}
                {contactConflict && (
                  <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    <p>{contactConflict.message}</p>
                    {contactConflict.customer && (
                      <button
                        type="button"
                        onClick={() => {
                          const existingCustomer = contactConflict.customer;
                          setIsFormOpen(false);
                          setContactConflict(null);
                          void openEditCustomer(existingCustomer);
                        }}
                        className="mt-2 font-bold underline underline-offset-2"
                      >
                        Open {contactConflict.customer.full_name}
                      </button>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <CustomerField label="Full Name" name="full_name" value={form.full_name} onChange={handleChange} required placeholder="Enter full name" />
                  <CustomerField label="Mobile" name="mobile" value={form.mobile} onChange={handleChange} required placeholder="Enter phone number" />
                  <CustomerField label="Alternate Mobile" name="alternate_mobile" value={form.alternate_mobile} onChange={handleChange} placeholder="Enter alternate phone number" />
                  <CustomerField label="Email" name="email" type="email" value={form.email} onChange={handleChange} placeholder="name@example.com" />
                  <CustomerField label="Date of Birth" name="date_of_birth" type="date" value={form.date_of_birth} onChange={handleChange} placeholder="dd-mm-yyyy" />
                  <fieldset className="min-w-0">
                    <legend className={labelClass}>
                      Gender<span className="ml-1 text-red-500">*</span>
                    </legend>
                    <div className="mt-2 flex flex-wrap gap-3">
                      {["Male", "Female", "Other"].map((gender) => (
                        <label key={gender} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:border-[#1687C8]">
                          <input
                            className="accent-[#1687C8]"
                            type="radio"
                            name="gender"
                            value={gender}
                            checked={form.gender === gender}
                            onChange={handleChange}
                            required
                          />
                          {gender}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <CustomerField label="City / Town" name="city" value={form.city} onChange={handleChange} placeholder="Enter city or town" />
                  <CustomerField label="District" name="district" value={form.district} onChange={handleChange} placeholder="Enter district" />
                  <CustomerSelect label="State" name="state" value={form.state} onChange={handleChange} options={["", ...INDIAN_STATES_AND_UTS]} />
                  <CustomerField label="PIN Code" name="pincode" value={form.pincode} onChange={handleChange} placeholder="Enter PIN code" />
                </div>
                {!editingCustomer && (
                  <p className="text-xs text-slate-500">
                    This profile does not create login credentials. The customer can register with their own password using the matching email and mobile number.
                  </p>
                )}
                <label className={labelClass} htmlFor="residential-address">Residential Address
                  <textarea id="residential-address" className={`${inputClass} min-h-20`} name="address" value={form.address || ""} onChange={handleChange} rows="3" placeholder="Enter full residential address" />
                </label>
                <section className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#0A3556]">Guarantor / Surety Details</h3>
                    <p className="mt-1 text-xs text-slate-500">All guarantor details are optional.</p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <CustomerField label="Guarantor Name" name="guarantor_name" value={form.guarantor_name} onChange={handleChange} placeholder="Enter guarantor's full name" />
                    <CustomerField label="Guarantor Mobile" name="guarantor_mobile" value={form.guarantor_mobile} onChange={handleChange} placeholder="Enter phone number" />
                    <CustomerField label="Relationship to Customer" name="guarantor_relationship" value={form.guarantor_relationship} onChange={handleChange} placeholder="e.g. Spouse, Parent, Friend" />
                    <label className={labelClass} htmlFor="guarantor-address">Guarantor Address
                      <textarea id="guarantor-address" className={`${inputClass} min-h-20`} name="guarantor_address" value={form.guarantor_address || ""} onChange={handleChange} rows="2" placeholder="Enter guarantor's full address" />
                    </label>
                  </div>
                </section>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className={labelClass}>Customer Photo</p>
                  <p className="mt-1 text-xs text-slate-500">Optional. Upload a PNG or JPG (up to 5 MB). Photos are stored privately.</p>
                  {photoPreview.reference === form.photo_url && photoPreview.url && (
                    <div className="mt-3 flex items-center gap-3">
                      <img src={photoPreview.url} alt="Customer photo preview" className="h-20 w-20 rounded-lg border border-slate-200 object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setForm((current) => ({ ...current, photo_url: "" }));
                          setPhotoPreview({ reference: "", url: "" });
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        Remove photo
                      </button>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#1687C8]/30 px-3 py-2 text-sm font-semibold text-[#004069] transition hover:bg-sky-50">
                      <FiPlus /> {uploadingPhoto ? "Uploading..." : form.photo_url ? "Choose Replacement" : "Choose Photo"}
                      <input type="file" accept="image/png,image/jpeg" onChange={handlePhotoUpload} disabled={uploadingPhoto} className="sr-only" />
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#1687C8]/30 px-3 py-2 text-sm font-semibold text-[#004069] transition hover:bg-sky-50">
                      <FiCamera /> Take Photo
                      <input type="file" accept="image/png,image/jpeg" capture="environment" onChange={handlePhotoUpload} disabled={uploadingPhoto} className="sr-only" />
                    </label>
                  </div>
                  {form.photo_url && <p className="mt-2 break-all text-[11px] text-slate-400">Secure reference saved</p>}
                </div>
                        <section className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#0A3556]">KYC Documents</h3>
                    <p className="mt-1 text-xs text-slate-500">Select a document type, enter its number, then upload both front and back as PDF, PNG, or JPG (up to 10 MB each).</p>
                  </div>
                  <>
                      <div className="space-y-2">
                        <label className={labelClass} htmlFor="kyc-document-type">1. Select document type</label>
                        <CustomSelect id="kyc-document-type" className={`${inputClass} mt-0`} value={documentType} onChange={handleDocumentTypeChange} disabled={loadingDocuments}>
                          {DOCUMENT_TYPES.map((document) => (
                            <option key={document.value} value={document.value}>{document.label}</option>
                          ))}
                        </CustomSelect>
                        {documentType && (
                          <label className={labelClass} htmlFor="kyc-document-number">
                            2. {DOCUMENT_NUMBER_LABELS[documentType]}
                            <input
                              id="kyc-document-number"
                              className={inputClass}
                              type="text"
                              name="kyc_document_number"
                              value={form.kyc_document_number || ""}
                              onChange={(event) => setForm((current) => ({
                                ...current,
                                kyc_document_number: normalizeDocumentNumberInput(documentType, event.target.value)
                              }))}
                              placeholder={`Enter ${DOCUMENT_NUMBER_LABELS[documentType]}`}
                              maxLength={DOCUMENT_NUMBER_MAX_LENGTHS[documentType]}
                              inputMode={documentType === "aadhaar" ? "numeric" : "text"}
                              autoComplete="off"
                              disabled={loadingDocuments}
                              required
                              aria-invalid={Boolean(form.kyc_document_number) && !isValidDocumentNumber(documentType, form.kyc_document_number)}
                              aria-describedby="kyc-document-number-hint"
                            />
                            <span id="kyc-document-number-hint" className="mt-1 block font-normal text-slate-500">
                              {DOCUMENT_NUMBER_HINTS[documentType]}
                            </span>
                            {form.kyc_document_number && !isValidDocumentNumber(documentType, form.kyc_document_number) && (
                              <span className="mt-1 block font-normal text-rose-600" role="alert">
                                Enter a valid {DOCUMENT_NUMBER_LABELS[documentType].toLowerCase()}.
                              </span>
                            )}
                          </label>
                        )}
                        <p className={labelClass}>{documentType ? "3." : "2."} Upload front and back separately</p>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {DOCUMENT_SIDES.map((side) => {
                            const staged = pendingDocuments.find((document) =>
                              document.document_type === documentType && document.document_side === side
                            );
                            const saved = documents.find((document) =>
                              document.document_type === documentType
                              && (document.document_side || "front") === side
                            );
                            const isAtCapacity = !saved && !staged
                              && new Set([
                                ...documents.map((document) => documentSlotKey(document.document_type, document.document_side || "front")),
                                ...pendingDocuments.map((document) => documentSlotKey(document.document_type, document.document_side))
                              ]).size >= MAX_KYC_DOCUMENT_SLOTS;
                            return (
                              <div key={side} className="rounded-lg border border-slate-200 p-3">
                                <p className="text-xs font-bold uppercase tracking-wide text-slate-600">{side} side</p>
                                {staged && (
                                  <div className="mt-2">
                                    <p className="truncate text-xs text-slate-500">{staged.file.name} · ready to upload</p>
                                    {staged.file.type.startsWith("image/") ? (
                                      <img src={staged.previewUrl} alt={`${side} side preview`} className="mt-2 h-24 w-full rounded border border-slate-200 bg-white object-contain" />
                                    ) : (
                                      <iframe src={staged.previewUrl} title={`${side} side document preview`} className="mt-2 h-28 w-full rounded border border-slate-200 bg-white" />
                                    )}
                                  </div>
                                )}
                                {!staged && saved && (
                                  <button type="button" onClick={() => handleOpenDocument(saved)} className="mt-2 block max-w-full truncate text-left text-xs font-medium text-[#1687C8] underline">
                                    Saved: {saved.original_name}
                                  </button>
                                )}
                                {!staged && !saved && <p className="mt-2 text-xs text-slate-400">No file selected</p>}
                                <div className="mt-3 flex flex-col gap-2">
                                  <label className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1687C8] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#004069] ${!documentType || isAtCapacity || loadingDocuments ? "pointer-events-none opacity-50" : ""}`}>
                                    <FiPlus /> {staged || saved ? "Replace File" : "Choose File"}
                                    <input type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={(event) => handleDocumentUpload(event, side)} disabled={!documentType || isAtCapacity || loadingDocuments} className="sr-only" />
                                  </label>
                                  <label className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#1687C8]/30 px-3 py-2 text-xs font-semibold text-[#004069] transition hover:bg-sky-50 ${!documentType || isAtCapacity || loadingDocuments ? "pointer-events-none opacity-50" : ""}`}>
                                    <FiCamera /> Take Photo
                                    <input type="file" accept="image/png,image/jpeg" capture="environment" onChange={(event) => handleDocumentUpload(event, side)} disabled={!documentType || isAtCapacity || loadingDocuments} className="sr-only" />
                                  </label>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      <p className="text-xs text-slate-500">
                        {editingCustomer
                          ? "Selected files upload securely when you save changes."
                          : "Selected files are staged and upload securely when you save the customer."}
                      </p>
                      {pendingDocuments.length > 0 && (
                        <ul className="divide-y divide-amber-100 rounded-lg border border-amber-100 bg-amber-50/50">
                          {pendingDocuments.map((document) => (
                            <li key={document.id} className="flex items-center justify-between gap-3 px-3 py-2">
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-700">{DOCUMENT_TYPE_LABELS.get(document.document_type) || document.document_type} · {document.document_side}</p>
                                <p className="truncate text-xs text-slate-500">{document.file.name} · ready to upload</p>
                              </div>
                              <button type="button" onClick={() => removePendingDocument(document.id)} aria-label={`Remove ${document.file.name}`} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><FiX /></button>
                            </li>
                          ))}
                        </ul>
                      )}
                      {editingCustomer && loadingDocuments ? (
                        <p className="text-xs text-slate-500">Loading documents...</p>
                      ) : documents.length === 0 && editingCustomer ? (
                        <p className="text-xs text-slate-500">No KYC documents uploaded yet.</p>
                      ) : documents.length > 0 ? (
                        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100">
                          {documents.map((document) => (
                            <li key={document.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-700">{DOCUMENT_TYPE_LABELS.get(document.document_type) || document.document_type} · {document.document_side || "front"}</p>
                                <p className="truncate text-xs text-slate-500">{document.original_name} · {(document.file_size / (1024 * 1024)).toFixed(2)} MB</p>
                              </div>
                              <div className="flex shrink-0 gap-1">
                                <button type="button" onClick={() => handleOpenDocument(document)} aria-label={`Open ${document.original_name}`} className="rounded-lg p-2 text-[#1687C8] hover:bg-sky-50"><FiDownload /></button>
                                <button type="button" onClick={() => handleDeleteDocument(document)} aria-label={`Delete ${document.original_name}`} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><FiTrash2 /></button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </>
                </section>
                <label className={labelClass}>Internal Notes
                  <textarea className={`${inputClass} min-h-20`} name="notes" value={form.notes || ""} onChange={handleChange} rows="3" />
                </label>
                <CustomerSelect label="KYC Status" name="kyc_status" value={form.kyc_status} onChange={handleChange} options={["Pending", "Verified", "Rejected"]} />
              </div>
              <footer className="flex justify-end gap-2 border-t border-slate-100 p-4">
                <button type="button" onClick={closeForm} disabled={saving || uploadingPhoto} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Close</button>
                <button type="submit" disabled={saving || uploadingPhoto || loadingDocuments || Boolean(editLoadError)} className="rounded-lg bg-[#0A3556] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1687C8] disabled:opacity-60">
                  {saving ? "Saving..." : editingCustomer ? "Save Changes" : "Add Customer"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
