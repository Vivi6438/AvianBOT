import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AvianBOT — Khám phá Hồ Sông Đầm",
  description: "Cùng Avian khám phá thế giới chim tại Hồ Sông Đầm: hỏi đáp, hình ảnh và tiếng chim.",
  icons: { icon: "/images/avianbot-logo.png" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
