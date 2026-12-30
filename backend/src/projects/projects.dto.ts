import { Type } from "class-transformer";
import { IsObject, ValidateNested } from "class-validator";
import { ListQuery } from "../common/http.js";
import { Day, Id, Ids, Money, OneOf, OptionalDay, OptionalId, OptionalNumber, OptionalOneOf, OptionalText, Percent, Quantity, QueryBool, Text } from "../common/validation.js";
import { LAND_UNITS, PROJECT_STATUSES } from "../common/words.js";

export class LocationBody {
  @Text(60) division: string;
  @Text(60) district: string;
  @Text(60) upazila: string;
  @OptionalText() union: string;
  @OptionalText() area: string;
  @Text(500) address: string;
  @OptionalNumber(20, 27) latitude?: number;
  @OptionalNumber(88, 93) longitude?: number;
}
export class LandBody {
  @Quantity() area: number;
  @OneOf(LAND_UNITS) unit: string;
  @Money() purchasePrice: number;
  @Money() registrationCost: number;
  @Money() developmentCost: number;
  @OptionalText(2000) ownership: string;
  @Ids() documentIds: string[];
}
export class BudgetBody {
  @Money() land: number;
  @Money(0.01) construction: number;
  @Money() additional: number;
}
export class ProjectBody {
  @Text(40) code: string;
  @Text() name: string;
  @Text(60) type: string;
  @OptionalText(5000) description: string;
  @OptionalId() coverId?: string;
  @OneOf(PROJECT_STATUSES) status: string;
  @IsObject() @ValidateNested() @Type(() => LocationBody) location: LocationBody;
  @IsObject() @ValidateNested() @Type(() => LandBody) land: LandBody;
  @IsObject() @ValidateNested() @Type(() => BudgetBody) budget: BudgetBody;
  @OptionalText(5000) investmentNotes: string;
  @Day() startDate: string;
  @Day() expectedEndDate: string;
  @OptionalDay() actualEndDate?: string;
  @OptionalId() managerId?: string;
}
export class CreateProjectBody extends ProjectBody {
  /** Recorded as the first construction investment when above 0. */
  @Money() initialInvestment: number = 0;
}
export class StageBody {
  @OptionalDay() startDate?: string;
  @OptionalDay() expectedEndDate?: string;
  @OptionalDay() actualEndDate?: string;
  @Percent() percent: number;
  @OptionalText(5000) description: string;
}
export class ProgressBody {
  @Id() stageId: string;
  @Percent() percent: number;
  @Day() date: string;
  @Text(5000) notes: string;
  @Ids() photoIds: string[];
}
export class ProjectQuery extends ListQuery {
  @OptionalOneOf(PROJECT_STATUSES) status?: string;
  @OptionalId() type?: string;
  @OptionalId() division?: string;
  @OptionalId() district?: string;
  /** Archived projects are left out unless this is true. */
  @QueryBool() archived?: boolean;
}
export class NextCodeQuery {
  @Text(60) district: string;
  @Text(60) type: string;
}
