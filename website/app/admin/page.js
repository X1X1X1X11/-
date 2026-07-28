"use client";

import { useEffect, useState } from "react";

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState(null);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/session")
      .then((response) => response.json())
      .then((data) => setAuthenticated(data.authenticated));
  }, []);

  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) return setMessage(data.error);
    setAuthenticated(true);
  }

  async function publish(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("正在上传并发布，请勿关闭页面…");
    const response = await fetch("/api/admin/releases", {
      method: "POST",
      body: new FormData(event.currentTarget)
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) return setMessage(data.error);
    setMessage(`${data.version} 已成功发布。`);
    event.currentTarget.reset();
  }

  if (authenticated === null) {
    return <main className="adminWrap"><div className="adminCard">正在验证管理身份…</div></main>;
  }

  return (
    <main className="adminWrap">
      <a className="back" href="/">← 返回下载页</a>
      {!authenticated ? (
        <form className="adminCard loginCard" onSubmit={login}>
          <div className="adminIcon">◆</div>
          <p className="kicker">ADMIN CONSOLE</p>
          <h1>管理后台</h1>
          <p>登录后可上传插件文件并发布新版本。</p>
          <label>管理密码<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus /></label>
          {message && <div className="formMessage error">{message}</div>}
          <button disabled={busy}>{busy ? "正在登录…" : "安全登录"}</button>
        </form>
      ) : (
        <form className="adminCard publishCard" onSubmit={publish}>
          <div className="adminHeading">
            <div><p className="kicker">NEW RELEASE</p><h1>发布新版本</h1></div>
            <button className="textButton" type="button" onClick={async () => {
              await fetch("/api/admin/logout", { method: "POST" });
              setAuthenticated(false);
            }}>退出登录</button>
          </div>
          <div className="formGrid">
            <label>版本号<input name="version" placeholder="v1.2.0" required /></label>
            <label>版本标题<input name="title" placeholder="稳定版更新" required /></label>
          </div>
          <label>更新说明<textarea name="notes" rows="7" placeholder={"新增：批量下载功能\n优化：图片识别速度"} /></label>
          <label className="fileDrop">
            <span>选择插件安装文件</span>
            <small>支持 ZIP、CRX 等格式，建议文件名包含版本号</small>
            <input name="file" type="file" required />
          </label>
          <label className="checkbox"><input name="prerelease" type="checkbox" value="true" /> 标记为测试版</label>
          {message && <div className="formMessage">{message}</div>}
          <button disabled={busy}>{busy ? "正在处理…" : "上传并发布"}</button>
        </form>
      )}
    </main>
  );
}
