import fs from "node:fs";
import path from "node:path";

const inputPath = process.argv[2];
if (!inputPath) {
  console.error("Usage: node scripts/import-translated-movies.mjs <source-json-path>");
  process.exit(1);
}

const source = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const rules = [
  ["Action", /\b(action|fight|fighting|battle|combat|assassin|warrior|mission|revenge|chase|explosion|heist|rescue)\b/i],
  ["Adventure", /\b(adventure|journey|quest|expedition|explore|treasure|survival)\b/i],
  ["Comedy", /\b(comedy|comic|funny|humou?r|hilarious|satire|parody)\b/i],
  ["Drama", /\b(drama|family conflict|emotional|relationship|struggle|betrayal|tragedy)\b/i],
  ["Horror", /\b(horror|haunted|ghost|demon|supernatural|terrifying|possessed|curse|zombie)\b/i],
  ["Thriller", /\b(thriller|suspense|psychological|conspiracy|hostage|serial killer|tension)\b/i],
  ["Romance", /\b(romance|romantic|love story|fall in love|love affair)\b/i],
  ["Science Fiction", /\b(science fiction|sci[- ]?fi|space|alien|robot|android|time travel|futuristic|cyber)\b/i],
  ["Fantasy", /\b(fantasy|magical|magic|wizard|witch|mythical|dragon|enchanted)\b/i],
  ["Crime", /\b(crime|criminal|gangster|police|detective|murder|robbery|drug cartel)\b/i],
  ["Mystery", /\b(mystery|mysterious|investigation|disappearance|whodunit|hidden secret)\b/i],
  ["Animation", /\b(animation|animated|cartoon)\b/i],
  ["Family", /\b(family film|family-friendly|children|kids|parents and children)\b/i],
  ["Documentary", /\b(documentary|documenting|real-life|true story|based on real events)\b/i],
  ["War", /\b(world war|war film|soldier|military conflict|battlefield|army)\b/i],
  ["History", /\b(historical|history|period drama|biographical|biopic)\b/i],
];
const clean = (value) => typeof value === "string" ? value.trim() : "";
const normalize = (value) => clean(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const seen = new Set();
const records = [];

for (const [sourceKey, item] of Object.entries(source)) {
  const sourceName = clean(item.source).toLowerCase() || (sourceKey.startsWith("castilla_") ? "castilla" : "swahilicinema");
  const sourceId = String(item.castillaId ?? item.source_id ?? sourceKey.replace(/^[^_]+_/, ""));
  const title = clean(item.title);
  const posterUrl = clean(item.posterUrl || item.thumbnailUrl);
  if (!title || !/^https:\/\/[^\s]+$/i.test(posterUrl)) continue;

  const id = `${sourceName}-${sourceId}`;
  if (seen.has(id)) continue;
  seen.add(id);

  const description = clean(item.description);
  const evidence = description && normalize(description) !== normalize(title) ? description : "";
  const genres = rules.filter(([, pattern]) => pattern.test(evidence)).map(([name]) => name);
  if (!genres.length) genres.push("Other");
  const year = clean(String(item.year ?? ""));
  const releaseYear = /^\d{4}$/.test(year) && Number(year) >= 1888 && Number(year) <= 2100 ? year : null;
  const sourceMetadata = {};
  for (const [key, value] of Object.entries(item)) {
    if (/url/i.test(key) || ["parts", "posterUrl", "thumbnailUrl", "title", "description", "source", "year", "castillaId", "source_id", "source_name"].includes(key)) continue;
    if (value === null || value === "" || value === undefined) continue;
    if (["string", "number", "boolean"].includes(typeof value)) sourceMetadata[key] = value;
    else if (Array.isArray(value) && value.every((entry) => ["string", "number"].includes(typeof entry))) sourceMetadata[key] = value;
  }

  records.push({
    id, source: sourceName, sourceId, title, description, alternateTitles: [],
    posterUrl, releaseYear, genres,
    genreEvidence: genres[0] === "Other" ? "unverified" : "description",
    country: clean(item.country), director: clean(item.director),
    cast: clean(item.cast), runtime: clean(item.duration), sourceMetadata,
  });
}

const output = {
  version: 1,
  sourceFile: path.basename(inputPath),
  sourceRecordCount: Object.keys(source).length,
  records,
};
const outputPath = path.resolve("data/translated-movies.json");
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
console.log(JSON.stringify({
  sourceRecords: output.sourceRecordCount,
  importedUniqueMovies: records.length,
  excludedInvalidRecords: output.sourceRecordCount - records.length,
  genreDistribution: records.reduce((counts, movie) => {
    for (const genre of movie.genres) counts[genre] = (counts[genre] ?? 0) + 1;
    return counts;
  }, {}),
}, null, 2));
