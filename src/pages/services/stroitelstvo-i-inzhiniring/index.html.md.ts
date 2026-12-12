import type { APIRoute } from "astro";
import { markdownResponse } from "../../../lib/geo";
import { engineering as e } from "../../../data/engineering";

export const GET: APIRoute = ({ site }) => markdownResponse([
  `# ${e.title}`,
  e.lead,
  "## Что входит в разработку",
  ...e.blocks.map((item) => `- **${item.title}.** ${item.copy}`),
  "## От задачи на объекте до заявки",
  ...e.route.map((step, index) => `${index + 1}. **${step.title}.** ${step.copy}`),
  "## Кейс MC Project",
  "Более 20 целевых заявок после запуска Яндекс Директа. 300+ млн ₽ — оценка потенциальной прибыли по этим заявкам на ноябрь 2026 года, не фактическая прибыль или выручка.",
  `[Читать кейс MC Project](${new URL("/works/mc-project/", site)})`,
  `[Редизайн «Технологии инъектирования»](${new URL("/works/ti-redesign/", site)}) — 15 адаптивных HTML/CSS-шаблонов на основе 57 страниц существующего сайта; внедрение в WordPress не входило в этот этап.`,
  "## Форматы сайта и стоимость",
  ...e.formats.map((item) => `- **${item.name}.** ${item.use} ${item.scope}`),
  e.estimate,
  "## Как работаю",
  ...e.steps.map((item) => `- **${item.title}.** ${item.copy}`),
  "## Частые вопросы",
  ...e.faq.map((item) => `### ${item.title}\n\n${item.copy}`),
  `[Обсудить сайт](${new URL(e.path + "#contact", site)})`,
].join("\n\n"));
