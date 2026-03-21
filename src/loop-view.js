import { getCurrentCode, buildCode } from './music.js';

let codeEl = null;

export function createCodeView() {
  const container = document.getElementById('loop-view');
  if (!container) return;

  container.innerHTML = '<pre id="code-display"><code></code></pre>';
  codeEl = container.querySelector('code');

  // Show initial code
  updateCodeView();
}

export function updateCodeView() {
  if (!codeEl) return;

  const code = getCurrentCode() || buildCode();

  // Syntax highlight — simple monochrome approach
  const highlighted = code
    // strings in double quotes
    .replace(/"([^"]*?)"/g, '<span class="code-string">"$1"</span>')
    // comments
    .replace(/(\/\/.*)/g, '<span class="code-comment">$1</span>')
    // numbers (standalone)
    .replace(/\b(\d+\.?\d*)\b/g, '<span class="code-number">$1</span>')
    // strudel functions
    .replace(/\.(s|note|gain|lpf|hpf|room|rsize|delay|delaytime|delayfeedback|attack|release|speed|begin|end|crush|pan|dec|bank|shape|cut|clip)\(/g, '.<span class="code-fn">$1</span>(')
    // top-level functions
    .replace(/\b(stack|setcps|sine|perlin|rand)\b/g, '<span class="code-keyword">$1</span>');

  codeEl.innerHTML = highlighted;
}
