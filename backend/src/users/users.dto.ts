import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, ValidateNested } from "class-validator";
import { ListQuery } from "../common/http.js";
import { Bool, Email, Id, Ids, OneOf, OptionalId, OptionalText, Phone, QueryBool, Text } from "../common/validation.js";
import { ACTIONS, MODULES } from "../common/words.js";

export class UserBody {
  @Text() name: string;
  @Email() email: string;
  @Phone() phone: string;
  @Id() roleId: string;
  @Bool() active: boolean;
  @Bool() allProjects: boolean;
  @Ids(1000) projectIds: string[];
}
export class PermissionBody {
  @OneOf(MODULES) module: string;
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsIn(ACTIONS, { each: true }) actions: string[];
}
export class RoleBody {
  @Text(100) name: string;
  @OptionalText(500) description: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MODULES.length) @ArrayUnique((entry: PermissionBody) => entry.module) @ValidateNested({ each: true }) @Type(() => PermissionBody) permissions: PermissionBody[];
}
export class UserQuery extends ListQuery {
  @OptionalId() roleId?: string;
  @QueryBool() active?: boolean;
}
