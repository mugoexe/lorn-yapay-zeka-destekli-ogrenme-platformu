"use client";

import * as React from "react";

const SYMBOLS: Record<string, string> = {
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ε",
  varepsilon: "ε",
  zeta: "ζ",
  eta: "η",
  theta: "θ",
  iota: "ι",
  kappa: "κ",
  lambda: "λ",
  mu: "μ",
  nu: "ν",
  xi: "ξ",
  pi: "π",
  rho: "ρ",
  sigma: "σ",
  tau: "τ",
  upsilon: "υ",
  phi: "φ",
  varphi: "ϕ",
  chi: "χ",
  psi: "ψ",
  omega: "ω",
  Gamma: "Γ",
  Delta: "Δ",
  Theta: "Θ",
  Lambda: "Λ",
  Xi: "Ξ",
  Pi: "Π",
  Sigma: "Σ",
  Phi: "Φ",
  Psi: "Ψ",
  Omega: "Ω",
  infty: "∞",
  pm: "±",
  mp: "∓",
  times: "×",
  cdot: "·",
  div: "÷",
  leq: "≤",
  le: "≤",
  geq: "≥",
  ge: "≥",
  neq: "≠",
  ne: "≠",
  approx: "≈",
  equiv: "≡",
  propto: "∝",
  partial: "∂",
  nabla: "∇",
  forall: "∀",
  exists: "∃",
  in: "∈",
  notin: "∉",
  subset: "⊂",
  subseteq: "⊆",
  cup: "∪",
  cap: "∩",
  emptyset: "∅",
  to: "→",
  rightarrow: "→",
  leftarrow: "←",
  leftrightarrow: "↔",
  Rightarrow: "⇒",
  Leftrightarrow: "⇔",
  sum: "∑",
  prod: "∏",
  int: "∫",
  oint: "∮",
  sin: "sin",
  cos: "cos",
  tan: "tan",
  log: "log",
  ln: "ln",
  lim: "lim",
  max: "max",
  min: "min",
  exp: "exp",
};

function m(
  tag: string,
  props: Record<string, unknown> | null,
  ...children: React.ReactNode[]
): React.ReactElement {
  return React.createElement(tag, props, ...children);
}

interface ParseCursor {
  src: string;
  pos: number;
}

function skipSpaces(c: ParseCursor) {
  while (c.pos < c.src.length && /\s/.test(c.src[c.pos]!)) {
    c.pos += 1;
  }
}

function readGroup(c: ParseCursor): string {
  skipSpaces(c);
  if (c.pos >= c.src.length) return "";
  if (c.src[c.pos] === "{") {
    c.pos += 1;
    let depth = 1;
    const start = c.pos;
    while (c.pos < c.src.length && depth > 0) {
      if (c.src[c.pos] === "{") depth += 1;
      else if (c.src[c.pos] === "}") depth -= 1;
      c.pos += 1;
    }
    return c.src.slice(start, depth === 0 ? Math.max(start, c.pos - 1) : c.pos);
  }
  if (c.src[c.pos] === "\\") {
    const start = c.pos;
    c.pos += 1;
    while (c.pos < c.src.length && /[a-zA-Z]/.test(c.src[c.pos]!)) {
      c.pos += 1;
    }
    return c.src.slice(start, c.pos);
  }
  const ch = c.src[c.pos]!;
  c.pos += 1;
  return ch;
}

function readBracketOpt(c: ParseCursor): string | null {
  skipSpaces(c);
  if (c.src[c.pos] !== "[") return null;
  c.pos += 1;
  const start = c.pos;
  while (c.pos < c.src.length && c.src[c.pos] !== "]") {
    c.pos += 1;
  }
  const out = c.src.slice(start, c.pos);
  if (c.src[c.pos] === "]") c.pos += 1;
  return out;
}

