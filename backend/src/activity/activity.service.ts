import { Injectable } from "@nestjs/common";
import type { Tx } from "../prisma/prisma.service.js";
import type { ActivityAction, ModuleKey } from "../common/words.js";
import type { Principal } from "../common/principal.js";

interface Entry {
  action: ActivityAction;
  module: ModuleKey;
  record: string;
  description: string;
  projectId?: string | null;
}

/** Writes the log inside the same transaction as the change, so neither exists without the other. */
@Injectable()
export class ActivityService {
  async log(tx: Tx, me: Pick<Principal, "id">, entry: Entry) {
    await tx.activityLog.create({ data: { ...entry, userId: me.id } });
  }
}
