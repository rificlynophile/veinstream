import "@fontsource-variable/outfit";
import "./globals.css";
export const metadata = {
  title: "AniVerse — Anime & Community",
  description: "Discover anime, build your watchlist and join the discussion.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
