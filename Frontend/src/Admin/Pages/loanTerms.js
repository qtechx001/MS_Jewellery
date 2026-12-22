import api from "../../api";

export async function getLoanTerms() {
  const { data } = await api.get("/loan-terms");
  if (!data || !Array.isArray(data.conditions)) {
    throw new TypeError("The server returned invalid loan terms.");
  }
  return data.conditions;
}

export async function saveLoanTerms(conditions) {
  const { data } = await api.put("/loan-terms", { conditions });
  if (!data || !Array.isArray(data.conditions)) {
    throw new TypeError("The saved loan terms response is invalid.");
  }
  return data.conditions;
}
