import "./globals.css";

export const metadata = {
  title: `${process.env.NEXT_PUBLIC_PLUGIN_NAME || "天猫主图下载器"}｜官方下载`,
  description:
    process.env.NEXT_PUBLIC_PLUGIN_DESCRIPTION ||
    "一键获取天猫商品高清主图，让素材整理更简单。"
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
