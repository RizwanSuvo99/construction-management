import { account } from "./account";
import { general } from "./general";
import { lists } from "./lists";
import { money } from "./money";
import { operations } from "./operations";
import { places } from "./places";
import { projects } from "./projects";

/** Bangla for every interface text, keyed by the English. Run `npm run check:translations` after adding text. */
export const bn: Record<string, string> = { ...places, ...lists, ...operations, ...projects, ...money, ...general, ...account };
