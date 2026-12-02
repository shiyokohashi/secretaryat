(() => {
  const HORSE_TYPES = {
    white: { graze: "assets/horse/frames/graze.png" },
    brown: { graze: "assets/horse/brown/frames/graze.png" },
    black: { graze: "assets/horse/black/frames/graze.png" },
    tan: { graze: "assets/horse/tan/frames/graze.png" },
    grey: { graze: "assets/horse/grey/frames/graze.png" },
  };

  const stableList = document.getElementById("stable-list");
  const stableEmptyHint = document.getElementById("stable-empty-hint");
  const minimizeBtn = document.getElementById("minimize-btn");
  const closeBtn = document.getElementById("close-btn");

  /** @type {Array<{id: string, text: string, kind: string, completedAt: number}>} */
  let stable = [];

  minimizeBtn.addEventListener("click", () => window.stable?.minimize());
  closeBtn.addEventListener("click", () => window.stable?.close());

  window.stable?.onStableChanged(() => {
    loadStable();
  });

  async function loadStable() {
    try {
      const saved = await window.stable.loadStable();
      stable = Array.isArray(saved) ? saved : [];
      renderStable();
    } catch (error) {
      console.error(error);
    }
  }

  async function removeFromStable(id) {
    stable = stable.filter((horse) => horse.id !== id);
    try {
      await window.stable.saveStable(stable);
    } catch (error) {
      console.error(error);
    }
    renderStable();
  }

  function renderStable() {
    stableList.replaceChildren();
    for (const horse of stable) {
      const item = document.createElement("li");
      item.className = "stable-item";
      item.dataset.kind = horse.kind;

      const sprite = document.createElement("div");
      sprite.className = "stable-horse-sprite";
      sprite.setAttribute("aria-hidden", "true");
      const frames = HORSE_TYPES[horse.kind] || HORSE_TYPES.white;
      sprite.style.backgroundImage = `url("${frames.graze}")`;

      const body = document.createElement("div");
      body.className = "stable-item-body";

      const text = document.createElement("p");
      text.className = "stable-item-text";
      text.textContent = horse.text;

      const date = document.createElement("p");
      date.className = "stable-item-date";
      date.textContent = formatStableDate(horse.completedAt);

      body.append(text, date);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "stable-remove";
      removeBtn.setAttribute("aria-label", `Remove ${horse.text} from stable`);
      removeBtn.textContent = "×";
      removeBtn.addEventListener("click", () => removeFromStable(horse.id));

      item.append(sprite, body, removeBtn);
      stableList.append(item);
    }
    stableEmptyHint.hidden = stable.length > 0;
  }

  function formatStableDate(timestamp) {
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  }

  loadStable();
})();
