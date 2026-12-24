import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ScheduleModule } from '@nestjs/schedule';
import { join } from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ToolsAkModule } from './toolsAK';
import { AuthModule } from './modules/auth';
import { UsersModule } from './modules/users';
import { RolesModule } from './modules/roles';
import { PermissionsModule } from './modules/permissions';
import { UploadsModule } from './modules/uploads';
import { SimpleBannersModule } from './modules/simple-banners';
import { HolidaysModule } from './modules/holidays';
import { LeaveTypesModule } from './modules/leave-types';
import { LeaveRequestsModule } from './modules/leave-requests';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'public'),
      serveRoot: '/',
      renderPath: '/public',
    }),
    ToolsAkModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    UploadsModule,
    SimpleBannersModule,
    HolidaysModule,
    LeaveTypesModule,
    LeaveRequestsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

