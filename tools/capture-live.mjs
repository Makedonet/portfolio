// Съёмка длинных кадров для «живых окон» (components/LiveWindow.astro).
//
//   npm i --no-save playwright && npx playwright install chromium   # один раз
//   node tools/capture-live.mjs                 # все кадры из tools/live-jobs.json
//   node tools/capture-live.mjs shino-home-desktop moyka-mobile    # только эти
//   node tools/live-post.mjs                    # постеры, полосы шапок, остановки
//
// Задание в live-jobs.json: { id, base (https://…) | root (папка со статикой),
// path, device: "desktop" | "mobile", maxHeight, url, settle?, mode?, prepare?,
// strip? }; settle — пауза на шаге прокрутки, мс, для страниц с картами и
// виджетами; mode: "stitch" — склейка из снимков экрана (см. stitch ниже);
// prepare — имя подготовки страницы перед снимком (см. prepare ниже); strip:
// false — без полосы шапки поверх кадра: у сайта при прокрутке вниз шапка
// прячется, а липким у верха остаётся что-то своё. Компьютер снимается на
// 1440×900, телефон — на 390×844 с DPR 2. Для каждого кадра записываются в
// src/data/live.json высота липкой шапки и остановки «видео» — верхние края
// секций за вычетом шапки. Плавающие кнопки и нижние панели прячутся, счётчики
// (Метрика, Callibri) не грузятся: съёмка не должна портить статистику.
import http from "node:http";
import { readFile, writeFile, stat, mkdir, rm } from "node:fs/promises";
import { join, extname } from "node:path";

let playwright;
try {
  playwright = await import("playwright");
} catch {
  console.error("Нужен Playwright: npm i --no-save playwright && npx playwright install chromium");
  process.exit(1);
}
const jobsPath = "tools/live-jobs.json";
const outDir = "src/assets/live";
const manifestPath = "src/data/live.json";
const only = new Set(process.argv.slice(2));
const jobs = JSON.parse(await readFile(jobsPath, "utf8")).filter((job) => !only.size || only.has(job.id));
await mkdir(outDir, { recursive: true });

let manifest = {};
try {
  manifest = JSON.parse(await readFile(manifestPath, "utf8"));
} catch {}

const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".avif": "image/avif", ".woff2": "font/woff2", ".woff": "font/woff", ".json": "application/json", ".ico": "image/x-icon",
  ".mp4": "video/mp4", ".webm": "video/webm", ".txt": "text/plain",
};
const servers = new Map();
async function serve(root) {
  if (servers.has(root)) return servers.get(root);
  const server = http.createServer(async (req, res) => {
    let file = join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
    try {
      if ((await stat(file)).isDirectory()) file = join(file, "index.html");
      res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  servers.set(root, base);
  return base;
}

/**
 * Кадр склейкой из снимков экрана — для страниц с картами и чужими iframe
 * (виджеты отзывов): в полностраничном снимке Chromium оставляет их чёрными
 * за пределами экрана. Шапку со второго экрана прячем: её полоса и так лежит
 * поверх кадра в окне. Липкие сцены (закреплённые при прокрутке блоки) так
 * снимать нельзя — они попадут в кадр несколько раз; для них режим по умолчанию.
 */
async function stitch(page, file, { width, height, vh, dpr, settle }) {
  const { default: sharp } = await import("sharp");
  const parts = [];
  for (let y = 0; y < height; y += vh) {
    const actual = await page.evaluate((top) => {
      window.scrollTo({ top, behavior: "instant" });
      return Math.round(window.scrollY);
    }, y);
    if (y > 0 && parts.length === 1) {
      // Шапку ищем после паузы: на части сайтов (mc-project) она становится
      // плавающей по событию прокрутки, а оно приходит уже после scrollTo.
      // Без паузы шапка не находилась и повторялась на каждом экране склейки.
      await page.waitForTimeout(settle);
      await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        for (const el of document.querySelectorAll("body *")) {
          const cs = getComputedStyle(el);
          if (cs.position !== "fixed" && cs.position !== "sticky") continue;
          const r = el.getBoundingClientRect();
          if (r.top <= 1 && r.width >= vw * 0.8 && r.height >= 30 && r.height <= 240) {
            el.dataset.captureHidden = "";
            el.style.setProperty("visibility", "hidden", "important");
          } else if (cs.position === "sticky") {
            // Липкий блок внутри секции (заголовок у списка вопросов, окно
            // плеера шагов на шиномонтаже) попал бы в склейку несколько раз —
            // ставим его на место. top тоже сбрасываем: у relative он сдвигает
            // блок, и окно плеера съезжало вниз на свой отступ под шапку.
            el.dataset.captureUnstuck = "";
            el.style.setProperty("position", "relative", "important");
            el.style.setProperty("top", "auto", "important");
          }
        }
      });
    }
    await page.waitForTimeout(settle);
    // Плавающие кнопки и нижние панели часто появляются только после прокрутки —
    // прячем их на каждом экране, иначе они повторятся в склейке. Одной
    // visibility мало: потомок со своим `visibility: visible` (кнопка «наверх»
    // в нижней панели шиномонтажа) проступает сквозь скрытого родителя, а
    // opacity гасит всё содержимое.
    await page.evaluate(() => {
      for (const el of document.querySelectorAll("body *")) {
        const cs = getComputedStyle(el);
        if (cs.position !== "fixed") continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.top > innerHeight * 0.45 || r.height > innerHeight * 0.6) {
          el.style.setProperty("visibility", "hidden", "important");
          el.style.setProperty("opacity", "0", "important");
        }
      }
    });
    const shot = await page.screenshot({ type: "png" });
    const top = (y - actual) * dpr; // у низа страницы прокрутка упирается в конец
    const h = Math.min(vh, height - y) * dpr;
    parts.push({ input: await sharp(shot).extract({ left: 0, top, width: width * dpr, height: h }).toBuffer(), top: y * dpr, left: 0 });
  }
  await sharp({ create: { width: width * dpr, height: height * dpr, channels: 3, background: "#ffffff" } })
    .composite(parts)
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(file);
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("[data-capture-hidden]")) {
      el.style.removeProperty("visibility");
      delete el.dataset.captureHidden;
    }
    for (const el of document.querySelectorAll("[data-capture-unstuck]")) {
      el.style.removeProperty("position");
      el.style.removeProperty("top");
      delete el.dataset.captureUnstuck;
    }
  });
}

