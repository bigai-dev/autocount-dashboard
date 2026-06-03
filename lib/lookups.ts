// AutoCount Cloud has no listing endpoints for credit terms or currencies
// (confirmed via /swagger/v1/swagger.json). Both fields are plain strings
// server-side; values must already exist in the account's master data.
// Components add unknown values on the fly when editing existing records.

export const CREDIT_TERMS = ["C.O.D.", "CASH", "7 DAYS", "14 DAYS", "30 DAYS", "45 DAYS", "60 DAYS", "90 DAYS"];
export const CURRENCIES = ["MYR", "USD", "SGD", "EUR", "GBP", "CNY", "AUD", "JPY", "HKD", "THB", "IDR"];
