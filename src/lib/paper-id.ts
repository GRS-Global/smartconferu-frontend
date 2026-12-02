/** What a table's ID column shows for a paper: just its number ("ISBM-12" → "12"). An id without a number is shown as it is. */
export const paperNo = (id: string): string => /(\d+)\s*$/.exec(id)?.[1] ?? id;
