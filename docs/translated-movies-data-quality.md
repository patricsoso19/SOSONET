# Translated Movies — source data quality audit

Audit scope: the 440 records in `data/translated-movies.json`.

## Verified structure

- Total records: 440.
- Unique record IDs: 440.
- Source distribution: 246 Castilla records and 194 SwahiliCinema records.
- Verified release years: 194 records.
- Genre field: all 440 records currently contain only `Other` with `genreEvidence: unverified`.

## Missing source metadata

The current dataset does not contain verified values for:

- Country of origin.
- Director.
- Cast.
- Runtime.
- Original or translated audio language.
- Whether a title is dubbed or subtitled.
- Verified genre categories beyond the unclassified `Other` value.

Only one record has a non-empty description that materially differs from its title; the other populated descriptions largely repeat the title or contain non-genre notes. This is not sufficient evidence to populate genre or language filters by inference.

## Application behavior

- Search, source filtering, sorting by title or verified release year, and incremental loading operate on available fields.
- Genre options are limited to values actually present in the dataset; currently this is only `Other / Haijathibitishwa`.
- The UI explicitly states that audio language and dubbing/subtitle format are unverified.
- No watch, download, trailer, dubbing, subtitle, language or availability claims are fabricated.
- The source catalog must be enriched with independently verified metadata before language or genre filters can be populated with additional values.

## Next data requirement

Request an authoritative catalog export that includes a stable record ID, verified genre, original audio language, translated audio language, subtitle language, translation format (dubbed/subtitled), country, release year and licensed playback/availability status. Preserve unknown fields as unknown rather than guessing.
