import catalog from "../../data/translated-movies.json";
import type { MediaSummary } from "@/lib/media-provider/types";
export interface TranslatedMovie {
 id:string; source:string; sourceId:string; title:string; description:string; alternateTitles:string[];
 posterUrl:string; releaseYear:string|null; genres:string[]; genreEvidence:"description"|"unverified";
 country:string; director:string; cast:string; runtime:string;
 sourceMetadata:Record<string,string|number|boolean|string[]|number[]>;
}
const records=(catalog as {records:TranslatedMovie[]}).records;
const genreRules: Array<[string, RegExp]> = [
 ["Action", /\\b(action|fight|fighting|battle|combat|assassin|warrior|mission|revenge|chase|explosion|heist|rescue)\\b/i],
 ["Adventure", /\\b(adventure|journey|quest|expedition|explore|treasure|survival)\\b/i],
 ["Comedy", /\\b(comedy|comic|funny|humou?r|hilarious|satire|parody)\\b/i],
 ["Drama", /\\b(drama|family conflict|emotional|relationship|struggle|betrayal|tragedy)\\b/i],
 ["Horror", /\\b(horror|haunted|ghost|demon|supernatural|terrifying|possessed|curse|zombie)\\b/i],
 ["Thriller", /\\b(thriller|suspense|psychological|conspiracy|hostage|serial killer|tension)\\b/i],
 ["Romance", /\\b(romance|romantic|love story|fall in love|love affair)\\b/i],
 ["Science Fiction", /\\b(science fiction|sci[- ]?fi|space|alien|robot|android|time travel|futuristic|cyber)\\b/i],
 ["Fantasy", /\\b(fantasy|magical|magic|wizard|witch|mythical|dragon|enchanted)\\b/i],
 ["Crime", /\\b(crime|criminal|gangster|police|detective|murder|robbery|drug cartel)\\b/i],
 ["Mystery", /\\b(mystery|mysterious|investigation|disappearance|whodunit|hidden secret)\\b/i],
 ["Animation", /\\b(animation|animated|cartoon)\\b/i],
 ["Family", /\\b(family film|family-friendly|children|kids|parents and children)\\b/i],
 ["Documentary", /\\b(documentary|documenting|real-life|true story|based on real events)\\b/i],
 ["War", /\\b(world war|war film|soldier|military conflict|battlefield|army)\\b/i],
 ["History", /\\b(historical|history|period drama|biographical|biopic)\\b/i],
];

export function classifyTranslatedMovieGenres(description: string, title: string): string[] {
 const evidence = description.trim() && normalizeSearch(description) !== normalizeSearch(title) ? description : "";
 const matches = genreRules.filter(([, pattern]) => pattern.test(evidence)).map(([genre]) => genre);
 return matches.length ? matches : ["Other"];
}

const genreOrder=["Action","Adventure","Comedy","Drama","Horror","Thriller","Romance","Science Fiction","Fantasy","Crime","Mystery","Animation","Family","Documentary","War","History","Other"];
export function getTranslatedMovies():TranslatedMovie[]{return records;}
export function getTranslatedMovieById(id:string):TranslatedMovie|undefined{return records.find(movie=>movie.id===id);}
export function getTranslatedMovieGenres():string[]{const available=new Set(records.flatMap(movie=>movie.genres));return genreOrder.filter(genre=>available.has(genre));}
export function getTranslatedMoviePoster(movie:TranslatedMovie):string{return movie.posterUrl||"/images/poster-fallback.svg";}
function normalizeSearch(value:string):string{return value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();}
function levenshtein(a:string,b:string):number{
 if(a===b)return 0;if(!a.length)return b.length;if(!b.length)return a.length;
 let previous=Array.from({length:b.length+1},(_,index)=>index);
 for(let i=1;i<=a.length;i+=1){const current=[i];for(let j=1;j<=b.length;j+=1){current[j]=Math.min((current[j-1]??0)+1,(previous[j]??i)+1,(previous[j-1]??(i-1))+(a[i-1]===b[j-1]?0:1));}previous=current;}
 return previous[b.length]??Math.max(a.length,b.length);
}
function fuzzyIncludes(value:string,query:string):boolean{
 const normalized=normalizeSearch(value);if(normalized.includes(query))return true;if(query.length<4)return false;
 const tokens=normalized.split(/\s+/).filter(Boolean);
 return query.split(/\s+/).filter(Boolean).every(queryToken=>tokens.some(token=>token.length>=4&&levenshtein(token,queryToken)<=(queryToken.length>=7?2:1)));
}
export function filterTranslatedMovies(input:{genre?:string;query?:string}={}):TranslatedMovie[]{
 const selected=input.genre&&input.genre!=="All Movies"?input.genre:null;const query=normalizeSearch(input.query??"");
 return records.filter(movie=>{if(selected&&!movie.genres.includes(selected))return false;if(!query)return true;return [movie.title,...movie.alternateTitles,...movie.genres,movie.description].some(value=>fuzzyIncludes(value,query));});
}
export function paginateTranslatedMovies<T>(items:T[],page:number,pageSize:number):T[]{const safePage=Math.max(1,Math.floor(page));const size=Math.max(1,Math.min(100,Math.floor(pageSize)));return items.slice((safePage-1)*size,safePage*size);}
export function toTranslatedMediaSummary(movie:TranslatedMovie,index:number):MediaSummary{
 return {id:index+1,mediaType:"movie",title:movie.title,originalTitle:movie.title,overview:movie.description,posterPath:getTranslatedMoviePoster(movie),backdropPath:null,releaseDate:null,releaseYear:movie.releaseYear,rating:0,voteCount:0,popularity:0,originalLanguage:"und",genreIds:[],adult:false,href:`/translated-movies/${encodeURIComponent(movie.id)}`,badgeLabel:"Movies za Kutafsiriwa"};
}
