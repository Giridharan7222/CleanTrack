import { z } from "zod";
import { EQUIPMENT_STATUSES } from "../types/domain";
import { paginationQuery, requiredText, uuidParam } from "./common.schema";

const equipmentStatus = z.enum(EQUIPMENT_STATUSES, {
  message: `Status must be one of: ${EQUIPMENT_STATUSES.join(", ")}`,
});

export const createEquipmentSchema = z.object({
  body: z.object({
    name: requiredText("Name", 120),
    // Codes are plant-floor identifiers and always written uppercase, so we
    // normalise here rather than relying on everyone typing them consistently —
    // otherwise "mix-001" and "MIX-001" would both be accepted as distinct.
    code: requiredText("Code", 40).transform((value) => value.toUpperCase()),
    status: equipmentStatus.default("ACTIVE"),
  }),
});

export const updateEquipmentSchema = z.object({
  params: z.object({ id: uuidParam }),
  body: z
    .object({
      name: requiredText("Name", 120).optional(),
      code: requiredText("Code", 40)
        .transform((value) => value.toUpperCase())
        .optional(),
      status: equipmentStatus.optional(),
    })
    .refine((body) => Object.keys(body).length > 0, {
      message: "Provide at least one field to update",
    }),
});

export const equipmentIdSchema = z.object({
  params: z.object({ id: uuidParam }),
});

export const listEquipmentSchema = z.object({
  query: paginationQuery.extend({
    status: equipmentStatus.optional(),
    search: z.string().trim().max(120).optional(),
  }),
});

export type CreateEquipmentBody = z.infer<typeof createEquipmentSchema>["body"];
export type UpdateEquipmentBody = z.infer<typeof updateEquipmentSchema>["body"];
export type ListEquipmentQuery = z.infer<typeof listEquipmentSchema>["query"];
