import type { Request, Response } from "express";
import * as auditLogService from "../services/auditLog.service";
import { sendCursorPage } from "../utils/sendResponse";
import type { AuditHistoryQuery } from "../validation/cleaningRecord.schema";

export async function listForRecord(req: Request, res: Response): Promise<void> {
  const { cursor, limit } = req.query as unknown as AuditHistoryQuery;

  const result = await auditLogService.listForRecord(req.params.id as string, { cursor, limit });

  sendCursorPage(res, result.data, result.cursor);
}
