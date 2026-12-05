/** Zod validation schemas for the accounting domain (input boundary). */
import { z } from "@/lib/zod";
import { ACCOUNT_TYPES } from "./accounts";
import { CASH_FLOW_ROLES, defaultCashFlowRole } from "./cashflow";
import { CHART_TEMPLATE_KEYS } from "./chart-templates";
import { CLEARING_TYPE_MESSAGE, canBeClearing } from "./clearing-account-type";
import { passwordPolicyProblems } from "./password-policy";
import { USD_CURRENCY_CODE } from "./currency";
import {
  FEEDBACK_FREQUENCIES,
  FEEDBACK_IMPACTS,
  FEEDBACK_KINDS,
  FEEDBACK_STATUSES,
} from "./feedback";
import {
  FEEDBACK_ATTACHMENT_MAX_BYTES,
  FEEDBACK_ATTACHMENT_MAX_FILES,
  isAllowedAttachmentType,
} from "./feedback-attachment";
import { MAX_RUN_LINES } from "./statement-run-limits";
import { statementProofPayloadSchema } from "./statement-proof-schema";

export const ACCOUNT_STATUSES = ["draft", "active", "inactive", "archived"] as const;
export const usdCurrencySchema = z.literal(USD_CURRENCY_CODE, {
  error: "Only USD is supported",
});

/**
 * An account's fields, with no defaults. Zod 4 applies a `.default()` even
 * inside `.partial()`, so an update schema built from defaulted fields writes
 * `status: "active"` into every edit that does not mention status — renaming
 * an inactive account used to reactivate it.
 */
const accountFieldsSchema = z.object({
  account_code: z
    .string()
    .trim()
    .min(1, "Account code is required")
    .max(20, "Account code is too long")
    .regex(/^[A-Za-z0-9.\-]+$/, "Account code may only contain letters, digits, '.' and '-'"),
  name: z.string().trim().min(1, "Account name is required").max(120),
  account_type: z.enum(ACCOUNT_TYPES),
  cash_flow_role: z.enum(CASH_FLOW_ROLES).optional(),
  detail_type: z.string().trim().max(80).optional().nullable(),
  is_contra: z.boolean(),
  is_clearing: z.boolean(),
  parent_account_id: z.uuid().optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  default_tax_code_id: z.uuid().optional().nullable(),
  currency_code: usdCurrencySchema,
  is_posting_account: z.boolean(),
  status: z.enum(ACCOUNT_STATUSES),
});

const accountInputSchema = accountFieldsSchema.extend({
  is_contra: z.boolean().default(false),
  is_clearing: z.boolean().default(false),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  is_posting_account: z.boolean().default(true),
  status: z.enum(ACCOUNT_STATUSES).default("active"),
});

/** A clearing tick needs a type that can clear; with no type given (an update that leaves it alone) the database guard decides. */
function clearingTypeAllowed(value: { is_clearing?: boolean; account_type?: string }): boolean {
  return !value.is_clearing || value.account_type === undefined || canBeClearing(value.account_type);
}
const clearingTypeIssue = { message: CLEARING_TYPE_MESSAGE, path: ["is_clearing"] };

export const accountCreateSchema = accountInputSchema.refine(clearingTypeAllowed, clearingTypeIssue).transform((value) => ({
  ...value,
  cash_flow_role: value.cash_flow_role ?? defaultCashFlowRole(value.account_type),
}));

export type AccountCreateInput = z.infer<typeof accountCreateSchema>;

/** Update allows partial fields, changes only those given, and never changes the code via this path. */
export const accountUpdateSchema = accountFieldsSchema
  .partial()
  .omit({ account_code: true })
  .refine(clearingTypeAllowed, clearingTypeIssue);
export type AccountUpdateInput = z.infer<typeof accountUpdateSchema>;

export const accountStatusSchema = z.enum(ACCOUNT_STATUSES);

// --- Customers ---
/** Optional free-text contact field: empty string and null both mean "not set". */
const contactText = (max: number) =>
  z.string().trim().max(max).optional().or(z.literal("")).nullable();

export const customerCreateSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(160),
  email: z.email("Enter a valid email").optional().or(z.literal("")).nullable(),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  contact_name: contactText(160),
  phone: contactText(40),
  address_line1: contactText(160),
  address_line2: contactText(160),
  city: contactText(80),
  region: contactText(80),
  postal_code: contactText(20),
  country: contactText(80),
  // Credit control. Null limit = none enforced; 0 = cash only, which is a
  // different statement and has to survive the round trip as one.
  credit_limit_minor: z
    .number()
    .int("A credit limit is a whole minor-unit amount")
    .min(0, "A credit limit cannot be negative")
    .optional()
    .nullable(),
  credit_terms_days: z
    .number()
    .int()
    .min(0, "Terms must be >= 0")
    .max(365, "Terms longer than a year need a written agreement")
    .optional()
    .nullable(),
  credit_hold: z.boolean().default(false),
  credit_review_note: z.string().trim().max(500).optional().or(z.literal("")).nullable(),
});
export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;

export const customerUpdateSchema = customerCreateSchema
  .omit({ currency_code: true })
  .extend({ id: z.uuid("Select a customer") });
export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;

/** A customer's id, for the reads on the customer's page (3.0.12). */
export const customerIdSchema = z.uuid("Customer not found");

/** The customer page's Transactions range; an open end reads every date on that side. */
export const customerTransactionRangeSchema = z.object({
  from: z.iso.date("Choose a valid start date").nullable(),
  to: z.iso.date("Choose a valid end date").nullable(),
});

// --- Invoices ---
export const invoiceLineInputSchema = z.object({
  description: z.string().trim().max(300).default(""),
  quantity: z.number().positive("Quantity must be greater than 0"),
  unit_price_minor: z.number().int("Unit price must be a whole minor-unit amount").min(0),
  income_account_id: z.uuid("Select an income account"),
  tax_code_id: z.uuid().optional().nullable(),
  item_id: z.uuid().optional().nullable(),
});
export type InvoiceLineInputT = z.infer<typeof invoiceLineInputSchema>;

export const invoiceCreateSchema = z.object({
  customer_id: z.uuid("Select a customer"),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  issue_date: z.string().optional(),
  due_date: z.string().optional().nullable(),
  memo: z.string().trim().max(500).optional().nullable(),
  lines: z.array(invoiceLineInputSchema).min(1, "Add at least one line item"),
});
export type InvoiceCreateInput = z.infer<typeof invoiceCreateSchema>;

/**
 * The New invoice form's input, which may carry the estimate the form was
 * opened from. The invoice fields are validated exactly as above; with an
 * estimate, the draft is made and linked by acc_create_invoice_from_estimate.
 */
export const invoiceCreateWithEstimateSchema = invoiceCreateSchema.extend({
  estimateId: z.uuid("The estimate this invoice is made from was not found").optional().nullable(),
});

