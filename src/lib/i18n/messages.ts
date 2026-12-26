export type Locale = "en" | "sw" | "fr" | "es" | "pt" | "de" | "ar";

export const LOCALE_COOKIE_NAME = "sosonet.locale";
export const LOCALE_STORAGE_KEY = "sosonet.locale";
export const THEME_STORAGE_KEY = "sosonet.theme";

export const LOCALE_META: Record<
  Locale,
  { label: string; nativeName: string; dir: "ltr" | "rtl"; tmdbLang: string }
> = {
  en: { label: "EN", nativeName: "English", dir: "ltr", tmdbLang: "en-US" },
  sw: { label: "SW", nativeName: "Kiswahili", dir: "ltr", tmdbLang: "sw-TZ" },
  fr: { label: "FR", nativeName: "Français", dir: "ltr", tmdbLang: "fr-FR" },
  es: { label: "ES", nativeName: "Español", dir: "ltr", tmdbLang: "es-ES" },
  pt: { label: "PT", nativeName: "Português", dir: "ltr", tmdbLang: "pt-PT" },
  de: { label: "DE", nativeName: "Deutsch", dir: "ltr", tmdbLang: "de-DE" },
  ar: { label: "AR", nativeName: "العربية", dir: "rtl", tmdbLang: "ar-SA" },
};

export const SUPPORTED_LOCALES = Object.keys(LOCALE_META) as Locale[];

export function isSupportedLocale(value: string | null | undefined): value is Locale {
  return Boolean(value && value in LOCALE_META);
}

export function getTmdbLanguageForLocale(locale: Locale): string {
  return LOCALE_META[locale].tmdbLang;
}

export interface UiMessages {
  // Navigation
  navDiscover: string;
  navMovies: string;
  navTv: string;
  navReels: string;
  navLibrary: string;
  primaryNavAria: string;
  mobileNavAria: string;
  // Header & controls
  searchPlaceholder: string;
  searchButtonLabel: string;
  searchAriaLabel: string;
  searchClearLabel: string;
  switchToLightTheme: string;
  switchToDarkTheme: string;
  languageAriaLabel: string;
  accountMenuAriaLabel: string;
  openSearchAriaLabel: string;
  closeSearchAriaLabel: string;
  // Common / badges
  featured: string;
  movieBadge: string;
  seriesBadge: string;
  tvShowBadge: string;
  kDramaBadge: string;
  comingSoon: string;
  viewAll: string;
  loading: string;
  retry: string;
  resetFilters: string;
  backToSeries: string;
  all: string;
  people: string;
  titles: string;
  // Hero
  watchTrailer: string;
  moreDetails: string;
  prevSlide: string;
  nextSlide: string;
  featuredSlideshowAria: string;
  // Home sections
  homeComingSoonTitle: string;
  homeComingSoonSubtitle: string;
  homeTrendingMoviesTitle: string;
  homeTrendingMoviesSubtitle: string;
  homeTrendingSeriesTitle: string;
  homeTrendingSeriesSubtitle: string;
  homeTrendingKDramaTitle: string;
  homeTrendingKDramaSubtitle: string;
  homeTrendingTvShowsTitle: string;
  homeTrendingTvShowsSubtitle: string;
  homeUnavailableTitle: string;
  homeUnavailableDesc: string;
  // Footer
  footerTagline: string;
  footerExplore: string;
  footerPersonal: string;
  footerPlatform: string;
  footerAbout: string;
  footerSearch: string;
  footerMyAccount: string;
  footerWatchlist: string;
  footerFavorites: string;
  footerViewingHistory: string;
  footerTmdbNote: string;
  // Auth / profile menu
  signIn: string;
  createAccount: string;
  signOut: string;
  profile: string;
  myProfile: string;
  myWatchlist: string;
  myFavorites: string;
  myLibrary: string;
  preferences: string;
  accountSettings: string;
  continueWatching: string;
  sosonetMember: string;
  welcomeBack: string;
  signInSubtitle: string;
  createAccountTitle: string;
  createAccountSubtitle: string;
  orEmail: string;
  emailAddress: string;
  password: string;
  confirmPassword: string;
  fullName: string;
  forgotPassword: string;
  newToSosonet: string;
  alreadyHaveAccount: string;
  continueWithGoogle: string;
  continueWithApple: string;
  continueWithPhone: string;
  // Library buttons & page
  watchlistBtn: string;
  inWatchlistBtn: string;
  favoriteBtn: string;
  favoritedBtn: string;
  addToWatchlistAria: string;
  removeFromWatchlistAria: string;
  libraryTitle: string;
  librarySubtitle: string;
  libraryRecentlyViewed: string;
  libraryClear: string;
  libraryLoading: string;
  libraryEmptyTitle: string;
  libraryEmptyDesc: string;
  browseMovies: string;
  browseTvShows: string;
  removeItemAria: string;
  // Search & request
  searchTitle: string;
  searchPrompt: string;
  searchHintKeys: string;
  searching: string;
  searchUnavailableTitle: string;
  searchUnavailableDesc: string;
  searchNoResultsTitle: string;
  searchNoResultsDesc: string;
  searchViewAllFor: string;
  searchLoadingMore: string;
  searchLoadMoreError: string;
  searchEndOfResults: string;
  searchTryAgainShort: string;
  requestTitleBtn: string;
  requestingBtn: string;
  requestErrorDefault: string;
  // Browse filters & headings
  exploreMoviesTitle: string;
  exploreTvTitle: string;
  exploreSubtitle: string;
  kDramaSubtitle: string;
  tvShowsSubtitle: string;
  movies2026Title: string;
  movies2026Subtitle: string;
  categoriesAndFilters: string;
  only2026Plus: string;
  sortMostPopular: string;
  sortHighestRated: string;
  sortNewestReleases: string;
  sortOldestReleases: string;
  sortNewestPremieres: string;
  sortOldestPremieres: string;
  allYears: string;
  allCountries: string;
  allLanguages: string;
  anyRating: string;
  ratingMasterpiece: string;
  ratingGreat: string;
  ratingGood: string;
  ratingWatchable: string;
  allGenres: string;
  noMatchingTitlesTitle: string;
  noMatchingTitlesDesc: string;
  // Movie / TV details & Trailer
  officialTrailer: string;
  trailerUnavailableTitle: string;
  trailerUnavailableDesc: string;
  playTrailerAria: string;
  watchNow: string;
  downloadMovie: string;
  downloadSeries: string;
  downloadEpisode: string;
  watchAndDownload: string;
  verifiedLinksDesc: string;
  noVerifiedLinksDesc: string;
  seriesWatchHelperMulti: string;
  seriesWatchHelperSingle: string;
  browseSeasonsBtn: string;
  openEpisodesBtn: string;
  downloadStarting: string;
  episodeLinkUnavailable: string;
  movieInformation: string;
  seriesInformation: string;
  seasonsTitle: string;
  episodesTitle: string;
  seasonSingular: string;
  seasonPlural: string;
  episodeSingular: string;
  episodePlural: string;
  releaseDateLabel: string;
  firstAiredLabel: string;
  lastAiredLabel: string;
  statusLabel: string;
  statusReleased: string;
  languageLabel: string;
  countryLabel: string;
  networksLabel: string;
  budgetLabel: string;
  revenueLabel: string;
  keyCrewLabel: string;
  createdByLabel: string;
  topCastTitle: string;
  seriesCastTitle: string;
  similarMoviesTitle: string;
  recommendedTitle: string;
  moreLikeThisTitle: string;
  partOfCollectionLabel: string;
  exploreCollectionDesc: string;
  noEpisodesYetTitle: string;
  noEpisodesYetDesc: string;
  selectSeasonLabel: string;
  translationFallbackNotice: string;
  // Reels
  reelsAll: string;
  reelsTitle: string;
  reelsSubtitle: string;
  reelsEmptyTitle: string;
  reelsEmptyDesc: string;
  reelsLike: string;
  reelsUnlike: string;
  reelsComments: string;
  reelsSave: string;
  reelsSaved: string;
  reelsShare: string;
  reelsMute: string;
  reelsUnmute: string;
  reelsAddComment: string;
  reelsPostComment: string;
  reelsNoComments: string;
  reelsSignInHint: string;
  reelsDeleteComment: string;
  reelsUnavailable: string;
  reelsOpenMovie: string;
  reelsLoading: string;
  reelsBackToAll: string;
  // AI Assistant
  aiSubtitle: string;
  aiWelcome: string;
  aiPlaceholder: string;
  aiClearChat: string;
  aiSend: string;
  aiClose: string;
  aiMinimize: string;
  aiOpenAria: string;
  aiUnavailableError: string;
  aiFallbackBadge: string;
  aiPromptRecommend: string;
  aiPromptAction: string;
  aiPromptHorror: string;
  aiPromptReels: string;
}

