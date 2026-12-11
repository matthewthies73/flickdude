// Bindings for /v1/ask that wrangler's generated types don't know about (set them with
// `wrangler secret put ANTHROPIC_API_KEY`, and the optional ones in wrangler.jsonc).
interface Env {
  /** Anthropic API key. Without it /v1/ask answers 503 and everything else works. */
  ANTHROPIC_API_KEY?: string;
  /** Model for /v1/ask. Defaults to a small, fast one. */
  ASK_MODEL?: string;
  /** Per-IP rate limit for /v1/ask (a `ratelimits` binding). Optional. */
  ASK_LIMITER?: RateLimit;
}
