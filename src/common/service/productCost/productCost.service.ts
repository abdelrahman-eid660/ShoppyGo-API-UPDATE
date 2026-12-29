import {BadRequestException,ConflictException,Injectable} from '@nestjs/common';
import {ClientSession,PipelineStage,Types} from 'mongoose';
import { SharedCurrencyEnum } from 'src/common/enum';
import { BaseCurrencyHistoryRepository, ProductVariantCostRepository } from 'src/DB/Repository'

@Injectable()
export class ProductCostService {
    constructor(
        private readonly productVariantCostRepository: ProductVariantCostRepository,
        private readonly baseCurrencyHistoryRepository: BaseCurrencyHistoryRepository,
    ) {}

    async getCostsByVariantIds({variantIds,session}: {variantIds: Types.ObjectId[];session: ClientSession}) {
        const costs = await this.productVariantCostRepository.find({filter: {productVariantId: { $in: variantIds }},options: { session }});
        const costMap = new Map(costs.map(cost => [cost.productVariantId.toString(), cost]));
        const currencies = new Set(costs.map(cost => cost.baseCurrency));
        if (currencies.size > 1) {
            throw new ConflictException('Product costs have different base currencies');
        }
        for (const variantId of variantIds) {
            const cost = costMap.get(variantId.toString());
            if (!cost) {
                throw new ConflictException(`Product cost not found for variant ${variantId}`);
            }
            const averageCost = Number(cost.averageCost.toString());
            if ( cost.totalQuantity <= 0 || !Number.isFinite(averageCost) || averageCost < 0) {
                throw new ConflictException(`Invalid product cost for variant ${variantId}`);
            }
        }
        return costMap;
    }

    async addReceivedStockCost({productVariantId,receivedQuantity,unitCost,baseCurrency,session}: {productVariantId: Types.ObjectId;receivedQuantity: number;unitCost: Types.Decimal128;baseCurrency: SharedCurrencyEnum;session: ClientSession}): Promise<void> {
        if (!Number.isInteger(receivedQuantity) || receivedQuantity <= 0) {
          throw new BadRequestException('Received quantity must be a positive integer');
        }

        const numericUnitCost = Number(unitCost.toString());

        if (!Number.isFinite(numericUnitCost) || numericUnitCost < 0) {
          throw new BadRequestException('Unit cost must be a valid non-negative number');
        }
        const existingCost = await this.productVariantCostRepository.findOne({filter: { productVariantId },options: { session }});

        if (existingCost && existingCost.baseCurrency !== baseCurrency) {
            throw new ConflictException('Product variant cost currency does not match the current base currency');
        }

        const quantityDecimal = Types.Decimal128.fromString(receivedQuantity.toString());

        const zeroDecimal = Types.Decimal128.fromString('0');

        const pipeline : PipelineStage[] = [
            {
                $set : {
                    productVariantId : {
                        $ifNull : ['$productVariantId' , {$literal : productVariantId}]
                    },
                    baseCurrency : {
                        $ifNull : ['$baseCurrency' , {$literal : baseCurrency}]
                    },
                    totalQuantity : {
                        $add : [
                            {$ifNull : ['$totalQuantity' , 0]},
                            {$literal : receivedQuantity}
                        ]
                    },
                    totalValue : {
                        $add : [
                            {$ifNull : ['$totalValue' , {$literal : zeroDecimal}]},
                            {
                                $multiply : [
                                    {$literal : unitCost},
                                    {$literal : quantityDecimal}
                                ]
                            }
                        ]
                    }
                }
            },
            {
                $set :{
                    averageCost : {
                        $cond : [
                            {$gt : ['$totalQuantity' , 0]},
                            {$divide : ['$totalValue' , '$totalQuantity']},
                            {$literal : zeroDecimal}
                        ]
                    }
                }
            }
        ]

        try {
          await this.productVariantCostRepository.updateOne({filter: { productVariantId , baseCurrency} , update: pipeline , options: {session,upsert: true}});
        } catch (error) {
          if (error instanceof Error && 'code' in error && error.code === 11000) {
            throw new ConflictException('Concurrent product cost initialization detected. Retry the transaction.');
          }
          throw error;
        }
    }

    async revalueAllProductCosts({oldBaseCurrency,newBaseCurrency,conversionRate,session}: {oldBaseCurrency: SharedCurrencyEnum , newBaseCurrency: SharedCurrencyEnum , conversionRate: Types.Decimal128 , session: ClientSession}): Promise<void> {
        const expectedCount = await this.productVariantCostRepository.countDocuments({filter: {},options: { session }});
        const oldCurrencyCount = await this.productVariantCostRepository.countDocuments({filter: { baseCurrency: oldBaseCurrency },options: { session }});
        if (expectedCount !== oldCurrencyCount) {
            throw new ConflictException('Some product costs have an unexpected base currency');
        }
        const zero = Types.Decimal128.fromString('0');
        const result = await this.productVariantCostRepository.updateMany({filter: {baseCurrency: oldBaseCurrency},
            update: [
                {
                    $set: {
                        totalValue: {
                            $multiply: [
                              { $ifNull: ['$totalValue', { $literal: zero }] },
                              { $literal: conversionRate },
                            ],
                        },
                        averageCost: {
                            $multiply: [
                                { $ifNull: ['$averageCost', { $literal: zero }] },
                                { $literal: conversionRate },
                            ],
                        },
                        baseCurrency: { $literal: newBaseCurrency },
                    },
                },
            ],
            options: {session},
        });
        if (result.matchedCount !== expectedCount) {
            throw new ConflictException('Not all product costs were revalued successfully');
        }
        if (!result.acknowledged) {
            throw new Error('Failed to revalue product variant costs');
        }
    }  

