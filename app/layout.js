// Fonts are self-hosted (no requests to Google from visitors' browsers).
import "@fontsource/space-grotesk/300.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "./globals.css";

export const metadata = {
  title: "Four Corners: read every corner of the contract",
  description:
    "Upload an NDA or employment agreement. Four Corners finds the key clauses, quotes each one word for word, explains it in plain English, and checks every quote against your document.",
  openGraph: {
    title: "Four Corners",
    description: "Read every corner of the contract. Key clauses, exact quotes, plain English, every quote checked.",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
