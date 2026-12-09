import { z } from "zod";

export const CategorySchema = z.enum(["物品", "工事", "役務"]);
export type Category = z.infer<typeof CategorySchema>;

export const ProcedureTypeSchema = z.enum([
  "一般競争入札",
  "簡易公募型競争入札",
  "簡易公募型指名競争入札",
]);
export type ProcedureType = z.infer<typeof ProcedureTypeSchema>;

export const CertificationSchema = z.enum(["A", "B", "C", "D"]);
export type Certification = z.infer<typeof CertificationSchema>;

const CATEGORY_ALIASES: Readonly<Record<string, Category>> = {
  物品: "物品",
  物品の製造: "物品",
  物品の販売: "物品",
  "物品の製造・販売": "物品",
  goods: "物品",
  supplies: "物品",
  工事: "工事",
  建設工事: "工事",
  works: "工事",
  construction: "工事",
  "public works": "工事",
  役務: "役務",
  役務の提供: "役務",
  役務の提供等: "役務",
  service: "役務",
  services: "役務",
};

function preprocessOptionalCategory(value: unknown): unknown {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return undefined;
    return CATEGORY_ALIASES[trimmed] ?? CATEGORY_ALIASES[trimmed.toLowerCase()] ?? trimmed;
  }
  return value;
}

function preprocessOptionalEnumString(value: unknown): unknown {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
  }
  return value;
}

function preprocessOptionalCertificationArray(value: unknown): unknown {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return undefined;
    return trimmed
      .split(/[,、\s]+/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0)
      .map((part) => (/^[abcd]$/i.test(part) ? part.toUpperCase() : part));
  }
  if (Array.isArray(value)) {
    const normalized: unknown[] = [];
    for (const item of value) {
      if (item === undefined || item === null) continue;
      if (typeof item === "string") {
        const trimmed = item.trim();
        if (trimmed === "") continue;
        normalized.push(/^[abcd]$/i.test(trimmed) ? trimmed.toUpperCase() : trimmed);
      } else {
        normalized.push(item);
      }
    }
    return normalized;
  }
  return value;
}

export function nullToUndefined<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess((val) => (val === null ? undefined : val), schema.optional()).optional();
}

export const OptionalStringSchema = nullToUndefined(z.string());

export const OptionalCategorySchema = z
  .preprocess(preprocessOptionalCategory, CategorySchema.optional())
  .optional();

export const OptionalProcedureTypeSchema = z
  .preprocess(preprocessOptionalEnumString, ProcedureTypeSchema.optional())
  .optional();

export const OptionalCertificationArraySchema = z
  .preprocess(preprocessOptionalCertificationArray, z.array(CertificationSchema).optional())
  .optional();

export const categoryCodes: Record<Category, 1 | 2 | 3> = {
  物品: 1,
  工事: 2,
  役務: 3,
};

export const procedureTypeCodes: Record<ProcedureType, 1 | 2 | 3> = {
  一般競争入札: 1,
  簡易公募型競争入札: 2,
  簡易公募型指名競争入札: 3,
};