const EN_MESSAGES: UiMessages = {
  navDiscover: "Discover",
  navMovies: "Movies",
  navTv: "TV Shows",
  navReels: "Reels",
  navLibrary: "Library",
  primaryNavAria: "Primary navigation",
  mobileNavAria: "Mobile bottom navigation",
  searchPlaceholder: "Search movies, TV shows, actors...",
  searchButtonLabel: "Search",
  searchAriaLabel: "Search movies and TV shows",
  searchClearLabel: "Clear search",
  switchToLightTheme: "Switch to light theme",
  switchToDarkTheme: "Switch to dark theme",
  languageAriaLabel: "Website language",
  accountMenuAriaLabel: "Profile and account menu",
  openSearchAriaLabel: "Open search",
  closeSearchAriaLabel: "Close search",
  featured: "Featured",
  movieBadge: "Movie",
  seriesBadge: "Series",
  tvShowBadge: "TV Show",
  kDramaBadge: "K-Drama",
  comingSoon: "Coming Soon",
  viewAll: "View all",
  loading: "Loading...",
  retry: "Retry",
  resetFilters: "Reset Filters",
  backToSeries: "Back to Series",
  all: "All",
  people: "People",
  titles: "Titles",
  watchTrailer: "Watch Trailer",
  moreDetails: "More Details",
  prevSlide: "Previous spotlight",
  nextSlide: "Next spotlight",
  featuredSlideshowAria: "Featured spotlight slideshow",
  homeComingSoonTitle: "Coming Soon",
  homeComingSoonSubtitle: "Upcoming releases within the next 60 days and theatrical titles awaiting digital release",
  homeTrendingMoviesTitle: "Trending Movies",
  homeTrendingMoviesSubtitle: "Top-curated films from 2026 onward, ranked by rating, popularity, and artwork",
  homeTrendingSeriesTitle: "Trending Series",
  homeTrendingSeriesSubtitle: "Top-curated scripted TV series released from 2026 onward",
  homeTrendingKDramaTitle: "Trending K-Drama",
  homeTrendingKDramaSubtitle: "Top-curated Korean dramas released from 2026 onward",
  homeTrendingTvShowsTitle: "Trending TV Shows",
  homeTrendingTvShowsSubtitle: "Top-curated reality, talk, news, and variety shows from 2026 onward",
  homeUnavailableTitle: "Discovery feed unavailable",
  homeUnavailableDesc: "Unable to load live discovery feeds right now. Please try again shortly.",
  footerTagline:
    "A global cinematic movie, series, K-Drama, and Reels discovery platform featuring official trailers, multilingual AI, and personalized watchlists.",
  footerExplore: "Explore",
  footerPersonal: "Personal",
  footerPlatform: "Platform",
  footerAbout: "About & Attribution",
  footerSearch: "Search",
  footerMyAccount: "My Account",
  footerWatchlist: "Watchlist",
  footerFavorites: "Favorites",
  footerViewingHistory: "Viewing History",
  footerTmdbNote: "This product uses the TMDB API but is not endorsed or certified by TMDB.",
  signIn: "Sign In",
  createAccount: "Create Account",
  signOut: "Sign Out",
  profile: "Profile",
  myProfile: "My Profile",
  myWatchlist: "My Watchlist",
  myFavorites: "My Favorites",
  myLibrary: "My Library",
  preferences: "Preferences",
  accountSettings: "Account Settings",
  continueWatching: "Continue Watching",
  sosonetMember: "SosoNet Member",
  welcomeBack: "Welcome back",
  signInSubtitle: "Sign in to access your Watchlist, History, and personalized recommendations.",
  createAccountTitle: "Create your SosoNet account",
  createAccountSubtitle: "Save watchlists, track progress, and personalize your movie & series discovery.",
  orEmail: "or email",
  emailAddress: "Email address",
  password: "Password",
  confirmPassword: "Confirm password",
  fullName: "Full name",
  forgotPassword: "Forgot password?",
  newToSosonet: "New to SosoNet?",
  alreadyHaveAccount: "Already have an account?",
  continueWithGoogle: "Continue with Google",
  continueWithApple: "Continue with Apple",
  continueWithPhone: "Continue with Phone (+255 / Int'l)",
  watchlistBtn: "Watchlist",
  inWatchlistBtn: "In Watchlist",
  favoriteBtn: "Favorite",
  favoritedBtn: "Favorited",
  addToWatchlistAria: "Add to watchlist",
  removeFromWatchlistAria: "Remove from watchlist",
  libraryTitle: "My Library",
  librarySubtitle: "Your saved movies, TV shows, favorites, and viewing history.",
  libraryRecentlyViewed: "Recently Viewed",
  libraryClear: "Clear",
  libraryLoading: "Loading your library...",
  libraryEmptyTitle: "This list is empty",
  libraryEmptyDesc: "Explore trending movies and TV shows to bookmark titles you want to track.",
  browseMovies: "Browse Movies",
  browseTvShows: "Browse TV Shows",
  removeItemAria: "Remove item",
  searchTitle: "Search",
  searchPrompt: "Type at least 2 characters to search across movies, TV series, and people.",
  searchHintKeys: "Use Arrow keys to navigate and Enter to open.",
  searching: "Searching SosoNet...",
  searchUnavailableTitle: "Search service is temporarily unavailable.",
  searchUnavailableDesc: "We couldn't reach the search service right now. Please try again in a moment.",
  searchNoResultsTitle: "No matching movie or series found.",
  searchNoResultsDesc: "This title is not currently available in the SosoNet catalog.",
  searchViewAllFor: "View all results for",
  searchLoadingMore: "Loading more results...",
  searchLoadMoreError: "Couldn't load more search results right now.",
  searchEndOfResults: "You've reached the end of available results.",
  searchTryAgainShort: "Please try again in a moment.",
  requestTitleBtn: "Request title",
  requestingBtn: "Requesting...",
  requestErrorDefault: "Unable to submit request right now.",
  exploreMoviesTitle: "Explore Movies",
  exploreTvTitle: "Explore TV Shows",
  exploreSubtitle: "Filter by genre, country, release year, language, and rating.",
  kDramaSubtitle: "Popular Korean dramas, romances, thrillers, and trending series from South Korea.",
  tvShowsSubtitle: "Reality, talk, news, variety, and non-scripted television shows.",
  movies2026Title: "2026+ Movies",
  movies2026Subtitle: "Discover films released from 2026 onward, sorted and filtered to your taste.",
  categoriesAndFilters: "Categories & Filters",
  only2026Plus: "2026+ Only",
  sortMostPopular: "Most Popular",
  sortHighestRated: "Highest Rated",
  sortNewestReleases: "Newest Releases",
  sortOldestReleases: "Oldest Releases",
  sortNewestPremieres: "Newest Premieres",
  sortOldestPremieres: "Oldest Premieres",
  allYears: "All Years",
  allCountries: "All Countries",
  allLanguages: "All Languages",
  anyRating: "Any Rating",
  ratingMasterpiece: "8.0+ Masterpiece",
  ratingGreat: "7.0+ Great",
  ratingGood: "6.0+ Good",
  ratingWatchable: "5.0+ Watchable",
  allGenres: "All Genres",
  noMatchingTitlesTitle: "No matching titles",
  noMatchingTitlesDesc: "Try clearing one or more filters to broaden your discovery results.",
  officialTrailer: "Official Trailer",
  trailerUnavailableTitle: "Official trailer is not available yet.",
  trailerUnavailableDesc: "SosoNet displays only verified official trailers when released.",
  playTrailerAria: "Play official trailer",
  watchNow: "Watch Now",
  downloadMovie: "Download Movie",
  downloadSeries: "Download Series",
  downloadEpisode: "Download",
  watchAndDownload: "Watch & Download",
  verifiedLinksDesc: "Verified playback and download options for this title.",
  noVerifiedLinksDesc: "Verified streaming and download links are not available yet. Check back soon.",
  seriesWatchHelperMulti: "Choose a season below, then select any episode to watch or download.",
  seriesWatchHelperSingle: "Open Season 1 to view all episodes and choose Watch Now or Download.",
  browseSeasonsBtn: "Browse Seasons",
  openEpisodesBtn: "Open Episodes",
  downloadStarting: "Starting verified download...",
  episodeLinkUnavailable: "Playback or download link is not available for this episode yet.",
  movieInformation: "Movie Information",
  seriesInformation: "Series Information",
  seasonsTitle: "Seasons",
  episodesTitle: "Episodes",
  seasonSingular: "Season",
  seasonPlural: "Seasons",
  episodeSingular: "Episode",
  episodePlural: "Episodes",
  releaseDateLabel: "Release Date",
  firstAiredLabel: "First Aired",
  lastAiredLabel: "Last Aired",
  statusLabel: "Status",
  statusReleased: "Released",
  languageLabel: "Language",
  countryLabel: "Country",
  networksLabel: "Networks",
  budgetLabel: "Budget",
  revenueLabel: "Revenue",
  keyCrewLabel: "Key Crew",
  createdByLabel: "Created By",
  topCastTitle: "Top Cast",
  seriesCastTitle: "Series Cast",
  similarMoviesTitle: "Similar Movies",
  recommendedTitle: "Recommended For You",
  moreLikeThisTitle: "More Like This",
  partOfCollectionLabel: "Part of a Collection",
  exploreCollectionDesc: "Explore every film in this franchise",
  noEpisodesYetTitle: "No episodes listed yet",
  noEpisodesYetDesc: "Episode information will appear here once announced.",
  selectSeasonLabel: "Switch Season",
  translationFallbackNotice: "Original language text shown where a translation is not yet provided.",
  reelsAll: "ALL",
  reelsTitle: "SosoNet Reels",
  reelsSubtitle: "Vertical 9:16 social videos by genre",
  reelsEmptyTitle: "No short videos in this genre yet",
  reelsEmptyDesc: "Creator-uploaded and curated short-form videos will appear here when available.",
  reelsLike: "Like",
  reelsUnlike: "Unlike",
  reelsComments: "Comments",
  reelsSave: "Save",
  reelsSaved: "Saved",
  reelsShare: "Share",
  reelsMute: "Mute",
  reelsUnmute: "Unmute",
  reelsAddComment: "Add a comment...",
  reelsPostComment: "Post",
  reelsNoComments: "No comments yet. Start the conversation!",
  reelsSignInHint: "Sign in to sync your likes, saved reels, and comments across devices.",
  reelsDeleteComment: "Delete comment",
  reelsUnavailable: "This short video is currently unavailable for playback.",
  reelsOpenMovie: "Open Movie Details",
  reelsLoading: "Loading reels...",
  reelsBackToAll: "Show All Reels",
  aiSubtitle: "Multilingual movie assistant",
  aiWelcome:
    "Hi! I'm SosoNet AI. Ask me in English, Kiswahili, French, Spanish, Portuguese, German, or Arabic about movies, series, trailers, Reels, or downloads.",
  aiPlaceholder: "Ask SosoNet AI in any language...",
  aiClearChat: "Clear conversation",
  aiSend: "Send message",
  aiClose: "Close SosoNet AI",
  aiMinimize: "Minimize SosoNet AI",
  aiOpenAria: "Open SosoNet AI assistant",
  aiUnavailableError: "SosoNet AI is temporarily unavailable right now. Please try again later.",
  aiFallbackBadge: "Catalog mode (no LLM key configured)",
  aiPromptRecommend: "Recommend a movie for tonight",
  aiPromptAction: "Best action movies right now",
  aiPromptHorror: "Any new horror movies?",
  aiPromptReels: "How do I watch Reels or download?",
};

