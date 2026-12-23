export const SOFTWARE_LEAD_SOURCE_CALL = "call";
export const SOFTWARE_LEAD_SOURCE_EMAIL = "email";

export const SOFTWARE_LEAD_SOURCES = [
  { value: SOFTWARE_LEAD_SOURCE_CALL, label: "Call" },
  { value: SOFTWARE_LEAD_SOURCE_EMAIL, label: "Email" },
];

const SOURCE_VALUES = new Set(SOFTWARE_LEAD_SOURCES.map((item) => item.value));

/** @param {unknown} value @returns {"call" | "email" | null} */
export function parseSoftwareLeadSource(value) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  return SOURCE_VALUES.has(normalized) ? normalized : null;
}

/** Missing or unknown source is Call, matching existing phone-required leads. */
export function normalizeSoftwareLeadSource(value) {
  return parseSoftwareLeadSource(value) || SOFTWARE_LEAD_SOURCE_CALL;
}

export function softwareLeadSourceLabel(value) {
  const source = parseSoftwareLeadSource(value);
  if (source === SOFTWARE_LEAD_SOURCE_EMAIL) return "Email";
  if (source === SOFTWARE_LEAD_SOURCE_CALL) return "Call";
  return "—";
}

export function softwareLeadPhoneRequired(source) {
  return normalizeSoftwareLeadSource(source) === SOFTWARE_LEAD_SOURCE_CALL;
}

export function softwareLeadEmailRequired(source) {
  return normalizeSoftwareLeadSource(source) === SOFTWARE_LEAD_SOURCE_EMAIL;
}

/**
 * @param {{ source?: unknown, phone?: unknown, email?: unknown }} fields
 * @returns {string | null}
 */
export function softwareLeadContactError({ source, phone, email }) {
  const parsed = parseSoftwareLeadSource(source);
  if (!parsed) return "Source must be Email or Call";
  const phoneValue = phone == null ? "" : String(phone).trim();
  const emailValue = email == null ? "" : String(email).trim();
  if (parsed === SOFTWARE_LEAD_SOURCE_CALL && !phoneValue) {
    return "Phone is required for Call source";
  }
  if (parsed === SOFTWARE_LEAD_SOURCE_EMAIL && !emailValue) {
    return "Email is required for Email source";
  }
  return null;
}
