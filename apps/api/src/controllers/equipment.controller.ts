import type { Request, Response } from "express";
import * as equipmentService from "../services/equipment.service";
import { sendCreated, sendNoContent, sendOk, sendPaginated } from "../utils/sendResponse";
import type { ListEquipmentQuery } from "../validation/equipment.schema";

/**
 * Controllers translate between HTTP and the service layer and do nothing else.
 * Validation has already run in middleware, so `req` values are parsed and safe
 * to read directly; business rules live in the service.
 */

export async function list(req: Request, res: Response): Promise<void> {
  const { page, limit, status, search } = req.query as unknown as ListEquipmentQuery;

  const result = await equipmentService.list({ status, search }, { page, limit });

  sendPaginated(res, result.data, result.pagination);
}

export async function getById(req: Request, res: Response): Promise<void> {
  sendOk(res, await equipmentService.getById(req.params.id as string));
}

export async function create(req: Request, res: Response): Promise<void> {
  sendCreated(res, await equipmentService.create(req.body));
}

export async function update(req: Request, res: Response): Promise<void> {
  sendOk(res, await equipmentService.update(req.params.id as string, req.body));
}

export async function remove(req: Request, res: Response): Promise<void> {
  await equipmentService.remove(req.params.id as string);
  sendNoContent(res);
}