const SW_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "Gundua",
  navMovies: "Filamu",
  navTv: "Tamthilia",
  navReels: "Reels",
  navLibrary: "Maktaba",
  primaryNavAria: "Menyu kuu",
  mobileNavAria: "Menyu ya chini ya simu",
  searchPlaceholder: "Tafuta filamu, tamthilia, waigizaji...",
  searchButtonLabel: "Tafuta",
  searchAriaLabel: "Tafuta filamu na tamthilia",
  searchClearLabel: "Futa utafutaji",
  switchToLightTheme: "Badili kwenda mwonekano wa mwanga",
  switchToDarkTheme: "Badili kwenda mwonekano wa giza",
  languageAriaLabel: "Lugha ya tovuti",
  accountMenuAriaLabel: "Menyu ya wasifu na akaunti",
  openSearchAriaLabel: "Fungua utafutaji",
  closeSearchAriaLabel: "Funga utafutaji",
  featured: "Maalum",
  movieBadge: "Filamu",
  seriesBadge: "Series",
  tvShowBadge: "Kipindi cha TV",
  kDramaBadge: "K-Drama",
  comingSoon: "Inakuja Hivi Karibuni",
  viewAll: "Tazama zote",
  loading: "Inapakia...",
  retry: "Jaribu tena",
  resetFilters: "Ondoa Vichujio",
  backToSeries: "Rudi kwenye Series",
  all: "Zote",
  people: "Watu",
  titles: "Majina",
  watchTrailer: "Tazama Trela",
  moreDetails: "Maelezo Zaidi",
  prevSlide: "Picha iliyopita",
  nextSlide: "Picha inayofuata",
  featuredSlideshowAria: "Filamu na series maalum",
  homeComingSoonTitle: "Zinakuja Hivi Karibuni",
  homeComingSoonSubtitle: "Filamu na series zinazotarajiwa kutoka ndani ya siku 60 zijazo",
  homeTrendingMoviesTitle: "Filamu Zinazovuma",
  homeTrendingMoviesSubtitle: "Filamu bora za kuanzia mwaka 2026 zilizopangwa kwa ubora na umaarufu",
  homeTrendingSeriesTitle: "Series Zinazovuma",
  homeTrendingSeriesSubtitle: "Tamthilia na series bora zilizoanza kutoka mwaka 2026",
  homeTrendingKDramaTitle: "K-Drama Zinazovuma",
  homeTrendingKDramaSubtitle: "Tamthilia bora za Korea Kusini za kuanzia mwaka 2026",
  homeTrendingTvShowsTitle: "Vipindi vya TV Vinavyovuma",
  homeTrendingTvShowsSubtitle: "Vipindi vya burudani, mijadala na habari vya mwaka 2026",
  homeUnavailableTitle: "Orodha haipatikani kwa sasa",
  homeUnavailableDesc: "Imeshindikana kupakia maudhui kwa sasa. Tafadhali jaribu tena baadaye.",
  footerTagline:
    "Jukwaa la kimataifa la kugundua filamu, series, K-Drama na Reels lenye trela rasmi, AI ya lugha nyingi na orodha binafsi.",
  footerExplore: "Gundua",
  footerPersonal: "Binafsi",
  footerPlatform: "Jukwaa",
  footerAbout: "Kuhusu & Taarifa",
  footerSearch: "Tafuta",
  footerMyAccount: "Akaunti Yangu",
  footerWatchlist: "Orodha ya Kutazama",
  footerFavorites: "Vipendwa",
  footerViewingHistory: "Historia ya Kutazama",
  footerTmdbNote: "Bidhaa hii inatumia TMDB API lakini haijaidhinishwa au kuthibitishwa na TMDB.",
  signIn: "Ingia",
  createAccount: "Fungua Akaunti",
  signOut: "Toka",
  profile: "Wasifu",
  myProfile: "Wasifu Wangu",
  myWatchlist: "Orodha Yangu",
  myFavorites: "Vipendwa Vyangu",
  myLibrary: "Maktaba Yangu",
  preferences: "Mapendeleo",
  accountSettings: "Mipangilio ya Akaunti",
  continueWatching: "Endelea Kutazama",
  sosonetMember: "Mwanachama wa SosoNet",
  welcomeBack: "Karibu tena",
  signInSubtitle: "Ingia ili kufikia Orodha yako, Historia na mapendekezo binafsi.",
  createAccountTitle: "Fungua akaunti yako ya SosoNet",
  createAccountSubtitle: "Hifadhi orodha, fuatilia ulipoishia na pata mapendekezo maalum.",
  orEmail: "au barua pepe",
  emailAddress: "Barua pepe",
  password: "Nywila",
  confirmPassword: "Thibitisha nywila",
  fullName: "Jina kamili",
  forgotPassword: "Umesahau nywila?",
  newToSosonet: "Mgeni kwenye SosoNet?",
  alreadyHaveAccount: "Una akaunti tayari?",
  continueWithGoogle: "Endelea na Google",
  continueWithApple: "Endelea na Apple",
  continueWithPhone: "Endelea na Simu (+255 / Kimataifa)",
  watchlistBtn: "Orodha",
  inWatchlistBtn: "Kwenye Orodha",
  favoriteBtn: "Pendwa",
  favoritedBtn: "Imependwa",
  addToWatchlistAria: "Ongeza kwenye orodha ya kutazama",
  removeFromWatchlistAria: "Ondoa kwenye orodha ya kutazama",
  libraryTitle: "Maktaba Yangu",
  librarySubtitle: "Filamu, series, vipendwa na historia yako ya kutazama.",
  libraryRecentlyViewed: "Ulizotazama Hivi Karibuni",
  libraryClear: "Futa",
  libraryLoading: "Inapakia maktaba yako...",
  libraryEmptyTitle: "Orodha hii haina kitu",
  libraryEmptyDesc: "Gundua filamu na tamthilia zinazovuma ili kuhifadhi unazopenda.",
  browseMovies: "Vinjari Filamu",
  browseTvShows: "Vinjari Tamthilia",
  removeItemAria: "Ondoa kipengee",
  searchTitle: "Tafuta",
  searchPrompt: "Andika angalau herufi 2 kutafuta filamu, series na waigizaji.",
  searchHintKeys: "Tumia vitufe vya mishale kuchagua na Enter kufungua.",
  searching: "Inatafuta kwenye SosoNet...",
  searchUnavailableTitle: "Huduma ya utafutaji haipatikani kwa sasa.",
  searchUnavailableDesc: "Imeshindikana kufikia huduma ya utafutaji. Tafadhali jaribu tena baadaye.",
  searchNoResultsTitle: "Hakuna filamu au series iliyopatikana.",
  searchNoResultsDesc: "Kichwa hiki hakipatikani kwenye orodha ya SosoNet kwa sasa.",
  searchViewAllFor: "Tazama matokeo yote ya",
  searchLoadingMore: "Inapakia matokeo zaidi...",
  searchLoadMoreError: "Imeshindikana kupakia matokeo zaidi.",
  searchEndOfResults: "Umefika mwisho wa matokeo yote.",
  searchTryAgainShort: "Tafadhali jaribu tena baada ya muda mfupi.",
  requestTitleBtn: "Omba kichwa hiki",
  requestingBtn: "Inatuma ombi...",
  requestErrorDefault: "Imeshindikana kutuma ombi kwa sasa.",
  exploreMoviesTitle: "Gundua Filamu",
  exploreTvTitle: "Gundua Tamthilia na Series",
  exploreSubtitle: "Chuja kwa aina, nchi, mwaka, lugha na kiwango cha ubora.",
  kDramaSubtitle: "Tamthilia maarufu za Korea Kusini — mapenzi, vichekesho na taharuki.",
  tvShowsSubtitle: "Vipindi vya uhalisia, mijadala, habari na burudani ya TV.",
  movies2026Title: "Filamu za 2026+",
  movies2026Subtitle: "Gundua filamu zote zilizotoka kuanzia mwaka 2026.",
  categoriesAndFilters: "Aina & Vichujio",
  only2026Plus: "2026+ Pekee",
  sortMostPopular: "Maarufu Zaidi",
  sortHighestRated: "Ubora wa Juu",
  sortNewestReleases: "Mpya Zaidi",
  sortOldestReleases: "Za Zamani Zaidi",
  sortNewestPremieres: "Zilizoanza Karibuni",
  sortOldestPremieres: "Zilizoanza Zamani",
  allYears: "Miaka Yote",
  allCountries: "Nchi Zote",
  allLanguages: "Lugha Zote",
  anyRating: "Kiwango Chochote",
  ratingMasterpiece: "8.0+ Bora Sana",
  ratingGreat: "7.0+ Nzuri Sana",
  ratingGood: "6.0+ Nzuri",
  ratingWatchable: "5.0+ Ya Kawaida",
  allGenres: "Aina Zote",
  noMatchingTitlesTitle: "Hakuna matokeo yanayolingana",
  noMatchingTitlesDesc: "Jaribu kuondoa baadhi ya vichujio ili kuona matokeo zaidi.",
  officialTrailer: "Trela Rasmi",
  trailerUnavailableTitle: "Trela rasmi bado haipatikani.",
  trailerUnavailableDesc: "SosoNet huonyesha trela rasmi zilizothibitishwa pekee.",
  playTrailerAria: "Cheza trela rasmi",
  watchNow: "Tazama Sasa",
  downloadMovie: "Pakua Filamu",
  downloadSeries: "Pakua Series",
  downloadEpisode: "Pakua",
  watchAndDownload: "Tazama & Pakua",
  verifiedLinksDesc: "Viungo vilivyothibitishwa vya kutazama na kupakua.",
  noVerifiedLinksDesc: "Viungo vya kutazama na kupakua bado havijapatikana. Rudi hivi karibuni.",
  seriesWatchHelperMulti: "Chagua msimu hapa chini, kisha chagua kipindi unachotaka kutazama au kupakua.",
  seriesWatchHelperSingle: "Fungua Msimu wa 1 ili kuona vipindi vyote na kuchagua Tazama Sasa au Pakua.",
  browseSeasonsBtn: "Chagua Msimu",
  openEpisodesBtn: "Tazama Vipindi",
  downloadStarting: "Inaanza kupakua...",
  episodeLinkUnavailable: "Kiungo cha kutazama au kupakua kipindi hiki bado hakipatikani.",
  movieInformation: "Taarifa za Filamu",
  seriesInformation: "Taarifa za Series",
  seasonsTitle: "Misimu",
  episodesTitle: "Vipindi",
  seasonSingular: "Msimu",
  seasonPlural: "Misimu",
  episodeSingular: "Kipindi",
  episodePlural: "Vipindi",
  releaseDateLabel: "Tarehe ya Kutoka",
  firstAiredLabel: "Ilianza Kuonyeshwa",
  lastAiredLabel: "Mara ya Mwisho",
  statusLabel: "Hali",
  statusReleased: "Imetoka",
  languageLabel: "Lugha",
  countryLabel: "Nchi",
  networksLabel: "Mitandao / TV",
  budgetLabel: "Bajeti",
  revenueLabel: "Mapato",
  keyCrewLabel: "Watayarishaji Wakuu",
  createdByLabel: "Imeundwa Na",
  topCastTitle: "Waigizaji Wakuu",
  seriesCastTitle: "Waigizaji wa Series",
  similarMoviesTitle: "Filamu Zinazofanana",
  recommendedTitle: "Mapendekezo Kwako",
  moreLikeThisTitle: "Nyingine Kama Hii",
  partOfCollectionLabel: "Sehemu ya Mkusanyiko",
  exploreCollectionDesc: "Tazama filamu zote kwenye mkusanyiko huu",
  noEpisodesYetTitle: "Hakuna vipindi vilivyoorodheshwa bado",
  noEpisodesYetDesc: "Taarifa za vipindi zitaonekana hapa zitakapotangazwa.",
  selectSeasonLabel: "Badili Msimu",
  translationFallbackNotice: "Maelezo ya lugha asili yanaonyeshwa ambapo tafsiri bado haipo.",
  reelsAll: "ZOTE",
  reelsTitle: "SosoNet Reels",
  reelsSubtitle: "Video fupi wima za kijamii kwa aina",
  reelsEmptyTitle: "Hakuna video fupi katika aina hii bado",
  reelsEmptyDesc: "Video fupi za watayarishi na zilizochaguliwa zitaonekana hapa zitakapopatikana.",
  reelsLike: "Penda",
  reelsUnlike: "Ondoa kupenda",
  reelsComments: "Maoni",
  reelsSave: "Hifadhi",
  reelsSaved: "Imehifadhiwa",
  reelsShare: "Shiriki",
  reelsMute: "Zima sauti",
  reelsUnmute: "Washa sauti",
  reelsAddComment: "Andika maoni...",
  reelsPostComment: "Tuma",
  reelsNoComments: "Hakuna maoni bado. Anza mazungumzo!",
  reelsSignInHint: "Ingia ili kuhifadhi vipendwa na maoni yako kwenye vifaa vyote.",
  reelsDeleteComment: "Futa maoni",
  reelsUnavailable: "Klipu hii haipatikani kwa sasa.",
  reelsOpenMovie: "Fungua Ukurasa wa Filamu",
  reelsLoading: "Inapakia reels...",
  reelsBackToAll: "Onyesha Reels Zote",
  aiSubtitle: "Msaidizi wa filamu wa lugha nyingi",
  aiWelcome:
    "Habari! Mimi ni SosoNet AI. Niulize kwa Kiswahili, Kiingereza au lugha nyingine kuhusu filamu, series, trela, Reels au kupakua.",
  aiPlaceholder: "Uliza SosoNet AI kwa Kiswahili...",
  aiClearChat: "Futa mazungumzo",
  aiSend: "Tuma ujumbe",
  aiClose: "Funga SosoNet AI",
  aiMinimize: "Punguza SosoNet AI",
  aiOpenAria: "Fungua msaidizi wa SosoNet AI",
  aiUnavailableError: "SosoNet AI haipatikani kwa sasa. Tafadhali jaribu tena baadaye.",
  aiFallbackBadge: "Hali ya katalogi (hakuna ufunguo wa AI)",
  aiPromptRecommend: "Nipendekezee filamu ya leo usiku",
  aiPromptAction: "Nataka filamu kali za action",
  aiPromptHorror: "Je, kuna horror movie mpya?",
  aiPromptReels: "Nitatazamaje Reels au kupakua?",
};

