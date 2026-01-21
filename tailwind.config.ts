import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                background: "var(--background)",
                "surface": "var(--surface)",
                "surface-hover": "var(--surface-hover)",
                "text-main": "var(--text-main)",
                "text-muted": "var(--text-muted)",
                "border": "var(--border)",
                primary: "var(--primary)",
                "primary-hover": "var(--primary-hover)",
                secondary: "var(--secondary)",
                accent: "var(--accent)",
                success: "var(--success)",
                danger: "var(--danger)",
                warning: "var(--warning)",
            },
            boxShadow: {
                "glow": "var(--shadow-glow)",
            },
        },
    },
    plugins: [],
};
export default config;
