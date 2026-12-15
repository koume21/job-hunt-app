import type { Metadata, Viewport } from "next";
import { Noto_Sans_JP } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/service-worker";
import "./globals.css";

const notoSansJp = Noto_Sans_JP({
  variable: "--font-noto-sans-jp",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: { default: "就活まとめ", template: "%s | 就活まとめ" },
  description:
    "Gmail の就活メールから締切・選考日を見つけ、企業ごとの状況と書類をまとめて管理するアプリ",
  applicationName: "就活まとめ",
  // iPhone で「ホーム画面に追加」したとき、アプリのように開く
  appleWebApp: { capable: true, title: "就活まとめ", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#3355ff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`${notoSansJp.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