const FR_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "Découvrir",
  navMovies: "Films",
  navTv: "Séries",
  navReels: "Reels",
  navLibrary: "Bibliothèque",
  primaryNavAria: "Navigation principale",
  mobileNavAria: "Navigation mobile",
  searchPlaceholder: "Rechercher films, séries, acteurs...",
  searchButtonLabel: "Rechercher",
  searchAriaLabel: "Rechercher des films et séries",
  searchClearLabel: "Effacer la recherche",
  switchToLightTheme: "Passer au thème clair",
  switchToDarkTheme: "Passer au thème sombre",
  languageAriaLabel: "Langue du site",
  accountMenuAriaLabel: "Menu du profil",
  openSearchAriaLabel: "Ouvrir la recherche",
  closeSearchAriaLabel: "Fermer la recherche",
  featured: "À la une",
  movieBadge: "Film",
  seriesBadge: "Série",
  tvShowBadge: "Émission",
  comingSoon: "Bientôt disponible",
  viewAll: "Tout voir",
  loading: "Chargement...",
  retry: "Réessayer",
  resetFilters: "Réinitialiser",
  backToSeries: "Retour à la série",
  all: "Tous",
  people: "Personnes",
  titles: "Titres",
  watchTrailer: "Voir la bande-annonce",
  moreDetails: "Plus de détails",
  homeComingSoonTitle: "Bientôt disponible",
  homeComingSoonSubtitle: "Sorties à venir dans les 60 prochains jours et titres en salle",
  homeTrendingMoviesTitle: "Films tendances",
  homeTrendingMoviesSubtitle: "Sélection des meilleurs films depuis 2026",
  homeTrendingSeriesTitle: "Séries tendances",
  homeTrendingSeriesSubtitle: "Séries populaires sorties depuis 2026",
  homeTrendingKDramaTitle: "K-Dramas tendances",
  homeTrendingKDramaSubtitle: "Sélection de dramas coréens sortis depuis 2026",
  homeTrendingTvShowsTitle: "Émissions TV tendances",
  homeTrendingTvShowsSubtitle: "Émissions, divertissements et talk-shows de 2026",
  footerTagline:
    "Plateforme mondiale de découverte de films, séries, K-Dramas et Reels avec bandes-annonces officielles et IA multilingue.",
  footerExplore: "Explorer",
  footerPersonal: "Personnel",
  footerPlatform: "Plateforme",
  footerAbout: "À propos & Crédits",
  footerSearch: "Recherche",
  footerMyAccount: "Mon compte",
  footerWatchlist: "Ma liste",
  footerFavorites: "Favoris",
  footerViewingHistory: "Historique",
  signIn: "Connexion",
  createAccount: "Créer un compte",
  signOut: "Déconnexion",
  profile: "Profil",
  myProfile: "Mon profil",
  myWatchlist: "Ma liste",
  myFavorites: "Mes favoris",
  myLibrary: "Ma bibliothèque",
  preferences: "Préférences",
  accountSettings: "Paramètres",
  continueWatching: "Reprendre",
  welcomeBack: "Bon retour",
  signInSubtitle: "Connectez-vous pour accéder à votre liste et vos recommandations.",
  createAccountTitle: "Créer votre compte SosoNet",
  createAccountSubtitle: "Enregistrez vos favoris et personnalisez votre découverte.",
  orEmail: "ou e-mail",
  emailAddress: "Adresse e-mail",
  password: "Mot de passe",
  confirmPassword: "Confirmer le mot de passe",
  fullName: "Nom complet",
  forgotPassword: "Mot de passe oublié ?",
  newToSosonet: "Nouveau sur SosoNet ?",
  alreadyHaveAccount: "Vous avez déjà un compte ?",
  continueWithGoogle: "Continuer avec Google",
  continueWithApple: "Continuer avec Apple",
  continueWithPhone: "Continuer avec Téléphone",
  watchlistBtn: "Ma liste",
  inWatchlistBtn: "Dans ma liste",
  favoriteBtn: "Favori",
  favoritedBtn: "En favori",
  libraryTitle: "Ma bibliothèque",
  librarySubtitle: "Vos films, séries, favoris et historique de visionnage.",
  libraryRecentlyViewed: "Vus récemment",
  libraryClear: "Effacer",
  libraryLoading: "Chargement de votre bibliothèque...",
  libraryEmptyTitle: "Cette liste est vide",
  libraryEmptyDesc: "Explorez les films et séries tendances pour ajouter des titres.",
  browseMovies: "Parcourir les films",
  browseTvShows: "Parcourir les séries",
  searchTitle: "Recherche",
  searchPrompt: "Saisissez au moins 2 caractères pour rechercher des films, séries ou acteurs.",
  searching: "Recherche sur SosoNet...",
  searchNoResultsTitle: "Aucun film ou série trouvé.",
  searchNoResultsDesc: "Ce titre n'est pas disponible actuellement sur SosoNet.",
  searchViewAllFor: "Voir tous les résultats pour",
  exploreMoviesTitle: "Explorer les films",
  exploreTvTitle: "Explorer les séries",
  categoriesAndFilters: "Catégories & Filtres",
  allGenres: "Tous les genres",
  allYears: "Toutes les années",
  allCountries: "Tous les pays",
  allLanguages: "Toutes les langues",
  anyRating: "Toute note",
  officialTrailer: "Bande-annonce officielle",
  watchNow: "Regarder",
  downloadMovie: "Télécharger le film",
  downloadSeries: "Télécharger la série",
  downloadEpisode: "Télécharger",
  watchAndDownload: "Regarder & Télécharger",
  verifiedLinksDesc: "Options officielles vérifiées pour ce titre.",
  noVerifiedLinksDesc: "Aucun lien officiel vérifié pour le moment.",
  seriesWatchHelperMulti: "Choisissez une saison ci-dessous puis sélectionnez un épisode.",
  seriesWatchHelperSingle: "Ouvrez la saison 1 pour voir les épisodes disponibles.",
  browseSeasonsBtn: "Voir les saisons",
  openEpisodesBtn: "Voir les épisodes",
  downloadStarting: "Téléchargement en cours...",
  episodeLinkUnavailable: "Lien non disponible pour cet épisode pour le moment.",
  movieInformation: "Informations du film",
  seriesInformation: "Informations de la série",
  seasonsTitle: "Saisons",
  episodesTitle: "Épisodes",
  seasonSingular: "Saison",
  seasonPlural: "Saisons",
  episodeSingular: "Épisode",
  episodePlural: "Épisodes",
  releaseDateLabel: "Sortie",
  firstAiredLabel: "Première diffusion",
  lastAiredLabel: "Dernière diffusion",
  statusLabel: "Statut",
  languageLabel: "Langue",
  countryLabel: "Pays",
  networksLabel: "Chaînes",
  budgetLabel: "Budget",
  revenueLabel: "Recettes",
  keyCrewLabel: "Équipe clé",
  createdByLabel: "Créé par",
  topCastTitle: "Distribution principale",
  seriesCastTitle: "Distribution de la série",
  similarMoviesTitle: "Films similaires",
  recommendedTitle: "Recommandés pour vous",
  moreLikeThisTitle: "Dans le même genre",
  selectSeasonLabel: "Changer de saison",
  reelsAll: "TOUS",
  reelsTitle: "SosoNet Reels",
  reelsSubtitle: "Vidéos courtes verticales par genre",
  reelsEmptyTitle: "Aucune vidéo courte dans ce genre pour le moment",
  reelsEmptyDesc: "Les vidéos courtes de créateurs apparaîtront ici dès qu'elles seront disponibles.",
  reelsLike: "J'aime",
  reelsUnlike: "Retirer",
  reelsComments: "Commentaires",
  reelsSave: "Enregistrer",
  reelsSaved: "Enregistré",
  reelsShare: "Partager",
  reelsAddComment: "Ajouter un commentaire...",
  reelsPostComment: "Publier",
  reelsNoComments: "Aucun commentaire pour l'instant.",
  reelsOpenMovie: "Voir la fiche",
  reelsLoading: "Chargement des reels...",
  reelsBackToAll: "Afficher tous les Reels",
  aiSubtitle: "Assistant cinéma multilingue",
  aiWelcome:
    "Bonjour ! Je suis SosoNet AI. Posez-moi vos questions sur les films, séries, bandes-annonces, Reels ou téléchargements.",
  aiPlaceholder: "Demandez à SosoNet AI...",
  aiClearChat: "Effacer la conversation",
  aiSend: "Envoyer",
  aiClose: "Fermer SosoNet AI",
  aiOpenAria: "Ouvrir l'assistant SosoNet AI",
  aiPromptRecommend: "Recommande un film pour ce soir",
  aiPromptAction: "Meilleurs films d'action",
  aiPromptHorror: "Nouveaux films d'horreur ?",
  aiPromptReels: "Comment regarder les Reels ou télécharger ?",
};

