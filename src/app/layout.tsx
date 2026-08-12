import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "3MF 多盘预览器",
  description: "基于 Three.js 的 3MF 文件在线预览与切片工具",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="h-full">{children}</body>
    </html>
  );
}
