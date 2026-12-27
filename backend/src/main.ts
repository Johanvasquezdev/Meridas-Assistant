import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { NestExpressApplication, ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  console.log('[MERIDAS] Starting backend application bootstrap...');
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(),
  );
  const config = app.get(ConfigService);

  app.use(helmet({
    contentSecurityPolicy: process.env.NODE_ENV === 'development' ? false : undefined,
  }));
  const production = config.get<string>('NODE_ENV') === 'production';
  const origins = [config.get<string>('FRONTEND_URL'), config.get<string>('CORS_ALLOWED_ORIGINS')]
    .filter(Boolean).join(',').split(',').map(value => value.trim()).filter(Boolean);
  if (!production) origins.push('http://localhost:3000');
  if (production && (!origins.length || origins.some(origin => {
    try { const parsed = new URL(origin); return parsed.protocol !== 'https:' || parsed.origin !== origin; }
    catch { return true; }
  }))) throw new Error('Production CORS requires exact HTTPS frontend origins');
  app.enableCors({
    origin: (origin, callback) => callback(null, !origin || origins.includes(origin)),
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: false,
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = config.get<number>('PORT') ?? 3001;
  await app.listen(port, '0.0.0.0');
  console.log(`[MERIDAS] Backend server successfully listening on http://localhost:${port}`);
}

bootstrap().catch((err) => {
  console.error('[MERIDAS FATAL BOOTSTRAP ERROR]:', err);
  process.exit(1);
});
