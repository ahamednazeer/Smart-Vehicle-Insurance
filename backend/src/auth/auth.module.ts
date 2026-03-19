import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { StringValue } from 'ms';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { UsersModule } from '../users/users.module';
import { RefreshToken } from './refresh-token.entity';

const accessTokenTtl = (process.env.JWT_ACCESS_TOKEN_TTL || '15m') as StringValue;

@Module({
    imports: [
        UsersModule,
        TypeOrmModule.forFeature([RefreshToken]),
        PassportModule,
        JwtModule.register({
            secret: process.env.JWT_SECRET || 'smart-vehicle-insurance-secret-key',
            signOptions: { expiresIn: accessTokenTtl },
        }),
    ],
    providers: [AuthService, JwtStrategy],
    controllers: [AuthController],
    exports: [AuthService],
})
export class AuthModule { }
