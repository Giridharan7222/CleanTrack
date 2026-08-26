import type { Request, Response } from "express";
import * as auditLogService from "../services/auditLog.service";
import { sendPaginated } from "../utils/sendResponse";
import type { PageParams } from "../utils/pagination";

export async function listForRecord(req: Request, res: Response): Promise<void> {
  const { page, limit } = req.query as unknown as PageParams;

  const result = await auditLogService.listForRecord(req.params.id as string, { page, limit });

  sendPaginated(res, result.data, result.pagination);
}
