import { Body, Controller, Delete, Get, HttpCode, Module, Param, Post, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Can, Me } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { CreateExpenseBody, ExpenseBody, ExpenseQuery } from "./expenses.dto.js";
import { ExpensesService } from "./expenses.service.js";
import { StockModule } from "../materials/stock.module.js";

@ApiTags("Expenses")
@Controller("expenses")
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @ApiOperation({ summary: "Bills with what is paid and due on each" })
  @Can("expenses", "view")
  @Get()
  list(@Me() me: Principal, @Query() query: ExpenseQuery) {
    return this.expenses.list(me, query);
  }
  @Can("expenses", "view")
  @Get(":id")
  find(@Me() me: Principal, @Param("id") id: string) {
    return this.expenses.find(me, id);
  }
  @ApiOperation({ summary: "Add a bill, its stock and, if given, a first payment" })
  @Can("expenses", "create")
  @Post()
  create(@Me() me: Principal, @Body() body: CreateExpenseBody) {
    return this.expenses.create(me, body);
  }
  @Can("expenses", "edit")
  @Put(":id")
  update(@Me() me: Principal, @Param("id") id: string, @Body() body: ExpenseBody) {
    return this.expenses.update(me, id, body);
  }
  @ApiOperation({ summary: "Delete a bill with its payments and stock" })
  @Can("expenses", "delete")
  @HttpCode(204)
  @Delete(":id")
  remove(@Me() me: Principal, @Param("id") id: string) {
    return this.expenses.remove(me, id);
  }
}

@Module({ imports: [StockModule], controllers: [ExpensesController], providers: [ExpensesService], exports: [ExpensesService] })
export class ExpensesModule {}
