import type { Request, Response } from "express";
import * as cleaningRecordService from "../services/cleaningRecord.service";
import { sendCreated, sendOk, sendPaginated } from "../utils/sendResponse";
import type { ListCleaningRecordsQuery } from "../validation/cleaningRecord.schema";

export async function list(req: Request, res: Response): Promise<void> {
  const { page, limit, status } = req.query as unknown as ListCleaningRecordsQuery;

  const result = await cleaningRecordService.list(
    req.params.equipmentId as string,
    { status },
    { page, limit },
  );

  sendPaginated(res, result.data, result.pagination);
}

export async function getById(req: Request, res: Response): Promise<void> {
  sendOk(res, await cleaningRecordService.getById(req.params.id as string));
}

export async function create(req: Request, res: Response): Promise<void> {
  // The audit "who" comes from the verified session, never from the request
  // body, so a client cannot attribute a change to someone else. The non-null
  // assertion is safe because this router sits behind `authenticate`, which
  // rejects the request when there is no session.
  const record = await cleaningRecordService.create(
    req.params.equipmentId as string,
    req.body,
    req.currentUser!,
  );

  sendCreated(res, record);
}

export async function update(req: Request, res: Response): Promise<void> {
  const record = await cleaningRecordService.update(
    req.params.id as string,
    req.body,
    req.currentUser!,
  );

  sendOk(res, record);
}
