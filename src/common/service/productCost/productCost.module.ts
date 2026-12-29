import { Module } from "@nestjs/common";
import { BaseCurrencyHistoryModel, ProductVariantCostModel } from "src/DB/models";
import { BaseCurrencyHistoryRepository, ProductVariantCostRepository } from "src/DB/Repository";
import { ProductCostService } from "./productCost.service";

@Module({
    imports : [ProductVariantCostModel , BaseCurrencyHistoryModel],
    exports : [ProductCostService],
    providers : [BaseCurrencyHistoryRepository , ProductCostService , ProductVariantCostRepository]
})
export class ProductCostModule{}