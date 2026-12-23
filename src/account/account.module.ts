import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FirebaseModule } from 'src/firebase/firebase.module';
import { User } from 'src/users/entities/user.entity';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';
import { LegalAcceptance } from './entities/legal-acceptance.entity';
import { PushDevice } from './entities/push-device.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([LegalAcceptance, PushDevice, User]),
    FirebaseModule,
  ],
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