// --- Estimates ---
/** An estimate line is an invoice line, so turning an estimate into an invoice loses nothing. */
export const estimateLineInputSchema = invoiceLineInputSchema;
export type EstimateLineInput = z.infer<typeof estimateLineInputSchema>;

/** An estimate's id, for every action that names one. */
export const estimateIdSchema = z.uuid("Estimate not found");

/**
 * Create or edit an estimate. The number is the database's, assigned on the
 * first save. A missing "Valid until" means the estimate date plus 30 days,
 * which the database fills in. Amounts are worked out by the database.
 */
export const estimateSaveSchema = z
  .object({
    customer_id: z.uuid("Select a customer"),
    currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
    estimate_date: z.iso.date("Choose the estimate date."),
    expiry_date: z.iso.date("Enter a valid Valid until date.").optional().nullable(),
    memo: z.string().trim().max(500).optional().nullable(),
    lines: z.array(estimateLineInputSchema).min(1, "Add at least one line item"),
  })
  .refine((value) => !value.expiry_date || value.expiry_date >= value.estimate_date, {
    message: "Valid until cannot be before the estimate date.",
    path: ["expiry_date"],
  });
export type EstimateSaveInput = z.infer<typeof estimateSaveSchema>;

// --- Sales receipts (2.53) ---
/** A receipt line is an invoice line: the same item, quantity, price, income account and tax code. */
export const salesReceiptLineInputSchema = invoiceLineInputSchema;

/**
 * Record a sale paid on the spot. The number is the database's, and every
 * amount is worked out there (0164); saving posts it.
 */
export const salesReceiptCreateSchema = z.object({
  customer_id: z.uuid("Select a customer"),
  receipt_date: z.iso.date("Choose the receipt date."),
  deposit_account_id: z.uuid("Choose where the money was deposited"),
  payment_method: z.enum(["cash", "check", "card", "bank_transfer"]).optional().nullable(),
  reference: z.string().trim().max(80, "Keep the reference to 80 characters").optional().nullable(),
  memo: z.string().trim().max(500).optional().nullable(),
  lines: z.array(salesReceiptLineInputSchema).min(1, "Add at least one line item"),
});
export type SalesReceiptCreateInput = z.infer<typeof salesReceiptCreateSchema>;

/** Void a receipt: it keeps its number, its entry stops counting, and the reason is kept. */
export const salesReceiptVoidSchema = z.object({
  id: z.uuid("Sales receipt not found"),
  reason: z.string().trim().min(3, "Say why this sales receipt is being voided").max(500),
});

// --- Payments ---
export const paymentAllocationSchema = z.object({
  invoice_id: z.uuid(),
  amount_minor: z.number().int().positive(),
});

export const paymentCreateSchema = z.object({
  customer_id: z.uuid("Select a customer"),
  payment_date: z.string().optional(),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  amount_minor: z.number().int().positive("Amount must be greater than 0"),
  deposit_account_id: z.uuid("Select a deposit account"),
  method: z.string().trim().max(60).optional().nullable(),
  /** Check number, wire reference, ACH trace — what the bank statement shows. */
  reference: z.string().trim().max(80).optional().or(z.literal("")).nullable(),
  memo: z.string().trim().max(500).optional().nullable(),
  allocations: z.array(paymentAllocationSchema).default([]),
});
export type PaymentCreateInput = z.infer<typeof paymentCreateSchema>;

/**
 * Voiding a receipt is not a correction anyone should be able to make silently:
 * the money it recorded goes back onto the customer's invoices. The reason is
 * required because the payment, its number and its history all survive, and
 * the only thing that explains why they read as void is what was typed here.
 */
export const paymentVoidSchema = z.object({
  payment_id: z.uuid("Select a payment"),
  reason: z.string().trim().min(1, "Explain why this payment is being voided").max(500),
});
export type PaymentVoidInput = z.infer<typeof paymentVoidSchema>;

/**
 * Deleting asks for more than voiding does.
 *
 * Ten characters because the same words become the note that explains the
 * receipt number nobody will ever be able to look up again.
 */
export const paymentDeleteSchema = z.object({
  payment_id: z.uuid("Select a payment"),
  reason: z
    .string()
    .trim()
    .min(10, "Say why this payment is being deleted, in at least 10 characters")
    .max(500),
});
export type PaymentDeleteInput = z.infer<typeof paymentDeleteSchema>;

/** An empty description field means "cleared", not "unchanged". */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value && value.length > 0 ? value : null));

/**
 * The only fields of a posted receipt that may be rewritten in place: they
 * describe the payment, they do not post. Anything that moves money goes
 * through a correction so the original stays readable.
 */
export const paymentDetailsSchema = z.object({
  payment_id: z.uuid("Select a payment"),
  method: optionalText(60),
  reference: optionalText(80),
  memo: optionalText(500),
});
export type PaymentDetailsInput = z.infer<typeof paymentDetailsSchema>;

/** A replacement receipt plus the payment it replaces, validated as one thing. */
export const paymentCorrectionSchema = paymentCreateSchema.extend({
  payment_id: z.uuid("Select a payment"),
  reason: z.string().trim().min(1, "Explain what was wrong with this payment").max(500),
});
export type PaymentCorrectionInput = z.infer<typeof paymentCorrectionSchema>;

// --- Vendors ---
export const vendorCreateSchema = z.object({
  name: z.string().trim().min(1, "Vendor name is required").max(160),
  email: z.email("Enter a valid email").optional().or(z.literal("")).nullable(),
  phone: z.string().trim().max(40).optional().or(z.literal("")).nullable(),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  ap_account_id: z.uuid().optional().nullable(),
  default_expense_account_id: z.uuid().optional().nullable(),
  payment_terms: z.string().trim().max(80).optional().or(z.literal("")).nullable(),
  /** Days until the full amount is due. The label above is what people read. */
  payment_terms_days: z.number().int().min(0).max(365).optional().nullable(),
  /** Early payment discount, e.g. 1 for the 1 in 1/10 net 30. */
  discount_percent: z.number().min(0).max(100).optional().nullable(),
  /** Days from the bill date within which that discount can be taken. */
  discount_days: z.number().int().min(0).max(365).optional().nullable(),
});
export type VendorCreateInput = z.infer<typeof vendorCreateSchema>;

// --- Bills ---
export const billLineInputSchema = z.object({
  description: z.string().trim().max(300).default(""),
  expense_account_id: z.uuid("Select an expense account"),
  amount_minor: z.number().int("Amount must be a whole minor-unit amount").positive("Amount must be greater than 0"),
  item_id: z.uuid().optional().nullable(),
});
export type BillLineInputT = z.infer<typeof billLineInputSchema>;

