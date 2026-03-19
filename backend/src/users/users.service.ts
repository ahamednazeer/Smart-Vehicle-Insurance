import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole, UserStatus } from './user.entity';
import * as bcrypt from 'bcrypt';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async findAll(): Promise<User[]> {
    return this.usersRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findById(id: number): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .getOne();
  }

  async create(data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    address?: string;
    role?: UserRole;
  }): Promise<User> {
    const hashedPassword = await bcrypt.hash(data.password, 10);
    const user = this.usersRepository.create({
      ...data,
      password: hashedPassword,
      status: UserStatus.ACTIVE,
      role: data.role || UserRole.CUSTOMER,
      failedLoginAttempts: 0,
      lockoutUntil: null,
      passwordChangedAt: new Date(),
    });
    return this.usersRepository.save(user);
  }

  async markLoginFailed(
    userId: number,
    maxAttempts: number,
    lockoutMinutes: number,
  ): Promise<void> {
    const user = await this.findByIdWithPassword(userId);
    if (!user) {
      return;
    }

    const nextAttempts = (user.failedLoginAttempts ?? 0) + 1;
    const shouldLock = nextAttempts >= maxAttempts;

    user.failedLoginAttempts = shouldLock ? 0 : nextAttempts;
    user.lockoutUntil = shouldLock
      ? new Date(Date.now() + lockoutMinutes * 60 * 1000)
      : null;

    await this.usersRepository.save(user);
  }

  async markLoginSucceeded(userId: number): Promise<void> {
    await this.usersRepository.update(
      { id: userId },
      {
        failedLoginAttempts: 0,
        lockoutUntil: null,
        lastLoginAt: new Date(),
      },
    );
  }

  async markPasswordChanged(userId: number): Promise<void> {
    await this.usersRepository.update(
      { id: userId },
      {
        passwordChangedAt: new Date(),
      },
    );
  }

  private async findByIdWithPassword(id: number): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.id = :id', { id })
      .getOne();
  }

  async updateProfile(userId: number, dto: UpdateProfileDto): Promise<User> {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    Object.assign(user, dto);
    return this.usersRepository.save(user);
  }

  async count(): Promise<number> {
    return this.usersRepository.count();
  }

  async seedAdmin(): Promise<void> {
    const admin = await this.findByEmail('admin@insurance.com');
    if (!admin) {
      await this.create({
        name: 'Admin',
        email: 'admin@insurance.com',
        phone: '0000000000',
        password: 'admin123',
        address: 'Insurance HQ',
        role: UserRole.ADMIN,
      });
      console.log('✅ Seeded default admin: admin@insurance.com / admin123');
    }

    const staff = await this.findByEmail('staff@insurance.com');
    if (!staff) {
      await this.create({
        name: 'Staff',
        email: 'staff@insurance.com',
        phone: '1111111111',
        password: 'staff123',
        address: 'Operations Unit',
        role: UserRole.STAFF,
      });
      console.log('✅ Seeded default staff: staff@insurance.com / staff123');
    }
  }
}