/**
 * Подготовка страницы перед снимком — для сайтов, которые в длинный кадр как
 * есть не ложатся. Задание ссылается на неё полем prepare.
 */
const prepare = {
  // ti-redesign: справа от глав услуг — закреплённая панель, сцены в ней
  // сменяют друг друга, пока листаются главы. В длинном кадре панель стояла бы
  // одна у первой главы. К тому же полностраничный снимок растягивает окно на
  // всю страницу, из-за этого сайт переключает сцену — и она попадает в кадр
  // прозрачной, на середине перехода. Поэтому у каждой главы ставим свою копию
  // панели с её сценой, а переходы на странице выключаем.
  "stage-per-chapter": () => {
    const style = document.createElement("style");
    style.textContent = "*, *::before, *::after { transition: none !important; }";
    document.head.append(style);
    const stage = document.querySelector("[data-stage]");
    const chapters = [...document.querySelectorAll(".chapter[data-zone]")];
    if (!stage || !chapters.length) return;
    const grid = stage.parentElement;
    const g = grid.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    // Копия стоит у своей главы так же, как панель у первой.
    const offset = s.top - chapters[0].getBoundingClientRect().top;
    grid.style.setProperty("position", "relative", "important");
    for (const chapter of chapters) {
      const zone = chapter.dataset.zone;
      const copy = stage.cloneNode(true);
      copy.removeAttribute("data-stage");
      for (const fig of copy.querySelectorAll(".scene")) if (fig.dataset.scene !== zone) fig.remove();
      const fig = copy.querySelector(".scene");
      fig?.classList.remove("is-past");
      fig?.classList.add("is-current", "is-active");
      const name = document.querySelector(`[data-zone-link="${zone}"]`);
      copy.querySelector(".stage-zone").textContent = name ? name.textContent.trim() : "";
      const css = {
        position: "absolute",
        margin: "0",
        left: `${s.left - g.left}px`,
        width: `${s.width}px`,
        height: `${s.height}px`,
        top: `${chapter.getBoundingClientRect().top - g.top + offset}px`,
      };
      for (const [k, v] of Object.entries(css)) copy.style.setProperty(k, v, "important");
      grid.append(copy);
    }
    // Не display: none — копии берут градиенты по id из сцен оригинала.
    stage.style.setProperty("visibility", "hidden", "important");
  },
};

// Счётчики и трекеры не грузим: снимок не должен портить статистику заказчика.
// Только по домену счётчика: слово «metrika» в адресе есть и у собственных
// модулей сайтов (_astro/metrika.*.js) — без них не грузился весь скрипт
// страницы, а с ним и карта.
const BLOCK = /^https?:\/\/([^/]*\.)?(mc\.yandex\.(ru|com)|callibri\.ru|google-analytics\.com|googletagmanager\.com|top-fwz1\.mail\.ru)\//i;

