// src/types/auth.types.ts
export interface IUser {
  id: string;
  email: string;
  username: string;
  password: string;
  role: UserRole;
  permissions: string[];
  isActive: boolean;
  lastLogin?: Date;
  loginAttempts: number;
  lockUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type UserRole = 'ADMIN' | 'MANAGER' | 'ENGINEER' | 'VIEWER';

export interface IUserCreateInput {
  email: string;
  username: string;
  password: string;
  role?: UserRole;
}

export interface ILoginInput {
  username: string;
  password: string;
}

export interface IAuthPayload {
  token: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    username: string;
    role: UserRole;
    permissions: string[];
  };
  expiresIn: number;
}

export interface IJwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  permissions: string[];
  iat?: number;
  exp?: number;
}

// src/types/permissions.types.ts
export const PERMISSIONS = {
  // محصولات
  CREATE_PART: 'create:part',
  READ_PART: 'read:part',
  UPDATE_PART: 'update:part',
  DELETE_PART: 'delete:part',
  SEARCH_PARTS: 'search:parts',
  
  // دسته‌بندی
  CREATE_CATEGORY: 'create:category',
  READ_CATEGORY: 'read:category',
  UPDATE_CATEGORY: 'update:category',
  DELETE_CATEGORY: 'delete:category',
  
  // تأمین‌کنندگان
  CREATE_SUPPLIER: 'create:supplier',
  READ_SUPPLIER: 'read:supplier',
  UPDATE_SUPPLIER: 'update:supplier',
  DELETE_SUPPLIER: 'delete:supplier',
  
  // موجودی
  UPDATE_INVENTORY: 'update:inventory',
  VIEW_INVENTORY: 'view:inventory',
  
  // کاربران
  MANAGE_USERS: 'manage:users',
  VIEW_USERS: 'view:users',
  
  // گزارشات
  VIEW_REPORTS: 'view:reports',
  EXPORT_DATA: 'export:data',
} as const;

export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  ADMIN: Object.values(PERMISSIONS),
  MANAGER: [
    PERMISSIONS.CREATE_PART,
    PERMISSIONS.READ_PART,
    PERMISSIONS.UPDATE_PART,
    PERMISSIONS.SEARCH_PARTS,
    PERMISSIONS.CREATE_CATEGORY,
    PERMISSIONS.READ_CATEGORY,
    PERMISSIONS.UPDATE_CATEGORY,
    PERMISSIONS.CREATE_SUPPLIER,
    PERMISSIONS.READ_SUPPLIER,
    PERMISSIONS.UPDATE_SUPPLIER,
    PERMISSIONS.UPDATE_INVENTORY,
    PERMISSIONS.VIEW_INVENTORY,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.EXPORT_DATA,
  ],
  ENGINEER: [
    PERMISSIONS.READ_PART,
    PERMISSIONS.SEARCH_PARTS,
    PERMISSIONS.READ_CATEGORY,
    PERMISSIONS.READ_SUPPLIER,
    PERMISSIONS.VIEW_INVENTORY,
  ],
  VIEWER: [
    PERMISSIONS.READ_PART,
    PERMISSIONS.SEARCH_PARTS,
    PERMISSIONS.READ_CATEGORY,
    PERMISSIONS.READ_SUPPLIER,
  ],
};