export type UserRole = 'admin' | 'teacher' | 'student';

export type AttendanceStatus = 'hadir' | 'izin' | 'sakit' | 'alpha';

export interface AuthUser {
  id: number;
  identifier: string;
  fullName: string;
  role: UserRole;
  email: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
