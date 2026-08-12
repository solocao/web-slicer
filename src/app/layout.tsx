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
      <body className="h-full" suppressHydrationWarning>
        {/* 在 React hydration 前移除浏览器扩展（如注入 _CD_ICON_ 图标的下载助手插件）
            插入的节点，避免导致 SSR/Client HTML 不一致的 hydration mismatch */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
              try {
                document.querySelectorAll('[id^="_CD_ICON_"]').forEach(function(n){ n.remove(); });
              } catch(e) {}
            })();`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
