import { IsEnum, IsOptional } from 'class-validator';
import { RegisterDto } from '../../auth/dto/auth.dto';
import { UserRole } from '../../users/user.entity';

export class CreateAdminUserDto extends RegisterDto {
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
}
