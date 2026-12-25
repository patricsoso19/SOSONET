export type Locale = "en" | "sw" | "fr" | "es" | "pt" | "de" | "ar";

export const LOCALE_META: Record<Locale, { label: string; nativeName: string; dir: "ltr" | "rtl" }> = {
  en: { label: "EN", nativeName: "English", dir: "ltr" },
  sw: { label: "SW", nativeName: "Kiswahili", dir: "ltr" },
  fr: { label: "FR", nativeName: "Français", dir: "ltr" },
  es: { label: "ES", nativeName: "Español", dir: "ltr" },
  pt: { label: "PT", nativeName: "Português", dir: "ltr" },
  de: { label: "DE", nativeName: "Deutsch", dir: "ltr" },
  ar: { label: "AR", nativeName: "العربية", dir: "rtl" },
};

export const SUPPORTED_LOCALES = Object.keys(LOCALE_META) as Locale[];

export interface UiMessages {
  // Navigation
  navDiscover: string;
  navMovies: string;
  navTv: string;
  navReels: string;
  navLibrary: string;
  searchPlaceholder: string;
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
  // Auth
  signIn: string;
  createAccount: string;
  signOut: string;
  profile: string;
  preferences: string;
  accountSettings: string;
  continueWatching: string;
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
  // Movie / TV details
  watchNow: string;
  downloadMovie: string;
  downloadSeries: string;
  watchAndDownload: string;
  comingSoon: string;
  verifiedLinksDesc: string;
  noVerifiedLinksDesc: string;
  downloadStarting: string;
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
  // AI
  aiSubtitle: string;
  aiWelcome: string;
  aiPlaceholder: string;
  aiClearChat: string;
  aiSend: string;
  aiFallbackBadge: string;
}

const EN_MESSAGES: UiMessages = {
  navDiscover: "Discover",
  navMovies: "Movies",
  navTv: "TV Shows",
  navReels: "Reels",
  navLibrary: "Library",
  searchPlaceholder: "Search movies, TV shows, actors...",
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
  preferences: "Preferences",
  accountSettings: "Account Settings",
  continueWatching: "Continue Watching",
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
  watchNow: "Watch Now",
  downloadMovie: "Download Movie",
  downloadSeries: "Download Series",
  watchAndDownload: "Watch & Download",
  comingSoon: "Coming Soon",
  verifiedLinksDesc: "Verified playback and download options for this title.",
  noVerifiedLinksDesc: "Verified streaming and download links are not available yet. Check back soon.",
  downloadStarting: "Starting verified download...",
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
  aiFallbackBadge: "Catalog mode (no LLM key configured)",
};

const SW_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "Gundua",
  navMovies: "Filamu",
  navTv: "Vipindi",
  navReels: "Reels",
  navLibrary: "Maktaba",
  searchPlaceholder: "Tafuta filamu, vipindi, waigizaji...",
  footerTagline:
    "Jukwaa la kimataifa la kugundua filamu, series, K-Drama, na Reels lenye trailers rasmi, AI ya lugha nyingi, na orodha binafsi.",
  footerExplore: "Gundua",
  footerPersonal: "Binafsi",
  footerPlatform: "Jukwaa",
  footerAbout: "Kuhusu & Taarifa",
  footerSearch: "Tafuta",
  footerMyAccount: "Akaunti Yangu",
  footerWatchlist: "Orodha ya Kutazama",
  footerFavorites: "Vipendwa",
  footerViewingHistory: "Historia ya Kutazama",
  footerTmdbNote: "Bidhaa hii inatumia TMDB API lakini haijaidhinishwa na TMDB.",
  signIn: "Ingia",
  createAccount: "Fungua Akaunti",
  signOut: "Toka",
  profile: "Wasifu",
  preferences: "Mapendeleo",
  accountSettings: "Mipangilio ya Akaunti",
  continueWatching: "Endelea Kutazama",
  welcomeBack: "Karibu tena",
  signInSubtitle: "Ingia ili kufikia Orodha yako, Historia, na mapendekezo binafsi.",
  createAccountTitle: "Fungua akaunti yako ya SosoNet",
  createAccountSubtitle: "Hifadhi orodha, fuatilia ulipoishia, na pata mapendekezo maalum.",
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
  watchNow: "Tazama Sasa",
  downloadMovie: "Pakua Filamu",
  downloadSeries: "Pakua Series",
  watchAndDownload: "Tazama & Pakua",
  comingSoon: "Inakuja Hivi Karibuni",
  verifiedLinksDesc: "Viungo vilivyothibitishwa vya kutazama na kupakua filamu hii.",
  noVerifiedLinksDesc: "Viungo vilivyothibitishwa bado havipatikani. Rudi baadaye.",
  downloadStarting: "Inaanza kupakua...",
  reelsAll: "ZOTE",
  reelsTitle: "SosoNet Reels",
  reelsSubtitle: "Video fupi wima za kijamii kwa aina",
  reelsEmptyTitle: "Hakuna video fupi katika aina hii bado",
  reelsEmptyDesc: "Video fupi za watayarishi na zile zilizochaguliwa zitaonekana hapa zitakapopatikana.",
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
    "Habari! Mimi ni SosoNet AI. Niulize kwa Kiswahili, Kiingereza au lugha nyingine kuhusu filamu, series, trailers, Reels, au kupakua.",
  aiPlaceholder: "Uliza SosoNet AI kwa Kiswahili...",
  aiClearChat: "Futa mazungumzo",
  aiSend: "Tuma ujumbe",
  aiFallbackBadge: "Hali ya katalogi (hakuna ufunguo wa AI)",
};

