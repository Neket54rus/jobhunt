import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module.js'
import { ValidationPipe } from '@nestjs/common'
import { TimingInterceptor } from './common/interceptors/timing.interceptor.js'
import { ApiKeyGuard } from './common/guards/api-key.guard.js'

async function bootstrap() {
    const app = await NestFactory.create(AppModule)
    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }),
    )
    app.useGlobalInterceptors(new TimingInterceptor())
    app.useGlobalGuards(new ApiKeyGuard())
    await app.listen(process.env.PORT ?? 3000)
}
await bootstrap()
