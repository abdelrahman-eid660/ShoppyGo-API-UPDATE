import { Module } from '@nestjs/common';
import { StockAdjustmentService } from './stock-adjustment.service';
import { StockAdjustmentController } from './stock-adjustment.controller';
import { SharedAuthenticationModule } from 'src/common/modules';
import {
  BaseCurrencyHistoryModel,
  FinancialReviewModel,
  InventoryModel,
  InventoryMovementModel,
  ProductVariantCostModel,
  SettingsModel,
  StockAdjustmentModel,
  WareHouseModel,
} from 'src/DB/models';
import {
  BaseCurrencyHistoryRepository,
  FinancialReviewRepository,
  InventoryMovementRepository,
  InventoryRepository,
  ProductVariantCostRepository,
  SettingsRepository,
  StockAdjustmentRepository,
  WareHouseRepository,
} from 'src/DB/Repository';
import { DatabaseService } from 'src/DB/service/database.service';
import { DataBaseModule } from 'src/DB/service';
import {
  AdjustStockService,
  InventoryMovementService,
  ProductCostService,
} from 'src/common/service';
import { StockAdjustmentResolver } from './stock-adjustment.resolver';

@Module({
  imports: [
    SharedAuthenticationModule,
    FinancialReviewModel,
    StockAdjustmentModel,
    InventoryMovementModel,
    InventoryModel,
    WareHouseModel,
    DataBaseModule,
    SettingsModel,
    BaseCurrencyHistoryModel,
    ProductVariantCostModel,
  ],
  controllers: [StockAdjustmentController],
  providers: [
    StockAdjustmentService,
    FinancialReviewRepository,
    StockAdjustmentRepository,
    InventoryMovementRepository,
    InventoryMovementService,
    WareHouseRepository,
    InventoryRepository,
    SettingsRepository,
    DatabaseService,
    AdjustStockService,
    StockAdjustmentResolver,
    ProductCostService,
    ProductVariantCostRepository,
    BaseCurrencyHistoryRepository,
  ],
  exports: [StockAdjustmentService],
})
export class StockAdjustmentModule {}
