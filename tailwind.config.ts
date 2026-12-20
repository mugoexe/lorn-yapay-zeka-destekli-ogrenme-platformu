import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/features/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--c-canvas) / <alpha-value>)",
        surface: {
          DEFAULT: "rgb(var(--c-surface) / <alpha-value>)",
          elevated: "rgb(var(--c-surface-elevated) / <alpha-value>)",
        },
        card: {
          DEFAULT: "rgb(var(--c-card) / <alpha-value>)",
          hover: "rgb(var(--c-card-hover) / <alpha-value>)",
        },
        studio: {
          DEFAULT: "rgb(var(--c-studio) / <alpha-value>)",
          tile: "rgb(var(--c-studio-tile) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "rgb(var(--c-accent) / <alpha-value>)",
          hover: "rgb(var(--c-accent-hover) / <alpha-value>)",
          subtle: "var(--accent-subtle)",
        },
        status: {
          easy: "rgb(var(--c-status-easy) / <alpha-value>)",
          warn: "rgb(var(--c-status-warn) / <alpha-value>)",
          repeat: "rgb(var(--c-status-repeat) / <alpha-value>)",
        },
        ink: {
          DEFAULT: "rgb(var(--c-ink) / <alpha-value>)",
          muted: "rgb(var(--c-ink-muted) / <alpha-value>)",
          on: "rgb(var(--c-on-accent) / <alpha-value>)",
        },
        line: "rgb(var(--c-line) / <alpha-value>)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem",
      },
      boxShadow: {
        card: "var(--shadow-card)",
        glow: "var(--shadow-glow)",
      },
    },
  },
  plugins: [],
};

export default config;
