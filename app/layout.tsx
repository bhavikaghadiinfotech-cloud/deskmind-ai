import type { Metadata } from "next";
import "./globals.css";


export const metadata: Metadata = {
  title: "DeskMind AI — Your knowledge, always available",
  description: "Turn business documents into a helpful AI assistant. Answer questions, capture leads and connect your workflows.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
