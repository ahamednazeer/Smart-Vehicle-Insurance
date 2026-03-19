import { UserRole, UserStatus } from '../../users/user.entity';

export interface RequestUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  address?: string;
  role: UserRole;
  status: UserStatus;
}
