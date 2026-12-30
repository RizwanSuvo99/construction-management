import { ListQuery } from "../common/http.js";
import { Day, Id, Ids, Money, OneOf, OptionalDay, OptionalId, OptionalOneOf, OptionalText, Quantity, QueryBool, Text } from "../common/validation.js";
import { PAYEE_TYPES, PAYMENT_METHODS, PAYMENT_STATUSES } from "../common/words.js";
import { Type } from "class-transformer";
import { IsObject, IsOptional, ValidateNested } from "class-validator";

export class ExpenseBody {
  @Id() projectId: string;
  @Id() categoryId: string;
  @Text() title: string;
  @OptionalText(5000) description: string;
  @OneOf(PAYEE_TYPES) payeeType: string;
  @OptionalId() supplierId?: string;
  @OptionalId() employeeId?: string;
  @OptionalText() payeeName?: string;
  @OptionalId() materialId?: string;
  @OptionalText() itemName: string;
  @Quantity() quantity: number;
  @Text(40) unit: string;
  @Money(0.01) unitPrice: number;
  @Day() date: string;
  @OptionalDay() dueDate?: string;
  @OptionalText(100) voucherNumber: string;
  @OptionalId() voucherId?: string;
  @Ids() imageIds: string[];
  @OptionalText(5000) notes: string;
}
export class FirstPaymentBody {
  @Money() amount: number;
  @OneOf(PAYMENT_METHODS) method: string;
  @OptionalText(100) reference: string;
}
export class CreateExpenseBody extends ExpenseBody {
  /** Money paid together with the bill. */
  @IsOptional() @IsObject() @ValidateNested() @Type(() => FirstPaymentBody) firstPayment?: FirstPaymentBody;
}
export class ExpenseQuery extends ListQuery {
  @OptionalId() projectId?: string;
  /** A main category includes its subcategories. */
  @OptionalId() categoryId?: string;
  @OptionalId() supplierId?: string;
  @OptionalId() employeeId?: string;
  @OptionalId() materialId?: string;
  @OptionalOneOf(PAYEE_TYPES) payeeType?: string;
  @OptionalOneOf(PAYMENT_STATUSES) status?: string;
  @QueryBool() overdue?: boolean;
  @OptionalDay() from?: string;
  @OptionalDay() to?: string;
}
