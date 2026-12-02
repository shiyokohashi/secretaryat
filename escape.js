(() => {
  const horse = document.getElementById("horse");
  const canvas = horse.querySelector(".horse-sprite");

  const HORSE_H = 95;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  async function decodeImage(img) {
    if (typeof img.decode === "function") {
      try {
        await img.decode();
      } catch {
        // decode() can reject for broken images; onload already succeeded
      }
    }
  }

  /** Keep the largest opaque blob in a frame and drop stray edge pixels. */
  function isolateHorseBlob(data, width, height, alphaMin = 24) {
    const total = width * height;
    const mask = new Uint8Array(total);
    for (let i = 0; i < total; i += 1) {
      if (data[i * 4 + 3] > alphaMin) mask[i] = 1;
    }

    let bestSize = 0;
    let best = null;
    const seen = new Uint8Array(total);
    for (let i = 0; i < total; i += 1) {
      if (!mask[i] || seen[i]) continue;
      const stack = [i];
      const blob = [];
      seen[i] = 1;
      while (stack.length) {
        const idx = stack.pop();
        blob.push(idx);
        const x = idx % width;
        const y = (idx / width) | 0;
        if (x > 0 && mask[idx - 1] && !seen[idx - 1]) {
          seen[idx - 1] = 1;
          stack.push(idx - 1);
        }
        if (x < width - 1 && mask[idx + 1] && !seen[idx + 1]) {
          seen[idx + 1] = 1;
          stack.push(idx + 1);
        }
        if (y > 0 && mask[idx - width] && !seen[idx - width]) {
          seen[idx - width] = 1;
          stack.push(idx - width);
        }
        if (y < height - 1 && mask[idx + width] && !seen[idx + width]) {
          seen[idx + width] = 1;
          stack.push(idx + width);
        }
      }
      if (blob.length > bestSize) {
        bestSize = blob.length;
        best = blob;
      }
    }

    if (!best) return null;

    const keep = new Uint8Array(total);
    for (const idx of best) keep[idx] = 1;
    for (let i = 0; i < total; i += 1) {
      if (!keep[i]) data[i * 4 + 3] = 0;
    }
    return keep;
  }

  function cropBounds(data, width, height, alphaMin = 24) {
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (data[(y * width + x) * 4 + 3] <= alphaMin) continue;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
    if (maxX < 0) return null;
    return { minX, minY, maxX, maxY };
  }

  /** Rebuild a run strip so every cell contains only the horse, bottom-centered. */
  function sanitizeRunStrip(source, frameCount, frameW, frameH) {
    const canvas = document.createElement("canvas");
    canvas.width = frameW * frameCount;
    canvas.height = frameH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scratch = document.createElement("canvas");
    const scratchCtx = scratch.getContext("2d", { willReadFrequently: true });
    const cell = document.createElement("canvas");
    cell.width = frameW;
    cell.height = frameH;
    const cellCtx = cell.getContext("2d", { willReadFrequently: true });

    for (let frame = 0; frame < frameCount; frame += 1) {
      scratch.width = frameW;
      scratch.height = frameH;
      scratchCtx.clearRect(0, 0, frameW, frameH);
      scratchCtx.drawImage(
        source,
        frame * frameW,
        0,
        frameW,
        frameH,
        0,
        0,
        frameW,
        frameH
      );

      const image = scratchCtx.getImageData(0, 0, frameW, frameH);
      isolateHorseBlob(image.data, frameW, frameH);
      const bounds = cropBounds(image.data, frameW, frameH);
      if (!bounds) continue;

      const cropW = bounds.maxX - bounds.minX + 1;
      const cropH = bounds.maxY - bounds.minY + 1;
      const crop = scratchCtx.createImageData(cropW, cropH);
      for (let y = 0; y < cropH; y += 1) {
        for (let x = 0; x < cropW; x += 1) {
          const src = ((bounds.minY + y) * frameW + (bounds.minX + x)) * 4;
          const dst = (y * cropW + x) * 4;
          crop.data[dst] = image.data[src];
          crop.data[dst + 1] = image.data[src + 1];
          crop.data[dst + 2] = image.data[src + 2];
          crop.data[dst + 3] = image.data[src + 3];
        }
      }

      cellCtx.clearRect(0, 0, frameW, frameH);
      const pasteX = Math.round((frameW - cropW) / 2);
      const pasteY = frameH - cropH;
      cellCtx.putImageData(crop, pasteX, pasteY);
      ctx.drawImage(cell, frame * frameW, 0);
    }

    return canvas.toDataURL("image/png");
  }

  window.escapeBridge.onRun(async (payload) => {
    const strip = payload?.strip;
    const frameCount = payload?.frameCount || 12;
    if (!strip) {
      console.error("escape-run missing strip", payload);
      window.escapeBridge.done();
      return;
    }

    let stripSrc = strip;
    let frameW = payload.frameW || 366;
    let frameH = payload.frameH || 275;

    try {
      const img = await loadImage(strip);
      frameW = Math.round(img.naturalWidth / frameCount);
      frameH = img.naturalHeight;
      if (payload.sanitizeStrip) {
        stripSrc = sanitizeRunStrip(img, frameCount, frameW, frameH);
      }
    } catch (error) {
      console.error("escape-run strip load failed", error);
      window.escapeBridge.done();
      return;
    }

    let stripImg;
    try {
      stripImg = await loadImage(stripSrc);
      await decodeImage(stripImg);
    } catch (error) {
      console.error("escape-run strip decode failed", error);
      window.escapeBridge.done();
      return;
    }

    const runRight = payload.direction >= 0;
    const face = runRight ? 1 : -1;
    const displayW = payload.width;
    const displayH = payload.height;

    const frameDispW = Math.round((HORSE_H * frameW) / frameH);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    canvas.width = frameDispW;
    canvas.height = HORSE_H;

    const startX = payload.localX - frameDispW / 2;
    const startY = Math.min(
      Math.max(payload.localY - HORSE_H * 0.85, 8),
      displayH - HORSE_H - 8
    );

    const endX = runRight ? displayW + frameDispW + 40 : -frameDispW - 40;
    const distance = Math.abs(endX - startX);
    const speed = 880;
    const durationMs = Math.max(2000, (distance / speed) * 1000);
    const fps = payload.fps || 12;
    const frameMs = 1000 / fps;
    const leapPeak = 28;

    horse.style.width = `${frameDispW}px`;
    horse.style.height = `${HORSE_H}px`;
    horse.style.setProperty("--face", String(face));
    horse.style.opacity = "1";
    horse.style.transform = `translate3d(${Math.round(startX)}px, ${Math.round(startY)}px, 0)`;
    horse.hidden = false;

    let frame = 0;
    ctx.clearRect(0, 0, frameDispW, HORSE_H);
    ctx.drawImage(
      stripImg,
      0,
      0,
      frameW,
      frameH,
      0,
      0,
      frameDispW,
      HORSE_H
    );

    const started = performance.now();
    let raf = 0;
    let finished = false;
    let lastFrame = 0;

    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      window.escapeBridge.done();
    };

    const easeInOut = (t) =>
      t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    const drawFrame = (index) => {
      const sx = index * frameW;
      ctx.clearRect(0, 0, frameDispW, HORSE_H);
      ctx.drawImage(
        stripImg,
        sx,
        0,
        frameW,
        frameH,
        0,
        0,
        frameDispW,
        HORSE_H
      );
    };

    const tick = (now) => {
      const elapsed = now - started;
      const t = Math.min(1, elapsed / durationMs);
      const travel = easeInOut(t);

      const x = startX + (endX - startX) * travel;
      let y = startY;
      if (t < 0.14) {
        y = startY - Math.sin((t / 0.14) * Math.PI) * leapPeak;
      }

      horse.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;

      frame = Math.floor(elapsed / frameMs) % frameCount;
      if (frame !== lastFrame) {
        lastFrame = frame;
        drawFrame(frame);
      }

      const fullyOff = runRight ? x >= displayW : x + frameDispW <= 0;
      if (fullyOff) horse.style.opacity = "0";

      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        finish();
      }
    };

    raf = requestAnimationFrame(tick);
    window.setTimeout(finish, durationMs + 500);
  });

  window.escapeBridge.ready();
})();
