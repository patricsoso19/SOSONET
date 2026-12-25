export type DetectedLang = "en" | "sw" | "fr" | "es" | "pt" | "de" | "ar";

export function detectMessageLanguage(text: string): DetectedLang {
  const lower = text.toLowerCase();
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  if (
    /\b(nataka|habari|je,|kuna|mpya|kali|za|ya|na|filamu|kipindi|tafuta|ninapenda|ningependa|vipi|unaweza|pakua|tazama|kwenye|sana|nzuri|asante|mambo|nipe|nionyeshe|wapi|ndio|hapana|leo usiku|usiku|au)\b/i.test(
      lower,
    )
  ) {
    return "sw";
  }
  if (
    /\b(bonjour|salut|je veux|j'aime|recommande|film d'|films|série|séries|nouveau|nouvelle|horreur|comédie|télécharger|regarder|merci|pour ce soir|où|avec)\b/i.test(
      lower,
    )
  ) {
    return "fr";
  }
  if (
    /\b(hola|quiero|película|películas|recomienda|terror|comedia|nueva|nuevo|descargar|ver ahora|esta noche|gracias|dónde|hay|algo similar)\b/i.test(
      lower,
    )
  ) {
    return "es";
  }
  if (
    /\b(olá|oi|quero|filme|filmes|recomende|série|séries|novo|nova|baixar|assistir|hoje à noite|obrigado|obrigada|onde)\b/i.test(
      lower,
    )
  ) {
    return "pt";
  }
  if (
    /\b(hallo|ich möchte|ich will|empfiehl|film|filme|serie|serien|herunterladen|anschauen|heute abend|danke|wo finde|gibt es)\b/i.test(
      lower,
    )
  ) {
    return "de";
  }
  return "en";
}