const ES_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "Explorar",
  navMovies: "Películas",
  navTv: "Series",
  navReels: "Reels",
  navLibrary: "Biblioteca",
  searchPlaceholder: "Buscar películas, series, actores...",
  searchButtonLabel: "Buscar",
  searchAriaLabel: "Buscar películas y series",
  switchToLightTheme: "Cambiar a tema claro",
  switchToDarkTheme: "Cambiar a tema oscuro",
  languageAriaLabel: "Idioma del sitio",
  accountMenuAriaLabel: "Menú de perfil",
  featured: "Destacado",
  movieBadge: "Película",
  seriesBadge: "Serie",
  tvShowBadge: "Programa",
  comingSoon: "Próximamente",
  viewAll: "Ver todo",
  loading: "Cargando...",
  retry: "Reintentar",
  resetFilters: "Restablecer",
  backToSeries: "Volver a la serie",
  all: "Todo",
  people: "Personas",
  titles: "Títulos",
  watchTrailer: "Ver tráiler",
  moreDetails: "Más detalles",
  homeComingSoonTitle: "Próximamente",
  homeTrendingMoviesTitle: "Películas en tendencia",
  homeTrendingSeriesTitle: "Series en tendencia",
  homeTrendingKDramaTitle: "K-Dramas en tendencia",
  homeTrendingTvShowsTitle: "Programas de TV en tendencia",
  footerTagline:
    "Plataforma global para descubrir películas, series, K-Dramas y Reels con tráilers oficiales e IA multilingüe.",
  footerExplore: "Explorar",
  footerPersonal: "Personal",
  footerPlatform: "Plataforma",
  footerAbout: "Acerca de y créditos",
  footerSearch: "Buscar",
  footerMyAccount: "Mi cuenta",
  footerWatchlist: "Mi lista",
  footerFavorites: "Favoritos",
  footerViewingHistory: "Historial",
  signIn: "Iniciar sesión",
  createAccount: "Crear cuenta",
  signOut: "Cerrar sesión",
  profile: "Perfil",
  myProfile: "Mi perfil",
  myWatchlist: "Mi lista",
  myFavorites: "Mis favoritos",
  myLibrary: "Mi biblioteca",
  preferences: "Preferencias",
  accountSettings: "Configuración",
  continueWatching: "Seguir viendo",
  welcomeBack: "Bienvenido de nuevo",
  signInSubtitle: "Inicia sesión para acceder a tu lista, historial y recomendaciones.",
  createAccountTitle: "Crea tu cuenta SosoNet",
  createAccountSubtitle: "Guarda favoritos y personaliza tus recomendaciones.",
  orEmail: "o correo",
  emailAddress: "Correo electrónico",
  password: "Contraseña",
  confirmPassword: "Confirmar contraseña",
  fullName: "Nombre completo",
  forgotPassword: "¿Olvidaste tu contraseña?",
  newToSosonet: "¿Nuevo en SosoNet?",
  alreadyHaveAccount: "¿Ya tienes una cuenta?",
  continueWithGoogle: "Continuar con Google",
  continueWithApple: "Continuar con Apple",
  continueWithPhone: "Continuar con Teléfono",
  watchlistBtn: "Mi lista",
  inWatchlistBtn: "En mi lista",
  favoriteBtn: "Favorito",
  favoritedBtn: "Favorito",
  libraryTitle: "Mi biblioteca",
  librarySubtitle: "Tus películas, series, favoritos e historial.",
  libraryRecentlyViewed: "Vistos recientemente",
  libraryClear: "Limpiar",
  browseMovies: "Explorar películas",
  browseTvShows: "Explorar series",
  searchTitle: "Buscar",
  searching: "Buscando en SosoNet...",
  searchNoResultsTitle: "No se encontró ninguna película o serie.",
  searchViewAllFor: "Ver todos los resultados para",
  officialTrailer: "Tráiler oficial",
  watchNow: "Ver ahora",
  downloadMovie: "Descargar película",
  downloadSeries: "Descargar serie",
  downloadEpisode: "Descargar",
  watchAndDownload: "Ver y Descargar",
  seriesWatchHelperMulti: "Elige una temporada y luego selecciona el episodio.",
  seriesWatchHelperSingle: "Abre la temporada 1 para ver los episodios.",
  browseSeasonsBtn: "Ver temporadas",
  openEpisodesBtn: "Ver episodios",
  movieInformation: "Información de la película",
  seriesInformation: "Información de la serie",
  seasonsTitle: "Temporadas",
  episodesTitle: "Episodios",
  seasonSingular: "Temporada",
  seasonPlural: "Temporadas",
  episodeSingular: "Episodio",
  episodePlural: "Episodios",
  selectSeasonLabel: "Cambiar temporada",
  reelsAll: "TODOS",
  reelsTitle: "SosoNet Reels",
  reelsSubtitle: "Videos cortos verticales por género",
  reelsEmptyTitle: "Aún no hay videos cortos en este género",
  reelsEmptyDesc: "Los videos cortos de creadores aparecerán aquí cuando estén disponibles.",
  reelsLike: "Me gusta",
  reelsUnlike: "Quitar",
  reelsComments: "Comentarios",
  reelsSave: "Guardar",
  reelsSaved: "Guardado",
  reelsShare: "Compartir",
  reelsAddComment: "Escribe un comentario...",
  reelsPostComment: "Publicar",
  reelsNoComments: "Aún no hay comentarios.",
  reelsOpenMovie: "Ver detalles",
  reelsLoading: "Cargando reels...",
  reelsBackToAll: "Ver todos los Reels",
  aiSubtitle: "Asistente de cine multilingüe",
  aiWelcome:
    "¡Hola! Soy SosoNet AI. Pregúntame sobre películas, series, tráilers, Reels o descargas en tu idioma.",
  aiPlaceholder: "Pregunta a SosoNet AI...",
  aiClearChat: "Limpiar chat",
  aiSend: "Enviar",
  aiClose: "Cerrar SosoNet AI",
  aiOpenAria: "Abrir SosoNet AI",
  aiPromptRecommend: "Recomiéndame una película para hoy",
  aiPromptAction: "Mejores películas de acción",
  aiPromptHorror: "¿Películas de terror nuevas?",
  aiPromptReels: "¿Cómo ver Reels o descargar?",
};

