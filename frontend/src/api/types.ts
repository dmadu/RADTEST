/**
 * API types mirrored from backend/types/domain.ts.
 */

export interface Category {
  id: string;
  name: string;
  description: string;
}

export interface NewsSource {
  id: string;
  name: string;
  url: string;
  categoryId: string;
}

export interface Tool {
  id: string;
  name: string;
  description: string;
  url: string;
  categoryId: string;
}

export interface KnowledgeBaseEntry {
  id: string;
  title: string;
  summary: string;
  url: string;
  categoryId: string;
}

export type ProjectStatus = 'active' | 'archived';

export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  updatedAt: string;
}

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export interface Task {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  dueDate: string | null;
}

export interface DashboardUser {
  oid: string;
  name: string;
  email: string;
  roles: string[];
}

export interface DashboardData {
  user: DashboardUser;
  welcomeName: string;
}

export interface DirectLineTokenResponse {
  token: string;
  conversationId?: string;
  expiresIn: number;
}

export interface GraphProfile {
  id: string;
  displayName: string | null;
  mail: string | null;
  userPrincipalName: string | null;
  jobTitle: string | null;
  officeLocation: string | null;
}

export interface ClientConfig {
  tenantId: string;
  spaClientId: string;
  apiScope: string;
  apiBaseUrl: string;
}

export interface ListResponse<T> {
  items: T[];
}

export type ErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'bad_request'
  | 'upstream_error'
  | 'server_error';

export interface ErrorBody {
  error: {
    code: ErrorCode;
    message: string;
  };
}
