const api = "https://api.github.com";

function config() {
  const owner = process.env.GITHUB_OWNER;
  const repo = process.env.GITHUB_REPO;
  const token = process.env.GITHUB_TOKEN;
  if (!owner || !repo) throw new Error("尚未配置 GITHUB_OWNER / GITHUB_REPO");
  return { owner, repo, token };
}

async function request(url, options = {}, needsAuth = false) {
  const { token } = config();
  if (needsAuth && !token) throw new Error("尚未配置 GITHUB_TOKEN");
  const response = await fetch(url, {
    ...options,
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`GitHub 请求失败（${response.status}）：${detail.slice(0, 300)}`);
  }
  if (response.status === 204) return null;
  return response.json();
}

export async function listReleases() {
  const { owner, repo } = config();
  const items = await request(`${api}/repos/${owner}/${repo}/releases?per_page=50`);
  return items
    .filter((item) => !item.draft)
    .map((item) => ({
      id: item.id,
      version: item.tag_name,
      title: item.name || item.tag_name,
      notes: item.body || "",
      publishedAt: item.published_at,
      prerelease: item.prerelease,
      assets: item.assets.map((asset) => ({
        id: asset.id,
        name: asset.name,
        size: asset.size,
        downloads: asset.download_count,
        url: asset.browser_download_url
      }))
    }));
}

export async function createRelease({ version, title, notes, prerelease }) {
  const { owner, repo } = config();
  return request(
    `${api}/repos/${owner}/${repo}/releases`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tag_name: version,
        name: title || version,
        body: notes,
        draft: false,
        prerelease
      })
    },
    true
  );
}

export async function uploadAsset(uploadUrl, file) {
  const url = uploadUrl.replace("{?name,label}", `?name=${encodeURIComponent(file.name)}`);
  return request(
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        "Content-Length": String(file.size)
      },
      body: Buffer.from(await file.arrayBuffer())
    },
    true
  );
}
