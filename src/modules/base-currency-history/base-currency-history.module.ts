import { Module } from '@nestjs/common';
import { BaseCurrencyHistoryService } from './base-currency-history.service';
import { BaseCurrencyHistoryController } from './base-currency-history.controller';
import { BaseCurrencyHistoryModel } from 'src/DB/models';
import { BaseCurrencyHistoryRepository } from 'src/DB/Repository';

@Module({
  imports : [BaseCurrencyHistoryModel],
  controllers: [BaseCurrencyHistoryController],
  providers: [BaseCurrencyHistoryService , BaseCurrencyHistoryRepository],
})
export class BaseCurrencyHistoryModule {}