const PT_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "Descobrir",
  navMovies: "Filmes",
  navTv: "Séries",
  navReels: "Reels",
  navLibrary: "Biblioteca",
  searchPlaceholder: "Pesquisar filmes, séries, atores...",
  searchButtonLabel: "Pesquisar",
  switchToLightTheme: "Mudar para tema claro",
  switchToDarkTheme: "Mudar para tema escuro",
  featured: "Destaque",
  movieBadge: "Filme",
  seriesBadge: "Série",
  comingSoon: "Em breve",
  viewAll: "Ver tudo",
  backToSeries: "Voltar para a série",
  watchTrailer: "Ver trailer",
  moreDetails: "Mais detalhes",
  homeComingSoonTitle: "Em breve",
  homeTrendingMoviesTitle: "Filmes em alta",
  homeTrendingSeriesTitle: "Séries em alta",
  homeTrendingKDramaTitle: "K-Dramas em alta",
  homeTrendingTvShowsTitle: "Programas de TV em alta",
  footerTagline:
    "Plataforma global para descobrir filmes, séries, K-Dramas e Reels com trailers oficiais e IA multilíngue.",
  footerExplore: "Explorar",
  footerPersonal: "Pessoal",
  footerPlatform: "Plataforma",
  footerAbout: "Sobre & Créditos",
  footerSearch: "Pesquisar",
  footerMyAccount: "Minha conta",
  footerWatchlist: "Minha lista",
  footerFavorites: "Favoritos",
  footerViewingHistory: "Histórico",
  signIn: "Entrar",
  createAccount: "Criar conta",
  signOut: "Sair",
  profile: "Perfil",
  myProfile: "Meu perfil",
  myWatchlist: "Minha lista",
  myFavorites: "Meus favoritos",
  myLibrary: "Minha biblioteca",
  preferences: "Preferências",
  accountSettings: "Configurações",
  continueWatching: "Continuar assistindo",
  watchNow: "Assistir agora",
  downloadMovie: "Baixar filme",
  downloadSeries: "Baixar série",
  downloadEpisode: "Baixar",
  watchAndDownload: "Assistir e Baixar",
  seasonsTitle: "Temporadas",
  episodesTitle: "Episódios",
  seasonSingular: "Temporada",
  seasonPlural: "Temporadas",
  episodeSingular: "Episódio",
  episodePlural: "Episódios",
  officialTrailer: "Trailer oficial",
  movieInformation: "Informações do filme",
  seriesInformation: "Informações da série",
  browseSeasonsBtn: "Ver temporadas",
  openEpisodesBtn: "Ver episódios",
  reelsAll: "TODOS",
  reelsTitle: "SosoNet Reels",
  reelsSubtitle: "Vídeos curtos verticais por gênero",
  reelsEmptyTitle: "Ainda não há vídeos curtos neste gênero",
  reelsEmptyDesc: "Vídeos curtos de criadores aparecerão aqui quando estiverem disponíveis.",
  reelsLike: "Curtir",
  reelsUnlike: "Descurtir",
  reelsComments: "Comentários",
  reelsSave: "Salvar",
  reelsSaved: "Salvo",
  reelsShare: "Compartilhar",
  reelsAddComment: "Adicione um comentário...",
  reelsPostComment: "Enviar",
  reelsNoComments: "Nenhum comentário ainda.",
  reelsOpenMovie: "Abrir filme",
  reelsLoading: "Carregando reels...",
  reelsBackToAll: "Ver todos os Reels",
  aiSubtitle: "Assistente de cinema multilíngue",
  aiWelcome:
    "Olá! Sou a SosoNet AI. Pergunte sobre filmes, séries, trailers, Reels ou downloads no seu idioma.",
  aiPlaceholder: "Pergunte à SosoNet AI...",
  aiClearChat: "Limpar conversa",
  aiSend: "Enviar",
  aiPromptRecommend: "Recomende um filme para hoje",
  aiPromptAction: "Melhores filmes de ação",
  aiPromptHorror: "Novos filmes de terror?",
  aiPromptReels: "Como assistir Reels ou baixar?",
};

