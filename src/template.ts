import { days } from "./exercises";

const header = "Exercise name,Workout day,Image filename";
export const templateURL =
  "data:text/csv;charset=utf-8," +
  encodeURIComponent(
    "\uFEFF" +
      header +
      "\r\nDumbbell Bench Press,Monday,bench.gif\r\nSquat,Tuesday,squat.jpg\r\n",
  );

// One exercise per line. Allow quoted commas and escaped double quotes.
function fields(line: string) {
  const cells: string[] = [];
  const cell = /(?:\s*"((?:[^"]|"")*)"\s*|([^",]*)),/y;
  const input = line + ",";
  while (cell.lastIndex < input.length) {
    const match = cell.exec(input);
    if (!match) throw Error("Check the quotation marks in your CSV.");
    cells.push((match[1]?.replaceAll('""', '"') ?? match[2]).trim());
  }
  return cells;
}

export function readTemplate(text: string) {
  const lines = text.trim().split(/\r\n?|\n/);
  if (fields(lines.shift()!).join(",").toLowerCase() !== header.toLowerCase())
    throw Error("Keep the three column headings from the CSV template.");
  const rows = lines.flatMap((line, index) => {
    if (!line.trim()) return [];
    const cells = fields(line);
    const [name, weekday, filename] = cells;
    const day = days.find((d) => d.toLowerCase() === weekday?.toLowerCase());
    if (cells.length !== 3 || !name || name.length > 100 || !day || !filename)
      throw Error(
        "Check CSV row " +
          (index + 2) +
          ". Enter a name, full weekday and image filename.",
      );
    return [{ name, day, filename, id: crypto.randomUUID() }];
  });
  if (!rows.length) throw Error("Add at least one exercise to the CSV.");
  return rows;
}