function parseAtom(
  c: ParseCursor,
  keyPrefix: string,
  depth: number,
): React.ReactNode | null {
  skipSpaces(c);
  if (c.pos >= c.src.length) return null;
  if (depth > 24) {
    const rest = c.src.slice(c.pos, c.pos + 32);
    c.pos = c.src.length;
    return m("mtext", { key: keyPrefix }, rest);
  }

  const ch = c.src[c.pos]!;

  if (ch === "{") {
    const inner = readGroup(c);
    return parseExpression(inner, `${keyPrefix}g`, depth + 1);
  }

  if (ch === "\\") {
    c.pos += 1;
    if (c.pos >= c.src.length) return null;

    // Kaçışlı semboller (\{, \}, \, vb.)
    if (!/[a-zA-Z]/.test(c.src[c.pos]!)) {
      const esc = c.src[c.pos]!;
      c.pos += 1;
      if (esc === "," || esc === ";" || esc === " ") {
        return m("mspace", { key: keyPrefix, width: "0.25em" });
      }
      return m("mo", { key: keyPrefix }, esc);
    }

    const start = c.pos;
    while (c.pos < c.src.length && /[a-zA-Z]/.test(c.src[c.pos]!)) {
      c.pos += 1;
    }
    const cmd = c.src.slice(start, c.pos);

    if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac") {
      const num = readGroup(c);
      const den = readGroup(c);
      return m(
        "mfrac",
        { key: keyPrefix },
        parseExpression(num, `${keyPrefix}n`, depth + 1),
        parseExpression(den, `${keyPrefix}d`, depth + 1),
      );
    }

    if (cmd === "sqrt") {
      const rootIdx = readBracketOpt(c);
      const body = readGroup(c);
      if (rootIdx) {
        return m(
          "mroot",
          { key: keyPrefix },
          parseExpression(body, `${keyPrefix}b`, depth + 1),
          parseExpression(rootIdx, `${keyPrefix}r`, depth + 1),
        );
      }
      return m(
        "msqrt",
        { key: keyPrefix },
        parseExpression(body, `${keyPrefix}b`, depth + 1),
      );
    }

    if (cmd === "text" || cmd === "mathrm" || cmd === "textbf") {
      const txt = readGroup(c);
      return m("mtext", { key: keyPrefix }, txt);
    }

    if (cmd === "vec" || cmd === "hat" || cmd === "bar" || cmd === "overline") {
      const body = readGroup(c);
      const accentChar =
        cmd === "vec" ? "→" : cmd === "hat" ? "^" : "¯";
      return m(
        "mover",
        { key: keyPrefix, accent: "true" },
        parseExpression(body, `${keyPrefix}v`, depth + 1),
        m("mo", null, accentChar),
      );
    }

    if (cmd === "left" || cmd === "right") {
      skipSpaces(c);
      if (c.pos < c.src.length) {
        const delim = c.src[c.pos]!;
        c.pos += 1;
        if (delim === ".") return m("mrow", { key: keyPrefix });
        return m("mo", { key: keyPrefix }, delim);
      }
      return null;
    }

    if (cmd === "begin") {
      const env = readGroup(c);
      const endToken = `\\end{${env}}`;
      const endIdx = c.src.indexOf(endToken, c.pos);
      const body =
        endIdx === -1 ? c.src.slice(c.pos) : c.src.slice(c.pos, endIdx);
      c.pos = endIdx === -1 ? c.src.length : endIdx + endToken.length;

      const rows = body
        .split(/\\\\/)
        .map((r) => r.trim())
        .filter(Boolean)
        .slice(0, 20);

      const table = m(
        "mtable",
        { rowspacing: "0.35em", columnspacing: "0.8em" },
        ...rows.map((rowStr, rIdx) =>
          m(
            "mtr",
            { key: `${keyPrefix}r${rIdx}` },
            ...rowStr
              .split("&")
              .slice(0, 12)
              .map((cell, cIdx) =>
                m(
                  "mtd",
                  { key: `${keyPrefix}c${rIdx}_${cIdx}` },
                  parseExpression(cell.trim(), `${keyPrefix}m${rIdx}_${cIdx}`, depth + 1),
                ),
              ),
          ),
        ),
      );

      const openBracket =
        env === "bmatrix" ? "[" : env === "pmatrix" ? "(" : env === "vmatrix" ? "|" : "";
      const closeBracket =
        env === "bmatrix" ? "]" : env === "pmatrix" ? ")" : env === "vmatrix" ? "|" : "";

      if (openBracket) {
        return m(
          "mrow",
          { key: keyPrefix },
          m("mo", null, openBracket),
          table,
          m("mo", null, closeBracket),
        );
      }
      return React.cloneElement(table, { key: keyPrefix });
    }

    const mapped = SYMBOLS[cmd];
    if (mapped) {
      const isFunc = /^(sin|cos|tan|log|ln|lim|max|min|exp)$/.test(cmd);
      return m(isFunc ? "mi" : "mo", { key: keyPrefix }, mapped);
    }

    return m("mi", { key: keyPrefix }, cmd);
  }

  // Sayılar
  if (/[0-9]/.test(ch)) {
    const start = c.pos;
    while (c.pos < c.src.length && /[0-9.,]/.test(c.src[c.pos]!)) {
      c.pos += 1;
    }
    return m("mn", { key: keyPrefix }, c.src.slice(start, c.pos));
  }

  // Harfler / değişkenler
  if (/[a-zA-ZğüşıöçĞÜŞİÖÇ]/.test(ch)) {
    c.pos += 1;
    return m("mi", { key: keyPrefix }, ch);
  }

  // Operatörler ve parantezler
  c.pos += 1;
  return m("mo", { key: keyPrefix }, ch);
}