export const billCreateSchema = z.object({
  vendor_id: z.uuid("Select a vendor"),
  vendor_ref: z.string().trim().max(80).optional().or(z.literal("")).nullable(),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  bill_date: z.string().optional(),
  due_date: z.string().optional().nullable(),
  memo: z.string().trim().max(500).optional().nullable(),
  lines: z.array(billLineInputSchema).min(1, "Add at least one line item"),
});
export type BillCreateInput = z.infer<typeof billCreateSchema>;

// --- Expenses ---
export const expenseLineInputSchema = z.object({
  description: z.string().trim().max(300).default(""),
  expense_account_id: z.uuid("Select an expense account"),
  amount_minor: z.number().int("Amount must be a whole minor-unit amount").positive("Amount must be greater than 0"),
});
export type ExpenseLineInputT = z.infer<typeof expenseLineInputSchema>;

export const expenseCreateSchema = z.object({
  vendor_id: z.uuid().optional().nullable(),
  payment_account_id: z.uuid("Select a payment account"),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  expense_date: z.string().optional(),
  memo: z.string().trim().max(500).optional().nullable(),
  lines: z.array(expenseLineInputSchema).min(1, "Add at least one line item"),
});
export type ExpenseCreateInput = z.infer<typeof expenseCreateSchema>;

// --- Bill payments ---
export const billPaymentAllocationSchema = z.object({
  bill_id: z.uuid(),
  amount_minor: z.number().int().positive(),
  /**
   * Early payment discount taken on this bill. The cash paid is
   * `amount_minor`; the bill is settled for `amount_minor + discount_minor`.
   * The database refuses a discount outside the bill's own window.
   */
  discount_minor: z.number().int().nonnegative().optional(),
});

export const billPaymentCreateSchema = z.object({
  vendor_id: z.uuid("Select a vendor"),
  payment_date: z.string().optional(),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  amount_minor: z.number().int().positive("Amount must be greater than 0"),
  payment_account_id: z.uuid("Select a payment account"),
  method: z.string().trim().max(60).optional().nullable(),
  reference: z.string().trim().max(80).optional().or(z.literal("")).nullable(),
  memo: z.string().trim().max(500).optional().nullable(),
  allocations: z.array(billPaymentAllocationSchema).default([]),
});
export type BillPaymentCreateInput = z.infer<typeof billPaymentCreateSchema>;

// --- Products & Services ---
export const itemCreateSchema = z
  .object({
    item_code: z.string().trim().max(40).optional().or(z.literal("")).nullable(),
    name: z.string().trim().min(1, "Item name is required").max(160),
    description: z.string().trim().max(300).default(""),
    is_sold: z.boolean().default(true),
    sales_price_minor: z.number().int().min(0).default(0),
    income_account_id: z.uuid().optional().nullable(),
    sales_tax_code_id: z.uuid().optional().nullable(),
    is_purchased: z.boolean().default(false),
    purchase_cost_minor: z.number().int().min(0).default(0),
    expense_account_id: z.uuid().optional().nullable(),
    is_inventory: z.boolean().default(false),
    inventory_account_id: z.uuid().optional().nullable(),
    cogs_account_id: z.uuid().optional().nullable(),
  })
  .refine((v) => v.is_sold || v.is_purchased, {
    message: "Enable at least one of Sales or Purchase",
    path: ["is_sold"],
  })
  .refine((v) => !v.is_sold || !!v.income_account_id, {
    message: "Select an income account for a sold item",
    path: ["income_account_id"],
  })
  .refine((v) => !v.is_purchased || !!v.expense_account_id, {
    message: "Select an expense account for a purchased item",
    path: ["expense_account_id"],
  })
  // An inventory item is bought, held as an asset, then relieved into COGS when
  // sold — so it needs both sides and both accounts.
  .refine((v) => !v.is_inventory || (v.is_sold && v.is_purchased), {
    message: "An inventory item must be both sold and purchased",
    path: ["is_inventory"],
  })
  .refine((v) => !v.is_inventory || !!v.inventory_account_id, {
    message: "Select an inventory asset account",
    path: ["inventory_account_id"],
  })
  .refine((v) => !v.is_inventory || !!v.cogs_account_id, {
    message: "Select a Cost of Goods Sold account",
    path: ["cogs_account_id"],
  });
export type ItemCreateInput = z.infer<typeof itemCreateSchema>;

export const itemUpdateSchema = itemCreateSchema;
export type ItemUpdateInput = z.infer<typeof itemUpdateSchema>;

// --- Sales Tax ---
export const TAX_DIRECTIONS = ["sales", "purchase", "none"] as const;

export const taxCodeCreateSchema = z.object({
  code: z.string().trim().min(1, "Code is required").max(20),
  name: z.string().trim().min(1, "Name is required").max(120),
  rate_percent: z.number().min(0, "Rate must be >= 0").max(100, "Rate must be <= 100"),
  direction: z.enum(TAX_DIRECTIONS),
  tax_account_id: z.uuid().optional().nullable(),
  is_active: z.boolean().default(true),
  // Two letters, as the states table stores them. Empty means the code is not
  // tied to one jurisdiction (an exemption, or a rate not yet classified).
  state_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Pick a state")
    .optional()
    .or(z.literal(""))
    .nullable(),
});
export type TaxCodeCreateInput = z.infer<typeof taxCodeCreateSchema>;

export const taxCodeUpdateSchema = taxCodeCreateSchema;
export type TaxCodeUpdateInput = z.infer<typeof taxCodeUpdateSchema>;

export const taxPaymentCreateSchema = z.object({
  tax_account_id: z.uuid("Select the Sales Tax Payable account"),
  bank_account_id: z.uuid("Select a bank account"),
  payment_date: z.string().optional(),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  amount_minor: z.number().int().positive("Amount must be greater than 0"),
  period_start: z.string().optional().nullable(),
  period_end: z.string().optional().nullable(),
  memo: z.string().trim().max(500).optional().nullable(),
});
export type TaxPaymentCreateInput = z.infer<typeof taxPaymentCreateSchema>;

// --- Manual journal / opening balances / reversal ---
export const manualJournalLineSchema = z
  .object({
    account_id: z.uuid("Select an account"),
    debit_minor: z.number().int("Amounts must be whole minor units").min(0),
    credit_minor: z.number().int("Amounts must be whole minor units").min(0),
  })
  .refine((l) => (l.debit_minor > 0) !== (l.credit_minor > 0), {
    message: "Each line needs exactly one of debit or credit",
    path: ["debit_minor"],
  });

export const manualJournalSchema = z
  .object({
    entry_date: z.string().optional(),
    description: z.string().trim().max(500).optional().nullable(),
    source_ref: z.string().trim().max(120).optional().or(z.literal("")).nullable(),
    currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
    lines: z.array(manualJournalLineSchema).min(2, "Add at least two lines"),
  })
  .refine(
    (v) =>
      v.lines.reduce((s, l) => s + l.debit_minor, 0) ===
      v.lines.reduce((s, l) => s + l.credit_minor, 0),
    { message: "Debits and credits must be equal", path: ["lines"] },
  );
