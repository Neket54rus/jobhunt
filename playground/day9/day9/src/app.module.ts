import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { AppController } from './app.controller.js'
import { AppService } from './app.service.js'
import { VacanciesModule } from './vacancies/vacancies.module.js'
import { LoggerMiddleware } from './common/middleware/logger.middleware.js'

@Module({
    imports: [VacanciesModule],
    controllers: [AppController],
    providers: [AppService],
})
export class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        consumer.apply(LoggerMiddleware).forRoutes('*')
    }
}
