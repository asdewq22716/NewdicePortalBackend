export type AuditActionType =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'LOGIN'
  | 'LOGOUT'
  | 'EXPORT'
  | (string & {});

export interface CreateAuditLogOptions {
  actionType: AuditActionType;
  moduleName: string;
  recordId?: string | number | null;
  payload?: any;
  remark?: string | null;
  req?: any; // Express Request สำหรับแกะ IP, UserAgent, User อัตโนมัติ
  createdBy?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface FindAuditLogsOptions {
  moduleName?: string;
  recordId?: string | number;
  actionType?: string;
  createdBy?: string;
  limit?: number;
  offset?: number;
}
