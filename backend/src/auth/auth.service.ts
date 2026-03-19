import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { LoginDto, RefreshTokenDto, RegisterDto } from './dto/auth.dto';
import { User, UserStatus } from '../users/user.entity';
import { RefreshToken } from './refresh-token.entity';

interface SessionMetadata {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuthTokenResponse {
  user: {
    id: number;
    name: string;
    email: string;
    phone: string;
    address?: string | null;
    role: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    lastLoginAt?: Date | null;
  };
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
}

@Injectable()
export class AuthService {
  private readonly refreshTokenTtlDays = this.getPositiveIntEnv(
    'AUTH_REFRESH_TOKEN_TTL_DAYS',
    30,
  );
  private readonly maxFailedLoginAttempts = this.getPositiveIntEnv(
    'AUTH_MAX_FAILED_ATTEMPTS',
    5,
  );
  private readonly lockoutMinutes = this.getPositiveIntEnv(
    'AUTH_LOCKOUT_MINUTES',
    15,
  );

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepository: Repository<RefreshToken>,
  ) {}

  async register(
    dto: RegisterDto,
    metadata?: SessionMetadata,
  ): Promise<AuthTokenResponse> {
    const normalizedEmail = this.normalizeEmail(dto.email);
    const existing = await this.usersService.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const user = await this.usersService.create({
      ...dto,
      email: normalizedEmail,
    });

    const { response } = await this.issueTokenPair(user, metadata);
    return response;
  }

  async login(dto: LoginDto, metadata?: SessionMetadata): Promise<AuthTokenResponse> {
    const normalizedEmail = this.normalizeEmail(dto.email);
    const user = await this.usersService.findByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Your account is inactive');
    }

    this.assertUserIsNotLocked(user);

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      await this.usersService.markLoginFailed(
        user.id,
        this.maxFailedLoginAttempts,
        this.lockoutMinutes,
      );
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.usersService.markLoginSucceeded(user.id);
    const freshUser = await this.usersService.findById(user.id);
    if (!freshUser) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const { response } = await this.issueTokenPair(freshUser, metadata);
    return response;
  }

  async refresh(
    dto: RefreshTokenDto,
    metadata?: SessionMetadata,
  ): Promise<AuthTokenResponse> {
    const tokenHash = this.hashToken(dto.refreshToken);
    const existingToken = await this.refreshTokensRepository.findOne({
      where: { tokenHash },
      relations: { user: true },
    });

    if (!existingToken || !existingToken.user) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (existingToken.user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Your account is inactive');
    }

    const now = new Date();

    if (existingToken.revokedAt) {
      await this.revokeAllActiveUserTokens(
        existingToken.userId,
        'refresh-token-replay-detected',
      );
      throw new UnauthorizedException('Refresh token is revoked');
    }

    if (existingToken.expiresAt <= now) {
      existingToken.revokedAt = now;
      existingToken.revokedReason = 'expired';
      existingToken.lastUsedAt = now;
      await this.refreshTokensRepository.save(existingToken);
      throw new UnauthorizedException('Refresh token expired');
    }

    existingToken.revokedAt = now;
    existingToken.revokedReason = 'rotated';
    existingToken.lastUsedAt = now;
    await this.refreshTokensRepository.save(existingToken);

    const { response, refreshTokenRecord } = await this.issueTokenPair(
      existingToken.user,
      metadata,
    );
    existingToken.replacedByTokenId = refreshTokenRecord.id;
    await this.refreshTokensRepository.save(existingToken);

    return response;
  }

  async logout(dto: RefreshTokenDto): Promise<{ success: true }> {
    const tokenHash = this.hashToken(dto.refreshToken);
    const existingToken = await this.refreshTokensRepository.findOne({
      where: { tokenHash },
    });

    if (existingToken && !existingToken.revokedAt) {
      existingToken.revokedAt = new Date();
      existingToken.revokedReason = 'logout';
      await this.refreshTokensRepository.save(existingToken);
    }

    return { success: true };
  }

  async logoutAll(userId: number): Promise<{ success: true }> {
    await this.revokeAllActiveUserTokens(userId, 'logout-all');
    return { success: true };
  }

  private async issueTokenPair(
    user: User,
    metadata?: SessionMetadata,
  ): Promise<{ response: AuthTokenResponse; refreshTokenRecord: RefreshToken }> {
    const accessToken = this.signAccessToken(user);
    const rawRefreshToken = this.generateRefreshToken();
    const refreshTokenRecord = this.refreshTokensRepository.create({
      userId: user.id,
      tokenHash: this.hashToken(rawRefreshToken),
      expiresAt: this.getRefreshTokenExpiry(),
      createdByIp: metadata?.ipAddress ?? null,
      userAgent: metadata?.userAgent ?? null,
      lastUsedAt: null,
    });

    const savedRefreshToken = await this.refreshTokensRepository.save(
      refreshTokenRecord,
    );

    return {
      response: {
        user: this.toPublicUser(user),
        access_token: accessToken,
        refresh_token: rawRefreshToken,
        token_type: 'Bearer',
      },
      refreshTokenRecord: savedRefreshToken,
    };
  }

  private toPublicUser(user: User): AuthTokenResponse['user'] {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt,
    };
  }

  private signAccessToken(user: User): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
      type: 'access',
      jti: randomUUID(),
    });
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private generateRefreshToken(): string {
    return randomBytes(64).toString('hex');
  }

  private getRefreshTokenExpiry(): Date {
    return new Date(Date.now() + this.refreshTokenTtlDays * 24 * 60 * 60 * 1000);
  }

  private assertUserIsNotLocked(user: User): void {
    if (!user.lockoutUntil) {
      return;
    }

    const lockoutUntil = new Date(user.lockoutUntil);
    if (lockoutUntil.getTime() > Date.now()) {
      throw new UnauthorizedException(
        'Account temporarily locked due to repeated failed attempts',
      );
    }
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private getPositiveIntEnv(name: string, fallback: number): number {
    const rawValue = process.env[name];
    if (!rawValue) {
      return fallback;
    }

    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return fallback;
    }

    return Math.floor(parsed);
  }

  private async revokeAllActiveUserTokens(
    userId: number,
    reason: string,
  ): Promise<void> {
    const now = new Date();
    await this.refreshTokensRepository.update(
      {
        userId,
        revokedAt: IsNull(),
        expiresAt: MoreThan(now),
      },
      {
        revokedAt: now,
        revokedReason: reason,
      },
    );
  }
}
