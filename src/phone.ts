import { drawingGroup, drawings } from "./assets";
import { artwork, type Layers } from "./layers";
import { renderIcon } from "./svg";

const dialog = document.querySelector<HTMLDialogElement>(".phone")!;
const scene = dialog.querySelector<HTMLElement>(".device")!;
const sample = dialog.querySelector<HTMLImageElement>(".installed-info img")!;
const backdrop = dialog.querySelector<HTMLInputElement>("input")!;
const vector = dialog.querySelector<HTMLAnchorElement>(".vector")!;
const json = dialog.querySelector<HTMLAnchorElement>(".layers")!;
const notice = dialog.querySelector("output")!;
const filter = dialog.querySelector("select")!;
const examples = dialog.querySelector<HTMLElement>(".examples")!;

function paint() {
  scene.style.setProperty("--backdrop", backdrop.value);
}
backdrop.oninput = paint;

function install(name: string, url: string, color: string, button?: HTMLButtonElement) {
  dialog.querySelector(".installed")!.setAttribute("href", url);
  sample.src = url;
  dialog.querySelector(".installed-name")!.textContent = button ? caption(name) : name;
  backdrop.value = color;
  paint();
  vector.href = url;
  vector.download = name + ".svg";
  json.hidden = !button;
  examples.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
  button?.setAttribute("aria-pressed", "true");
}

function paper(context: CanvasRenderingContext2D) {
  const { data } = context.getImageData(0, 0, 32, 32);
  let brightness = 0;
  let coverage = 0;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    brightness += alpha * (0.213 * data[i] + 0.715 * data[i + 1] + 0.072 * data[i + 2]);
    coverage += alpha;
  }

  return brightness > coverage * 150 ? "#343442" : "#eeeeef";
}

async function thumbnail(button: HTMLButtonElement, id: string, layers: Layers) {
  const drawing = artwork(layers);
  const source = renderIcon(id, () => drawing, 1024);
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(source);
  const image = button.querySelector("img")!;
  button.onclick = null;
  image.src = url;
  // Sample the tile interior. The first palette entry can be the sheet margin.
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, 32, 32);
  const [r, g, b, a] = context.getImageData(15, 2, 1, 1).data;
  const color =
    layers.tile && a > 128
      ? "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")
      : "#5440cc";
  if (!layers.tile) {
    const singlePlane =
      "model" in layers && layers.model === "surface" && layers.planes.length === 1;
    const foreground = layers.palette.at(-1);
    image.style.background =
      singlePlane && foreground
        ? Number.parseInt(foreground.slice(1, 3), 16) > 150
          ? "#343442"
          : "#eeeeef"
        : paper(context);
  }

  button.onclick = () => {
    install(id, url, color, button);
    json.href = "data:application/json," + encodeURIComponent(JSON.stringify(layers, null, 2));
    json.download = id + ".json";
    sample.style.background = image.style.background;
    dialog.querySelector(".paper")!.setAttribute("fill", image.style.background || "none");
  };
}

async function load(button: HTMLButtonElement) {
  const id = button.title;
  button.disabled = true;
  try {
    await thumbnail(button, id, await drawings.get(id));
  } catch (error) {
    notice.textContent = String(error);
    button.textContent = "Retry";
    button.onclick = () => {
      button.replaceChildren(new Image(), caption(id));
      void load(button);
    };
  } finally {
    button.disabled = false;
  }
}

function caption(id: string) {
  return /^\d/.test(id) ? "R" + id : id.replace("app", "").replace("logo", "L");
}

function browse() {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        const button = target as HTMLButtonElement;
        void load(button);
      }
    },
    { root: examples, rootMargin: "180px" },
  );

  function show() {
    observer.disconnect();
    examples.replaceChildren();
    examples.scrollTop = 0;
    for (const id of drawings.ids) {
      if (filter.value && filter.value !== drawingGroup(id)) continue;

      const button = document.createElement("button");
      button.setAttribute("aria-pressed", "false");
      button.title = id;
      const image = new Image();
      image.alt = "";
      button.append(image, caption(id));
      examples.append(button);
      observer.observe(button);
    }
  }

  filter.onchange = show;
  show();
}

export function mobile(selected: () => { name: string; url: string; color: string }) {
  function current() {
    const { name, url, color } = selected();
    install(name, url, color);
    sample.style.background = "transparent";
    dialog.querySelector(".paper")!.setAttribute("fill", "none");
  }
  dialog.querySelector<HTMLButtonElement>(".current")!.onclick = current;
  dialog.querySelector<HTMLButtonElement>(".close-phone")!.onclick = () => dialog.close();
  document.querySelector<HTMLButtonElement>(".mobile")!.onclick = () => {
    current();
    dialog.showModal();
    if (!examples.childElementCount) {
      browse();
    }
  };
}
