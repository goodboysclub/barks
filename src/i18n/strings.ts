import type { Lang } from './lang.ts';
import de from './strings/de.ts';
import el from './strings/el.ts';
import en from './strings/en.ts';
import es from './strings/es.ts';
import fr from './strings/fr.ts';
import it from './strings/it.ts';
import ja from './strings/ja.ts';
import nl from './strings/nl.ts';
import pl from './strings/pl.ts';
import pt from './strings/pt.ts';
import ru from './strings/ru.ts';
import { build, type Dict, type Strings } from './strings/types.ts';
import zh from './strings/zh.ts';

export type { Strings, Verdict } from './strings/types.ts';
export { levelOf } from './strings/types.ts';

/** One file per language in `strings/`, so a native speaker can review a single one. */
const DICTS: Record<Lang, Dict> = { en, fr, de, it, es, pt, nl, pl, el, ru, zh, ja };

/** The interface, in the language the player speaks. */
export const STRINGS = Object.fromEntries(
  Object.entries(DICTS).map(([lang, dict]) => [lang, build(dict)]),
) as Record<Lang, Strings>;
