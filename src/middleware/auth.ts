import type { Request, Response, NextFunction } from 'express';

export interface WorkspaceUser {
  uid: string;
  email: string;
  name: string;
}

export interface AuthRequest extends Request {
  user?: WorkspaceUser;
}

const DEFAULT_WORKSPACE_USER: WorkspaceUser = {
  uid: 'mhc-default-workspace',
  email: 'clinic@maternalhealthconnect.local',
  name: 'Maternal Health Connect',
};

export const requireAuth = (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
) => {
  req.user = DEFAULT_WORKSPACE_USER;
  next();
};
