const URL_PATTERN = /(?<![a-z\d])(https?:\/\/[a-z\d][^\s<>\p{Cc}]*)/iu;

function findUrlEnd(text: string): number {
  let open = text.split("(").length - text.split(")").length;
  let end = text.length;
  while (end > 0) {
    const last = text.charAt(end - 1);
    if (last === ")" && open < 0) {
      open += 1;
    } else if (!/[?!.,:;*_~'"`\]]/.test(last)) {
      break;
    }
    end -= 1;
  }
  return end;
}

function escapeText(text: string): string {
  return text
    .replace(/[\\`*_[\]<~]/g, "\\$&")
    .replace(/&(?=#?\w+;)/g, "\\&")
    .replace(/(?<![a-z\d])@(?=[a-z\d])/gi, "@&#8203;");
}

export function escapeMarkdown(text: string): string {
  const mayContainMath = text.split("$").length > 2;
  const escapePart = (part: string) => {
    const escaped = escapeText(part);
    return mayContainMath
      ? escaped.replaceAll("$", () => "<span>$</span>")
      : escaped;
  };
  return text
    .split(URL_PATTERN)
    .map((part, index) => {
      if (index % 2 === 0) {
        return escapePart(part);
      }
      const end = findUrlEnd(part);
      return `<${part.slice(0, end)}>${escapePart(part.slice(end))}`;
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
