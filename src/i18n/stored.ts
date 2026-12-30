import { bn } from "./bn";
import { isBangla, t } from ".";

/** Sentences the services write to the activity log, which is always stored in English. */
const TEMPLATES = [
  "Uploaded {0}",
  "Added bill {0}",
  "Edited bill {0}",
  "Deleted bill {0}",
  "Added an employee as {0}",
  "Marked attendance for {0} person",
  "Marked attendance for {0} people",
  "Set {0} to {1}%",
  "Moved {0} from {1}% to {2}%",
  "Moved {0} to {1}%",
  "Changed {0}",
  "Edited investment {0}",
  "Recorded investment {0}",
  "Deleted investment {0}",
  "Recorded payment {0} against {1}",
  "Deleted payment {0}",
  "Recorded use of {0} {1}",
  "Adjusted stock by {0} {1}",
  "Deleted a stock {0}",
];

const patterns = TEMPLATES.map((template) => ({
  template,
  pattern: new RegExp(`^${template.replace(/\{\d\}/g, "(.+?)")}$`),
}));

/** The log holds names such as "structural work" in lower case. */
const lowerCase = new Map(isBangla ? Object.entries(bn).map(([key, text]) => [key.toLowerCase(), text]) : []);

/** A name or unit inside a sentence, whatever its capitals. */
export const tWord = (word: string) => (bn[word] ? t(word) : isBangla ? (lowerCase.get(word.toLowerCase()) ?? word) : word);

/** Shows a stored log sentence in the current language. */
export function tStored(text: string): string {
  if (!isBangla || bn[text]) return t(text);
  for (const { template, pattern } of patterns) {
    const found = pattern.exec(text);
    if (found) return t(template, ...found.slice(1).map((value) => lowerCase.get(value.toLowerCase()) ?? value));
  }
  return text;
}
