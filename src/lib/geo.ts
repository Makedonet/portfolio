import { services } from "../data/services";
import { site } from "../data/site";
import { steps } from "../data/steps";
import type { Work } from "../data/works";
import { caseUrl, works } from "../data/works";

const line = (value: string) => value.replace(/\s+/g, " ").trim();
const title = (value: string) => line(value).replace(/[\[\]\\]/g, "\\$&");
const url = (base: URL, path: string) => new URL(path, base).href;
const copy = (base: URL, path: string) => url(base, `${path.replace(/\/?$/, "/")}index.html.md`);
const item = (name: string, href: string, description: string) => `- [${title(name)}](${href}): ${line(description)}`;

export function markdownResponse(content: string, contentType = "text/markdown") {
  return new Response(content.trimEnd() + "\n", {
    headers: { "Content-Type": `${contentType}; charset=utf-8`, "X-Robots-Tag": "noindex" },
  });
}

export function overview(base: URL) {
  return [
    `# ${site.name}: разработка сайтов под ключ`,
    `> ${site.description}`,
    "## Об авторе и услугах",
    [
      item("Портфолио, процесс работы и контакты", copy(base, "/"), "Публичная текстовая версия главной."),
      item("Что входит в разработку сайта", copy(base, "/services/"), "Структура, тексты, дизайн, разработка, заявки, аналитика и сопровождение."),
    ].join("\n"),
    "## Кейсы",
    works.map((work) => item(work.title, copy(base, caseUrl(work.id)), work.kind)).join("\n"),
  ].join("\n\n");
}

function page(base: URL, path: string, heading: string, description: string, sections: string[]) {
  return [
    `# ${line(heading)}`,
    `> ${line(description)}`,
    `Оригинал: [${line(heading)}](${url(base, path)})`,
    ...sections,
  ].join("\n\n");
}

export function homeMarkdown(base: URL) {
  return page(base, "/", site.title, site.description, [
    "## Работы",
    works.map((work) => item(work.title, url(base, caseUrl(work.id)), work.kind)).join("\n"),
    "## Как проходит работа",
    steps.map((step, index) => `${index + 1}. **${step.title}.** ${line(step.text)}`).join("\n"),
    "## Услуги и контакты",
    [
      item("Что входит в разработку", url(base, "/services/"), "Список услуг и работ."),
      item("Контакты Максима Медведева", url(base, "/#contact"), "Актуальные способы связи на сайте."),
    ].join("\n"),
  ]);
}

export function servicesMarkdown(base: URL) {
  return page(base, "/services/", "Что входит в разработку сайта", site.role, [
    ...services.map((service) => `## ${line(service.title)}\n\n${line(service.text)}`),
  ]);
}

export function workMarkdown(base: URL, work: Work) {
  return page(base, caseUrl(work.id), work.title, work.kind, [
    `## Статус\n\n${line(work.status.label)}${work.now ? `\n\n${line(work.now)}` : ""}`,
    `## Задача\n\n${line(work.task)}`,
    ...(work.result ? [
      `## Результат\n\n${work.result.figures.map((figure) => `- **${line(figure.value)}** ${line(figure.label)}`).join("\n")}\n\n${line(work.result.text)}`,
    ] : []),
    `## Что сделано\n\n${work.done.map((fact) => `- ${line(fact)}`).join("\n")}`,
    `## Технологии\n\n${work.stack.map(line).join(", ")}`,
  ]);
}
