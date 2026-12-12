import { BROWSER_MAP, parse } from "bowser";
import { isBot } from "isbot";

const BOT_NAME_RE = /bot|crawler|spider|slurp/i;
const BOT_UA_RE = /(?:bot|crawler|spider)\/|\b(?:bot|crawler|spider|slurp)\b/i;
const KNOWN_BROWSER_NAMES = new Set(
  Object.values(BROWSER_MAP).filter(
    (name) => name !== "Generic" && !BOT_NAME_RE.test(name),
  ),
);

/**
 * Returns true only for a known browser User-Agent that is not identified as a bot.
 * Unknown clients deliberately fall back to the raw clipboard response.
 */
export function isBrowserUserAgent(userAgent?: string | null): boolean {
  if (!userAgent || isBot(userAgent) || BOT_UA_RE.test(userAgent)) return false;

  const browserName = parse(userAgent).browser.name;
  return browserName !== undefined && KNOWN_BROWSER_NAMES.has(browserName);
}
