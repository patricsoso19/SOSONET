import {describe,expect,it} from "vitest";
import {filterTranslatedMovies,getTranslatedMovieById,getTranslatedMovieGenres,getTranslatedMoviePoster,getTranslatedMovies,paginateTranslatedMovies} from "@/lib/translated-movies";
describe("translated movies catalog",()=>{
 it("imports all 440 valid unique source records",()=>{const movies=getTranslatedMovies();expect(movies).toHaveLength(440);expect(new Set(movies.map(movie=>movie.id)).size).toBe(440);});
 it("preserves titles, poster references, source IDs and available years",()=>{const movies=getTranslatedMovies();expect(movies.every(movie=>movie.title.trim().length>0)).toBe(true);expect(movies.every(movie=>/^https:\/\//.test(movie.posterUrl))).toBe(true);expect(movies.every(movie=>movie.sourceId.length>0)).toBe(true);expect(movies.filter(movie=>movie.releaseYear).length).toBe(194);});
 it("does not invent genres when source evidence is absent",()=>{expect(getTranslatedMovies().every(movie=>movie.genres.length>0&&movie.genres.includes("Other"))).toBe(true);expect(getTranslatedMovieGenres()).toEqual(["Other"]);});
 it("combines genre filtering with title search",()=>{expect(filterTranslatedMovies({genre:"Other",query:"sisu"}).length).toBeGreaterThan(0);});
 it("uses a safe fallback when a poster is missing",()=>{const movie={...getTranslatedMovies()[0],posterUrl:""};expect(getTranslatedMoviePoster(movie)).toBe("/images/poster-fallback.svg");});
 it("filters using actual catalog genres",()=>{expect(filterTranslatedMovies({genre:"All Movies"})).toHaveLength(440);expect(filterTranslatedMovies({genre:"Other"})).toHaveLength(440);expect(filterTranslatedMovies({genre:"Action"})).toHaveLength(0);});
 it("searches case-insensitively and by partial title",()=>{expect(filterTranslatedMovies({query:"sisu"}).length).toBeGreaterThan(0);expect(filterTranslatedMovies({query:"SISU"}).length).toBe(filterTranslatedMovies({query:"sisu"}).length);});
 it("supports typo-tolerant title search",()=>{expect(filterTranslatedMovies({query:"sisuu"}).length).toBeGreaterThan(0);});
 it("paginates without duplicate cards",()=>{const movies=getTranslatedMovies();const first=paginateTranslatedMovies(movies,1,36);const second=paginateTranslatedMovies(movies,2,36);expect(first).toHaveLength(36);expect(second).toHaveLength(36);expect(first.some(movie=>second.some(other=>other.id===movie.id))).toBe(false);});
 it("resolves detail records and posters",()=>{expect(getTranslatedMovieById("castilla-100")?.title).toBe("SISU");expect(getTranslatedMoviePoster(getTranslatedMovies()[0])).toMatch(/^https:\/\//);expect(getTranslatedMovieById("missing")).toBeUndefined();});
 it("does not expose expired video or download URLs",()=>{for(const movie of getTranslatedMovies())expect(JSON.stringify(movie)).not.toMatch(/downloadUrl|watchUrl|videoUrl|trailerUrl|X-Amz-Signature/i);});
});
