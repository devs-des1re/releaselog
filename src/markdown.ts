const URL_PATTERN =
  /(?<![a-z\d])(https?:\/\/[a-z\d-]+(?:\.[a-z\d-]+)+(?::\d+)?(?:[/?#][\w\-.~:/?#@!&'+,;=%]*)?)/i;

function escapeText(text: string): string {
  return text
    .replace(/[\\`*_[\]<~]/g, "\\$&")
    .replace(/&(?=#?\w+;)/g, "\\&")
    .replace(/(?<![a-z\d])@(?=[a-z\d])/gi, "@&#8203;");
}

export function escapeMarkdown(text: string): string {
  const mayContainMath = text.split("$").length > 2;
  return text
    .split(URL_PATTERN)
    .map((part, index) => {
      if (index % 2 === 1) {
        return part;
      }
      const escaped = escapeText(part);
      return mayContainMath
        ? escaped.replaceAll("$", () => "<span>$</span>")
        : escaped;
    })
    .join("")
    .replace(/^(?:[>+=-]|#{1,6}(?=\s|$))/, "\\$&")
    .replace(/^(\d+)(?=[.)](?:\s|$))/, "$1\\");
}

export function encodePath(path: string): string {
  return encodeURIComponent(path)
    .replaceAll("%2F", "/")
    .replaceAll("(", "%28")
    .replaceAll(")", "%29");
}