export type ManualJournalInput = z.infer<typeof manualJournalSchema>;

export const openingBalanceLineSchema = z.object({
  account_id: z.uuid("Select an account"),
  debit_minor: z.number().int().min(0).default(0),
  credit_minor: z.number().int().min(0).default(0),
});

export const openingBalanceSchema = z.object({
  as_of: z.string().optional(),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  lines: z.array(openingBalanceLineSchema).min(1, "Enter at least one opening balance"),
});
export type OpeningBalanceInput = z.infer<typeof openingBalanceSchema>;

export const reverseEntrySchema = z.object({
  entry_id: z.uuid(),
  reason: z.string().trim().min(1, "A reversal reason is required").max(300),
  reversal_date: z
    .string({ error: "Choose the date the reversal posts on" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date the reversal posts on"),
});
export type ReverseEntryInput = z.infer<typeof reverseEntrySchema>;

// --- AR/AP credits, refunds, write-offs ---
export const creditMemoLineSchema = z.object({
  description: z.string().trim().max(300).default(""),
  quantity: z.number().positive("Quantity must be greater than 0"),
  unit_price_minor: z.number().int("Unit price must be a whole minor-unit amount").min(0),
  income_account_id: z.uuid("Select an income account"),
  tax_code_id: z.uuid().optional().nullable(),
});

export const creditMemoCreateSchema = z.object({
  customer_id: z.uuid("Select a customer"),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  memo_date: z.string().optional(),
  reason: z.string().trim().max(300).optional().or(z.literal("")).nullable(),
  memo: z.string().trim().max(500).optional().nullable(),
  lines: z.array(creditMemoLineSchema).min(1, "Add at least one line"),
});
export type CreditMemoCreateInput = z.infer<typeof creditMemoCreateSchema>;

export const vendorCreditLineSchema = z.object({
  description: z.string().trim().max(300).default(""),
  expense_account_id: z.uuid("Select an expense account"),
  amount_minor: z.number().int("Amount must be a whole minor-unit amount").positive("Amount must be greater than 0"),
});

export const vendorCreditCreateSchema = z.object({
  vendor_id: z.uuid("Select a vendor"),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  credit_date: z.string().optional(),
  vendor_ref: z.string().trim().max(80).optional().or(z.literal("")).nullable(),
  reason: z.string().trim().max(300).optional().or(z.literal("")).nullable(),
  memo: z.string().trim().max(500).optional().nullable(),
  lines: z.array(vendorCreditLineSchema).min(1, "Add at least one line"),
});
export type VendorCreditCreateInput = z.infer<typeof vendorCreditCreateSchema>;

export const creditAllocationSchema = z.object({
  target_id: z.uuid(),
  amount_minor: z.number().int().positive(),
});
export type CreditAllocationInput = z.infer<typeof creditAllocationSchema>;

export const customerRefundSchema = z
  .object({
    customer_id: z.uuid("Select a customer"),
    refund_date: z.string().optional(),
    currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
    amount_minor: z.number().int().positive("Amount must be greater than 0"),
    source_type: z.enum(["payment", "credit_memo"]),
    payment_id: z.uuid().optional().nullable(),
    credit_memo_id: z.uuid().optional().nullable(),
    bank_account_id: z.uuid("Select a bank account"),
    memo: z.string().trim().max(500).optional().nullable(),
  })
  .refine((v) => (v.source_type === "payment" ? !!v.payment_id && !v.credit_memo_id : !!v.credit_memo_id && !v.payment_id), {
    message: "Provide exactly the source matching the selected type",
    path: ["source_type"],
  });
export type CustomerRefundInput = z.infer<typeof customerRefundSchema>;

export const writeOffSchema = z
  .object({
    side: z.enum(["ar", "ap"]),
    invoice_id: z.uuid().optional().nullable(),
    bill_id: z.uuid().optional().nullable(),
    offset_account_id: z.uuid("Select an offset account"),
    amount_minor: z.number().int().positive("Amount must be greater than 0"),
    write_off_date: z.string().optional(),
    reason: z.string().trim().min(1, "A reason is required").max(300),
  })
  .refine((v) => (v.side === "ar" ? !!v.invoice_id && !v.bill_id : !!v.bill_id && !v.invoice_id), {
    message: "Provide the target matching the selected side",
    path: ["side"],
  });
export type WriteOffInput = z.infer<typeof writeOffSchema>;

// --- Bank reconciliation ---
export const reconciliationCreateSchema = z.object({
  bank_account_id: z.uuid("Select a bank account"),
  statement_ending_date: z.string().min(1, "Statement ending date is required"),
  statement_ending_balance_minor: z.number().int("Ending balance must be a whole minor-unit amount"),
});
export type ReconciliationCreateInput = z.infer<typeof reconciliationCreateSchema>;

export const reconciliationAdjustmentSchema = z.object({
  offset_account_id: z.uuid("Select an offset account"),
  reason: z.string().trim().min(1, "A reason is required").max(300),
});
export type ReconciliationAdjustmentInput = z.infer<typeof reconciliationAdjustmentSchema>;

export const reconciliationReopenSchema = z.object({
  reason: z.string().trim().min(1, "A reopen reason is required").max(300),
});
export type ReconciliationReopenInput = z.infer<typeof reconciliationReopenSchema>;

/** Removing a flagged group of entries (statement alerts): the account and the payee, never a list of entries. */
export const balanceGroupRemoveSchema = z.object({
  bankAccountId: z.uuid("Choose a bank account"),
  payee: z.string().trim().min(1, "The payee is required").max(300),
  reason: z.string().trim().min(1, "A reason is required").max(300),
});
export type BalanceGroupRemoveInput = z.infer<typeof balanceGroupRemoveSchema>;

/** An ISO day that exists: 2026-02-31 is refused here, not by the database. */
const statementDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "A statement date is required")
  .refine((day) => {
    const date = new Date(`${day}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
  }, "A statement date must be a real day");

/**
 * A statement line as an import sends it. `skip` (2.04) marks a line already in
 * Bank Transactions from another source: it counts in the proof and is not
 * imported.
 */
export const statementImportLineSchema = z.object({
  txn_date: statementDay,
  description: z.string(),
  reference: z.string().nullable(),
  amount_minor: z.number().int(),
  running_balance_minor: z.number().int().nullable(),
  raw_line: z.string(),
  external_id: z.string().nullable().optional(),
  skip: z.boolean().optional(),
});

/** The lines of Banking › Import statement: every line read but those marked Not a transaction. */
export const statementImportLinesSchema = z
  .array(statementImportLineSchema)
  .min(1, "No rows to import")
  .max(20_000, "A statement can hold at most 20,000 lines");

/**
 * A statement file as a reconciliation takes it: its name, its lines, and its
 * proof (2.04) — the opening and closing it was proved between, which the
 * reconciliation keeps, and where they came from.
 */
export const reconciliationStatementSchema = z.object({
  file_name: z.string().trim().min(1, "The statement file has no name").max(255),
  lines: z
    .array(statementImportLineSchema)
    .min(1, "The statement has no lines")
    .max(5000, "A statement can hold at most 5,000 lines"),
  proof: statementProofPayloadSchema,
  /** The statement file, kept in Reports › Saved (1.83); null when it could not be kept. */
  statement_file_id: z.uuid().nullable().default(null),
});
export type ReconciliationStatementInput = z.infer<typeof reconciliationStatementSchema>;

/** A run of statements as its preview reads them: each statement's dates and balances, and its lines' dates, amounts and references. */
export const runPreviewSchema = z.object({
  bank_account_id: z.uuid("Select a bank account"),
  statements: z
    .array(
      z.object({
        key: z.string().min(1).max(400),
        from: statementDay.nullable(),
        to: statementDay,
        opening_minor: z.number().int().nullable(),
        closing_minor: z.number().int(),
        lines: z
          .array(z.object({ txn_date: statementDay, amount_minor: z.number().int(), reference: z.string().nullable() }))
          .max(5000, "A statement can hold at most 5,000 lines"),
        /** A credit card's statement (2.46): its balances, as printed, and no lines. */
        balances_only: z.boolean().optional().default(false),
      }),
    )
    .min(1, "Choose at least one statement")
    .max(60, "A run can hold at most 60 statements")
    .refine(
      (all) => all.reduce((n, s) => n + s.lines.length, 0) <= MAX_RUN_LINES,
      `A run can hold at most ${MAX_RUN_LINES.toLocaleString("en-US")} statement lines`,
    ),
});
export type RunPreviewInput = z.infer<typeof runPreviewSchema>;

/**
 * One step of a run, signed on the server: bringing the account's earlier lines
 * forward, or one month started from its statement — completed when `sign` is
 * set and it reaches zero, left in progress otherwise. A month's closing is its
 * proof's: a month whose statement prints none is refused with the proof.
 */
export const runMonthSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("bring_forward"),
    bank_account_id: z.uuid("Select a bank account"),
    period_from: statementDay,
    statement_date: statementDay,
    opening_minor: z.number().int(),
    statement_file_id: z.uuid().nullable().default(null),
  }),
  reconciliationStatementSchema.extend({
    kind: z.literal("month"),
    bank_account_id: z.uuid("Select a bank account"),
    statement_date: statementDay,
    sign: z.boolean(),
  }),
  /**
   * A credit card's month (2.46), proved on its balances: the previous and new
   * balance as the statement prints them (owed positive), and no lines — the
   * books' own lines to the statement date are what it covers.
   */
  z.object({
    kind: z.literal("card_month"),
    bank_account_id: z.uuid("Select a bank account"),
    file_name: z.string().trim().min(1, "The statement file has no name").max(255),
    statement_date: statementDay,
    period_from: statementDay.nullable(),
    previous_minor: z.number().int(),
    new_minor: z.number().int(),
    statement_file_id: z.uuid().nullable().default(null),
    sign: z.boolean(),
  }),
]);
export type RunMonthInput = z.infer<typeof runMonthSchema>;

/** Discarding a reconciliation in progress (2.03): the reason is kept in the audit log. */
export const reconciliationDiscardSchema = z.object({
  reason: z.string().trim().min(1, "A reason is required to discard a reconciliation").max(300),
});
export type ReconciliationDiscardInput = z.infer<typeof reconciliationDiscardSchema>;

/** Bringing an account's history forward from Reconcile history (2.03): the statement's balance on a day. */
export const historyBringForwardSchema = z.object({
  bank_account_id: z.uuid("Select a bank account"),
  through: statementDay,
  balance_minor: z.number().int("The statement balance must be a whole minor-unit amount"),
});
export type HistoryBringForwardInput = z.infer<typeof historyBringForwardSchema>;

/** What the books hold on an account through a day: Reconcile history's live preview (2.03). */
export const historyPreviewSchema = z.object({
  bank_account_id: z.uuid("Select a bank account"),
  through: statementDay,
});
export type HistoryPreviewInput = z.infer<typeof historyPreviewSchema>;

/** Setting a statement line aside as not a transaction, or bringing it back (2.03). */
export const statementLineAsideSchema = z.object({
  line_no: z.number().int("Choose a statement line").nonnegative("Choose a statement line"),
  aside: z.boolean(),
});
export type StatementLineAsideInput = z.infer<typeof statementLineAsideSchema>;

// --- Company settings + accounting periods ---
export const companySettingsSchema = z.object({
  legal_name: z.string().trim().min(1, "Legal name is required").max(200),
  dba_name: z.string().trim().max(200).optional().or(z.literal("")).nullable(),
  ein_ref: z.string().trim().max(40).optional().or(z.literal("")).nullable(),
  address_line1: z.string().trim().max(200).optional().or(z.literal("")).nullable(),
  address_line2: z.string().trim().max(200).optional().or(z.literal("")).nullable(),
  city: z.string().trim().max(120).optional().or(z.literal("")).nullable(),
  region: z.string().trim().max(120).optional().or(z.literal("")).nullable(),
  postal_code: z.string().trim().max(20).optional().or(z.literal("")).nullable(),
  country: z.string().trim().max(80).optional().or(z.literal("")).nullable(),
  fiscal_year_start_month: z.number().int().min(1, "Month 1-12").max(12, "Month 1-12"),
  base_currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  time_zone: z.string().trim().min(1).max(60).default("America/New_York"),
  accounting_basis: z.enum(["accrual", "cash"]),
  default_payment_terms_days: z.number().int().min(0, "Terms must be >= 0"),
  /**
   * The inventory cost basis, disclosed under ASC 330-10-50-1. Only a method
   * the costing engine implements is accepted; the database refuses the rest
   * rather than recording a policy the ledger would contradict.
   */
  inventory_valuation_method: z
    .enum(["average_cost", "fifo", "specific_identification"])
    .optional(),
  inventory_policy_memo: z.string().trim().max(4000).optional().or(z.literal("")).nullable(),
  /** How to pay, printed at the foot of every invoice (2.86). Left out keeps the note saved; empty clears it. */
  pay_note: z.string().trim().max(600, "Keep how to pay to 600 characters").optional().or(z.literal("")).nullable(),
  /** Printed under the address on invoices, estimates and sales receipts (2.99). Left out keeps what is saved; empty clears it. */
  email: z.email("Enter a valid email").max(254).optional().or(z.literal("")).nullable(),
  phone: z.string().trim().max(40, "Keep the phone to 40 characters").optional().or(z.literal("")).nullable(),
});
export type CompanySettingsInput = z.infer<typeof companySettingsSchema>;

/** The four posting defaults (3.01); a field left empty is no default. */
const optionalAccountId = z.uuid("Choose an account from the list").nullable().optional();
export const postingDefaultsSchema = z.object({
  depositAccountId: optionalAccountId,
  payFromAccountId: optionalAccountId,
  incomeAccountId: optionalAccountId,
  expenseAccountId: optionalAccountId,
});
export type PostingDefaultsInput = z.infer<typeof postingDefaultsSchema>;

export const closePeriodSchema = z.object({
  reason: z.string().trim().min(1, "A reason is required").max(300),
  /** Required only when a control account does not tie out at the period end. */
  variance_note: z.string().trim().min(10, "Explain the difference in at least ten characters").optional(),
  /** Required only when steps of the close checklist are outstanding (3.0.47): why the month may close anyway. */
  override_note: z.string().trim().min(10, "Say why the month may close with steps outstanding, in at least ten characters").max(500).optional(),
});
export const reopenPeriodSchema = z.object({ reason: z.string().trim().min(1, "A reason is required").max(300) });

// --- Cash flow ---
export const cashFlowRangeSchema = z.object({
  from: z.string().min(1, "From date is required"),
  to: z.string().min(1, "To date is required"),
});
export type CashFlowRangeInput = z.infer<typeof cashFlowRangeSchema>;
export const cashFlowDetailSchema = cashFlowRangeSchema.extend({
  lineCode: z
    .string()
    .min(1, "Cash-flow line is required")
    .max(80)
    .regex(/^[a-z][a-z_]*$/, "Invalid cash-flow line"),
});
export type CashFlowDetailInput = z.infer<typeof cashFlowDetailSchema>;

// --- Budgets and management reporting ---
export const budgetLineInputSchema = z.object({
  account_id: z.uuid("Select a valid account"),
  amount_minor: z.number().int("Budget amount must use whole minor units").safe(),
});

export const budgetMonthSaveSchema = z.object({
  fiscal_year: z.number().int().min(2000).max(2100),
  period_start: z.string().regex(/^\d{4}-\d{2}-01$/, "Budget period must start on the first day of a month"),
  lines: z.array(budgetLineInputSchema).max(500),
});
export type BudgetMonthSaveInput = z.infer<typeof budgetMonthSaveSchema>;

// --- Purchasing: purchase orders, receiving, three-way matching ---
export const purchaseOrderLineInputSchema = z.object({
  item_id: z.uuid().optional().nullable(),
  description: z.string().trim().max(300).default(""),
  quantity: z.number().positive("Quantity must be greater than 0"),
  unit_cost_minor: z
    .number()
    .int("Unit cost must be a whole minor-unit amount")
    .min(0, "Unit cost cannot be negative"),
  expense_account_id: z.uuid("Select an expense account"),
});
export type PurchaseOrderLineInput = z.infer<typeof purchaseOrderLineInputSchema>;

export const purchaseOrderSaveSchema = z.object({
  vendor_id: z.uuid("Select a vendor"),
  order_date: z.string().min(1, "Order date is required"),
  expected_date: z.string().optional().nullable(),
  currency_code: usdCurrencySchema.default(USD_CURRENCY_CODE),
  ship_to: z.string().trim().max(300).optional().or(z.literal("")).nullable(),
  memo: z.string().trim().max(500).optional().or(z.literal("")).nullable(),
  lines: z.array(purchaseOrderLineInputSchema).min(1, "Add at least one line item"),
});
export type PurchaseOrderSaveInput = z.infer<typeof purchaseOrderSaveSchema>;

export const goodsReceiptLineSchema = z.object({
  purchase_order_line_id: z.uuid(),
  quantity: z.number().positive("Received quantity must be greater than 0"),
});

export const goodsReceiptSchema = z.object({
  receipt_date: z.string().min(1, "Receipt date is required"),
  memo: z.string().trim().max(500).optional().or(z.literal("")).nullable(),
  lines: z.array(goodsReceiptLineSchema).min(1, "Receive at least one line"),
});
export type GoodsReceiptInput = z.infer<typeof goodsReceiptSchema>;

export const billFromPoLineSchema = z.object({
  purchase_order_line_id: z.uuid(),
  quantity: z.number().positive("Billed quantity must be greater than 0"),
  unit_cost_minor: z
    .number()
    .int("Unit cost must be a whole minor-unit amount")
    .min(0, "Unit cost cannot be negative"),
});

export const billFromPoSchema = z.object({
  bill_date: z.string().min(1, "Bill date is required"),
  due_date: z.string().optional().nullable(),
  vendor_ref: z.string().trim().max(80).optional().or(z.literal("")).nullable(),
  memo: z.string().trim().max(500).optional().or(z.literal("")).nullable(),
  lines: z.array(billFromPoLineSchema).min(1, "Bill at least one line"),
  /** Required by the server only when a line falls outside the matching tolerance. */
  variance_reason: z.string().trim().max(300).optional().or(z.literal("")).nullable(),
});
export type BillFromPoInput = z.infer<typeof billFromPoSchema>;

export const purchasingConfigSchema = z.object({
  price_tolerance_bps: z.number().int().min(0, "Tolerance must be 0-10000").max(10000, "Tolerance must be 0-10000"),
  qty_tolerance_bps: z.number().int().min(0, "Tolerance must be 0-10000").max(10000, "Tolerance must be 0-10000"),
});
export type PurchasingConfigInput = z.infer<typeof purchasingConfigSchema>;

export const purchaseOrderReasonSchema = z.object({
  reason: z.string().trim().min(1, "A reason is required").max(300),
});
export type PurchaseOrderReasonInput = z.infer<typeof purchaseOrderReasonSchema>;

// --- Inventory adjustments ---
export const inventoryAdjustmentSchema = z
  .object({
    item_id: z.uuid("Select an inventory item"),
    adjust_date: z.string().min(1, "Adjustment date is required"),
    qty_delta: z.number("Enter a quantity change"),
    unit_cost_minor: z.number().int().min(0).default(0),
    value_delta_minor: z.number().int().default(0),
    offset_account_id: z.uuid("Select an offset account"),
    reason: z.string().trim().min(1, "A reason is required").max(300),
  })
  .refine((v) => v.qty_delta !== 0 || v.value_delta_minor !== 0, {
    message: "An adjustment must change quantity or value",
    path: ["qty_delta"],
  })
  .refine((v) => v.qty_delta <= 0 || v.unit_cost_minor > 0, {
    message: "A unit cost is required when adding quantity",
    path: ["unit_cost_minor"],
  });
export type InventoryAdjustmentInput = z.infer<typeof inventoryAdjustmentSchema>;

export const inventoryValuationSchema = z.object({
  as_of: z.string().min(1, "As-of date is required"),
});

// --- Access control: users, permissions, approvals, audit ---
export const APP_ROLES = ["admin", "accountant", "sales", "viewer"] as const;
export const USER_STATUSES = ["invited", "active", "suspended", "offboarded"] as const;

export const userCreateSchema = z
  .object({
    email: z.email("Enter a valid email"),
    full_name: z.string().trim().max(160).optional().or(z.literal("")).nullable(),
    role: z.enum(APP_ROLES),
    password: z.string(),
  })
  // The Microsoft complexity standard, which needs the whole object: one of
  // its rules is that the password must not contain the account name or the
  // person's own name — a per-field regex cannot know either.
  .superRefine((value, ctx) => {
    for (const problem of passwordPolicyProblems(value.password, value.email, value.full_name)) {
      ctx.addIssue({ code: "custom", path: ["password"], message: problem });
    }
  });
export type UserCreateInput = z.infer<typeof userCreateSchema>;

/** A person who already signs in to OneBook, given a place in this company (2.57). */
export const userAddExistingSchema = z.object({
  email: z.email("Enter the email address the person signs in with"),
  role: z.enum(APP_ROLES),
});
export type UserAddExistingInput = z.infer<typeof userAddExistingSchema>;

export const userRoleSchema = z.object({
  role: z.enum(APP_ROLES),
  reason: z.string().trim().min(1, "A reason is required").max(300),
});
export type UserRoleInput = z.infer<typeof userRoleSchema>;

export const userStatusSchema = z.object({
  status: z.enum(USER_STATUSES),
  reason: z.string().trim().min(1, "A reason is required").max(300),
});
export type UserStatusInput = z.infer<typeof userStatusSchema>;

/** Settings › Users › Reset two-step sign-in (2.65). */
export const userTwoStepResetSchema = z.object({
  reason: z.string().trim().min(1, "A reason is required").max(300),
});

export const rolePermissionSchema = z.object({
  role: z.enum(APP_ROLES),
  permission_key: z.string().trim().min(1),
  allowed: z.boolean(),
});
export type RolePermissionInput = z.infer<typeof rolePermissionSchema>;

/** The permission matrix's changes, saved together (3.0.34). Four roles by every permission is the most there can be. */
export const rolePermissionsSchema = z
  .array(rolePermissionSchema)
  .min(1, "There is nothing to save")
  .max(400, "Too many changes at once");

export const approvalPolicySchema = z.object({
  action_key: z.string().trim().min(1),
  enabled: z.boolean(),
  threshold_minor: z.number().int().min(0, "Threshold cannot be negative"),
  require_segregation: z.boolean(),
});
export type ApprovalPolicyInput = z.infer<typeof approvalPolicySchema>;

export const approvalSubmitSchema = z.object({
  action_key: z.string().trim().min(1),
  title: z.string().trim().max(200).optional().or(z.literal("")).nullable(),
  amount_minor: z.number().int().default(0),
  payload: z.record(z.string(), z.unknown()),
  reason: z.string().trim().min(1, "A reason is required").max(300),
});
export type ApprovalSubmitInput = z.infer<typeof approvalSubmitSchema>;

export const approvalDecisionSchema = z.object({
  note: z.string().trim().min(1, "A note is required").max(300),
});
export type ApprovalDecisionInput = z.infer<typeof approvalDecisionSchema>;

export const auditFilterSchema = z.object({
  table_name: z.string().trim().max(80).optional().or(z.literal("")).nullable(),
  record_id: z.uuid().optional().or(z.literal("")).nullable(),
  actor_id: z.uuid().optional().or(z.literal("")).nullable(),
  action: z.string().trim().max(20).optional().or(z.literal("")).nullable(),
  from: z.string().optional().or(z.literal("")).nullable(),
  to: z.string().optional().or(z.literal("")).nullable(),
  limit: z.number().int().min(1).max(1000).default(200),
});
export type AuditFilterInput = z.infer<typeof auditFilterSchema>;

// --- Vendor tax profile + 1099 review ---
export const W9_STATUSES = ["not_requested", "requested", "on_file", "expired"] as const;
export const TIN_TYPES = ["ssn", "ein", "itin"] as const;
export const TAX_CLASSIFICATIONS = [
  "individual", "sole_proprietor", "partnership", "c_corporation", "s_corporation",
  "llc", "trust_estate", "exempt_payee", "other",
] as const;

export const vendorTaxProfileSchema = z
  .object({
    w9_status: z.enum(W9_STATUSES),
    w9_received_date: z.string().optional().or(z.literal("")).nullable(),
    w9_expires_date: z.string().optional().or(z.literal("")).nullable(),
    classification: z.enum(TAX_CLASSIFICATIONS).optional().nullable(),
    reporting_name: z.string().trim().max(160).optional().or(z.literal("")).nullable(),
    /** A reference to the identifier, never rendered in full outside the form. */
    tin_ref: z.string().trim().max(40).optional().or(z.literal("")).nullable(),
    tin_type: z.enum(TIN_TYPES).optional().nullable(),
    address_line1: z.string().trim().max(200).optional().or(z.literal("")).nullable(),
    address_line2: z.string().trim().max(200).optional().or(z.literal("")).nullable(),
    city: z.string().trim().max(120).optional().or(z.literal("")).nullable(),
    region: z.string().trim().max(120).optional().or(z.literal("")).nullable(),
    postal_code: z.string().trim().max(20).optional().or(z.literal("")).nullable(),
    country: z.string().trim().max(80).default("US"),
    is_1099_eligible: z.boolean().default(false),
    box_code: z.string().trim().max(20).optional().or(z.literal("")).nullable(),
    eligibility_override: z.boolean().default(false),
    override_reason: z.string().trim().max(300).optional().or(z.literal("")).nullable(),
    reason: z.string().trim().min(1, "A change reason is required").max(300),
  })
  .refine((v) => !v.is_1099_eligible || !!v.box_code, {
    message: "Select the reporting box for an eligible vendor",
    path: ["box_code"],
  })
  .refine((v) => !v.eligibility_override || !!v.override_reason, {
    message: "An override needs its own documented reason",
    path: ["override_reason"],
  });
export type VendorTaxProfileInput = z.infer<typeof vendorTaxProfileSchema>;

export const taxYearSchema = z.object({
  year: z.number().int().min(2000, "Enter a four-digit tax year").max(2100, "Enter a four-digit tax year"),
});
export type TaxYearInput = z.infer<typeof taxYearSchema>;

// --- Feedback (bug reports and suggestions) ---
export const feedbackPageContextSchema = z.object({
  url: z.string().trim().min(1).max(2000),
  route: z.string().trim().min(1).max(300),
  title: z.string().trim().max(300).default(""),
  viewport: z.object({
    width: z.number().int().positive().max(20000),
    height: z.number().int().positive().max(20000),
  }),
});

export const feedbackReportSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS),
  description: z.string().trim().max(4000).optional().or(z.literal("")).nullable(),
  page: feedbackPageContextSchema,
  /**
   * A suggestion is an argument, not a fault report: what is hard now, what
   * would be better, and how much it costs to leave alone. Kept as separate
   * fields because the third is the one that decides whether it gets built,
   * and in a single box it is the one that goes missing.
   */
  current_difficulty: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
  desired_outcome: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
  impact: z.enum(FEEDBACK_IMPACTS).optional().nullable(),
  frequency: z.enum(FEEDBACK_FREQUENCIES).optional().nullable(),
  /** What the screen is for, from the guide, at the moment of reporting. */
  page_purpose: z.string().trim().max(500).optional().or(z.literal("")).nullable(),
  /** Base64 PNG without the data-URL prefix; ~5 MB cap matches the bucket. */
  screenshot_base64: z
    .string()
    .max(7_000_000, "The screenshot is too large to send")
    .optional()
    .or(z.literal(""))
    .nullable(),
});
export type FeedbackReportInput = z.infer<typeof feedbackReportSchema>;

/**
 * Files the browser has already put in the bucket. The server re-checks type
 * and size against the same rules the dialog used, so a hand-made call cannot
 * register something the picker would have refused.
 */
export const feedbackAttachmentsSchema = z.object({
  report_id: z.uuid("Select a report"),
  files: z
    .array(
      z.object({
        storage_path: z.string().trim().min(1).max(300),
        file_name: z.string().trim().min(1).max(200),
        mime_type: z
          .string()
          .refine(isAllowedAttachmentType, "That file type cannot be attached"),
        size_bytes: z
          .number()
          .int()
          .positive("An empty file cannot be attached")
          .max(FEEDBACK_ATTACHMENT_MAX_BYTES, "That file is larger than the 10 MB limit"),
      }),
    )
    .min(1)
    .max(FEEDBACK_ATTACHMENT_MAX_FILES, "A report takes at most 5 attachments"),
});
export type FeedbackAttachmentsInput = z.infer<typeof feedbackAttachmentsSchema>;

export const feedbackStatusChangeSchema = z.object({
  report_id: z.uuid("Select a report"),
  status: z.enum(FEEDBACK_STATUSES),
  note: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
});
export type FeedbackStatusChangeInput = z.infer<typeof feedbackStatusChangeSchema>;

// --- Companies (the register, not a company's own settings) ---
export const companyCreateSchema = z.object({
  legal_name: z.string().trim().min(1, "A legal name is required").max(160),
  slug: z
    .string()
    .trim()
    .regex(
      /^[a-z][a-z0-9_]{1,40}$/,
      "A company key is lower case letters, digits and underscores, starting with a letter",
    ),
  is_sample: z.boolean().default(false),
  display_order: z.number().int().min(0).max(1000).default(100),
  chart_template: z.enum(CHART_TEMPLATE_KEYS).default("standard"),
});
export type CompanyCreateInput = z.infer<typeof companyCreateSchema>;

/** A bank rule as the preview reads it: everything but the account. */
export const rulePreviewInputSchema = z.object({
  matchKind: z.enum(["words", "regex"]),
  matchText: z.string().trim().min(1, "Say what the rule looks for").max(200, "A rule looks for at most 200 characters"),
  direction: z.enum(["in", "out", "any"]),
  minMinor: z.number().int().min(0).nullable(),
  maxMinor: z.number().int().min(0).nullable(),
});

export const bankRuleInputSchema = rulePreviewInputSchema.extend({
  accountId: z.uuid("Choose the account the rule codes to"),
  isActive: z.boolean(),
});

/** What Review import posts: fifty lines at most, each one kind of post. */
export const reviewPostItemsSchema = z
  .array(
    z.discriminatedUnion("kind", [
      z.object({ transactionId: z.uuid(), kind: z.literal("match"), reconciliationId: z.uuid() }),
      z.object({ transactionId: z.uuid(), kind: z.literal("document"), documentId: z.uuid() }),
      z.object({ transactionId: z.uuid(), kind: z.literal("account"), accountId: z.uuid(), instead: z.uuid().optional() }),
      z.object({
        transactionId: z.uuid(),
        kind: z.literal("pair"),
        pairKind: z.enum(["transfer", "funding"]),
        counterpartId: z.uuid(),
      }),
      z.object({
        transactionId: z.uuid(),
        kind: z.literal("loan"),
        repaymentId: z.uuid(),
        interestMinor: z.number().int().min(0),
      }),
    ]),
  )
  .min(1, "Nothing to post")
  .max(50, "Post at most 50 lines at a time");

/** The banking preference: where funding pairs post, and how far apart a pair may be. */
export const bankingPreferenceSchema = z.object({
  fundingAccountId: z.uuid().nullable(),
  pairWindowDays: z.union([z.literal(0), z.literal(1), z.literal(3), z.literal(7), z.literal(14), z.literal(30)]),
});

/** A card or loan as the preview reads it: the account, and how the bank names its payments. */
export const repaymentPreviewSchema = z.object({
  accountId: z.uuid("Choose the account"),
  matchWords: z.string().max(200, "Words are at most 200 characters"),
  matchDigits: z.string().regex(/^\d{4}$/, "The last four are exactly four digits").nullable(),
});

/** A card or a loan, as the Cards and loans form saves it. */
export const repaymentInputSchema = z.discriminatedUnion("kind", [
  repaymentPreviewSchema.extend({ kind: z.literal("card"), isActive: z.boolean() }),
  repaymentPreviewSchema.extend({
    kind: z.literal("loan"),
    isActive: z.boolean(),
    interestAccountId: z.uuid("Choose the account interest posts to"),
    interestMethod: z.enum(["rate", "fixed", "entered"]),
    annualRate: z.number().min(0, "The rate a year is between 0 and 100%").max(100, "The rate a year is between 0 and 100%").nullable(),
    fixedInterestMinor: z.number().int().min(0).nullable(),
  }),
]);

/** One loan payment from Bank Transactions: the line, the loan, and the interest accepted. */
export const loanPaymentSchema = z.object({
  transactionId: z.uuid(),
  repaymentId: z.uuid(),
  interestMinor: z.number().int("Interest is a whole number of cents").min(0, "Interest cannot be below zero"),
});

/** The words a related company's preview tries against the lines waiting now. */
export const relatedCompanyPreviewSchema = z.object({
  matchWords: z.string().max(200, "Words are at most 200 characters"),
});

/** A related company, as the Related companies form saves it. */
export const relatedCompanyInputSchema = relatedCompanyPreviewSchema.extend({
  name: z.string().trim().min(1, "Give the company's name").max(120, "The name is at most 120 characters"),
  accountId: z.uuid("Choose the account it owes or is owed on"),
  isActive: z.boolean(),
});
