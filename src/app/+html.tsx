import Head from "expo-router/head";
import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

const GAME_TITLES: Readonly<Record<string, string>> = {
  asteroids: "Asteroids",
  platformer: "Platformer",
  racing: "Micro Racers",
};

/**
 * Root HTML document for Expo Router static web rendering.
 * The title is derived from the build-time EXPO_PUBLIC_GAME_ID env var
 * (inlined by Metro for web exports); native platforms ignore this file.
 */
export default function RootLayout({ children }: PropsWithChildren) {
  const gameId = process.env.EXPO_PUBLIC_GAME_ID?.trim();
  const title = (gameId ? GAME_TITLES[gameId] : undefined) ?? "ArcadeKernel";

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        <ScrollViewStyleReset />
        <title>{title}</title>
      </head>
      <body>
        {/* Expo's static renderer injects an empty helmet title
            (<title data-rh="true">) as the first <title> in <head>, and
            browsers use the first title element. Registering the same
            title through expo-router/head fills that helmet title on
            every route; the plain <title> above stays as served fallback. */}
        <Head>
          <title>{title}</title>
        </Head>
        {children}
      </body>
    </html>
  );
}
