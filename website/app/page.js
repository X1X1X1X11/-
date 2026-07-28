"use client";

import { useEffect, useMemo, useState } from "react";

const pluginName = process.env.NEXT_PUBLIC_PLUGIN_NAME || "天猫主图下载器";
const pluginDescription =
  process.env.NEXT_PUBLIC_PLUGIN_DESCRIPTION ||
  "一键获取天猫商品高清主图，让素材整理更简单。";

function formatSize(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}

function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric" }).format(
        new Date(value)
      )
    : "";
}

export default function Home() {
  const [releases, setReleases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const latest = releases[0];
  const totalDownloads = useMemo(
    () => releases.flatMap((item) => item.assets).reduce((sum, asset) => sum + asset.downloads, 0),
    [releases]
  );

  async function load() {
    setLoading(true);
    const response = await fetch("/api/releases");
    const data = await response.json();
    setLoading(false);
    if (!response.ok) return setError(data.error);
    setReleases(data.releases);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <main>
      <nav className="nav shell">
        <a className="brand" href="#">
          <span className="brandMark">TM</span>
          <span>{pluginName}</span>
        </a>
        <div className="navLinks">
          <a href="#versions">版本记录</a>
          <a href="/admin">管理后台</a>
        </div>
      </nav>

      <section className="hero shell">
        <div className="heroCopy">
          <div className="eyebrow"><span /> 官方发布渠道</div>
          <h1>好素材，<em>一键抵达。</em></h1>
          <p>{pluginDescription}</p>
          <div className="heroActions">
            {latest?.assets[0] ? (
              <a className="primary" href={latest.assets[0].url}>
                下载最新版 <span>↓</span>
              </a>
            ) : (
              <span className="primary disabled">{loading ? "正在获取版本…" : "暂无可用版本"}</span>
            )}
            <a className="secondary" href="#versions">查看历史版本</a>
          </div>
          <div className="meta">
            <span>最新版本 <b>{latest?.version || "—"}</b></span>
            <span>累计下载 <b>{totalDownloads.toLocaleString()}</b></span>
            <span>安全托管 <b>GitHub Releases</b></span>
          </div>
        </div>
        <div className="heroVisual" aria-hidden="true">
          <div className="glow" />
          <div className="productCard">
            <div className="browserTop"><i /><i /><i /></div>
            <div className="productImage">
              <div className="mountain one" />
              <div className="mountain two" />
              <div className="sun" />
            </div>
            <div className="downloadToast">
              <span className="toastIcon">↓</span>
              <span><b>高清主图已就绪</b><small>一键打包 · 原图画质</small></span>
              <span className="check">✓</span>
            </div>
          </div>
        </div>
      </section>

      <section className="features shell">
        <article><span>01</span><h3>原图画质</h3><p>自动识别并获取商品原始尺寸图片。</p></article>
        <article><span>02</span><h3>批量打包</h3><p>主图集中下载，告别逐张重复保存。</p></article>
        <article><span>03</span><h3>版本透明</h3><p>每次更新都有清晰说明与历史记录。</p></article>
      </section>

      <section className="versions shell" id="versions">
        <div className="sectionTitle">
          <div><span>RELEASES</span><h2>版本记录</h2></div>
          <p>建议始终使用最新稳定版，以获得更好的兼容性。</p>
        </div>
        {error && <div className="notice error">{error}</div>}
        {!loading && !error && releases.length === 0 && (
          <div className="notice">管理员尚未发布第一个版本。</div>
        )}
        <div className="releaseList">
          {releases.map((release, index) => (
            <article className="release" key={release.id}>
              <div className="version">
                <b>{release.version}</b>
                {index === 0 && !release.prerelease && <span>最新版</span>}
                {release.prerelease && <span className="beta">测试版</span>}
              </div>
              <div className="releaseInfo">
                <h3>{release.title}</h3>
                <p>{release.notes || "本次版本暂无更新说明。"}</p>
                <small>{formatDate(release.publishedAt)}</small>
              </div>
              <div className="assets">
                {release.assets.map((asset) => (
                  <a href={asset.url} key={asset.id}>
                    <span>下载</span>
                    <small>{formatSize(asset.size)} · {asset.downloads} 次</small>
                  </a>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <footer className="shell">
        <span>© {new Date().getFullYear()} {pluginName}</span>
        <span>让素材收集更轻松。</span>
      </footer>
    </main>
  );
}
