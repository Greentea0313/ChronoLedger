// R116 (116-1, 116-5, 116-6): `next build`(+ postbuild CSP 주입) 뒤 out/ 의 공개 게임 페이지를 검사한다.
// 사용: node scripts/check-public-pages.mjs   (빌드 후 실행. 실패하면 종료 코드 1)
// - out/games.html 과 out/games/<id>.html 이 생겼고, JS 실행 없이 HTML 본문에 게임명·제목이 들어 있는지
// - 각 페이지에 CSP meta 가 주입됐는지, service role 키 문자열이 산출물에 없는지
// - NEXT_PUBLIC_SITE_URL 이 있으면 sitemap.xml·robots.txt 의 sitemap 줄, 없으면 생략됐는지
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import nextEnv from "@next/env"

nextEnv.loadEnvConfig(process.cwd())

const OUT_DIR = "out"
const errors = []
const fail = (message) => errors.push(message)

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? listFiles(path) : [path]
  })
}

const indexPath = join(OUT_DIR, "index.html")
if (!existsSync(indexPath)) fail(`missing ${indexPath}`)
else {
  const indexHtml = readFileSync(indexPath, "utf8")
  if (!/<h1[^>]*>[^<]*가챠노트[^<]*<\/h1>/.test(indexHtml)) fail("index.html: app name <h1> is not in server-rendered HTML")
  if (!indexHtml.includes('href="/games"')) fail("index.html: missing link to /games")
  if (!indexHtml.includes('href="/dashboard"')) fail("index.html: missing link to /dashboard")
  if (!indexHtml.includes('href="/auth"')) fail("index.html: missing link to /auth")
  if (/http-equiv=["']?refresh/i.test(indexHtml)) fail("index.html: unexpected meta refresh tag")
  if (!indexHtml.includes('http-equiv="Content-Security-Policy"')) fail("index.html: CSP meta not injected")
}

const listPath = join(OUT_DIR, "games.html")
const gamesDir = join(OUT_DIR, "games")
if (!existsSync(listPath)) fail(`missing ${listPath}`)
const gameFiles = existsSync(gamesDir) ? readdirSync(gamesDir).filter((name) => name.endsWith(".html")) : []
if (gameFiles.length === 0) fail(`no game pages under ${gamesDir}`)

const listHtml = existsSync(listPath) ? readFileSync(listPath, "utf8") : ""
for (const file of gameFiles) {
  const gameId = file.replace(/\.html$/, "")
  const html = readFileSync(join(gamesDir, file), "utf8")
  if (!/<title>[^<]+ 픽업·버전 일정 \| 가챠노트<\/title>/.test(html)) fail(`${file}: missing game title in <title>`)
  if (!/<h1[^>]*>[^<]+(?:<!-- -->)? 픽업·버전 일정<\/h1>/.test(html)) fail(`${file}: game name is not in server-rendered HTML`)
  if (!html.includes('http-equiv="Content-Security-Policy"')) fail(`${file}: CSP meta not injected`)
  if (!listHtml.includes(`/games/${gameId}`)) fail(`games.html: missing link to /games/${gameId}`)
}
if (listHtml && !listHtml.includes('http-equiv="Content-Security-Policy"')) fail("games.html: CSP meta not injected")

const serviceRole = /service[_-]?role/i
for (const file of listFiles(OUT_DIR)) {
  if (!/\.(html|js|txt|xml|json)$/.test(file)) continue
  if (serviceRole.test(readFileSync(file, "utf8"))) fail(`${file}: contains a service role reference`)
}

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()
const sitemapPath = join(OUT_DIR, "sitemap.xml")
const robotsPath = join(OUT_DIR, "robots.txt")
if (!existsSync(robotsPath)) fail("missing robots.txt")
else {
  const robots = readFileSync(robotsPath, "utf8")
  if (!/Disallow: \/dashboard/.test(robots) || !/Disallow: \/admin/.test(robots)) fail("robots.txt: app routes are not disallowed")
  if (siteUrl && !/Sitemap: /.test(robots)) fail("robots.txt: Sitemap line missing although NEXT_PUBLIC_SITE_URL is set")
  if (!siteUrl && /Sitemap: /.test(robots)) fail("robots.txt: Sitemap line present although NEXT_PUBLIC_SITE_URL is not set")
}
if (siteUrl) {
  if (!existsSync(sitemapPath)) fail("missing sitemap.xml")
  else {
    const sitemap = readFileSync(sitemapPath, "utf8")
    const urlCount = (sitemap.match(/<url>/g) ?? []).length
    if (urlCount !== gameFiles.length + 2) fail(`sitemap.xml: expected ${gameFiles.length + 2} urls, found ${urlCount}`)
  }
  const sample = gameFiles[0] && readFileSync(join(gamesDir, gameFiles[0]), "utf8")
  if (sample && !/rel="canonical"/.test(sample)) fail("game page: canonical link missing although NEXT_PUBLIC_SITE_URL is set")
} else {
  console.warn("check-public-pages: NEXT_PUBLIC_SITE_URL is not set; sitemap/canonical checks skipped.")
}

if (errors.length > 0) {
  console.error(`check-public-pages: ${errors.length} problem(s)`)
  errors.forEach((message) => console.error(` - ${message}`))
  process.exit(1)
}
console.log(`check-public-pages: OK (${gameFiles.length} game pages)`)
