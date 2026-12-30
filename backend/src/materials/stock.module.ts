import { Module } from "@nestjs/common";
import { StockService } from "./stock.service.js";

/** On its own so that both bills and the materials screens can use it. */
@Module({ providers: [StockService], exports: [StockService] })
export class StockModule {}
