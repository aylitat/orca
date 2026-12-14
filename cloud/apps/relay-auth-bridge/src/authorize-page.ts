export type AuthorizePageInput = {
  clientId: string
  redirectUri: string
  state: string
  nonce: string
  challenge: string
  localProfileId: string
}

// HTML 转义，防止 query 参数注入授权页。
function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

// 渲染双 Tab 授权页：授权码凭据与账号密码，产出统一是 PKCE code。
export function renderAuthorizePage(input: AuthorizePageInput): string {
  const hidden: [string, string][] = [
    ['redirect_uri', input.redirectUri],
    ['state', input.state],
    ['nonce', input.nonce],
    ['code_challenge', input.challenge],
    ['local_profile_id', input.localProfileId],
    ['client_id', input.clientId]
  ]
  const hiddenHtml = hidden
    .map(
      ([name, value]) =>
        `<input type="hidden" name="${name ?? ''}" value="${escapeHtml(value ?? '')}">`
    )
    .join('\n')

  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>Orca 登录</title>
<style>
body{font-family:system-ui,sans-serif;max-width:420px;margin:8vh auto;color:#222}
.tabs{display:flex;gap:8px;margin-bottom:16px}
.tab{flex:1;padding:10px;cursor:pointer;border:1px solid #ccc;background:#fafafa}
.tab.active{background:#222;color:#fff}
form{display:none}form.active{display:block}
label{display:block;margin:10px 0 4px}
input[type=text],input[type=password]{width:100%;box-sizing:border-box;padding:8px}
button{margin-top:16px;width:100%;padding:10px;cursor:pointer}
</style></head><body>
<h2>Orca 账号登录</h2>
<div class="tabs">
<div class="tab active" data-target="code">授权码</div>
<div class="tab" data-target="password">账号密码</div>
</div>
<form id="code" class="active" method="post" action="/v1/desktop/auth/authorize/code">
${hiddenHtml}
<label>授权码 / Access Token / Refresh Token</label>
<input type="text" name="credential" required autocomplete="off">
<button type="submit">登录</button>
</form>
<form id="password" method="post" action="/v1/desktop/auth/authorize/password">
${hiddenHtml}
<label>账号</label><input type="text" name="account" required autocomplete="username">
<label>密码</label><input type="password" name="password" required autocomplete="current-password">
<button type="submit">登录</button>
</form>
<script>
for (const tab of document.querySelectorAll('.tab')) {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('form').forEach(f => f.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.target).classList.add('active');
  });
}
</script></body></html>`
}
