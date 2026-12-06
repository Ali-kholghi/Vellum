package dev.vellum.wallpaper

/**
 * Deterministic pre-load sanitizer for imported interactive HTML wallpapers.
 * Enforces file size limits, strict Content-Security-Policy, and FPS throttling.
 */
object SecuritySanitizer {

    const val MAX_BYTES: Long = 524288L
    const val BLOCK_EXTERNAL_NETWORK: Boolean = true
    const val ENFORCE_STRICT_CSP: Boolean = true
    const val BLOCK_DYNAMIC_EVAL: Boolean = true

    private val EVAL_REGEX = Regex("""\b(eval\s*\(|new\s+Function\s*\()""")

    sealed class ValidationResult {
        data object Valid : ValidationResult()
        data class Rejected(val reason: String) : ValidationResult()
    }

    fun validate(html: String): ValidationResult {
        val bytes = html.toByteArray(Charsets.UTF_8).size.toLong()
        if (bytes > MAX_BYTES) {
            return ValidationResult.Rejected(
                "Wallpaper exceeds ${MAX_BYTES / 1024} KB limit."
            )
        }
        if (BLOCK_DYNAMIC_EVAL && EVAL_REGEX.containsMatchIn(html)) {
            return ValidationResult.Rejected(
                "Dynamic eval() / Function() execution is blocked by security policy."
            )
        }
        return ValidationResult.Valid
    }

    fun wrapWithPolicy(
        rawHtml: String,
        fpsCap: Int = 60,
        enforceStrictCsp: Boolean = ENFORCE_STRICT_CSP,
        blockExternalNetwork: Boolean = BLOCK_EXTERNAL_NETWORK
    ): String {
        val cspMeta = if (enforceStrictCsp || blockExternalNetwork) {
            """<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none';">"""
        } else {
            ""
        }

        val runtimeShim = """
            <script>
            (function(){
              var cap = $fpsCap;
              var orig = window.requestAnimationFrame.bind(window);
              var last = 0, min = cap < 120 ? (1000 / cap) - 1 : 0;
              var visible = true;
              var pending = [];
              window.addEventListener('vellum:visibility', function(e){
                visible = !(e && e.detail && e.detail.visible === false);
                if (visible && pending.length) {
                  var q = pending.slice();
                  pending.length = 0;
                  last = 0;
                  for (var i = 0; i < q.length; i++) orig(q[i]);
                }
              });
              window.requestAnimationFrame = function(cb){
                function step(ts){
                  if (!visible) { pending.push(step); return; }
                  if (min > 0 && last !== 0 && ts !== last && ts - last < min) { orig(step); return; }
                  last = ts;
                  cb(ts);
                }
                if (!visible) { pending.push(step); return 0; }
                return orig(step);
              };
            })();
            </script>
        """.trimIndent()

        val headRegex = Regex("<head([^>]*)>", RegexOption.IGNORE_CASE)
        val match = headRegex.find(rawHtml)
        return if (match != null) {
            val insertAt = match.range.last + 1
            buildString(rawHtml.length + cspMeta.length + runtimeShim.length + 4) {
                append(rawHtml, 0, insertAt)
                append('\n')
                append(cspMeta)
                append('\n')
                append(runtimeShim)
                append(rawHtml, insertAt, rawHtml.length)
            }
        } else {
            "<!doctype html><html><head>$cspMeta$runtimeShim</head><body>$rawHtml</body></html>"
        }
    }
}
