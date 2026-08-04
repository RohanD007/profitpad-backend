import { describe, it, expect } from "vitest";
import { checkComplete } from "./landingPage";

// A real (short but valid) doc shaped exactly like what injectRuntime()
// produces: app-src holder + a bootstrap that calls `new Function(...)` on
// it. Padded with a filler comment so it clears the >400 char floor
// checkComplete() uses to reject obviously-truncated responses.
function fakeDoc(appSrcBody: string): string {
  const filler = "x".repeat(400);
  return `<!doctype html><html><head></head><body><!--${filler}-->
<script type="app-logic" id="app-src">${appSrcBody}</script>
<script>try{var __s=document.getElementById('app-src');if(__s)new Function(__s.textContent)()}catch(e){}</script>
</body></html>`;
}

describe("checkComplete", () => {
  it("accepts a structurally complete document with syntactically valid app-src", () => {
    const result = checkComplete(fakeDoc("function render(route){document.getElementById('view').innerHTML='<p>hi</p>'}"));
    expect(result.ok).toBe(true);
    expect(result.reason).toBe("ok");
  });

  it("flags a real JS syntax error in app-src as invalid_js, not truncated — and extracts the broken source", () => {
    // Missing closing paren/brace — a genuine syntax error, not truncation
    // (the surrounding document is otherwise complete).
    const broken = "function render(route){document.getElementById('view'.innerHTML='<p>hi</p>'}";
    const result = checkComplete(fakeDoc(broken));
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("invalid_js");
    expect(result.error).toBeTruthy();
    expect(result.appSrc).toBe(broken);
  });

  it("flags a short/cut-off response as truncated, not invalid_js", () => {
    const result = checkComplete("<!doctype html><html><body>only partial");
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("truncated");
    expect(result.appSrc).toBeUndefined();
  });

  it("flags a document missing the app-src holder entirely as truncated", () => {
    const filler = "x".repeat(400);
    const html = `<!doctype html><html><head></head><body><!--${filler}--><p>no app here</p></body></html>`;
    const result = checkComplete(html);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("truncated");
  });
});
