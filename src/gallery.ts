import { drawingGroup, drawings, previews } from "./assets";
import { artwork } from "./layers";
import { renderIcon } from "./svg";

const section = document.querySelector<HTMLElement>(".gallery")!;
const grid = section.querySelector<HTMLElement>(".gallery-grid")!;
const filter = section.querySelector("select")!;
const search = section.querySelector<HTMLInputElement>('input[type="search"]')!;
const dialog = section.querySelector("dialog")!;
const overlay = dialog.querySelector("label")!;
const slider = overlay.querySelector("input")!;
const download = dialog.querySelector("a")!;
const notice = dialog.querySelector<HTMLElement>('[role="alert"]')!;
const references = new Set(drawings.ids);

function group(id: string) {
  if (!references.has(id)) return "named";
  return drawingGroup(id);
}

function blend() {
  dialog.querySelectorAll("img")[2].style.opacity = String(Number(slider.value) / 100);
  overlay.querySelector("output")!.textContent = slider.value + "%";
}
slider.oninput = blend;
dialog.querySelector("button")!.onclick = () => dialog.close();

function sheetColor(image: HTMLImageElement) {
  const context = document.createElement("canvas").getContext("2d")!;
  context.drawImage(image, 0, 0);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `rgb(${r} ${g} ${b})`;
}

async function inspect(id: string, preview: HTMLImageElement) {
  const src = preview.src;
  const recreation = dialog.querySelector<HTMLImageElement>('img[alt="Recreation"]')!;
  const caption = dialog.querySelectorAll("figcaption")[1];
  recreation.style.backgroundColor = "";
  const paired = references.has(id);
  dialog.querySelector("h2")!.textContent = id;
  dialog.classList.toggle("single", !paired);

  dialog.querySelectorAll("figure")[0].hidden = overlay.hidden = !paired;
  caption.textContent = paired ? "Preview" : "Studio design";
  for (const image of dialog.querySelectorAll("img")) image.src = src;
  slider.value = "0";
  blend();

  notice.textContent = "";
  download.hidden = true;
  download.download = id + ".svg";
  dialog.showModal();

  try {
    let url = src;
    if (paired) {
      const layers = await drawings.get(id);
      if (download.download !== id + ".svg") return;
      if (!layers.tile) recreation.style.backgroundColor = sheetColor(preview);
      caption.textContent =
        "model" in layers &&
        (layers.model === "scene" || layers.model === "recipe" || layers.model === "camera")
          ? "Built from shapes"
          : "Fitted vector";
      const svg = renderIcon(id, () => artwork(layers), 1024);
      url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    }
    if (download.download !== id + ".svg") return;
    recreation.src = url;
    download.href = url;
    download.hidden = false;
  } catch (error) {
    if (download.download === id + ".svg") notice.textContent = String(error);
  }
}

async function load(button: HTMLButtonElement) {
  const id = button.value;
  button.disabled = true;
  try {
    const image = new Image();
    image.alt = "";
    image.src = await previews.get(id);
    await image.decode();
    button.replaceChildren(image, id);
    button.onclick = () => void inspect(id, image);
  } catch {
    button.textContent = "Retry " + id;
    button.onclick = () => void load(button);
  } finally {
    button.disabled = false;
  }
}

const observer = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      void load(target as HTMLButtonElement);
    }
  },
  { rootMargin: "240px" },
);

function show() {
  observer.disconnect();
  grid.replaceChildren();
  const term = search.value.trim().toLowerCase();
  for (const id of previews.ids) {
    if ((filter.value && group(id) !== filter.value) || !id.includes(term)) continue;
    const button = document.createElement("button");
    button.className = references.has(id) ? "pair" : "design";
    button.value = id;
    button.textContent = id;
    button.disabled = true;
    grid.append(button);
    observer.observe(button);
  }
  section.querySelector("output")!.textContent = grid.childElementCount
    ? String(grid.childElementCount)
    : "No matches";
}

export function gallery(initial: boolean, restore: () => void) {
  const tab = document.querySelector<HTMLButtonElement>(".gallery-tab")!;

  function open() {
    document.querySelector("main")!.hidden = true;
    section.hidden = false;
    for (const button of document.querySelectorAll("nav button"))
      button.setAttribute("aria-pressed", String(button === tab));
    if (!grid.childElementCount) show();
  }

  const mode = section.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  mode.onchange = () => grid.classList.toggle("originals", mode.checked);
  filter.onchange = () => {
    mode.disabled = filter.value === "named";
    show();
  };
  search.oninput = show;

  tab.onclick = () => {
    location.hash = "gallery";
  };
  window.onhashchange = () => (location.hash === "#gallery" ? open() : restore());
  if (initial) open();
}