const DE_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "Entdecken",
  navMovies: "Filme",
  navTv: "Serien",
  navReels: "Reels",
  navLibrary: "Bibliothek",
  searchPlaceholder: "Filme, Serien, Schauspieler suchen...",
  searchButtonLabel: "Suchen",
  switchToLightTheme: "Zum hellen Design wechseln",
  switchToDarkTheme: "Zum dunklen Design wechseln",
  featured: "Empfohlen",
  movieBadge: "Film",
  seriesBadge: "Serie",
  comingSoon: "Demnächst",
  viewAll: "Alle anzeigen",
  backToSeries: "Zurück zur Serie",
  watchTrailer: "Trailer ansehen",
  moreDetails: "Mehr Details",
  homeComingSoonTitle: "Demnächst",
  homeTrendingMoviesTitle: "Beliebte Filme",
  homeTrendingSeriesTitle: "Beliebte Serien",
  homeTrendingKDramaTitle: "Beliebte K-Dramas",
  homeTrendingTvShowsTitle: "Beliebte TV-Shows",
  footerExplore: "Entdecken",
  footerPersonal: "Persönlich",
  footerPlatform: "Plattform",
  footerAbout: "Über & Quellen",
  footerSearch: "Suche",
  footerMyAccount: "Mein Konto",
  footerWatchlist: "Merkliste",
  footerFavorites: "Favoriten",
  footerViewingHistory: "Verlauf",
  signIn: "Anmelden",
  createAccount: "Konto erstellen",
  signOut: "Abmelden",
  profile: "Profil",
  myProfile: "Mein Profil",
  myWatchlist: "Meine Merkliste",
  myFavorites: "Meine Favoriten",
  myLibrary: "Meine Bibliothek",
  preferences: "Einstellungen",
  accountSettings: "Kontoeinstellungen",
  continueWatching: "Weiterschauen",
  watchNow: "Jetzt ansehen",
  downloadMovie: "Film herunterladen",
  downloadSeries: "Serie herunterladen",
  downloadEpisode: "Herunterladen",
  watchAndDownload: "Ansehen & Herunterladen",
  seasonsTitle: "Staffeln",
  episodesTitle: "Folgen",
  seasonSingular: "Staffel",
  seasonPlural: "Staffeln",
  episodeSingular: "Folge",
  episodePlural: "Folgen",
  officialTrailer: "Offizieller Trailer",
  movieInformation: "Filminformationen",
  seriesInformation: "Serieninformationen",
  browseSeasonsBtn: "Staffeln ansehen",
  openEpisodesBtn: "Folgen öffnen",
  reelsAll: "ALLE",
  reelsTitle: "SosoNet Reels",
  reelsSubtitle: "Vertikale Kurzvideos nach Genre",
  reelsEmptyTitle: "Noch keine Kurzvideos in diesem Genre",
  reelsEmptyDesc: "Kurze Creator-Videos erscheinen hier, sobald sie verfügbar sind.",
  reelsLike: "Gefällt mir",
  reelsComments: "Kommentare",
  reelsSave: "Speichern",
  reelsSaved: "Gespeichert",
  reelsShare: "Teilen",
  reelsAddComment: "Kommentar schreiben...",
  reelsPostComment: "Senden",
  reelsOpenMovie: "Zum Film",
  reelsLoading: "Reels werden geladen...",
  reelsBackToAll: "Alle Reels anzeigen",
  aiSubtitle: "Mehrsprachiger Film-Assistent",
  aiWelcome:
    "Hallo! Ich bin SosoNet AI. Frag mich nach Filmen, Serien, Trailern, Reels oder Downloads in deiner Sprache.",
  aiPlaceholder: "Frag SosoNet AI...",
  aiClearChat: "Chat löschen",
  aiSend: "Senden",
  aiPromptRecommend: "Empfiehl einen Film für heute",
  aiPromptAction: "Beste Actionfilme aktuell",
  aiPromptHorror: "Gibt es neue Horrorfilme?",
  aiPromptReels: "Wie schaue ich Reels oder lade herunter?",
};