function parseExpression(
  latex: string,
  prefix = "e",
  depth = 0,
): React.ReactElement {
  if (depth > 24) {
    return m("mtext", { key: prefix }, latex.slice(0, 32));
  }
  const c: ParseCursor = { src: latex.slice(0, 2000), pos: 0 };
  const nodes: React.ReactNode[] = [];
  let idx = 0;

  while (c.pos < c.src.length) {
    skipSpaces(c);
    if (c.pos >= c.src.length) break;

    const base = parseAtom(c, `${prefix}_${idx}`, depth);
    if (!base) break;

    let sub: React.ReactNode | null = null;
    let sup: React.ReactNode | null = null;

    for (let k = 0; k < 2; k += 1) {
      skipSpaces(c);
      if (c.src[c.pos] === "_" && !sub) {
        c.pos += 1;
        sub = parseExpression(readGroup(c), `${prefix}_${idx}_sub`, depth + 1);
      } else if (c.src[c.pos] === "^" && !sup) {
        c.pos += 1;
        sup = parseExpression(readGroup(c), `${prefix}_${idx}_sup`, depth + 1);
      }
    }

    if (sub && sup) {
      nodes.push(m("msubsup", { key: `${prefix}_ss_${idx}` }, base, sub, sup));
    } else if (sub) {
      nodes.push(m("msub", { key: `${prefix}_sb_${idx}` }, base, sub));
    } else if (sup) {
      nodes.push(m("msup", { key: `${prefix}_sp_${idx}` }, base, sup));
    } else {
      nodes.push(base);
    }
    idx += 1;
  }

  if (nodes.length === 1 && React.isValidElement(nodes[0])) {
    return nodes[0];
  }
  return m("mrow", { key: prefix }, ...nodes);
}

export function LatexMathView({
  latex,
  displayMode = false,
  className,
}: {
  latex: string;
  displayMode?: boolean;
  className?: string;
}) {
  const trimmed = latex.trim();
  const tree = React.useMemo(
    () => (trimmed ? parseExpression(trimmed, "root") : null),
    [trimmed],
  );

  if (!trimmed || !tree) {
    return (
      <span className="text-xs italic text-ink-muted">
        Formül girmek için tıklayın (ör. \frac&#123;-b \pm \sqrt&#123;b^2 - 4ac&#125;&#125;&#123;2a&#125;)
      </span>
    );
  }

  return m(
    "math",
    {
      display: displayMode ? "block" : "inline",
      className: className ?? (displayMode ? "text-lg text-ink" : "text-ink"),
    },
    tree,
  );
}