    async convertHistoricalCostToCurrentBaseCurrency({amount,historicalBaseCurrency,currentBaseCurrency,confirmedAt,session}: {amount: Types.Decimal128 , historicalBaseCurrency: SharedCurrencyEnum , currentBaseCurrency: SharedCurrencyEnum , confirmedAt: Date , session: ClientSession}): Promise<Types.Decimal128> {
        if (!Number.isFinite(Number(amount.toString())) || Number(amount.toString()) < 0) {
            throw new BadRequestException('Invalid historical cost')
        }
        if (historicalBaseCurrency === currentBaseCurrency) {
            return amount;
        }
        const histories = await this.baseCurrencyHistoryRepository.find({filter: {createdAt: { $gt: confirmedAt }},options: {sort: { createdAt: 1 },session}});
        let currentCurrency = historicalBaseCurrency;
        let convertedAmount = Number(amount.toString());
        for (const history of histories) {
            if (history.oldBaseCurrency !== currentCurrency) {
                throw new ConflictException('Currency history is inconsistent. Cannot convert historical cost.');
            }
            const rate = Number(history.conversionRate.toString());
            if (!Number.isFinite(rate) || rate <= 0) {
              throw new ConflictException('Invalid currency conversion rate');
            }
            convertedAmount *= rate;
            currentCurrency = history.newBaseCurrency;
            if (currentCurrency === currentBaseCurrency) {
              break;
            }
        }
        if (currentCurrency !== currentBaseCurrency) {
          throw new ConflictException('Currency conversion history is incomplete');
        }
        if (!Number.isFinite(convertedAmount)) {
          throw new BadRequestException('Converted cost is invalid');
        }
        return Types.Decimal128.fromString(convertedAmount.toString());
    }

    async adjustStockCost({productVariantId,quantityChange,type,baseCurrency,session}: {productVariantId: Types.ObjectId , quantityChange: number , type: 'inc' | 'dec' , baseCurrency: SharedCurrencyEnum , session: ClientSession}): Promise<Types.Decimal128> {
        if (!Number.isInteger(quantityChange) || quantityChange <= 0) {
            throw new BadRequestException('Adjustment quantity must be a positive integer');
        }

        const existingCost = await this.productVariantCostRepository.findOne({ filter: { productVariantId }, options: { session }});

        if (!existingCost) {
            throw new ConflictException('Product variant cost record not found');
        }

        if (existingCost.baseCurrency !== baseCurrency) {
            throw new ConflictException('Product variant cost currency does not match the current base currency');
        }

        const currentQuantity = existingCost.totalQuantity;
        const currentValue = Number(existingCost.totalValue.toString());
        const currentAverage = Number(existingCost.averageCost.toString());

        if (!Number.isInteger(currentQuantity) ||currentQuantity < 0 ||!Number.isFinite(currentValue) ||currentValue < 0 ||!Number.isFinite(currentAverage) ||currentAverage < 0) {
            throw new ConflictException('Product variant cost data is invalid');
        }

        if (type === 'dec' && currentQuantity < quantityChange) {
            throw new ConflictException('Adjustment quantity exceeds total product variant stock');
        }

        const quantityDecimal = Types.Decimal128.fromString(quantityChange.toString());

        const zeroDecimal = Types.Decimal128.fromString('0');

        const costChange = {
            $multiply: [
                { $ifNull: ['$averageCost', { $literal: zeroDecimal }] },
                { $literal: quantityDecimal },
            ],
        };

        const quantityExpression =
            type === 'inc'
                ? {
                    $add: [
                        { $ifNull: ['$totalQuantity', 0] },
                        { $literal: quantityChange },
                    ],
                }
                : {
                    $subtract: [
                        '$totalQuantity',
                        { $literal: quantityChange },
                    ],
                };

        const valueExpression =
            type === 'inc'
                ? {
                    $add: [
                        { $ifNull: ['$totalValue', { $literal: zeroDecimal }] },
                        costChange,
                    ],
                }
                : {
                    $subtract: [
                        '$totalValue',
                        costChange,
                    ],
                };

        const result = await this.productVariantCostRepository.updateOne({
            filter: {productVariantId , baseCurrency , ...(type === 'dec'? { totalQuantity: { $gte: quantityChange } }: {})},
            update: [
                {
                    $set: {
                        totalQuantity: quantityExpression,
                        totalValue: valueExpression,
                    },
                },
                {
                    $set: {
                        averageCost: {
                            $cond: [
                                { $gt: ['$totalQuantity', 0] },
                                {
                                    $divide: [
                                        '$totalValue',
                                        '$totalQuantity',
                                    ],
                                },
                                { $literal: zeroDecimal },
                            ],
                        },
                    },
                },
            ],
            options: { session },
        });

        if (!result.acknowledged || result.matchedCount !== 1) {
            throw new ConflictException('Failed to update product variant cost. Please retry.')
        }
        return existingCost.averageCost;
    }
}