const AR_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "استكشف",
  navMovies: "أفلام",
  navTv: "مسلسلات",
  navReels: "ريلز",
  navLibrary: "مكتبتي",
  primaryNavAria: "التنقل الرئيسي",
  mobileNavAria: "شريط التنقل السفلي",
  searchPlaceholder: "ابحث عن أفلام، مسلسلات، ممثلين...",
  searchButtonLabel: "بحث",
  searchAriaLabel: "ابحث عن الأفلام والمسلسلات",
  searchClearLabel: "مسح البحث",
  switchToLightTheme: "التبديل إلى المظهر الفاتح",
  switchToDarkTheme: "التبديل إلى المظهر الداكن",
  languageAriaLabel: "لغة الموقع",
  accountMenuAriaLabel: "قائمة الحساب والملف الشخصي",
  openSearchAriaLabel: "فتح البحث",
  closeSearchAriaLabel: "إغلاق البحث",
  featured: "مميز",
  movieBadge: "فيلم",
  seriesBadge: "مسلسل",
  tvShowBadge: "برنامج تلفزيوني",
  comingSoon: "قريباً",
  viewAll: "عرض الكل",
  loading: "جاري التحميل...",
  retry: "إعادة المحاولة",
  resetFilters: "إعادة ضبط الفلاتر",
  backToSeries: "العودة إلى المسلسل",
  all: "الكل",
  people: "أشخاص",
  titles: "عناوين",
  watchTrailer: "شاهد الإعلان",
  moreDetails: "تفاصيل أكثر",
  homeComingSoonTitle: "قريباً",
  homeComingSoonSubtitle: "إصدارات قادمة خلال 60 يوماً وعروض سينمائية مرتقبة",
  homeTrendingMoviesTitle: "أفلام رائجة",
  homeTrendingMoviesSubtitle: "أفضل الأفلام المختارة من عام 2026 فصاعداً",
  homeTrendingSeriesTitle: "مسلسلات رائجة",
  homeTrendingSeriesSubtitle: "أفضل المسلسلات الدرامية من عام 2026 فصاعداً",
  homeTrendingKDramaTitle: "دراما كورية رائجة",
  homeTrendingKDramaSubtitle: "أفضل المسلسلات الكورية من عام 2026 فصاعداً",
  homeTrendingTvShowsTitle: "برامج تلفزيونية رائجة",
  homeTrendingTvShowsSubtitle: "برامج الواقع والمنوعات والحوارات لعام 2026",
  footerTagline:
    "منصة عالمية لاكتشاف الأفلام والمسلسلات والدراما الكورية ومقاطع الريلز مع إعلانات رسمية ومساعد ذكاء اصطناعي متعدد اللغات.",
  footerExplore: "استكشف",
  footerPersonal: "شخصي",
  footerPlatform: "المنصة",
  footerAbout: "حول المنصة",
  footerSearch: "بحث",
  footerMyAccount: "حسابي",
  footerWatchlist: "قائمة المشاهدة",
  footerFavorites: "المفضلة",
  footerViewingHistory: "سجل المشاهدة",
  signIn: "تسجيل الدخول",
  createAccount: "إنشاء حساب",
  signOut: "تسجيل الخروج",
  profile: "الملف الشخصي",
  myProfile: "ملفي الشخصي",
  myWatchlist: "قائمة المشاهدة",
  myFavorites: "مفضلاتي",
  myLibrary: "مكتبتي",
  preferences: "التفضيلات",
  accountSettings: "إعدادات الحساب",
  continueWatching: "متابعة المشاهدة",
  welcomeBack: "مرحباً بعودتك",
  signInSubtitle: "سجل الدخول للوصول إلى قائمة المشاهدة وسجل المشاهدة والتوصيات المخصصة.",
  createAccountTitle: "أنشئ حسابك في SosoNet",
  createAccountSubtitle: "احفظ مفضلاتك وخصص تجربة اكتشاف الأفلام والمسلسلات.",
  orEmail: "أو البريد الإلكتروني",
  emailAddress: "البريد الإلكتروني",
  password: "كلمة المرور",
  confirmPassword: "تأكيد كلمة المرور",
  fullName: "الاسم الكامل",
  forgotPassword: "هل نسيت كلمة المرور؟",
  newToSosonet: "جديد في SosoNet؟",
  alreadyHaveAccount: "لديك حساب بالفعل؟",
  continueWithGoogle: "المتابعة باستخدام Google",
  continueWithApple: "المتابعة باستخدام Apple",
  continueWithPhone: "المتابعة باستخدام الهاتف",
  watchlistBtn: "قائمتي",
  inWatchlistBtn: "في قائمتي",
  favoriteBtn: "مفضلة",
  favoritedBtn: "مفضلة",
  libraryTitle: "مكتبتي",
  librarySubtitle: "أفلامك ومسلسلاتك ومفضلاتك وسجل المشاهدة.",
  libraryRecentlyViewed: "شاهدتها مؤخراً",
  libraryClear: "مسح",
  browseMovies: "تصفح الأفلام",
  browseTvShows: "تصفح المسلسلات",
  searchTitle: "بحث",
  searching: "جاري البحث في SosoNet...",
  searchNoResultsTitle: "لم يتم العثور على فيلم أو مسلسل مطابق.",
  searchViewAllFor: "عرض كل النتائج لـ",
  officialTrailer: "الإعلان الرسمي",
  watchNow: "شاهد الآن",
  downloadMovie: "تحميل الفيلم",
  downloadSeries: "تحميل المسلسل",
  downloadEpisode: "تحميل",
  watchAndDownload: "المشاهدة والتحميل",
  verifiedLinksDesc: "روابط رسمية موثوقة للمشاهدة والتحميل.",
  noVerifiedLinksDesc: "روابط المشاهدة والتحميل الموثوقة غير متوفرة حالياً.",
  seriesWatchHelperMulti: "اختر موسماً بالأسفل ثم حدد الحلقة للمشاهدة أو التحميل.",
  seriesWatchHelperSingle: "افتح الموسم الأول لعرض الحلقات والمشاهدة أو التحميل.",
  browseSeasonsBtn: "تصفح المواسم",
  openEpisodesBtn: "عرض الحلقات",
  downloadStarting: "جاري بدء التحميل...",
  episodeLinkUnavailable: "رابط المشاهدة أو التحميل غير متوفر لهذه الحلقة حالياً.",
  movieInformation: "معلومات الفيلم",
  seriesInformation: "معلومات المسلسل",
  seasonsTitle: "المواسم",
  episodesTitle: "الحلقات",
  seasonSingular: "موسم",
  seasonPlural: "مواسم",
  episodeSingular: "حلقة",
  episodePlural: "حلقات",
  releaseDateLabel: "تاريخ الإصدار",
  firstAiredLabel: "أول عرض",
  lastAiredLabel: "آخر عرض",
  statusLabel: "الحالة",
  languageLabel: "اللغة",
  countryLabel: "البلد",
  networksLabel: "الشبكات",
  budgetLabel: "الميزانية",
  revenueLabel: "الإيرادات",
  keyCrewLabel: "فريق العمل",
  createdByLabel: "تأليف",
  topCastTitle: "أبرز الممثلين",
  seriesCastTitle: "طاقم المسلسل",
  similarMoviesTitle: "أفلام مشابهة",
  recommendedTitle: "مقترح لك",
  moreLikeThisTitle: "أعمال مشابهة",
  selectSeasonLabel: "اختر موسماً",
  reelsAll: "الكل",
  reelsTitle: "SosoNet ريلز",
  reelsSubtitle: "مقاطع فيديو قصيرة عمودية حسب التصنيف",
  reelsEmptyTitle: "لا توجد فيديوهات قصيرة في هذا التصنيف حالياً",
  reelsEmptyDesc: "ستظهر مقاطع الفيديو القصيرة من صُنّاع المحتوى هنا عند توفرها.",
  reelsLike: "إعجاب",
  reelsUnlike: "إلغاء الإعجاب",
  reelsComments: "التعليقات",
  reelsSave: "حفظ",
  reelsSaved: "تم الحفظ",
  reelsShare: "مشاركة",
  reelsMute: "كتم الصوت",
  reelsUnmute: "تشغيل الصوت",
  reelsAddComment: "أضف تعليقاً...",
  reelsPostComment: "نشر",
  reelsNoComments: "لا توجد تعليقات بعد.",
  reelsDeleteComment: "حذف التعليق",
  reelsUnavailable: "هذا المقطع غير متوفر حالياً.",
  reelsOpenMovie: "عرض تفاصيل الفيلم",
  reelsLoading: "جاري تحميل الريلز...",
  reelsBackToAll: "عرض كل الريلز",
  aiSubtitle: "مساعد أفلام متعدد اللغات",
  aiWelcome:
    "مرحباً! أنا SosoNet AI. اسألني عن الأفلام والمسلسلات والإعلانات والريلز أو التحميل بأي لغة.",
  aiPlaceholder: "اسأل SosoNet AI...",
  aiClearChat: "مسح المحادثة",
  aiSend: "إرسال",
  aiClose: "إغلاق SosoNet AI",
  aiMinimize: "تصغير SosoNet AI",
  aiOpenAria: "فتح مساعد SosoNet AI",
  aiUnavailableError: "مساعد SosoNet AI غير متوفر حالياً. يرجى المحاولة لاحقاً.",
  aiPromptRecommend: "اقترح لي فيلماً لليلة",
  aiPromptAction: "أفضل أفلام الأكشن الآن",
  aiPromptHorror: "هل توجد أفلام رعب جديدة؟",
  aiPromptReels: "كيف أشاهد الريلز أو أحمّل؟",
};

export const MESSAGES: Record<Locale, UiMessages> = {
  en: EN_MESSAGES,
  sw: SW_MESSAGES,
  fr: FR_MESSAGES,
  es: ES_MESSAGES,
  pt: PT_MESSAGES,
  de: DE_MESSAGES,
  ar: AR_MESSAGES,
};

export function detectLocaleFromLanguageTag(tag: string | null | undefined): Locale {
  if (!tag) return "en";
  const prefix = tag.toLowerCase().slice(0, 2);
  if (prefix in MESSAGES) return prefix as Locale;
  return "en";
}
