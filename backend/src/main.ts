import './load-env';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { isAbsolute, join } from 'path';
import { mkdirSync } from 'fs';
import { AppModule } from './app.module';
import { UsersService } from './users/users.service';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const corsOrigins =
    process.env.CORS_ORIGIN?.split(',').map((item) => item.trim()) ?? [
      'http://localhost:3000',
    ];

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const uploadRoot = join(process.cwd(), 'uploads');
  mkdirSync(uploadRoot, { recursive: true });
  app.useStaticAssets(uploadRoot, {
    prefix: '/uploads',
  });

  const usersService = app.get(UsersService);
  await usersService.seedAdmin();

  const port = Number(process.env.PORT ?? 3001);
  const configuredDbPath = process.env.DB_PATH;
  const resolvedDbPath = configuredDbPath
    ? isAbsolute(configuredDbPath)
      ? configuredDbPath
      : join(__dirname, '..', configuredDbPath)
    : join(__dirname, '..', 'data', 'insurance.db');

  await app.listen(port);
  console.log(`🚀 Backend running on http://localhost:${port}`);
  console.log(`🗄️ Database path: ${resolvedDbPath}`);
}
bootstrap();
