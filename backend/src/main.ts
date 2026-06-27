import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  // Durcissement production : refuse de démarrer avec des secrets faibles.
  if (config.get<string>('env') === 'production') {
    const access = config.get<string>('jwt.accessSecret') ?? '';
    const refresh = config.get<string>('jwt.refreshSecret') ?? '';
    const weak = (s: string) => s.length < 32 || /change|dev_|secret$/i.test(s);
    if (weak(access) || weak(refresh) || access === refresh) {
      throw new Error(
        'Secrets JWT non sécurisés en production. Définissez JWT_ACCESS_SECRET et JWT_REFRESH_SECRET ' +
          '(≥32 caractères, distincts) — ex. `openssl rand -base64 48`.',
      );
    }
    if (!config.get<boolean>('cookie.secure')) {
      logger.warn('COOKIE_SECURE=false en production : activez HTTPS et COOKIE_SECURE=true.');
    }
  }

  // Derrière un proxy/Docker : nécessaire pour récupérer la vraie IP (rate limiter, cookies).
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  // En-têtes de sécurité HTTP.
  app.use(helmet());

  // Lecture des cookies (JWT en HttpOnly).
  app.use(cookieParser());

  // CORS strict : uniquement le(s) front(s) autorisé(s), avec cookies.
  app.enableCors({
    origin: config.get<string[]>('frontendOrigins'),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  // Validation/transformation globale des DTO.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Gestion d'erreurs homogène.
  app.useGlobalFilters(new AllExceptionsFilter());

  // Toutes les routes sous /api.
  app.setGlobalPrefix('api');

  const port = config.get<number>('port') ?? 3000;
  await app.listen(port);
  logger.log(`🌱 Terra Tontine API démarrée sur http://localhost:${port}/api`);
}

bootstrap();