// В облачном окружении выход в сеть — через прокси из HTTPS_PROXY; локально
// переменной нет, и браузер ходит напрямую.
const browser = await playwright.chromium.launch(
  process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {},
);
for (const job of jobs) {
  const base = job.root ? await serve(job.root) : job.base;
  const mobile = job.device === "mobile";
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: "reduce",
    locale: "ru-RU",
  });
  await ctx.route("**/*", (route) => {
    const url = route.request().url();
    if (BLOCK.test(url)) return route.abort();
    if (job.root && !url.startsWith(base)) return route.abort();
    return route.continue();
  });
  const page = await ctx.newPage();
  await page.goto(base + job.path, { waitUntil: "load", timeout: 60000 });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);

  // Прокрутка вниз и обратно: догружаются ленивые картинки и блоки.
  // settle — пауза на каждом шаге: карты и виджеты отзывов часто грузятся,
  // только когда прокрутка остановилась.
  await page.evaluate(
    async ({ max, settle }) => {
      const step = Math.round(innerHeight * 0.7);
      for (let y = 0; y < Math.min(document.documentElement.scrollHeight, max + innerHeight); y += step) {
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((r) => setTimeout(r, settle));
      }
      window.scrollTo({ top: 0, behavior: "instant" });
    },
    { max: job.maxHeight, settle: job.settle ?? 250 },
  );
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  if (job.prepare) {
    await page.evaluate(prepare[job.prepare]);
    await page.waitForTimeout(300);
  }

  const info = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    let header = 0;
    const hidden = [];
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.position !== "fixed" && cs.position !== "sticky") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || cs.visibility === "hidden" || cs.display === "none") continue;
      const isHeader = r.top <= 1 && r.width >= vw * 0.8 && r.height >= 30 && r.height <= 240;
      if (isHeader) {
        header = Math.max(header, Math.round(r.bottom));
      } else if (cs.position === "fixed" && (r.top > innerHeight * 0.45 || r.height > innerHeight * 0.6)) {
        // Плавающие кнопки, нижние панели, баннеры, открывающиеся меню — в
        // кадре им не место. Фиксированное у верха (бургер) остаётся: оно часть шапки.
        el.style.setProperty("visibility", "hidden", "important");
        el.style.setProperty("opacity", "0", "important");
        hidden.push(el.tagName.toLowerCase() + "." + String(el.className).slice(0, 40));
      }
    }
    const tops = [...document.querySelectorAll("section, footer, main > div, main > article")]
      .map((el) => Math.round(el.getBoundingClientRect().top + scrollY))
      .filter((t) => t > 0);
    return { header, tops, height: document.documentElement.scrollHeight, vh: innerHeight, hidden };
  });

  // Некоторые кейсы показывают основную страницу без стороннего виджета в футере.
  const end = job.endAt ? await page.locator(job.endAt).first().evaluate(
    (el) => Math.round(el.getBoundingClientRect().top + scrollY),
  ) : Infinity;
  const height = Math.min(info.height, job.maxHeight, end);
  const vh = info.vh;
  // Остановки: край секции под шапкой; ближе 0.55 экрана к предыдущей — пропускаем.
  const stops = [];
  for (const t of [...new Set(info.tops)].sort((a, b) => a - b)) {
    const s = t - info.header;
    if (s <= vh * 0.4 || s > height - vh) continue;
    if (stops.length && s - stops[stops.length - 1] < vh * 0.55) continue;
    stops.push(s);
  }

  const file = join(outDir, `${job.id}.jpg`);
  if (job.mode === "stitch") {
    await stitch(page, file, { width: mobile ? 390 : 1440, height, vh, dpr: mobile ? 2 : 1, settle: job.settle ?? 600 });
  } else {
    await page.screenshot({
      path: file,
      type: "jpeg",
      quality: 88,
      fullPage: true,
      clip: { x: 0, y: 0, width: mobile ? 390 : 1440, height },
    });
  }
  // Шапка в прокрученном состоянии: на многих сайтах она при прокрутке меняет
  // фон или ужимается. Её полоса лежит поверх листающегося кадра в окне.
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.round(vh * 1.5));
  await page.waitForTimeout(700);
  const strip = job.strip === false ? 0 : await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    let bottom = 0;
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.position !== "fixed" && cs.position !== "sticky") continue;
      const r = el.getBoundingClientRect();
      if (cs.visibility === "hidden" || cs.display === "none" || r.height === 0) continue;
      if (r.top <= 1 && r.bottom > 0 && r.width >= vw * 0.8 && r.height >= 30 && r.height <= 240) bottom = Math.max(bottom, Math.round(r.bottom));
    }
    return bottom;
  });
  if (strip > 0) {
    await mkdir(join(outDir, "headers"), { recursive: true });
    await page.screenshot({
      path: join(outDir, "headers", `${job.id}.jpg`),
      type: "jpeg",
      quality: 90,
      clip: { x: 0, y: 0, width: mobile ? 390 : 1440, height: strip },
    });
  } else {
    // Полоса от прошлой съёмки легла бы поверх нового кадра: окно берёт её по имени файла.
    await rm(join(outDir, "headers", `${job.id}.jpg`), { force: true });
  }

  // rawStops — исходные края секций; live-post.mjs пересчитывает из них stops.
  manifest[job.id] = { url: job.url, device: job.device, width: mobile ? 390 : 1440, height, header: info.header, strip, stops, rawStops: stops };
  console.log(`${job.id}: ${height}px, header ${info.header}, strip ${strip}, stops ${stops.join(",")}${info.hidden.length ? `, скрыто: ${info.hidden.join(" | ")}` : ""}`);
  await ctx.close();
}
await browser.close();
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
process.exit(0);