const FR_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "Découvrir",
  navMovies: "Films",
  navTv: "Séries",
  navReels: "Reels",
  navLibrary: "Bibliothèque",
  searchPlaceholder: "Rechercher films, séries, acteurs...",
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
  watchNow: "Regarder",
  downloadMovie: "Télécharger le film",
  downloadSeries: "Télécharger la série",
  watchAndDownload: "Regarder & Télécharger",
  comingSoon: "Bientôt disponible",
  verifiedLinksDesc: "Options officielles vérifiées pour ce titre.",
  noVerifiedLinksDesc: "Aucun lien officiel vérifié pour le moment.",
  downloadStarting: "Téléchargement en cours...",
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
};

const ES_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "Explorar",
  navMovies: "Películas",
  navTv: "Series",
  navReels: "Reels",
  navLibrary: "Biblioteca",
  searchPlaceholder: "Buscar películas, series, actores...",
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
  watchNow: "Ver ahora",
  downloadMovie: "Descargar película",
  downloadSeries: "Descargar serie",
  watchAndDownload: "Ver y Descargar",
  comingSoon: "Próximamente",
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
};

const PT_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "Descobrir",
  navMovies: "Filmes",
  navTv: "Séries",
  navReels: "Reels",
  navLibrary: "Biblioteca",
  searchPlaceholder: "Pesquisar filmes, séries, atores...",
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
  preferences: "Preferências",
  accountSettings: "Configurações",
  continueWatching: "Continuar assistindo",
  welcomeBack: "Bem-vindo de volta",
  signInSubtitle: "Entre para acessar sua lista, histórico e recomendações.",
  createAccountTitle: "Crie sua conta SosoNet",
  createAccountSubtitle: "Salve favoritos e personalize suas descobertas.",
  orEmail: "ou e-mail",
  emailAddress: "E-mail",
  password: "Senha",
  confirmPassword: "Confirmar senha",
  fullName: "Nome completo",
  forgotPassword: "Esqueceu a senha?",
  newToSosonet: "Novo no SosoNet?",
  alreadyHaveAccount: "Já tem uma conta?",
  continueWithGoogle: "Continuar com Google",
  continueWithApple: "Continuar com Apple",
  continueWithPhone: "Continuar com Telefone",
  watchNow: "Assistir agora",
  downloadMovie: "Baixar filme",
  downloadSeries: "Baixar série",
  watchAndDownload: "Assistir e Baixar",
  comingSoon: "Em breve",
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
};

const DE_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "Entdecken",
  navMovies: "Filme",
  navTv: "Serien",
  navReels: "Reels",
  navLibrary: "Bibliothek",
  searchPlaceholder: "Filme, Serien, Schauspieler suchen...",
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
  preferences: "Einstellungen",
  accountSettings: "Kontoeinstellungen",
  continueWatching: "Weiterschauen",
  welcomeBack: "Willkommen zurück",
  orEmail: "oder E-Mail",
  emailAddress: "E-Mail-Adresse",
  password: "Passwort",
  confirmPassword: "Passwort bestätigen",
  fullName: "Vollständiger Name",
  forgotPassword: "Passwort vergessen?",
  watchNow: "Jetzt ansehen",
  downloadMovie: "Film herunterladen",
  downloadSeries: "Serie herunterladen",
  watchAndDownload: "Ansehen & Herunterladen",
  comingSoon: "Demnächst",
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
};

const AR_MESSAGES: UiMessages = {
  ...EN_MESSAGES,
  navDiscover: "استكشف",
  navMovies: "أفلام",
  navTv: "مسلسلات",
  navReels: "ريلز",
  navLibrary: "مكتبتي",
  searchPlaceholder: "ابحث عن أفلام، مسلسلات، ممثلين...",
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
  watchNow: "شاهد الآن",
  downloadMovie: "تحميل الفيلم",
  downloadSeries: "تحميل المسلسل",
  watchAndDownload: "المشاهدة والتحميل",
  comingSoon: "قريباً",
  verifiedLinksDesc: "روابط رسمية موثوقة للمشاهدة والتحميل.",
  noVerifiedLinksDesc: "روابط المشاهدة والتحميل الموثوقة غير متوفرة حالياً.",
  downloadStarting: "جاري بدء التحميل...",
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
