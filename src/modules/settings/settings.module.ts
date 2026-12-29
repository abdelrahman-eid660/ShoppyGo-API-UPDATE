import { Module } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { SettingsController } from './settings.controller';
import { SharedAuthenticationModule } from 'src/common/modules';
import { BaseCurrencyHistoryModel, ProductVariantCostModel, SettingsModel } from 'src/DB/models';
import { BaseCurrencyHistoryRepository, ProductVariantCostRepository, SettingsRepository } from 'src/DB/Repository';
import { ProductCostService, S3Service } from 'src/common/service';
import { MainSettingsService } from 'src/common/service';
import { SettingsServiceModule } from 'src/common/service/settings';
import { DatabaseService } from 'src/DB/service/database.service';

@Module({
  imports : [SharedAuthenticationModule , ProductVariantCostModel , BaseCurrencyHistoryModel , SettingsModel , SettingsServiceModule],
  controllers: [SettingsController],
  providers: [SettingsService , ProductVariantCostRepository , ProductCostService , DatabaseService , BaseCurrencyHistoryRepository , SettingsRepository , S3Service , MainSettingsService ],
})
export class SettingsModule {}
